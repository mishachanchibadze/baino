import { describe, it, expect, vi } from "vitest";
import type { Proof } from "@cashu/cashu-ts";
import { executeSpend } from "@/lib/wallet/spend";
import { balanceOf } from "@/lib/wallet/types";

function proof(amount: number, id = String(amount)): Proof {
  return { id, amount, secret: `s${id}`, C: `c${id}` } as Proof;
}

// A spend that starts with 100 sat and sends 30, leaving 70.
function steps(overrides: Partial<Parameters<typeof executeSpend>[0]> = {}) {
  const committed: Proof[][] = [];
  const persisted: Proof[][] = [];
  const published: Proof[][] = [];
  const base = {
    prepare: vi.fn(async () => ({
      remainingProofs: [proof(70)],
      lockedProofs: [proof(30)],
    })),
    commit: vi.fn((p: Proof[]) => void committed.push(p)),
    persist: vi.fn(async (p: Proof[]) => void persisted.push(p)),
    publish: vi.fn(async (p: Proof[]) => void published.push(p)),
  };
  return { steps: { ...base, ...overrides }, base, committed, persisted, published };
}

describe("executeSpend", () => {
  it("deducts, saves, and delivers on the happy path", async () => {
    const { steps: s, committed, persisted, published } = steps();
    await executeSpend(s);

    expect(balanceOf({ proofs: committed[0] })).toBe(70);
    expect(balanceOf({ proofs: persisted[0] })).toBe(70);
    expect(balanceOf({ proofs: published[0] })).toBe(30);
  });

  // The invariant the whole module exists to protect.
  it("records the deduction BEFORE attempting delivery", async () => {
    const order: string[] = [];
    const { steps: s } = steps({
      commit: () => void order.push("commit"),
      persist: async () => void order.push("persist"),
      publish: async () => void order.push("publish"),
    });
    await executeSpend(s);

    expect(order).toEqual(["commit", "persist", "publish"]);
  });

  it("keeps the deduction when delivery fails, so spent proofs aren't reclaimed", async () => {
    const { steps: s, committed } = steps({
      publish: vi.fn(async () => {
        throw new Error("all relays timed out");
      }),
    });

    await expect(executeSpend(s)).rejects.toThrow("all relays timed out");
    // The sats left the wallet at the mint, so the balance must reflect that
    // even though the nutzap never landed.
    expect(balanceOf({ proofs: committed[0] })).toBe(70);
  });

  it("still delivers when saving to disk fails", async () => {
    const { steps: s, published } = steps({
      persist: vi.fn(async () => {
        throw new Error("QuotaExceeded");
      }),
    });

    // The proofs are already spent, so the recipient must still get them.
    await expect(executeSpend(s)).rejects.toThrow("QuotaExceeded");
    expect(balanceOf({ proofs: published[0] })).toBe(30);
  });

  it("reports the persist failure only after delivery has been attempted", async () => {
    const order: string[] = [];
    const { steps: s } = steps({
      persist: async () => {
        order.push("persist-fail");
        throw new Error("QuotaExceeded");
      },
      publish: async () => void order.push("publish"),
    });

    await expect(executeSpend(s)).rejects.toThrow("QuotaExceeded");
    expect(order).toEqual(["persist-fail", "publish"]);
  });

  it("touches nothing if the mint swap fails", async () => {
    const { steps: s, base } = steps({
      prepare: vi.fn(async () => {
        throw new Error("mint unreachable");
      }),
    });

    await expect(executeSpend(s)).rejects.toThrow("mint unreachable");
    // Nothing was spent, so nothing may be deducted.
    expect(base.commit).not.toHaveBeenCalled();
    expect(base.persist).not.toHaveBeenCalled();
    expect(base.publish).not.toHaveBeenCalled();
  });

  it("completes a gen spend, which has no recipient to publish to", async () => {
    const { steps: s, committed } = steps({ publish: undefined });
    await expect(executeSpend(s)).resolves.toBeUndefined();
    expect(balanceOf({ proofs: committed[0] })).toBe(70);
  });
});

describe("balanceOf", () => {
  it("sums proof amounts", () => {
    expect(balanceOf({ proofs: [proof(1), proof(2), proof(4)] })).toBe(7);
  });

  it("is zero for an empty wallet", () => {
    expect(balanceOf({ proofs: [] })).toBe(0);
  });
});
