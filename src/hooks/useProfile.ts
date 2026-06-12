"use client";

import { useEffect, useState } from "react";
import type { NDKUserProfile } from "@nostr-dev-kit/ndk";
import { getNdk } from "@/lib/nostr/ndk";

// Simple in-memory cache so we don't refetch the same profile repeatedly.
const cache = new Map<string, NDKUserProfile>();

export function useProfile(pubkey: string | undefined) {
  const [profile, setProfile] = useState<NDKUserProfile | null>(
    pubkey ? cache.get(pubkey) ?? null : null,
  );

  useEffect(() => {
    if (!pubkey) return;
    const cached = cache.get(pubkey);
    if (cached) {
      setProfile(cached);
      return;
    }
    let cancelled = false;
    const user = getNdk().getUser({ pubkey });
    user
      .fetchProfile()
      .then((p) => {
        if (cancelled || !p) return;
        cache.set(pubkey, p);
        setProfile(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pubkey]);

  return profile;
}
