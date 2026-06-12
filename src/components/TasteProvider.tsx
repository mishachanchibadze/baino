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
import { NDKNutzap, type NDKEvent } from "@nostr-dev-kit/ndk";
import { connectNdk, getNdk } from "@/lib/nostr/ndk";
import { APP_TAG, KIND_TASTE_RECOMMENDATION } from "@/lib/config";
import { parseTasteLabel, publishBoost } from "@/lib/nostr/taste";
import { publishRepost, type FeedNote } from "@/lib/nostr/notes";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";

const KIND_REPOST = 6; // NIP-18

// Per-note economic signal: sats zapped TO it + sats boosted ON it.
export type TasteInfo = {
  zapSats: number;
  boostSats: number;
};

type TasteContextValue = {
  infoFor: (noteId: string) => TasteInfo | undefined;
  // Pay sats to weight your own post higher in Top Taste.
  boost: (note: { id: string; pubkey: string }, amount: number) => Promise<void>;
  // Top Taste score: sats zapped + sats boosted.
  scoreFor: (noteId: string) => number;
  // Reposts (NIP-18) — amplification, not part of the ranking.
  repostsFor: (noteId: string) => number;
  hasReposted: (noteId: string) => boolean;
  repost: (note: FeedNote) => Promise<void>;
  version: number; // bumps when aggregates change, to trigger re-renders
};

const TasteContext = createContext<TasteContextValue | null>(null);

export function TasteProvider({ children }: { children: ReactNode }) {
  const { user } = useNostr();
  const { spend } = useWallet();
  const zaps = useRef<Map<string, number>>(new Map()); // noteId -> zapped sats
  const boosts = useRef<Map<string, number>>(new Map()); // noteId -> boosted sats
  const reposts = useRef<Map<string, Set<string>>>(new Map()); // noteId -> reposters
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

  // A paid "boost" label (kind 1985) adds its sats to the note's rank.
  function addBoost(event: NDKEvent) {
    if (seen.current.has(event.id)) return;
    const { kind, noteId, amount } = parseTasteLabel(event);
    if (kind !== "boost" || !noteId) return;
    seen.current.add(event.id);
    boosts.current.set(noteId, (boosts.current.get(noteId) ?? 0) + amount);
    scheduleBump();
  }

  // A nutzap (kind 9321) adds its sats to the zapped note. Boost/gen spends go
  // to the treasury with no "e" tag, so they're naturally ignored here.
  function addZap(event: NDKEvent) {
    if (seen.current.has(event.id)) return;
    const noteId = event.tags.find((t) => t[0] === "e")?.[1];
    if (!noteId) return;
    const nz = NDKNutzap.from(event);
    if (!nz) return;
    const sats = nz.proofs.reduce((s, p) => s + p.amount, 0);
    if (sats <= 0) return;
    seen.current.add(event.id);
    zaps.current.set(noteId, (zaps.current.get(noteId) ?? 0) + sats);
    scheduleBump();
  }

  // A NIP-18 repost (kind 6) — count distinct reposters per note.
  function addRepost(event: NDKEvent) {
    if (seen.current.has(event.id)) return;
    const noteId = event.tags.find((t) => t[0] === "e")?.[1];
    if (!noteId) return;
    seen.current.add(event.id);
    let by = reposts.current.get(noteId);
    if (!by) {
      by = new Set();
      reposts.current.set(noteId, by);
    }
    if (!by.has(event.pubkey)) {
      by.add(event.pubkey);
      scheduleBump();
    }
  }

  // Subscribe to boosts (scoped to Taste) and zaps (nutzaps, network-wide —
  // they carry no app tag, so we bucket by the note they tag and only ever read
  // buckets for Taste notes).
  useEffect(() => {
    let subs: Array<ReturnType<ReturnType<typeof getNdk>["subscribe"]>> = [];
    let cancelled = false;
    (async () => {
      await connectNdk().catch(() => {});
      if (cancelled) return;
      const ndk = getNdk();
      const boostSub = ndk.subscribe(
        { kinds: [KIND_TASTE_RECOMMENDATION], "#t": [APP_TAG] },
        { closeOnEose: false },
      );
      boostSub.on("event", addBoost);
      const zapSub = ndk.subscribe(
        { kinds: [9321], limit: 300 },
        { closeOnEose: false },
      );
      zapSub.on("event", addZap);
      const repostSub = ndk.subscribe(
        { kinds: [KIND_REPOST], "#t": [APP_TAG] },
        { closeOnEose: false },
      );
      repostSub.on("event", addRepost);
      subs = [boostSub, zapSub, repostSub];
    })();
    return () => {
      cancelled = true;
      subs.forEach((s) => s.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const infoFor = useCallback(
    (noteId: string): TasteInfo | undefined => {
      const zapSats = zaps.current.get(noteId) ?? 0;
      const boostSats = boosts.current.get(noteId) ?? 0;
      if (zapSats === 0 && boostSats === 0) return undefined;
      return { zapSats, boostSats };
    },
    // version in deps so consumers recompute when aggregates change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  const scoreFor = useCallback(
    (noteId: string): number =>
      (zaps.current.get(noteId) ?? 0) + (boosts.current.get(noteId) ?? 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  // Boost: spend sats into the sink (referencing the post), then publish the
  // boost label so everyone re-ranks. Spend first — if it throws, nothing is
  // recorded and the caller surfaces the error.
  const boost = useCallback(
    async (note: { id: string; pubkey: string }, amount: number) => {
      await spend({ amount, memo: "boost", targetEvent: undefined });
      const event = await publishBoost({ ...note, amount });
      addBoost(event); // optimistic
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spend],
  );

  const repostsFor = useCallback(
    (noteId: string): number => reposts.current.get(noteId)?.size ?? 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  const hasReposted = useCallback(
    (noteId: string): boolean =>
      !!user && !!reposts.current.get(noteId)?.has(user.pubkey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, version],
  );

  const repost = useCallback(async (note: FeedNote) => {
    const event = await publishRepost(note);
    addRepost(event); // optimistic
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<TasteContextValue>(
    () => ({ infoFor, boost, scoreFor, repostsFor, hasReposted, repost, version }),
    [infoFor, boost, scoreFor, repostsFor, hasReposted, repost, version],
  );

  return <TasteContext.Provider value={value}>{children}</TasteContext.Provider>;
}

export function useTaste() {
  const ctx = useContext(TasteContext);
  if (!ctx) throw new Error("useTaste must be used within <TasteProvider>");
  return ctx;
}
