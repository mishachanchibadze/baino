"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useTaste } from "@/components/TasteProvider";
import { formatSats } from "@/lib/format";
import type { FeedNote } from "@/lib/nostr/notes";

// "Recommend" = a taste signal. Curating good posts is how the taste graph forms.
export function RecommendButton({ note }: { note: FeedNote }) {
  const { user } = useNostr();
  const { infoFor, hasRecommended, recommend } = useTaste();
  const [busy, setBusy] = useState(false);

  const info = infoFor(note.id);
  const count = info?.count ?? 0;
  const mine = hasRecommended(note.id);
  const disabled = !user || mine || busy;

  async function run() {
    if (disabled) return;
    setBusy(true);
    try {
      await recommend({ id: note.id, pubkey: note.pubkey });
    } catch {
      // swallow; UI stays as-is
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={run}
      disabled={disabled}
      title={mine ? "You recommended this" : "Recommend — add a taste signal"}
      className={`flex items-center gap-1.5 text-xs transition ${
        mine ? "text-violet" : "text-muted hover:text-violet"
      } disabled:cursor-default`}
    >
      <Heart className={`h-4 w-4 ${mine ? "fill-violet" : ""}`} strokeWidth={2} />
      {count > 0 ? (
        <span className={mine ? "text-violet" : ""}>{formatSats(count)}</span>
      ) : (
        <span className="opacity-0 transition group-hover:opacity-100">Recommend</span>
      )}
    </button>
  );
}
