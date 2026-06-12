"use client";

import { useState } from "react";
import { useNostr } from "@/components/NostrProvider";
import { Avatar } from "@/components/Avatar";
import { publishNote } from "@/lib/nostr/notes";

export function Composer() {
  const { user } = useNostr();
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function post() {
    if (!text.trim()) return;
    setPosting(true);
    setError(null);
    try {
      await publishNote(text);
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to publish.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="border-b border-border bg-surface/40 p-4">
      <div className="flex gap-3">
        <Avatar pubkey={user.pubkey} size={40} />
        <div className="flex-1">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's worth sharing?"
            rows={3}
            className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          {error && <p className="mb-2 text-sm text-red-400">{error}</p>}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">{text.length}</span>
            <button
              onClick={post}
              disabled={posting || !text.trim()}
              className="rounded-full bg-accent px-5 py-1.5 text-sm font-semibold text-black transition hover:bg-accent-strong disabled:opacity-40"
            >
              {posting ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
