"use client";

import { useState } from "react";
import { useNostr } from "@/components/NostrProvider";
import { useProfile } from "@/hooks/useProfile";
import { Avatar } from "@/components/Avatar";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { shortName } from "@/lib/nostr/notes";

export function AuthControls() {
  const { user, ready, logout } = useNostr();
  const [showLogin, setShowLogin] = useState(false);
  const profile = useProfile(user?.pubkey);

  if (!ready) {
    return <div className="h-9 w-24 animate-pulse rounded-lg bg-surface-2" />;
  }

  if (!user) {
    return (
      <>
        <button
          onClick={() => setShowLogin(true)}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-strong"
        >
          Sign in
        </button>
        {showLogin && <LoginDialog onClose={() => setShowLogin(false)} />}
      </>
    );
  }

  const name = profile?.displayName || profile?.name || shortName(user, user.pubkey);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <Avatar pubkey={user.pubkey} size={32} />
        <span className="hidden max-w-[140px] truncate text-sm font-medium sm:block">
          {name}
        </span>
      </div>
      <button
        onClick={logout}
        className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:border-accent hover:text-foreground"
      >
        Sign out
      </button>
    </div>
  );
}
