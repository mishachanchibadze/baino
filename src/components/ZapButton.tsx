"use client";

import { useState } from "react";
import { Zap } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";
import { formatSats } from "@/lib/format";
import type { FeedNote } from "@/lib/nostr/notes";

const PRESETS = [21, 100, 500];

export function ZapButton({ note }: { note: FeedNote }) {
  const { user } = useNostr();
  const { status, balance, zap } = useWallet();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [zapped, setZapped] = useState(0); // optimistic local total
  const [error, setError] = useState<string | null>(null);

  // Can't zap yourself; need a ready wallet.
  const isSelf = user?.pubkey === note.pubkey;
  if (!user || isSelf) return null;

  async function send(amount: number) {
    setBusy(true);
    setError(null);
    try {
      await zap({
        targetEvent: note.event,
        recipientPubkey: note.pubkey,
        amount,
      });
      setZapped((z) => z + amount);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Zap failed.");
    } finally {
      setBusy(false);
    }
  }

  const disabled = status !== "ready";

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || busy}
        title={disabled ? "Wallet loading…" : "Zap sats"}
        className="group flex items-center gap-1.5 text-xs text-muted transition hover:text-accent disabled:opacity-40"
      >
        <Zap className="h-4 w-4" strokeWidth={2} />
        {zapped > 0 ? (
          <span className="text-accent">{formatSats(zapped)}</span>
        ) : (
          <span className="opacity-0 transition group-hover:opacity-100">Zap</span>
        )}
      </button>

      {open && (
        <div className="absolute bottom-6 left-0 z-20 w-44 rounded-xl border border-border bg-surface p-2 shadow-xl">
          <div className="mb-1 px-1 text-[11px] text-muted">
            Balance: {formatSats(balance)} sat
          </div>
          <div className="flex gap-1">
            {PRESETS.map((amt) => (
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
          {busy && <p className="mt-1 px-1 text-[11px] text-muted">Zapping…</p>}
        </div>
      )}
    </div>
  );
}
