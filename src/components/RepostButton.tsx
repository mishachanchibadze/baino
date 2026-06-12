"use client";

import { useState } from "react";
import { Repeat2 } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useTaste } from "@/components/TasteProvider";
import { formatSats } from "@/lib/format";
import type { FeedNote } from "@/lib/nostr/notes";

// Repost (NIP-18) — rebroadcast someone's note. Amplification, not a paid
// taste signal, so it stays out of Top Taste ranking.
export function RepostButton({ note }: { note: FeedNote }) {
  const { user } = useNostr();
  const { repostsFor, hasReposted, repost } = useTaste();
  const [busy, setBusy] = useState(false);

  // Repost others' notes (you boost your own).
  if (!user || user.pubkey === note.pubkey) return null;

  const count = repostsFor(note.id);
  const mine = hasReposted(note.id);
  const disabled = mine || busy;

  async function run() {
    if (disabled) return;
    setBusy(true);
    try {
      await repost(note);
    } catch {
      // relay flake; leave UI as-is
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={run}
      disabled={disabled}
      title={mine ? "You reposted this" : "Repost"}
      className={`group flex items-center gap-1.5 text-xs transition ${
        mine ? "text-emerald-400" : "text-muted hover:text-emerald-400"
      } disabled:cursor-default`}
    >
      <Repeat2 className="h-4 w-4" strokeWidth={2} />
      {count > 0 ? (
        <span className={mine ? "text-emerald-400" : ""}>{formatSats(count)}</span>
      ) : (
        <span className="opacity-0 transition group-hover:opacity-100">Repost</span>
      )}
    </button>
  );
}
