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

export type SendNutzapResult = {
  remainingProofs: Proof[]; // change to keep in the wallet
  amountSent: number;
};

// Lock `amount` sat from `proofs` to the recipient and publish a NIP-61 nutzap
// (kind 9321) targeting `targetEvent`. Returns the change to keep.
export async function sendNutzap(params: {
  mintUrl: string;
  proofs: Proof[];
  amount: number;
  recipientPubkey: string; // x-only nostr hex
  targetEvent: NDKEvent;
  comment?: string;
}): Promise<SendNutzapResult> {
  const { mintUrl, proofs, amount, recipientPubkey, targetEvent, comment } = params;
  const wallet = await getCashuWallet(mintUrl);

  // Lock the sent proofs to the recipient's P2PK pubkey.
  const { keep, send } = await wallet.send(amount, proofs, {
    pubkey: cashuPubkeyOf(recipientPubkey),
  });

  const ndk = getNdk();
  const nutzap = new NDKNutzap(ndk);
  nutzap.proofs = send;
  nutzap.mint = mintUrl;
  nutzap.unit = "sat";
  // Set the event target first; it adds the "e" tag (and can clobber tags),
  // then the recipient pubkey.
  nutzap.target = targetEvent;
  nutzap.recipientPubkey = recipientPubkey;
  if (comment) nutzap.comment = comment;
  // Guarantee the recipient "p" tag — NIP-61 requires it so the recipient can
  // find the nutzap (their redeem subscription filters on #p). Setting .target
  // to an event was dropping it.
  if (!nutzap.tags.some((t) => t[0] === "p" && t[1] === recipientPubkey)) {
    nutzap.tags.push(["p", recipientPubkey]);
  }
  await nutzap.publish();

  return { remainingProofs: keep, amountSent: amount };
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
