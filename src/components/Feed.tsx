"use client";

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { useFeed } from "@/hooks/useFeed";
import { useTaste } from "@/components/TasteProvider";
import { NoteCard } from "@/components/NoteCard";
import { TasteDigest } from "@/components/TasteDigest";

type Sort = "latest" | "taste";

export function Feed() {
  const { notes, loading } = useFeed({ limit: 50 });
  const { scoreFor, version } = useTaste();
  const [sort, setSort] = useState<Sort>("latest");

  // In "Top Taste" mode, rank by taste score — organic recommends plus boosted
  // sats — then recency.
  const ordered = useMemo(() => {
    if (sort === "latest") return notes;
    return [...notes].sort((a, b) => {
      const sa = scoreFor(a.id);
      const sb = scoreFor(b.id);
      if (sb !== sa) return sb - sa;
      return b.createdAt - a.createdAt;
    });
    // version forces re-rank as new signals arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, sort, version]);

  return (
    <div>
      <div className="flex items-center gap-1 border-b border-border px-4 py-2">
        <SortTab active={sort === "latest"} onClick={() => setSort("latest")}>
          Latest
        </SortTab>
        <SortTab active={sort === "taste"} onClick={() => setSort("taste")}>
          <Sparkles className="h-3.5 w-3.5" strokeWidth={2} /> Top Taste
        </SortTab>
      </div>

      {sort === "taste" && <TasteDigest notes={ordered.slice(0, 8)} />}

      {loading && notes.length === 0 && (
        <div className="space-y-4 p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3">
              <div className="h-10 w-10 animate-pulse rounded-full bg-surface-2" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
                <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-surface-2" />
              </div>
            </div>
          ))}
        </div>
      )}
      {ordered.map((note) => (
        <NoteCard key={note.feedKey} note={note} />
      ))}
      {!loading && notes.length === 0 && (
        <p className="p-8 text-center text-sm text-muted">
          No notes yet. Be the first to post.
        </p>
      )}
    </div>
  );
}

function SortTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
        active
          ? "bg-surface-2 text-foreground"
          : "text-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
