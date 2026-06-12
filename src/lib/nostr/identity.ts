import { NDKPrivateKeySigner, NDKNip07Signer, type NDKSigner } from "@nostr-dev-kit/ndk";

// Where we remember the active account between sessions.
const NSEC_KEY = "taste:nsec";
const METHOD_KEY = "taste:login-method"; // "nip07" | "nsec"

export type LoginMethod = "nip07" | "nsec";

export function isBrowser() {
  return typeof window !== "undefined";
}

// --- Persistence -----------------------------------------------------------

export function saveLocalAccount(nsec: string) {
  if (!isBrowser()) return;
  localStorage.setItem(NSEC_KEY, nsec);
  localStorage.setItem(METHOD_KEY, "nsec");
}

export function saveNip07Account() {
  if (!isBrowser()) return;
  localStorage.removeItem(NSEC_KEY);
  localStorage.setItem(METHOD_KEY, "nip07");
}

export function clearAccount() {
  if (!isBrowser()) return;
  localStorage.removeItem(NSEC_KEY);
  localStorage.removeItem(METHOD_KEY);
}

export function getSavedMethod(): LoginMethod | null {
  if (!isBrowser()) return null;
  return (localStorage.getItem(METHOD_KEY) as LoginMethod) || null;
}

export function getSavedNsec(): string | null {
  if (!isBrowser()) return null;
  return localStorage.getItem(NSEC_KEY);
}

// --- Signer construction ---------------------------------------------------

// Create a brand-new local identity. Returns the signer and its nsec so the
// caller can show/back it up.
export function generateAccount(): { signer: NDKPrivateKeySigner; nsec: string } {
  const signer = NDKPrivateKeySigner.generate();
  return { signer, nsec: signer.nsec };
}

// Build a private-key signer from an nsec (or hex) string.
export function signerFromNsec(nsec: string): NDKPrivateKeySigner {
  return new NDKPrivateKeySigner(nsec.trim());
}

// Connect to a NIP-07 browser extension (Alby, nos2x, etc.).
export async function signerFromNip07(): Promise<NDKNip07Signer> {
  if (!isBrowser() || !("nostr" in window)) {
    throw new Error("No Nostr extension found. Install Alby or nos2x.");
  }
  const signer = new NDKNip07Signer();
  await signer.blockUntilReady();
  return signer;
}

// Restore whichever account was saved last session, if any.
export async function restoreSigner(): Promise<NDKSigner | null> {
  const method = getSavedMethod();
  if (method === "nsec") {
    const nsec = getSavedNsec();
    return nsec ? signerFromNsec(nsec) : null;
  }
  if (method === "nip07") {
    try {
      return await signerFromNip07();
    } catch {
      return null;
    }
  }
  return null;
}
