import type { Proof } from "@cashu/cashu-ts";

// The full state of a user's built-in ecash wallet.
// Persisted (encrypted) to Nostr as a NIP-60 wallet event (kind 17375).
export type WalletState = {
  // secp256k1 private key (hex) used to receive P2PK-locked nutzaps (NIP-61).
  p2pkPrivkey: string;
  // The Cashu mint this wallet holds ecash at.
  mint: string;
  // Unspent ecash proofs (the actual "money").
  proofs: Proof[];
};

export function balanceOf(state: Pick<WalletState, "proofs">): number {
  return state.proofs.reduce((sum, p) => sum + p.amount, 0);
}
