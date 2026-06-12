"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { requestAi } from "@/lib/ai/client";
import type { FeedNote } from "@/lib/nostr/notes";

// AI "taste digest" — Gemini summarizes the top community-recommended posts.
export function TasteDigest({ notes }: { notes: FeedNote[] }) {
  const [digest, setDigest] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (!notes.length) return;
    setBusy(true);
    setError(null);
    try {
      const block = notes
        .map((n) => `- ${n.content.replace(/\s+/g, " ").slice(0, 200)}`)
        .join("\n");
      const result = await requestAi("digest", { text: block });
      setDigest(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't generate digest.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-border bg-gradient-to-b from-violet/5 to-transparent px-4 py-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={2} /> Taste Digest
        </span>
        <button
          onClick={generate}
          disabled={busy || notes.length === 0}
          className="rounded-full border border-violet/40 px-3 py-1 text-xs text-violet transition hover:bg-violet/10 disabled:opacity-40"
        >
          {busy ? "Reading the feed…" : digest ? "Regenerate" : "Summarize what's good"}
        </button>
      </div>
      {digest && (
        <p className="mt-2 text-sm leading-relaxed text-foreground/90">{digest}</p>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {!digest && !busy && !error && (
        <p className="mt-2 text-xs text-muted">
          Let Gemini read the top-recommended posts and tell you what&apos;s worth your
          attention.
        </p>
      )}
    </div>
  );
}
