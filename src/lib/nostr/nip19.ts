import { nip19 } from "nostr-tools";

// Hex pubkey -> npub (bech32). Falls back to the hex on failure.
export function npubOf(hexPubkey: string): string {
  try {
    return nip19.npubEncode(hexPubkey);
  } catch {
    return hexPubkey;
  }
}

// Accept an npub, nprofile, or raw hex from a URL and return the hex pubkey,
// or null if it can't be resolved.
export function pubkeyFromParam(id: string): string | null {
  if (/^[0-9a-f]{64}$/i.test(id)) return id.toLowerCase();
  try {
    const decoded = nip19.decode(id);
    if (decoded.type === "npub") return decoded.data;
    if (decoded.type === "nprofile") return decoded.data.pubkey;
  } catch {
    // fall through
  }
  return null;
}
