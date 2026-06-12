"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Check } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { useFeed } from "@/hooks/useFeed";
import { useNostr } from "@/components/NostrProvider";
import { Avatar } from "@/components/Avatar";
import { NoteCard } from "@/components/NoteCard";
import { npubOf } from "@/lib/nostr/nip19";

export function ProfileView({ pubkey }: { pubkey: string }) {
  const profile = useProfile(pubkey);
  const { user } = useNostr();
  const { notes, loading } = useFeed({ authors: [pubkey] });
  const [copied, setCopied] = useState(false);

  const npub = npubOf(pubkey);
  const name =
    profile?.displayName ||
    profile?.name ||
    `${pubkey.slice(0, 8)}…${pubkey.slice(-4)}`;
  const banner = profile?.banner;
  const about = profile?.about;
  const isMe = user?.pubkey === pubkey;

  function copyNpub() {
    navigator.clipboard?.writeText(npub).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div>
      {/* Sticky back bar */}
      <div className="sticky top-16 z-20 flex items-center gap-3 border-b border-border bg-background/70 px-4 py-2 backdrop-blur-md">
        <Link
          href="/"
          className="text-muted transition hover:text-foreground"
          aria-label="Back to feed"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2} />
        </Link>
        <span className="truncate text-sm font-semibold">{name}</span>
      </div>

      {/* Banner */}
      <div className="h-32 w-full bg-surface-2">
        {banner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner} alt="" className="h-full w-full object-cover" />
        )}
      </div>

      {/* Identity */}
      <div className="border-b border-border px-4 pb-4">
        <div className="-mt-10 mb-3 flex items-end justify-between">
          <div className="rounded-full ring-4 ring-background">
            <Avatar pubkey={pubkey} size={80} />
          </div>
          {isMe && (
            <span className="mb-1 rounded-full border border-border px-3 py-1 text-xs text-muted">
              This is you
            </span>
          )}
        </div>
        <h1 className="text-xl font-semibold tracking-tight">{name}</h1>
        <button
          onClick={copyNpub}
          className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted transition hover:text-foreground"
          title="Copy npub"
        >
          <span className="font-mono">
            {npub.slice(0, 14)}…{npub.slice(-6)}
          </span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.5} />
          ) : (
            <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          )}
        </button>
        {about && (
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
            {about}
          </p>
        )}
      </div>

      {/* Their posts */}
      <div className="border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted">
        Posts
      </div>
      {loading && notes.length === 0 && (
        <p className="p-8 text-center text-sm text-muted">Loading posts…</p>
      )}
      {notes.map((note) => (
        <NoteCard key={note.feedKey} note={note} />
      ))}
      {!loading && notes.length === 0 && (
        <p className="p-8 text-center text-sm text-muted">
          No posts on Taste yet.
        </p>
      )}
    </div>
  );
}
