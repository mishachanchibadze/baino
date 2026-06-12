"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { NDKEvent } from "@nostr-dev-kit/ndk";
import { connectNdk, getNdk } from "@/lib/nostr/ndk";
import { APP_TAG, KIND_TASTE_RECOMMENDATION } from "@/lib/config";
import { parseRecommendation, publishRecommendation } from "@/lib/nostr/taste";
import { useNostr } from "@/components/NostrProvider";

// Per-note aggregation of taste signals.
export type TasteInfo = {
  count: number;
  recommenders: string[]; // pubkeys, newest first
  // The recommend event per recommender — used as a zap target when tipping.
  eventByRecommender: Map<string, NDKEvent>;
};

type TasteContextValue = {
  infoFor: (noteId: string) => TasteInfo | undefined;
  hasRecommended: (noteId: string) => boolean;
  recommend: (note: { id: string; pubkey: string }) => Promise<void>;
  version: number; // bumps when aggregates change, to trigger re-renders
};

const TasteContext = createContext<TasteContextValue | null>(null);

export function TasteProvider({ children }: { children: ReactNode }) {
  const { user } = useNostr();
  // noteId -> recommender pubkey -> recommend event
  const map = useRef<Map<string, Map<string, NDKEvent>>>(new Map());
  const seen = useRef<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  const bump = useRef<number | null>(null);

  // Coalesce rapid updates into one re-render per frame-ish.
  const scheduleBump = useCallback(() => {
    if (bump.current != null) return;
    bump.current = window.setTimeout(() => {
      bump.current = null;
      setVersion((v) => v + 1);
    }, 150);
  }, []);

  function add(event: NDKEvent) {
    if (seen.current.has(event.id)) return;
    const { noteId, recommender } = parseRecommendation(event);
    if (!noteId) return;
    seen.current.add(event.id);
    let byRec = map.current.get(noteId);
    if (!byRec) {
      byRec = new Map();
      map.current.set(noteId, byRec);
    }
    if (!byRec.has(recommender)) {
      byRec.set(recommender, event);
      scheduleBump();
    }
  }

  // One subscription for all Taste recommendation signals.
  useEffect(() => {
    let sub: ReturnType<ReturnType<typeof getNdk>["subscribe"]> | undefined;
    let cancelled = false;
    (async () => {
      await connectNdk().catch(() => {});
      if (cancelled) return;
      sub = getNdk().subscribe(
        { kinds: [KIND_TASTE_RECOMMENDATION], "#t": [APP_TAG] },
        { closeOnEose: false },
      );
      sub.on("event", add);
    })();
    return () => {
      cancelled = true;
      sub?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const infoFor = useCallback(
    (noteId: string): TasteInfo | undefined => {
      const byRec = map.current.get(noteId);
      if (!byRec || byRec.size === 0) return undefined;
      // newest first by created_at
      const entries = [...byRec.entries()].sort(
        (a, b) => (b[1].created_at ?? 0) - (a[1].created_at ?? 0),
      );
      return {
        count: byRec.size,
        recommenders: entries.map(([pk]) => pk),
        eventByRecommender: byRec,
      };
    },
    // version in deps so consumers recompute when aggregates change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  const hasRecommended = useCallback(
    (noteId: string) => {
      if (!user) return false;
      return !!map.current.get(noteId)?.has(user.pubkey);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, version],
  );

  const recommend = useCallback(
    async (note: { id: string; pubkey: string }) => {
      const event = await publishRecommendation(note);
      add(event); // optimistic
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const value = useMemo<TasteContextValue>(
    () => ({ infoFor, hasRecommended, recommend, version }),
    [infoFor, hasRecommended, recommend, version],
  );

  return <TasteContext.Provider value={value}>{children}</TasteContext.Provider>;
}

export function useTaste() {
  const ctx = useContext(TasteContext);
  if (!ctx) throw new Error("useTaste must be used within <TasteProvider>");
  return ctx;
}
