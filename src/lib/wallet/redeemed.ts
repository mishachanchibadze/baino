// Tracks which incoming nutzaps we've already redeemed.
//
// Getting this wrong loses money silently, in one of two directions:
//
//   Mark too early  — a transient mint/network failure blacklists the nutzap
//                     forever, so those sats are never claimed.
//   Mark too late   — the same nutzap is redeemed twice, wasting a mint
//                     round-trip and (worse) double-counting the balance.
//
// So there are three states, not two:
//   done      — redeemed successfully. Never attempt again.
//   in-flight — an attempt is running right now. Don't start a second one.
//   failed(n) — n attempts have failed. Retry until MAX_REDEEM_ATTEMPTS, then
//               give up so a permanently unredeemable nutzap (already spent,
//               or not actually locked to us) doesn't get retried forever.
//
// Only `done` and `failed` persist; in-flight is per-session by design, so a
// crash mid-attempt leaves the nutzap retryable next time.

export const MAX_REDEEM_ATTEMPTS = 5;

// Storage is injected so this is testable without a browser.
export interface RedeemStorage {
  read(): string | null;
  write(value: string): void;
}

type Ledger = {
  done: string[];
  failed: Record<string, number>;
};

const EMPTY: Ledger = { done: [], failed: {} };

export function localStorageRedeemStore(key: string): RedeemStorage {
  return {
    read: () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    write: (value) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Private mode / quota. In-memory state stays correct for the session.
      }
    },
  };
}

export class RedeemLedger {
  private done: Set<string>;
  private failures: Map<string, number>;
  private inFlight = new Set<string>();

  constructor(private storage: RedeemStorage) {
    const parsed = this.load();
    this.done = new Set(parsed.done);
    this.failures = new Map(Object.entries(parsed.failed));
  }

  private load(): Ledger {
    const raw = this.storage.read();
    if (!raw) return EMPTY;
    try {
      const parsed = JSON.parse(raw) as Partial<Ledger>;
      return {
        // Tolerate the older format, which was a bare array of redeemed ids.
        done: Array.isArray(parsed) ? (parsed as string[]) : parsed.done ?? [],
        failed: parsed.failed ?? {},
      };
    } catch {
      return EMPTY;
    }
  }

  private persist() {
    this.storage.write(
      JSON.stringify({
        done: [...this.done],
        failed: Object.fromEntries(this.failures),
      }),
    );
  }

  // Whether this nutzap is worth trying: not already redeemed, not currently
  // being redeemed, and not past its retry budget.
  shouldAttempt(id: string): boolean {
    if (this.done.has(id)) return false;
    if (this.inFlight.has(id)) return false;
    return (this.failures.get(id) ?? 0) < MAX_REDEEM_ATTEMPTS;
  }

  // Claim the right to redeem this nutzap. Returns false if someone else
  // already holds it — call this instead of shouldAttempt when starting work,
  // so two subscription events for the same nutzap can't both proceed.
  begin(id: string): boolean {
    if (!this.shouldAttempt(id)) return false;
    this.inFlight.add(id);
    return true;
  }

  // The sats are ours. Never attempt again.
  succeeded(id: string) {
    this.inFlight.delete(id);
    this.done.add(id);
    this.failures.delete(id);
    this.persist();
  }

  // The attempt failed. Stays retryable until the budget runs out — a mint
  // outage must not cost the user their sats.
  failed(id: string) {
    this.inFlight.delete(id);
    this.failures.set(id, (this.failures.get(id) ?? 0) + 1);
    this.persist();
  }

  // Attempts recorded so far. Exposed for tests and debugging.
  attempts(id: string): number {
    return this.failures.get(id) ?? 0;
  }

  isDone(id: string): boolean {
    return this.done.has(id);
  }
}
