"use client";

import { useFeed } from "@/hooks/useFeed";
import { NoteCard } from "@/components/NoteCard";

export function Feed() {
  const { notes, loading } = useFeed({ limit: 50 });

  return (
    <div>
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
      {notes.map((note) => (
        <NoteCard key={note.id} note={note} />
      ))}
      {!loading && notes.length === 0 && (
        <p className="p-8 text-center text-sm text-muted">
          No notes yet. Be the first to post.
        </p>
      )}
    </div>
  );
}
