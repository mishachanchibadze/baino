"use client";

import { useNostr } from "@/components/NostrProvider";
import { APP_TAGLINE } from "@/lib/config";

export function WelcomeHero() {
  const { user, ready } = useNostr();
  if (!ready || user) return null;

  return (
    <section className="border-b border-border px-6 py-10 text-center">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Create with AI. Curate what&apos;s good.
        <br />
        <span className="text-accent">Let the economy flow.</span>
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">{APP_TAGLINE}</p>
      <div className="mt-5 flex justify-center gap-6 text-xs text-muted">
        <span>⚡ Lightning zaps</span>
        <span>✨ Gemini-assisted</span>
        <span>🔑 You own your keys</span>
      </div>
    </section>
  );
}
