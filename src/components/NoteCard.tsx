"use client";

import { useProfile } from "@/hooks/useProfile";
import { Avatar } from "@/components/Avatar";
import { ZapButton } from "@/components/ZapButton";
import { RecommendButton } from "@/components/RecommendButton";
import { TipCuratorButton } from "@/components/TipCuratorButton";
import { timeAgo } from "@/lib/format";
import type { FeedNote } from "@/lib/nostr/notes";

export function NoteCard({ note }: { note: FeedNote }) {
  const profile = useProfile(note.pubkey);
  const name =
    profile?.displayName ||
    profile?.name ||
    `${note.pubkey.slice(0, 8)}…${note.pubkey.slice(-4)}`;

  return (
    <article className="group border-b border-border px-4 py-4 transition-colors hover:bg-surface/30">
      <div className="flex gap-3">
        <Avatar pubkey={note.pubkey} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm">
            <span className="truncate font-semibold">{name}</span>
            <span className="text-muted">· {timeAgo(note.createdAt)}</span>
            {note.aiAssisted && (
              <span className="rounded-full border border-violet/40 px-2 py-0.5 text-[10px] text-violet">
                ✨ AI
              </span>
            )}
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
            {note.content}
          </p>
          <div className="mt-2 flex items-center gap-5">
            <ZapButton note={note} />
            <RecommendButton note={note} />
            <TipCuratorButton note={note} />
          </div>
        </div>
      </div>
    </article>
  );
}
