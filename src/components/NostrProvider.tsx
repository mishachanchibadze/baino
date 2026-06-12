"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { NDKSigner, NDKUser } from "@nostr-dev-kit/ndk";
import { connectNdk, getNdk } from "@/lib/nostr/ndk";
import {
  clearAccount,
  generateAccount,
  restoreSigner,
  saveLocalAccount,
  saveNip07Account,
  signerFromNip07,
  signerFromNsec,
} from "@/lib/nostr/identity";

type NostrContextValue = {
  user: NDKUser | null;
  ready: boolean; // relays connected + restore attempted
  loginWithNip07: () => Promise<void>;
  loginWithNsec: (nsec: string) => Promise<void>;
  createAccount: () => Promise<{ nsec: string }>;
  logout: () => void;
};

const NostrContext = createContext<NostrContextValue | null>(null);

export function NostrProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<NDKUser | null>(null);
  const [ready, setReady] = useState(false);

  const applySigner = useCallback(async (signer: NDKSigner) => {
    const ndk = getNdk();
    ndk.signer = signer;
    const u = await signer.user();
    // Kick off a profile fetch in the background; don't block login on it.
    u.fetchProfile().catch(() => {});
    setUser(u);
    return u;
  }, []);

  // On mount: connect relays and restore any saved session.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await connectNdk().catch(() => {});
      const signer = await restoreSigner().catch(() => null);
      if (signer && !cancelled) {
        await applySigner(signer).catch(() => {});
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [applySigner]);

  const loginWithNip07 = useCallback(async () => {
    const signer = await signerFromNip07();
    await applySigner(signer);
    saveNip07Account();
  }, [applySigner]);

  const loginWithNsec = useCallback(
    async (nsec: string) => {
      const signer = signerFromNsec(nsec);
      await applySigner(signer);
      saveLocalAccount(nsec);
    },
    [applySigner],
  );

  const createAccount = useCallback(async () => {
    const { signer, nsec } = generateAccount();
    await applySigner(signer);
    saveLocalAccount(nsec);
    return { nsec };
  }, [applySigner]);

  const logout = useCallback(() => {
    const ndk = getNdk();
    ndk.signer = undefined;
    clearAccount();
    setUser(null);
  }, []);

  const value = useMemo<NostrContextValue>(
    () => ({ user, ready, loginWithNip07, loginWithNsec, createAccount, logout }),
    [user, ready, loginWithNip07, loginWithNsec, createAccount, logout],
  );

  return <NostrContext.Provider value={value}>{children}</NostrContext.Provider>;
}

export function useNostr() {
  const ctx = useContext(NostrContext);
  if (!ctx) throw new Error("useNostr must be used within <NostrProvider>");
  return ctx;
}
