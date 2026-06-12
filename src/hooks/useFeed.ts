"use client";

import { useEffect, useRef, useState } from "react";
import { NDKKind, type NDKSubscription } from "@nostr-dev-kit/ndk";
import { connectNdk, getNdk } from "@/lib/nostr/ndk";
import { eventToNote, feedTime, repostToNote, type FeedNote } from "@/lib/nostr/notes";
import { APP_TAG } from "@/lib/config";

const KIND_REPOST = 6; // NIP-18

type UseFeedOptions = {
  authors?: string[]; // restrict to these pubkeys (e.g. a "following" feed)
  limit?: number;
};

// Live subscription to kind-1 text notes, newest first.
export function useFeed({ authors, limit = 50 }: UseFeedOptions = {}) {
  const [notes, setNotes] = useState<FeedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const seen = useRef<Set<string>>(new Set());
  const authorsKey = authors?.join(",") ?? "";

  useEffect(() => {
    let sub: NDKSubscription | undefined;
    let cancelled = false;
    seen.current = new Set();
    setNotes([]);
    setLoading(true);

    (async () => {
      await connectNdk().catch(() => {});
      if (cancelled) return;
      const ndk = getNdk();

      const filter = {
        // Text notes plus NIP-18 reposts — both stamped with the Taste hashtag,
        // so it's the Taste network, not the whole Nostr firehose.
        kinds: [NDKKind.Text, KIND_REPOST],
        "#t": [APP_TAG],
        limit,
        ...(authors && authors.length ? { authors } : {}),
      };

      sub = ndk.subscribe(filter, { closeOnEose: false });

      sub.on("event", (event) => {
        if (cancelled) return;
        if (seen.current.has(event.id)) return;

        let note: FeedNote | null;
        if (event.kind === KIND_REPOST) {
          note = repostToNote(event);
        } else {
          // Skip replies for the main feed — keep it to top-level posts.
          if (event.tags.some((t) => t[0] === "e")) return;
          note = eventToNote(event);
        }
        if (!note) return;

        seen.current.add(event.id);
        const item = note;
        setNotes((prev) =>
          [item, ...prev]
            .sort((a, b) => feedTime(b) - feedTime(a))
            .slice(0, 200),
        );
      });

      sub.on("eose", () => {
        if (!cancelled) setLoading(false);
      });
    })();

    return () => {
      cancelled = true;
      sub?.stop();
    };
    // `authors` is intentionally omitted — it's a fresh array each render;
    // `authorsKey` (its stable join) drives re-subscription instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorsKey, limit]);

  return { notes, loading };
}
