import { NDKEvent, NDKKind, type NDKUser } from "@nostr-dev-kit/ndk";
import { getNdk } from "@/lib/nostr/ndk";
import { APP_TAG } from "@/lib/config";

export type FeedNote = {
  id: string;
  pubkey: string;
  content: string;
  createdAt: number;
  // Marks notes created with Gemini assistance (client tag, informational).
  aiAssisted: boolean;
  // The raw event, kept in-memory so we can target it when zapping.
  event: NDKEvent;
  // When this feed item is a NIP-18 repost: who reposted it, and when. The
  // id/pubkey/content/event above still describe the ORIGINAL note.
  repostedBy?: string;
  repostedAt?: number;
  // Unique React key — distinct per repost so the same note can appear both
  // organically and as a repost.
  feedKey: string;
};

export function eventToNote(e: NDKEvent): FeedNote {
  const aiAssisted = e.tags.some((t) => t[0] === "client" && t[1] === "taste-ai");
  return {
    id: e.id,
    pubkey: e.pubkey,
    content: e.content,
    createdAt: e.created_at ?? 0,
    aiAssisted,
    event: e,
    feedKey: e.id,
  };
}

// Where a feed item sorts: repost time if it's a repost, else its post time.
export function feedTime(note: FeedNote): number {
  return note.repostedAt ?? note.createdAt;
}

// Turn a NIP-18 repost (kind 6) into a feed item for the original note. The
// original event is embedded in the repost's content (per spec), so no extra
// fetch is needed. Returns null if it can't be parsed.
export function repostToNote(repostEvent: NDKEvent): FeedNote | null {
  try {
    const raw = JSON.parse(repostEvent.content);
    if (!raw || !raw.id || !raw.pubkey) return null;
    const original = eventToNote(new NDKEvent(getNdk(), raw));
    return {
      ...original,
      repostedBy: repostEvent.pubkey,
      repostedAt: repostEvent.created_at ?? 0,
      feedKey: repostEvent.id,
    };
  } catch {
    return null;
  }
}

// Publish a kind-1 text note. `aiAssisted` tags it as Gemini-assisted.
// `imageUrl` attaches generated artwork: appended to the content (Nostr's
// convention for inline media) and declared with a NIP-92 `imeta` tag.
export async function publishNote(
  content: string,
  aiAssisted = false,
  imageUrl?: string,
): Promise<NDKEvent> {
  const ndk = getNdk();
  if (!ndk.signer) throw new Error("Sign in before posting.");
  const event = new NDKEvent(ndk);
  event.kind = NDKKind.Text;
  const body = content.trim();
  // Absolute URL so the image resolves outside this origin too.
  const fullUrl = imageUrl
    ? imageUrl.startsWith("http")
      ? imageUrl
      : `${window.location.origin}${imageUrl}`
    : undefined;
  event.content = fullUrl ? `${body}\n\n${fullUrl}`.trim() : body;
  // Stamp it as a Taste post so it shows up in the Taste feed.
  event.tags.push(["t", APP_TAG]);
  if (fullUrl) {
    const mime = fullUrl.endsWith(".png") ? "image/png" : "image/jpeg";
    event.tags.push(["imeta", `url ${fullUrl}`, `m ${mime}`]);
  }
  if (aiAssisted) {
    event.tags.push(["client", "taste-ai"]);
  }
  await event.publish();
  return event;
}

// Publish a NIP-18 repost (kind 6) that rebroadcasts a note. Kept in the Taste
// network via the "t" tag. This is a distribution/amplification action — it is
// deliberately NOT part of the Top Taste economic ranking.
export async function publishRepost(note: FeedNote): Promise<NDKEvent> {
  const ndk = getNdk();
  if (!ndk.signer) throw new Error("Sign in to repost.");
  const event = new NDKEvent(ndk);
  event.kind = 6;
  // NIP-18: content SHOULD be the stringified original event.
  try {
    event.content = JSON.stringify(note.event.rawEvent());
  } catch {
    event.content = "";
  }
  event.tags.push(["e", note.id]);
  event.tags.push(["p", note.pubkey]);
  event.tags.push(["t", APP_TAG]);
  await event.publish();
  return event;
}

// Resolve a user's display name, falling back to a short npub.
export function shortName(user: NDKUser | null, pubkey: string): string {
  const profileName = user?.profile?.displayName || user?.profile?.name;
  if (profileName) return profileName;
  return `${pubkey.slice(0, 8)}…${pubkey.slice(-4)}`;
}
