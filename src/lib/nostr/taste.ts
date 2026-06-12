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

// A "boost" — a PAID taste signal on your own post. Same kind-1985 label
// event, but labelled "boost" and carrying the sat amount that was spent into
// the sink. Those sats add weight to the post's Top Taste rank.
export async function publishBoost(note: {
  id: string;
  pubkey: string;
  amount: number;
}): Promise<NDKEvent> {
  const ndk = getNdk();
  if (!ndk.signer) throw new Error("Sign in to boost.");
  const event = new NDKEvent(ndk);
  event.kind = KIND_TASTE_RECOMMENDATION;
  event.content = "";
  event.tags = [
    ["L", "taste"], // label namespace (NIP-32)
    ["l", "boost", "taste"], // the label itself
    ["e", note.id], // the boosted note
    ["p", note.pubkey], // its author (== the booster)
    ["amount", String(note.amount)], // sats spent on this boost
    ["t", APP_TAG], // scope to the Taste network
  ];
  await event.publish();
  return event;
}

// A parsed taste label: either an organic "recommend" or a paid "boost".
export type TasteLabel = {
  kind: "recommend" | "boost" | null;
  noteId: string | null;
  actor: string; // who emitted the signal (recommender or booster)
  amount: number; // sats, for boosts; 0 otherwise
  event: NDKEvent;
};

// Pull the note id, signal type, and (for boosts) the sat amount out of a label.
export function parseTasteLabel(e: NDKEvent): TasteLabel {
  const label = e.tags.find((t) => t[0] === "l")?.[1];
  const kind =
    label === "recommend" ? "recommend" : label === "boost" ? "boost" : null;
  const amount = Number(e.tags.find((t) => t[0] === "amount")?.[1] ?? 0) || 0;
  return {
    kind,
    noteId: kind ? e.tags.find((t) => t[0] === "e")?.[1] ?? null : null,
    actor: e.pubkey,
    amount,
    event: e,
  };
}
