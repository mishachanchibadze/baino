"use client";

import { Sparkles } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { Avatar } from "@/components/Avatar";
import { ZapButton } from "@/components/ZapButton";
import { BoostButton } from "@/components/BoostButton";
import { RecommendButton } from "@/components/RecommendButton";
import { TipCuratorButton } from "@/components/TipCuratorButton";
import { timeAgo } from "@/lib/format";
import type { FeedNote } from "@/lib/nostr/notes";

// Pull image URLs out of note content (Nostr's inline-media convention).
const IMAGE_RE = /(https?:\/\/\S+\.(?:jpg|jpeg|png|gif|webp))(?:\?\S*)?/gi;

export function NoteCard({ note }: { note: FeedNote }) {
  const profile = useProfile(note.pubkey);
  const name =
    profile?.displayName ||
    profile?.name ||
    `${note.pubkey.slice(0, 8)}…${note.pubkey.slice(-4)}`;

  const images = note.content.match(IMAGE_RE) ?? [];
  const text = note.content.replace(IMAGE_RE, "").trim();

  return (
    <article className="group border-b border-border px-4 py-4 transition-colors hover:bg-surface/30">
      <div className="flex gap-3">
        <Avatar pubkey={note.pubkey} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm">
            <span className="truncate font-semibold">{name}</span>
            <span className="text-muted">· {timeAgo(note.createdAt)}</span>
            {note.aiAssisted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet/30 px-2 py-0.5 text-[10px] font-medium text-violet">
                <Sparkles className="h-2.5 w-2.5" strokeWidth={2.5} /> AI
              </span>
            )}
          </div>
          {text && (
            <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
              {text}
            </p>
          )}
          {images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt="Attached artwork"
              className="mt-2 max-h-96 w-auto rounded-xl border border-border"
            />
          ))}
          <div className="mt-2 flex items-center gap-5">
            <ZapButton note={note} />
            <BoostButton note={note} />
            <RecommendButton note={note} />
            <TipCuratorButton note={note} />
          </div>
        </div>
      </div>
    </article>
  );
}
