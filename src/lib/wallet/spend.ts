import type { Proof } from "@cashu/cashu-ts";

// The ordering rule for every outgoing payment (zap, boost, gen).
//
// `prepare` swaps at the mint, which SPENDS the input proofs. From that moment
// the wallet's old proofs are worthless, and any later failure must not be able
// to leave the wallet still claiming them. So the deduction is recorded before
// anything that can fail, and delivery is attempted even if persistence didn't
// work — the sats have already left either way, so the recipient should get
// them regardless.
//
// Order:
//   1. prepare  — mint swap. Input proofs spent. Returns change + locked proofs.
//   2. commit   — synchronous in-memory deduction. Cannot fail.
//   3. persist  — write to disk. If it throws we keep going, then report.
//   4. publish  — hand the locked proofs to the recipient.
//
// Extracted from the React provider so the ordering can be tested without a
// mint, a relay, or a browser.

export type SpendSteps = {
  // Swap at the mint. Spends the inputs; returns change and the locked proofs.
  prepare: () => Promise<{ remainingProofs: Proof[]; lockedProofs: Proof[] }>;
  // Record the deduction in memory. Must be synchronous and infallible.
  commit: (remaining: Proof[]) => void;
  // Write the new state to storage. May reject.
  persist: (remaining: Proof[]) => Promise<void>;
  // Deliver the locked proofs. Optional: a `gen` spend has no recipient event.
  publish?: (locked: Proof[]) => Promise<void>;
};

export async function executeSpend(steps: SpendSteps): Promise<void> {
  const { remainingProofs, lockedProofs } = await steps.prepare();

  // Past this line the input proofs are gone. Record it before anything else.
  steps.commit(remainingProofs);

  // A persist failure must not strand the locked proofs, so capture it and
  // carry on to delivery. It is surfaced once the sats are on their way.
  const persistError = await steps
    .persist(remainingProofs)
    .then(() => null)
    .catch((e: unknown) => e ?? new Error("Failed to save wallet state."));

  if (steps.publish) {
    await steps.publish(lockedProofs);
  }

  if (persistError) throw persistError;
}
