import {
  NDKCashuMintList,
  NDKEvent,
  NDKNutzap,
  type NDKUser,
} from "@nostr-dev-kit/ndk";
import { MintQuoteState, type Proof } from "@cashu/cashu-ts";
import { getNdk } from "@/lib/nostr/ndk";
import { RELAYS } from "@/lib/config";
import { getCashuWallet } from "@/lib/wallet/mint";
import { cashuPubkeyOf } from "@/lib/wallet/keys";

// --- Deposit ---------------------------------------------------------------

export type DepositHandle = {
  quoteId: string;
  invoice: string; // bolt11 to pay (auto-paid on testnut's fake backend)
};

// Create a mint quote and return the invoice to pay.
export async function createDeposit(
  mintUrl: string,
  amount: number,
): Promise<DepositHandle> {
  const wallet = await getCashuWallet(mintUrl);
  const quote = await wallet.createMintQuote(amount);
  return { quoteId: quote.quote, invoice: quote.request };
}

// Poll until the invoice is paid, then mint proofs. Resolves with new proofs.
// Throws if it isn't paid within `timeoutMs`.
export async function claimDeposit(
  mintUrl: string,
  amount: number,
  quoteId: string,
  { timeoutMs = 120_000, intervalMs = 2500 }: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<Proof[]> {
  const wallet = await getCashuWallet(mintUrl);
  const deadline = Date.now() + timeoutMs;
  // Date.now() is fine here (runtime polling, not a workflow).
  for (;;) {
    const status = await wallet.checkMintQuote(quoteId);
    if (status.state === MintQuoteState.PAID || status.state === MintQuoteState.ISSUED) {
      return wallet.mintProofs(amount, quoteId);
    }
    if (Date.now() > deadline) throw new Error("Invoice not paid in time.");
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

// --- Send a nutzap ---------------------------------------------------------

export type PreparedNutzap = {
  remainingProofs: Proof[]; // change to keep in the wallet
  lockedProofs: Proof[]; // the proofs locked to the recipient
};

// Step 1 (money): swap proofs at the mint, locking `amount` sat to the
// recipient's P2PK key. Returns the change to keep AND the locked proofs.
// IMPORTANT: once this resolves, the input proofs are SPENT — the caller must
// persist `remainingProofs` before doing anything else, so a later failure
// (e.g. publishing the event) can't desync the wallet.
export async function prepareNutzap(params: {
  mintUrl: string;
  proofs: Proof[];
  amount: number;
  recipientPubkey: string; // x-only nostr hex
}): Promise<PreparedNutzap> {
  const { mintUrl, proofs, amount, recipientPubkey } = params;
  const wallet = await getCashuWallet(mintUrl);
  const { keep, send } = await wallet.send(amount, proofs, {
    pubkey: cashuPubkeyOf(recipientPubkey),
  });
  return { remainingProofs: keep, lockedProofs: send };
}

// Step 2 (Nostr): publish the NIP-61 nutzap (kind 9321) carrying the
// already-locked proofs and targeting `targetEvent`. Safe to retry; if it
// fails the recipient can still claim the locked proofs out of band.
export async function publishNutzap(params: {
  mintUrl: string;
  lockedProofs: Proof[];
  recipientPubkey: string;
  targetEvent: NDKEvent;
  comment?: string;
}): Promise<void> {
  const { mintUrl, lockedProofs, recipientPubkey, targetEvent, comment } = params;
  const ndk = getNdk();
  const nutzap = new NDKNutzap(ndk);
  nutzap.proofs = lockedProofs;
  nutzap.mint = mintUrl;
  nutzap.unit = "sat";
  // Set the event target first (adds the "e" tag and can clobber tags), then
  // the recipient pubkey.
  nutzap.target = targetEvent;
  nutzap.recipientPubkey = recipientPubkey;
  if (comment) nutzap.comment = comment;
  // Guarantee the recipient "p" tag — NIP-61 requires it so the recipient's
  // redeem subscription (filters on #p) can find the nutzap.
  if (!nutzap.tags.some((t) => t[0] === "p" && t[1] === recipientPubkey)) {
    nutzap.tags.push(["p", recipientPubkey]);
  }
  // Be resilient to slow/rate-limiting relays: a generous timeout and one retry.
  // The sats are already locked at this point, so we want the event to land.
  await nutzap.sign();
  try {
    await nutzap.publish(undefined, 10000);
  } catch (err) {
    const relays = await nutzap.publish(undefined, 12000).catch(() => null);
    if (!relays) throw err;
  }
}

// --- Receive setup (NIP-61 informational event, kind 10019) ----------------

// Tell the world which mint(s) and P2PK pubkey to use when nutzapping you.
export async function publishNutzapInfo(params: {
  mintUrl: string;
  p2pkNostrPubkey: string;
}): Promise<void> {
  const ndk = getNdk();
  const list = new NDKCashuMintList(ndk);
  list.mints = [params.mintUrl];
  list.relays = RELAYS;
  list.p2pk = params.p2pkNostrPubkey;
  await list.publish();
}

// --- Redeem an incoming nutzap ---------------------------------------------

// Unlock a received nutzap's P2PK proofs into our own proofs.
export async function redeemNutzap(
  nutzap: NDKNutzap,
  p2pkPrivkey: string,
): Promise<Proof[]> {
  const wallet = await getCashuWallet(nutzap.mint);
  return wallet.receive(
    { mint: nutzap.mint, proofs: nutzap.proofs },
    { privkey: p2pkPrivkey },
  );
}

// Build the subscription filter for nutzaps addressed to a user.
export function incomingNutzapFilter(user: NDKUser) {
  return { kinds: [9321], "#p": [user.pubkey] };
}
