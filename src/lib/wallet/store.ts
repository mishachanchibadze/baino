import { NDKEvent } from "@nostr-dev-kit/ndk";
import { getNdk } from "@/lib/nostr/ndk";
import type { WalletState } from "@/lib/wallet/types";

// NIP-60 wallet event (replaceable, 10000-19999). We use it as an encrypted
// best-effort BACKUP so the wallet is portable across devices.
//
// The AUTHORITATIVE store is localStorage: writing it is synchronous and can't
// fail mid-transaction, so a flaky relay can never desync the wallet (proofs
// spent at the mint but the state update lost). Nostr is sync/restore only.
//
// NOTE (simplification): NIP-60 proper keeps proofs in separate kind-7375 token
// events; we inline them in the encrypted content. TODO: split for interop.
const WALLET_KIND = 17375;

function localKey(pubkey: string) {
  return `taste:wallet:${pubkey}`;
}

function isBrowser() {
  return typeof window !== "undefined";
}

function readLocal(pubkey: string): WalletState | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(localKey(pubkey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WalletState;
    if (!parsed.p2pkPrivkey || !parsed.mint) return null;
    parsed.proofs = parsed.proofs ?? [];
    return parsed;
  } catch {
    return null;
  }
}

// Decrypt the Nostr backup, if any.
async function readNostrBackup(): Promise<WalletState | null> {
  const ndk = getNdk();
  const user = ndk.activeUser;
  if (!user) return null;
  const event = await ndk
    .fetchEvent({ kinds: [WALLET_KIND], authors: [user.pubkey] })
    .catch(() => null);
  if (!event) return null;
  try {
    await event.decrypt(user, ndk.signer, "nip44");
    const parsed = JSON.parse(event.content) as WalletState;
    if (!parsed.p2pkPrivkey || !parsed.mint) return null;
    parsed.proofs = parsed.proofs ?? [];
    return parsed;
  } catch {
    return null;
  }
}

// Load wallet state: local first (authoritative), else restore from the Nostr
// backup (new device), else null (create a fresh wallet).
export async function loadWalletState(): Promise<WalletState | null> {
  const ndk = getNdk();
  const user = ndk.activeUser;
  if (!user) throw new Error("Not signed in.");

  const local = readLocal(user.pubkey);
  if (local) return local;

  const backup = await readNostrBackup();
  if (backup) {
    // Seed local from the backup so future reads are authoritative.
    if (isBrowser()) {
      localStorage.setItem(localKey(user.pubkey), JSON.stringify(backup));
    }
    return backup;
  }
  return null;
}

// Persist wallet state: localStorage synchronously (authoritative, can't fail),
// then back up to Nostr best-effort (don't let a relay failure throw).
export async function saveWalletState(state: WalletState): Promise<void> {
  const ndk = getNdk();
  const user = ndk.activeUser;
  if (!user) throw new Error("Not signed in.");

  if (isBrowser()) {
    localStorage.setItem(localKey(user.pubkey), JSON.stringify(state));
  }

  // Best-effort encrypted backup to Nostr. A failure here must NOT throw —
  // the authoritative local copy is already saved.
  try {
    const event = new NDKEvent(ndk);
    event.kind = WALLET_KIND;
    event.content = JSON.stringify(state);
    event.tags.push(["wallet"]);
    await event.encrypt(user, ndk.signer, "nip44");
    await event.publish(undefined, 8000);
  } catch {
    // backup will catch up on the next successful save
  }
}
