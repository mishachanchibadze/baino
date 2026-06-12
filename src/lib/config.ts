// Central app config for Taste.

export const APP_NAME = "Taste";
export const APP_TAGLINE = "Create. Curate. Let the economy flow.";

// Every post published through Taste carries this hashtag ("t" tag), so the
// feed can show just the Taste network instead of the whole Nostr firehose.
// Distinctive value (not the generic "taste") to avoid colliding with
// unrelated food/wine #taste posts.
export const APP_TAG = "tastenetwork";

// Custom Nostr event kinds Taste uses for its "taste graph" (curation layer).
// 30000-39999 is the addressable/parameterized-replaceable range; we use a
// regular kind for recommendations so each is its own event.
export const KIND_TASTE_RECOMMENDATION = 1985; // NIP-32 label event, reused as a "taste" signal

// Default public relays. Override with NEXT_PUBLIC_NOSTR_RELAYS (comma-separated).
const DEFAULT_RELAYS = [
  "wss://relay.damus.io",
  "wss://relay.primal.net",
  "wss://nos.lol",
  "wss://relay.nostr.band",
];

// Default Cashu mint for the built-in ecash wallet (NIP-60/61 nutzaps).
// testnut = test mint that issues FAKE sats — zero real money. Swap to a real
// mint (e.g. https://mint.minibits.cash/Bitcoin) for production via env.
export const DEFAULT_MINT_URL =
  process.env.NEXT_PUBLIC_MINT_URL?.trim() || "https://testnut.cashu.space";

export const RELAYS: string[] = (
  process.env.NEXT_PUBLIC_NOSTR_RELAYS?.split(",")
    .map((r) => r.trim())
    .filter(Boolean) ?? []
).length
  ? process.env.NEXT_PUBLIC_NOSTR_RELAYS!.split(",").map((r) => r.trim()).filter(Boolean)
  : DEFAULT_RELAYS;
