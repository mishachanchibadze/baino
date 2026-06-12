"use client";

import { useState } from "react";
import { Zap, Wallet, X, Check } from "lucide-react";
import { useWallet } from "@/components/WalletProvider";
import { formatSats } from "@/lib/format";

export function WalletButton() {
  const { status, balance, mint } = useWallet();
  const [open, setOpen] = useState(false);

  if (status === "idle") return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium hover:border-accent"
        title="Your ecash wallet"
      >
        <Zap className="h-4 w-4 text-accent" strokeWidth={2} />
        {status === "loading" ? (
          <span className="text-muted">…</span>
        ) : (
          <span>{formatSats(balance)}</span>
        )}
      </button>
      {open && <WalletDrawer onClose={() => setOpen(false)} mint={mint} />}
    </>
  );
}

function WalletDrawer({ onClose, mint }: { onClose: () => void; mint: string | null }) {
  const { balance, deposit } = useWallet();
  const [amount, setAmount] = useState(100);
  const [invoice, setInvoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // testnut and any local FakeWallet mint are fake sats — label them as such.
  const isTestnut = /testnut|127\.0\.0\.1|localhost/.test(mint ?? "");

  async function addSats() {
    setBusy(true);
    setError(null);
    setDone(false);
    setInvoice(null);
    try {
      await deposit(amount, (inv) => setInvoice(inv));
      setDone(true);
      setInvoice(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Deposit failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-xl font-semibold">
            <Wallet className="h-5 w-5 text-accent" strokeWidth={2} /> Wallet
          </h2>
          <button
            onClick={onClose}
            className="text-muted transition hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-border bg-surface-2 p-4 text-center">
          <div className="text-3xl font-semibold">{formatSats(balance)}</div>
          <div className="text-xs text-muted">sats</div>
        </div>

        {isTestnut && (
          <p className="mt-3 rounded-lg border border-violet/30 bg-violet/5 px-3 py-2 text-[11px] text-violet">
            Test mint — these are <strong>fake</strong> sats for development. No real
            money is involved.
          </p>
        )}

        <div className="mt-4">
          <label className="text-xs text-muted">Add sats</label>
          <div className="mt-1 flex gap-2">
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
              className="w-28 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              onClick={addSats}
              disabled={busy || amount < 1}
              className="flex-1 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-40"
            >
              {busy ? "Minting…" : isTestnut ? "Add test sats" : "Create invoice"}
            </button>
          </div>
        </div>

        {invoice && (
          <div className="mt-3">
            <p className="text-xs text-muted">
              {isTestnut ? "Invoice (auto-paid by test mint)…" : "Pay this invoice:"}
            </p>
            <code className="mt-1 block max-h-20 overflow-auto break-all rounded-lg border border-border bg-surface-2 p-2 text-[10px]">
              {invoice}
            </code>
          </div>
        )}

        {done && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-accent-strong">
            <Check className="h-4 w-4" strokeWidth={2.5} /> Added to your balance.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        <p className="mt-4 break-all text-[10px] text-muted">mint: {mint}</p>
      </div>
    </div>
  );
}
