"use client";

import { useState } from "react";
import { Rocket } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";
import { useTaste } from "@/components/TasteProvider";
import { formatSats } from "@/lib/format";
import { BOOST_PRESETS } from "@/lib/config";
import type { FeedNote } from "@/lib/nostr/notes";

// "Boost" = pay sats to weight YOUR OWN post higher in Top Taste. Only shown to
// the author (the inverse of Zap, which is hidden on your own notes).
export function BoostButton({ note }: { note: FeedNote }) {
  const { user } = useNostr();
  const { status, balance } = useWallet();
  const { infoFor, boost } = useTaste();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only the author can boost their own post.
  if (!user || user.pubkey !== note.pubkey) return null;

  const boosted = infoFor(note.id)?.boostSats ?? 0;
  const disabled = status !== "ready";

  async function send(amount: number) {
    setBusy(true);
    setError(null);
    try {
      await boost({ id: note.id, pubkey: note.pubkey }, amount);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Boost failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || busy}
        title={disabled ? "Wallet loading…" : "Boost — pay to rank higher"}
        className="group flex items-center gap-1.5 text-xs text-muted transition hover:text-accent disabled:opacity-40"
      >
        <Rocket className="h-4 w-4" strokeWidth={2} />
        {boosted > 0 ? (
          <span className="text-accent">{formatSats(boosted)}</span>
        ) : (
          <span className="opacity-0 transition group-hover:opacity-100">Boost</span>
        )}
      </button>

      {open && (
        <div className="absolute bottom-6 left-0 z-20 w-48 rounded-xl border border-border bg-surface p-2 shadow-xl">
          <div className="mb-1 px-1 text-[11px] text-muted">
            Boost into Top Taste · {formatSats(balance)} sat
          </div>
          <div className="flex gap-1">
            {BOOST_PRESETS.map((amt) => (
              <button
                key={amt}
                onClick={() => send(amt)}
                disabled={busy || balance < amt}
                className="flex-1 rounded-lg bg-surface-2 px-2 py-1.5 text-xs font-medium hover:bg-accent hover:text-black disabled:opacity-40"
              >
                {amt}
              </button>
            ))}
          </div>
          {error && <p className="mt-1 px-1 text-[11px] text-red-400">{error}</p>}
          {busy && <p className="mt-1 px-1 text-[11px] text-muted">Boosting…</p>}
        </div>
      )}
    </div>
  );
}
