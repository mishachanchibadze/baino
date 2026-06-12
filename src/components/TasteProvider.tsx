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
import {
  APP_TAG,
  KIND_TASTE_RECOMMENDATION,
  RECOMMEND_WEIGHT,
} from "@/lib/config";
import {
  parseTasteLabel,
  publishBoost,
  publishRecommendation,
} from "@/lib/nostr/taste";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";

// Per-note aggregation of taste signals.
export type TasteInfo = {
  count: number;
  recommenders: string[]; // pubkeys, newest first
  // The recommend event per recommender — used as a zap target when tipping.
  eventByRecommender: Map<string, NDKEvent>;
  boostSats: number; // total sats spent boosting this note
};

type TasteContextValue = {
  infoFor: (noteId: string) => TasteInfo | undefined;
  hasRecommended: (noteId: string) => boolean;
  recommend: (note: { id: string; pubkey: string }) => Promise<void>;
  // Pay sats to weight your own post higher in Top Taste.
  boost: (note: { id: string; pubkey: string }, amount: number) => Promise<void>;
  // Combined Top Taste score: organic recommends + boosted sats.
  scoreFor: (noteId: string) => number;
  version: number; // bumps when aggregates change, to trigger re-renders
};

const TasteContext = createContext<TasteContextValue | null>(null);

export function TasteProvider({ children }: { children: ReactNode }) {
  const { user } = useNostr();
  const { spend } = useWallet();
  // noteId -> recommender pubkey -> recommend event
  const map = useRef<Map<string, Map<string, NDKEvent>>>(new Map());
  // noteId -> total boosted sats
  const boosts = useRef<Map<string, number>>(new Map());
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
    const { kind, noteId, actor, amount } = parseTasteLabel(event);
    if (!kind || !noteId) return;
    seen.current.add(event.id);

    if (kind === "boost") {
      // Boosts are cumulative — every boost event adds its sats to the note.
      boosts.current.set(noteId, (boosts.current.get(noteId) ?? 0) + amount);
      scheduleBump();
      return;
    }

    // recommend
    let byRec = map.current.get(noteId);
    if (!byRec) {
      byRec = new Map();
      map.current.set(noteId, byRec);
    }
    if (!byRec.has(actor)) {
      byRec.set(actor, event);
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
      const boostSats = boosts.current.get(noteId) ?? 0;
      if ((!byRec || byRec.size === 0) && boostSats === 0) return undefined;
      // newest first by created_at
      const entries = byRec
        ? [...byRec.entries()].sort(
            (a, b) => (b[1].created_at ?? 0) - (a[1].created_at ?? 0),
          )
        : [];
      return {
        count: entries.length,
        recommenders: entries.map(([pk]) => pk),
        eventByRecommender: byRec ?? new Map(),
        boostSats,
      };
    },
    // version in deps so consumers recompute when aggregates change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  // Top Taste rank = organic recommends (weighted) + boosted sats.
  const scoreFor = useCallback(
    (noteId: string): number => {
      const recommends = map.current.get(noteId)?.size ?? 0;
      const boostSats = boosts.current.get(noteId) ?? 0;
      return recommends * RECOMMEND_WEIGHT + boostSats;
    },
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

  // Boost: spend sats into the sink (referencing the post), then publish the
  // boost label so everyone re-ranks. Spend first — if it throws, nothing is
  // recorded and the caller surfaces the error.
  const boost = useCallback(
    async (note: { id: string; pubkey: string }, amount: number) => {
      await spend({ amount, memo: "boost", targetEvent: undefined });
      const event = await publishBoost({ ...note, amount });
      add(event); // optimistic
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spend],
  );

  const value = useMemo<TasteContextValue>(
    () => ({ infoFor, hasRecommended, recommend, boost, scoreFor, version }),
    [infoFor, hasRecommended, recommend, boost, scoreFor, version],
  );

  return <TasteContext.Provider value={value}>{children}</TasteContext.Provider>;
}

export function useTaste() {
  const ctx = useContext(TasteContext);
  if (!ctx) throw new Error("useTaste must be used within <TasteProvider>");
  return ctx;
}
