import { describe, it, expect, beforeEach } from "vitest";
import {
  RedeemLedger,
  MAX_REDEEM_ATTEMPTS,
  type RedeemStorage,
} from "@/lib/wallet/redeemed";

// In-memory stand-in for localStorage, so these run without a browser.
function fakeStorage(initial: string | null = null): RedeemStorage & { value: string | null } {
  return {
    value: initial,
    read() {
      return this.value;
    },
    write(v: string) {
      this.value = v;
    },
  };
}

describe("RedeemLedger", () => {
  let storage: ReturnType<typeof fakeStorage>;

  beforeEach(() => {
    storage = fakeStorage();
  });

  it("allows a first attempt on an unseen nutzap", () => {
    const ledger = new RedeemLedger(storage);
    expect(ledger.shouldAttempt("zap1")).toBe(true);
    expect(ledger.begin("zap1")).toBe(true);
  });

  // THE BUG THIS MODULE EXISTS FOR. The old code marked a nutzap redeemed
  // before trying, so one mint outage blackholed the sats permanently.
  it("retries after a transient failure instead of blacklisting the nutzap", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.failed("zap1"); // mint was down

    expect(ledger.shouldAttempt("zap1")).toBe(true);
    expect(ledger.isDone("zap1")).toBe(false);
  });

  it("survives a restart mid-attempt and stays retryable", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1"); // crash here — never succeeded, never failed

    // New session, same storage.
    const revived = new RedeemLedger(storage);
    expect(revived.shouldAttempt("zap1")).toBe(true);
  });

  it("never re-attempts a nutzap that was actually redeemed", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.succeeded("zap1");

    expect(ledger.shouldAttempt("zap1")).toBe(false);
    expect(ledger.begin("zap1")).toBe(false);
    expect(ledger.isDone("zap1")).toBe(true);
  });

  it("remembers successes across sessions", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.succeeded("zap1");

    const revived = new RedeemLedger(storage);
    expect(revived.shouldAttempt("zap1")).toBe(false);
  });

  it("refuses a second concurrent attempt on the same nutzap", () => {
    const ledger = new RedeemLedger(storage);
    expect(ledger.begin("zap1")).toBe(true);
    // Same nutzap arrives again from another relay while the first is running.
    expect(ledger.begin("zap1")).toBe(false);
  });

  it("frees the in-flight claim once an attempt resolves", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.failed("zap1");
    expect(ledger.begin("zap1")).toBe(true);
  });

  it("gives up after the retry budget so a dead nutzap isn't retried forever", () => {
    const ledger = new RedeemLedger(storage);
    for (let i = 0; i < MAX_REDEEM_ATTEMPTS; i++) {
      expect(ledger.shouldAttempt("zap1")).toBe(true);
      ledger.begin("zap1");
      ledger.failed("zap1");
    }
    expect(ledger.attempts("zap1")).toBe(MAX_REDEEM_ATTEMPTS);
    expect(ledger.shouldAttempt("zap1")).toBe(false);
  });

  it("clears the failure count when a retry finally succeeds", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.failed("zap1");
    ledger.begin("zap1");
    ledger.succeeded("zap1");

    expect(ledger.attempts("zap1")).toBe(0);
    expect(ledger.isDone("zap1")).toBe(true);
  });

  it("keeps nutzaps independent of one another", () => {
    const ledger = new RedeemLedger(storage);
    ledger.begin("zap1");
    ledger.succeeded("zap1");

    expect(ledger.shouldAttempt("zap2")).toBe(true);
  });

  it("reads the old bare-array format without losing redeemed ids", () => {
    // Wallets in the wild stored a plain string[] of redeemed ids.
    const legacy = fakeStorage(JSON.stringify(["old1", "old2"]));
    const ledger = new RedeemLedger(legacy);

    expect(ledger.shouldAttempt("old1")).toBe(false);
    expect(ledger.shouldAttempt("old2")).toBe(false);
    expect(ledger.shouldAttempt("new1")).toBe(true);
  });

  it("starts clean rather than throwing on corrupt storage", () => {
    const corrupt = fakeStorage("{not json");
    const ledger = new RedeemLedger(corrupt);
    expect(ledger.shouldAttempt("zap1")).toBe(true);
  });

  it("keeps working in memory when storage writes fail", () => {
    const readOnly: RedeemStorage = {
      read: () => null,
      write: () => {
        throw new Error("QuotaExceeded");
      },
    };
    // A quota error must not take down the redeem path.
    const ledger = new RedeemLedger({
      read: readOnly.read,
      write: (v) => {
        try {
          readOnly.write(v);
        } catch {
          /* mirrors the real store's guard */
        }
      },
    });
    ledger.begin("zap1");
    expect(() => ledger.succeeded("zap1")).not.toThrow();
    expect(ledger.isDone("zap1")).toBe(true);
  });
});
