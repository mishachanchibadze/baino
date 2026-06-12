import { generateSecretKey, getPublicKey } from "nostr-tools";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";

// Generate a fresh secp256k1 private key (hex) for receiving nutzaps.
export function generateP2pkPrivkey(): string {
  return bytesToHex(generateSecretKey());
}

// The x-only Nostr pubkey (hex) for a private key.
export function nostrPubkeyOf(privkeyHex: string): string {
  return getPublicKey(hexToBytes(privkeyHex));
}

// NIP-61 / Cashu P2PK locks to a *compressed* secp256k1 pubkey. The convention
// is to prefix the x-only Nostr pubkey with "02". cashu-ts wants this form.
export function cashuPubkeyOf(nostrPubkeyHex: string): string {
  return "02" + nostrPubkeyHex;
}
