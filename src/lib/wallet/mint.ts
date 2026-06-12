import { CashuMint, CashuWallet } from "@cashu/cashu-ts";

// Cache one loaded CashuWallet per mint URL so we don't reload keysets repeatedly.
const cache = new Map<string, Promise<CashuWallet>>();

export function getCashuWallet(mintUrl: string): Promise<CashuWallet> {
  let p = cache.get(mintUrl);
  if (!p) {
    p = (async () => {
      const wallet = new CashuWallet(new CashuMint(mintUrl), { unit: "sat" });
      await wallet.loadMint();
      return wallet;
    })().catch((err) => {
      cache.delete(mintUrl); // allow retry after a failure
      throw err;
    });
    cache.set(mintUrl, p);
  }
  return p;
}
