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

// --- The economy: zap · boost · gen ----------------------------------------
// Three ways sats move through Taste:
//   zap   — pay another person for their content (peer-to-peer nutzap)
//   boost — pay to weight your OWN post higher in Top Taste (sats -> sink)
//   gen   — pay to generate artwork via Google Imagen (sats -> sink)
// Zaps stay peer-to-peer; boost and gen both spend into a single configurable
// "sink". Today that's a treasury pubkey; swap it (or the spend target) later
// without touching the call sites.

// Where boost/gen sats go. A real secp256k1 pubkey so proofs can be P2PK-locked
// to it. Default is a throwaway stub keypair — override in production with
// NEXT_PUBLIC_TASTE_TREASURY_PUBKEY. (Stub privkey, for whoever runs the
// treasury: d8d3face1d6202726f5bffcb0fdc5d91ca33c4ba999279c9b8ed261ad1e67939)
export const TASTE_TREASURY_PUBKEY =
  process.env.NEXT_PUBLIC_TASTE_TREASURY_PUBKEY?.trim() ||
  "b2e822f3385591b60e58bf3e463d567fedc1a2be442fd47cbf252ce6a51907c7";

// Boost amounts offered in the UI (sats), and how much one organic recommend is
// worth relative to boosted sats when ranking Top Taste.
export const BOOST_PRESETS = [100, 500, 2000];
export const RECOMMEND_WEIGHT = 50; // 1 recommend ≈ 50 sats of boost

// Cost to generate one image with Gemini/Imagen (sats -> sink).
export const GEN_COST = 50;

// Image model for `gen`. Default is Google's Gemini-native image model
// ("Nano Banana"), which generates via generateContent and works on standard
// API keys. Imagen (imagen-*-generate-*) is higher quality but PAID-PLAN ONLY,
// so it's not the default. Override either way with GEMINI_IMAGE_MODEL.
export const GEMINI_IMAGE_MODEL =
  process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";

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
