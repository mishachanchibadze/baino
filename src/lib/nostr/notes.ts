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
  };
}

// Publish a kind-1 text note. `aiAssisted` tags it as Gemini-assisted.
export async function publishNote(content: string, aiAssisted = false): Promise<NDKEvent> {
  const ndk = getNdk();
  if (!ndk.signer) throw new Error("Sign in before posting.");
  const event = new NDKEvent(ndk);
  event.kind = NDKKind.Text;
  event.content = content.trim();
  // Stamp it as a Taste post so it shows up in the Taste feed.
  event.tags.push(["t", APP_TAG]);
  if (aiAssisted) {
    event.tags.push(["client", "taste-ai"]);
  }
  await event.publish();
  return event;
}

// Resolve a user's display name, falling back to a short npub.
export function shortName(user: NDKUser | null, pubkey: string): string {
  const profileName = user?.profile?.displayName || user?.profile?.name;
  if (profileName) return profileName;
  return `${pubkey.slice(0, 8)}…${pubkey.slice(-4)}`;
}
