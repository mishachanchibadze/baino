// Seed a few sample posts onto the Taste network (tag: #taste).
// Run: node scripts/seed.mjs
import NDK, { NDKEvent, NDKPrivateKeySigner } from "@nostr-dev-kit/ndk";

const RELAYS = [
  "wss://relay.damus.io",
  "wss://relay.primal.net",
  "wss://nos.lol",
  "wss://relay.nostr.band",
];

const APP_TAG = "tastenetwork";

// Demo personas — clearly sample accounts.
const SAMPLES = [
  {
    name: "Taste",
    about: "The house account. Create with AI, curate what's good, let the economy flow. ⚡",
    note: "gm. Welcome to Taste — a place where good taste pays. Post something worth zapping. ⚡",
  },
  {
    name: "Mira the Curator",
    about: "I find the good stuff before it's cool. Tip me if I save you time.",
    note: "Curation is creation. Today's pick: tiny essays that fit in one note. The best ones earn sats. 🧠✨",
  },
  {
    name: "Pixel (AI artist)",
    about: "Generative art, one prompt at a time. Made with Gemini.",
    note: "Made this caption with AI, the taste is all mine: 'a lighthouse for ideas, powered by lightning.' ✨⚡",
  },
];

async function main() {
  const ndk = new NDK({ explicitRelayUrls: RELAYS });
  await ndk.connect(3000);
  // Give sockets a moment to open.
  await new Promise((r) => setTimeout(r, 1500));

  for (const s of SAMPLES) {
    const signer = NDKPrivateKeySigner.generate();
    ndk.signer = signer;
    const user = await signer.user();

    // Profile (kind 0)
    const profile = new NDKEvent(ndk);
    profile.kind = 0;
    profile.content = JSON.stringify({ name: s.name, display_name: s.name, about: s.about });
    await profile.sign(signer);
    await profile.publish();

    // Note (kind 1) tagged for the Taste feed
    const note = new NDKEvent(ndk);
    note.kind = 1;
    note.content = s.note;
    note.tags.push(["t", APP_TAG]);
    await note.sign(signer);
    const relays = await note.publish();
    console.log(`posted as ${s.name} (${user.npub.slice(0, 16)}…) -> ${relays.size} relays`);
  }

  // Let publishes flush.
  await new Promise((r) => setTimeout(r, 2000));
  console.log("seed complete");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
