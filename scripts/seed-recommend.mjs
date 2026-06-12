// Seed a taste recommendation from a demo "curator" for a known note (no fetch,
// to avoid relay EOSE hangs). Run: node scripts/seed-recommend.mjs
import NDK, { NDKEvent, NDKPrivateKeySigner } from "@nostr-dev-kit/ndk";

const RELAYS = ["wss://relay.damus.io", "wss://nos.lol", "wss://relay.primal.net", "wss://relay.nostr.band"];
const APP_TAG = "tastenetwork";

// Known note (the "Embrace the struggle" AI post) + its author.
const NOTE_ID = "c05c84f91fce2ece0763761e30757d1e22ab379c129e040032d8aa3c88638b5f";
const NOTE_AUTHOR = "2dc422e6ad74c57bbcdf00b8e5656aacdb3a9032cbb6781209eb9f5ecd180e33";

async function main() {
  const ndk = new NDK({ explicitRelayUrls: RELAYS });
  await ndk.connect(3000);
  await new Promise((r) => setTimeout(r, 1500));

  const signer = NDKPrivateKeySigner.generate();
  ndk.signer = signer;
  const user = await signer.user();

  const profile = new NDKEvent(ndk);
  profile.kind = 0;
  profile.content = JSON.stringify({ name: "Curator Cara", display_name: "Curator Cara", about: "Surfacing good taste." });
  await profile.sign(signer);
  await profile.publish();

  const rec = new NDKEvent(ndk);
  rec.kind = 1985;
  rec.content = "";
  rec.tags = [
    ["L", "taste"],
    ["l", "recommend", "taste"],
    ["e", NOTE_ID],
    ["p", NOTE_AUTHOR],
    ["t", APP_TAG],
  ];
  await rec.sign(signer);
  const relays = await rec.publish();
  console.log(`Curator Cara (${user.npub.slice(0, 14)}…) recommended ${NOTE_ID.slice(0, 12)}… -> ${relays.size} relays`);

  await new Promise((r) => setTimeout(r, 2000));
  console.log("done");
  process.exit(0);
}

main().catch((e) => { console.error("ERR", e?.message || e); process.exit(1); });
