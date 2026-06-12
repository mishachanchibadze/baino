// Proves the Cashu ecash money-loop against the testnut mint (fake sats).
// Loop: mint (deposit) -> lock to a recipient -> recipient redeems.
// Run: node scripts/wallet-test.mjs
import { CashuMint, CashuWallet, getEncodedToken, MintQuoteState } from "@cashu/cashu-ts";
import { generateSecretKey, getPublicKey } from "nostr-tools";
import { bytesToHex } from "@noble/hashes/utils";

const MINT_URL = process.env.MINT_URL || "http://127.0.0.1:3338";

const log = (...a) => console.log(...a);

async function main() {
  const mint = new CashuMint(MINT_URL);
  const wallet = new CashuWallet(mint, { unit: "sat" });
  await wallet.loadMint();
  log("✓ loaded mint:", MINT_URL);

  // --- 1. DEPOSIT: create a mint quote and mint proofs ---------------------
  const amount = 64;
  const quote = await wallet.createMintQuote(amount);
  log(`✓ mint quote created (${amount} sat). state=${quote.state}`);

  // testnut's fake backend auto-pays; poll briefly until PAID.
  let state = quote.state;
  for (let i = 0; i < 10 && state !== MintQuoteState.PAID; i++) {
    await new Promise((r) => setTimeout(r, 600));
    const checked = await wallet.checkMintQuote(quote.quote);
    state = checked.state;
  }
  log(`  quote state after poll: ${state}`);

  const myProofs = await wallet.mintProofs(amount, quote.quote);
  let balance = myProofs.reduce((s, p) => s + p.amount, 0);
  log(`✓ minted. wallet balance = ${balance} sat (${myProofs.length} proofs)`);

  // --- 2. RECIPIENT identity (P2PK target) ---------------------------------
  const recipientSk = generateSecretKey(); // 32 bytes
  const recipientHex = getPublicKey(recipientSk); // x-only nostr pubkey
  const cashuPubkey = "02" + recipientHex; // NIP-61 convention: prefix 02
  const recipientSkHex = bytesToHex(recipientSk);
  log(`✓ recipient pubkey ${recipientHex.slice(0, 12)}…`);

  // --- 3. SEND: lock 21 sat to the recipient -------------------------------
  const zapAmount = 21;
  const { keep, send } = await wallet.send(zapAmount, myProofs, { pubkey: cashuPubkey });
  const token = getEncodedToken({ mint: MINT_URL, proofs: send });
  log(`✓ locked ${zapAmount} sat to recipient. token=${token.slice(0, 24)}…`);
  log(`  sender keeps ${keep.reduce((s, p) => s + p.amount, 0)} sat`);

  // --- 4. REDEEM: recipient unlocks with their privkey ---------------------
  const recipientWallet = new CashuWallet(mint, { unit: "sat" });
  await recipientWallet.loadMint();
  const redeemed = await recipientWallet.receive(token, { privkey: recipientSkHex });
  const recipientBalance = redeemed.reduce((s, p) => s + p.amount, 0);
  log(`✓ recipient redeemed ${recipientBalance} sat (${redeemed.length} proofs)`);

  log(`\n🎉 FULL LOOP OK: deposit → lock → redeem all succeeded on ${MINT_URL}.`);
}

main().catch((e) => {
  console.error("✗ FAILED:", e?.message || e);
  process.exit(1);
});
