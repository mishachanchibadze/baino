import NDK from "@nostr-dev-kit/ndk";
import { RELAYS } from "@/lib/config";

// A single shared NDK instance for the whole client app.
let ndkInstance: NDK | undefined;

export function getNdk(): NDK {
  if (!ndkInstance) {
    ndkInstance = new NDK({
      explicitRelayUrls: RELAYS,
      // Don't block publishes on every relay accepting.
      enableOutboxModel: false,
    });
  }
  return ndkInstance;
}

let connectPromise: Promise<void> | undefined;

// Connect once; subsequent callers await the same promise.
export function connectNdk(): Promise<void> {
  const ndk = getNdk();
  if (!connectPromise) {
    connectPromise = ndk.connect(2000).catch((err) => {
      // Reset so a later attempt can retry.
      connectPromise = undefined;
      throw err;
    });
  }
  return connectPromise;
}
