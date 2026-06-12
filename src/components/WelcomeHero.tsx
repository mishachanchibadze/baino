"use client";

import { Zap, Sparkles, KeyRound } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { APP_TAGLINE } from "@/lib/config";

const FEATURES = [
  { icon: Zap, label: "Lightning zaps" },
  { icon: Sparkles, label: "Gemini-assisted" },
  { icon: KeyRound, label: "You own your keys" },
];

export function WelcomeHero() {
  const { user, ready } = useNostr();
  if (!ready || user) return null;

  return (
    <section className="border-b border-border px-6 py-12 text-center">
      <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[28px]">
        Create with AI. Curate what&apos;s good.
        <br />
        <span className="text-accent">Let the economy flow.</span>
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
        {APP_TAGLINE}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted">
        {FEATURES.map(({ icon: Icon, label }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5" strokeWidth={2} />
            {label}
          </span>
        ))}
      </div>
    </section>
  );
}
