import { NDKEvent } from "@nostr-dev-kit/ndk";
import { getNdk } from "@/lib/nostr/ndk";
import type { WalletState } from "@/lib/wallet/types";

// NIP-60 wallet event. Replaceable (10000-19999 range), so each save replaces
// the previous one — the wallet is a single atomic source of truth.
//
// NOTE (documented simplification): NIP-60 proper keeps proofs in separate
// kind-7375 token events. For this first cut we inline the proofs in the
// encrypted wallet content for atomicity and simplicity. TODO: split proofs
// into 7375 token events for full cross-client interop.
const WALLET_KIND = 17375;

// Load and decrypt the current user's wallet state, or null if none exists.
export async function loadWalletState(): Promise<WalletState | null> {
  const ndk = getNdk();
  const user = ndk.activeUser;
  if (!user) throw new Error("Not signed in.");

  const event = await ndk.fetchEvent({
    kinds: [WALLET_KIND],
    authors: [user.pubkey],
  });
  if (!event) return null;

  try {
    // Self-encrypted: sender === recipient === the active user.
    await event.decrypt(user, ndk.signer, "nip44");
    const parsed = JSON.parse(event.content) as WalletState;
    if (!parsed.p2pkPrivkey || !parsed.mint) return null;
    parsed.proofs = parsed.proofs ?? [];
    return parsed;
  } catch {
    return null;
  }
}

// Encrypt and publish the wallet state as a replaceable NIP-60 event.
export async function saveWalletState(state: WalletState): Promise<void> {
  const ndk = getNdk();
  const user = ndk.activeUser;
  if (!user) throw new Error("Not signed in.");

  const event = new NDKEvent(ndk);
  event.kind = WALLET_KIND;
  event.content = JSON.stringify(state);
  // NIP-60 marks the wallet event with a "wallet" tag; harmless and spec-friendly.
  event.tags.push(["wallet"]);
  await event.encrypt(user, ndk.signer, "nip44");
  await event.publish();
}
