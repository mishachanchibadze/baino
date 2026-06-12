import { NDKEvent } from "@nostr-dev-kit/ndk";
import { getNdk } from "@/lib/nostr/ndk";
import { APP_TAG, KIND_TASTE_RECOMMENDATION } from "@/lib/config";

// A "taste signal" — a NIP-32 label (kind 1985) saying "I recommend this note."
// Scoped to the Taste network via the app "t" tag so we can aggregate it.
export async function publishRecommendation(note: {
  id: string;
  pubkey: string;
}): Promise<NDKEvent> {
  const ndk = getNdk();
  if (!ndk.signer) throw new Error("Sign in to recommend.");
  const event = new NDKEvent(ndk);
  event.kind = KIND_TASTE_RECOMMENDATION;
  event.content = "";
  event.tags = [
    ["L", "taste"], // label namespace (NIP-32)
    ["l", "recommend", "taste"], // the label itself
    ["e", note.id], // the recommended note
    ["p", note.pubkey], // its author
    ["t", APP_TAG], // scope to the Taste network
  ];
  await event.publish();
  return event;
}

// Pull the recommended note id and recommender info out of a label event.
export function parseRecommendation(e: NDKEvent): {
  noteId: string | null;
  recommender: string;
  event: NDKEvent;
} {
  const isRecommend = e.tags.some((t) => t[0] === "l" && t[1] === "recommend");
  return {
    noteId: isRecommend ? e.tags.find((t) => t[0] === "e")?.[1] ?? null : null,
    recommender: e.pubkey,
    event: e,
  };
}
