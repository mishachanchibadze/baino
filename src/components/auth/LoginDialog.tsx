"use client";

import { useState } from "react";
import { useNostr } from "@/components/NostrProvider";

export function LoginDialog({ onClose }: { onClose: () => void }) {
  const { loginWithNip07, loginWithNsec, createAccount } = useNostr();
  const [nsec, setNsec] = useState("");
  const [newNsec, setNewNsec] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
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
        <h2 className="text-xl font-semibold">Join Taste</h2>
        <p className="mt-1 text-sm text-muted">
          Your identity is a Nostr keypair — yours to keep, no email required.
        </p>

        {newNsec ? (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-accent-strong">
              Your account is ready. Save this secret key somewhere safe — it&apos;s
              the only way back in.
            </p>
            <code className="block break-all rounded-lg border border-border bg-surface-2 p-3 text-xs">
              {newNsec}
            </code>
            <button
              onClick={() => navigator.clipboard?.writeText(newNsec)}
              className="text-xs text-muted underline hover:text-foreground"
            >
              Copy to clipboard
            </button>
            <button
              onClick={onClose}
              className="mt-2 w-full rounded-lg bg-accent px-4 py-2 font-medium text-black hover:bg-accent-strong"
            >
              I&apos;ve saved it — enter Taste
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <button
              disabled={busy}
              onClick={() => run(() => loginWithNip07().then(onClose))}
              className="w-full rounded-lg border border-border bg-surface-2 px-4 py-2.5 text-sm font-medium hover:border-violet disabled:opacity-50"
            >
              Connect browser extension <span className="text-muted">(NIP-07)</span>
            </button>

            <div className="space-y-2">
              <input
                value={nsec}
                onChange={(e) => setNsec(e.target.value)}
                placeholder="Paste your nsec…"
                type="password"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
              />
              <button
                disabled={busy || !nsec.trim()}
                onClick={() => run(() => loginWithNsec(nsec).then(onClose))}
                className="w-full rounded-lg border border-border px-4 py-2 text-sm hover:border-accent disabled:opacity-40"
              >
                Sign in with key
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-border" /> or{" "}
              <span className="h-px flex-1 bg-border" />
            </div>

            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { nsec: created } = await createAccount();
                  setNewNsec(created);
                })
              }
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-strong disabled:opacity-50"
            >
              Create a new identity
            </button>

            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
