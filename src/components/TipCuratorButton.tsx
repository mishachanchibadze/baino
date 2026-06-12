"use client";

import { useState } from "react";
import { Gift } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";
import { useTaste } from "@/components/TasteProvider";
import { useProfile } from "@/hooks/useProfile";
import type { FeedNote } from "@/lib/nostr/notes";

const TIP = 10; // sats to the curator

// Tip the person who surfaced this post — rewarding good taste, not just authorship.
export function TipCuratorButton({ note }: { note: FeedNote }) {
  const { user } = useNostr();
  const { status, zap } = useWallet();
  const { infoFor } = useTaste();
  const [busy, setBusy] = useState(false);
  const [tipped, setTipped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const info = infoFor(note.id);
  // The curator we'd tip: most-recent recommender who isn't us or the author.
  const curator = info?.recommenders.find(
    (pk) => pk !== user?.pubkey && pk !== note.pubkey,
  );
  const curatorProfile = useProfile(curator);

  if (!user || !curator || status !== "ready") return null;

  async function tip() {
    if (!curator) return;
    const recEvent = info?.eventByRecommender.get(curator);
    if (!recEvent) return;
    setBusy(true);
    setError(null);
    try {
      await zap({
        targetEvent: recEvent,
        recipientPubkey: curator,
        amount: TIP,
        comment: "tip for good taste",
      });
      setTipped(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tip failed.");
    } finally {
      setBusy(false);
    }
  }

  if (tipped) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-accent">
        <Gift className="h-4 w-4" strokeWidth={2} /> tipped curator
      </span>
    );
  }
  if (error) {
    return <span className="text-xs text-red-400" title={error}>tip failed</span>;
  }

  const name =
    curatorProfile?.displayName ||
    curatorProfile?.name ||
    `${curator.slice(0, 6)}…`;

  return (
    <button
      onClick={tip}
      disabled={busy}
      title={`Tip ${name} ${TIP} sats for surfacing this`}
      className="flex items-center gap-1.5 text-xs text-muted transition hover:text-accent disabled:opacity-40"
    >
      <Gift className="h-4 w-4" strokeWidth={2} />
      <span className="opacity-0 transition group-hover:opacity-100">
        {busy ? "tipping…" : "tip curator"}
      </span>
    </button>
  );
}
