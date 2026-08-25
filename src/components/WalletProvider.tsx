"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { NDKEvent } from "@nostr-dev-kit/ndk";
import { NDKNutzap } from "@nostr-dev-kit/ndk";
import { useNostr } from "@/components/NostrProvider";
import { getNdk } from "@/lib/nostr/ndk";
import { DEFAULT_MINT_URL, TASTE_TREASURY_PUBKEY } from "@/lib/config";
import { balanceOf, type WalletState } from "@/lib/wallet/types";
import { loadWalletState, saveWalletState } from "@/lib/wallet/store";
import { generateP2pkPrivkey, nostrPubkeyOf } from "@/lib/wallet/keys";
import { RedeemLedger, localStorageRedeemStore } from "@/lib/wallet/redeemed";
import { executeSpend } from "@/lib/wallet/spend";
import {
  createDeposit,
  claimDeposit,
  incomingNutzapFilter,
  prepareNutzap,
  publishNutzap,
  publishNutzapInfo,
  redeemNutzap,
} from "@/lib/wallet/operations";

type WalletStatus = "idle" | "loading" | "ready" | "error";

type WalletContextValue = {
  status: WalletStatus;
  balance: number;
  mint: string | null;
  error: string | null;
  // Deposit: returns the invoice via onInvoice, resolves once minted.
  deposit: (amount: number, onInvoice?: (invoice: string) => void) => Promise<void>;
  zap: (params: {
    targetEvent: NDKEvent;
    recipientPubkey: string;
    amount: number;
    comment?: string;
  }) => Promise<void>;
  // Spend sats into the sink (boost, gen). Locks to the treasury pubkey and,
  // if a target event is given, publishes a nutzap referencing it.
  spend: (params: {
    amount: number;
    memo?: string;
    targetEvent?: NDKEvent;
  }) => Promise<void>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

const REDEEMED_KEY = "taste:redeemed-nutzaps";

export function WalletProvider({ children }: { children: ReactNode }) {
  const { user, ready: nostrReady } = useNostr();
  const [status, setStatus] = useState<WalletStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [mint, setMint] = useState<string | null>(null);

  // Authoritative in-memory wallet state (the working copy; Nostr is the backup).
  const stateRef = useRef<WalletState | null>(null);
  // Serialize every money mutation so proofs can't be corrupted by races.
  const lock = useRef<Promise<unknown>>(Promise.resolve());

  function serialize<T>(fn: () => Promise<T>): Promise<T> {
    const run = lock.current.then(fn, fn);
    lock.current = run.catch(() => {});
    return run;
  }

  function commit(next: WalletState) {
    stateRef.current = next;
    setBalance(balanceOf(next));
  }

  // Load or create the wallet when the user signs in.
  useEffect(() => {
    if (!nostrReady) return;
    if (!user) {
      stateRef.current = null;
      setStatus("idle");
      setBalance(0);
      setMint(null);
      return;
    }

    let cancelled = false;
    setStatus("loading");
    setError(null);

    (async () => {
      try {
        let state = await loadWalletState();
        if (!state) {
          // First time: mint a P2PK key, pick the default mint, persist, and
          // announce how others can nutzap us.
          const p2pkPrivkey = generateP2pkPrivkey();
          state = { p2pkPrivkey, mint: DEFAULT_MINT_URL, proofs: [] };
          await saveWalletState(state);
          await publishNutzapInfo({
            mintUrl: state.mint,
            p2pkNostrPubkey: nostrPubkeyOf(p2pkPrivkey),
          }).catch(() => {});
        }
        if (cancelled) return;
        commit(state);
        setMint(state.mint);
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Wallet failed to load.");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, nostrReady]);

  // Auto-redeem incoming nutzaps.
  useEffect(() => {
    if (status !== "ready" || !user) return;
    const ndk = getNdk();
    const sub = ndk.subscribe(incomingNutzapFilter(user), { closeOnEose: false });

    // Marks a nutzap redeemed only once the sats are actually ours, so a mint
    // outage leaves it retryable instead of blackholing it. See redeemed.ts.
    const ledger = new RedeemLedger(localStorageRedeemStore(REDEEMED_KEY));

    sub.on("event", (event) => {
      const nutzap = NDKNutzap.from(event);
      if (!nutzap) return;
      // Claims the nutzap; false if it's done, in flight, or out of retries.
      if (!ledger.begin(event.id)) return;

      serialize(async () => {
        const cur = stateRef.current;
        if (!cur) {
          ledger.failed(event.id); // wallet gone; try again next session
          return;
        }
        try {
          const received = await redeemNutzap(nutzap, cur.p2pkPrivkey);
          if (!received.length) {
            ledger.failed(event.id);
            return;
          }
          const next = { ...cur, proofs: [...cur.proofs, ...received] };
          commit(next); // record redeemed proofs in-memory before persisting
          ledger.succeeded(event.id); // only now is it safe to never retry
          await saveWalletState(next);
        } catch {
          // Mint down, already spent, or not locked to us — all retryable
          // until the attempt budget runs out.
          ledger.failed(event.id);
        }
      });
    });

    return () => sub.stop();
  }, [status, user]);

  const deposit = useCallback(
    (amount: number, onInvoice?: (invoice: string) => void) =>
      serialize(async () => {
        const cur = stateRef.current;
        if (!cur) throw new Error("Wallet not ready.");
        const { quoteId, invoice } = await createDeposit(cur.mint, amount);
        onInvoice?.(invoice);
        const newProofs = await claimDeposit(cur.mint, amount, quoteId);
        const next = { ...stateRef.current!, proofs: [...stateRef.current!.proofs, ...newProofs] };
        commit(next); // record minted proofs in-memory before persisting
        await saveWalletState(next);
      }),
    [],
  );

  const zap = useCallback(
    (params: {
      targetEvent: NDKEvent;
      recipientPubkey: string;
      amount: number;
      comment?: string;
    }) =>
      serialize(async () => {
        const cur = stateRef.current;
        if (!cur) throw new Error("Wallet not ready.");
        if (balanceOf(cur) < params.amount) throw new Error("Not enough sats.");
        // Ordering (deduct before deliver) lives in executeSpend, where it is
        // unit-tested without a mint or a relay. See spend.ts.
        await executeSpend({
          prepare: () =>
            prepareNutzap({
              mintUrl: cur.mint,
              proofs: cur.proofs,
              amount: params.amount,
              recipientPubkey: params.recipientPubkey,
            }),
          commit: (remaining) => commit({ ...cur, proofs: remaining }),
          persist: (remaining) => saveWalletState({ ...cur, proofs: remaining }),
          publish: (locked) =>
            publishNutzap({
              mintUrl: cur.mint,
              lockedProofs: locked,
              recipientPubkey: params.recipientPubkey,
              targetEvent: params.targetEvent,
              comment: params.comment,
            }),
        });
      }),
    [],
  );

  // The sink behind boost and gen. Same money-safety ordering as zap: lock the
  // proofs to the treasury, record the deduction (memory then disk) BEFORE any
  // publish, so a failure can never leave the wallet claiming spent proofs.
  const spend = useCallback(
    (params: { amount: number; memo?: string; targetEvent?: NDKEvent }) =>
      serialize(async () => {
        const cur = stateRef.current;
        if (!cur) throw new Error("Wallet not ready.");
        if (balanceOf(cur) < params.amount) throw new Error("Not enough sats.");
        const targetEvent = params.targetEvent;
        await executeSpend({
          prepare: () =>
            prepareNutzap({
              mintUrl: cur.mint,
              proofs: cur.proofs,
              amount: params.amount,
              recipientPubkey: TASTE_TREASURY_PUBKEY,
            }),
          commit: (remaining) => commit({ ...cur, proofs: remaining }),
          persist: (remaining) => saveWalletState({ ...cur, proofs: remaining }),
          // A nutzap needs a target event. Boost has one (the post); gen doesn't
          // — there the sats simply leave the wallet, locked to the treasury.
          publish: targetEvent
            ? (locked) =>
                publishNutzap({
                  mintUrl: cur.mint,
                  lockedProofs: locked,
                  recipientPubkey: TASTE_TREASURY_PUBKEY,
                  targetEvent,
                  comment: params.memo,
                })
            : undefined,
        });
      }),
    [],
  );

  const value = useMemo<WalletContextValue>(
    () => ({ status, balance, mint, error, deposit, zap, spend }),
    [status, balance, mint, error, deposit, zap, spend],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within <WalletProvider>");
  return ctx;
}
