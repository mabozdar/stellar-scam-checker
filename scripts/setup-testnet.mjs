// Creates testnet demo assets for Stellar Asset Scam Checker.
// Keys are generated at runtime and never written to disk.
// Usage: node scripts/setup-testnet.mjs
import * as Stellar from "@stellar/stellar-sdk";
import { writeFile } from "node:fs/promises";

const server = new Stellar.Horizon.Server("https://horizon-testnet.stellar.org");
const NET = Stellar.Networks.TESTNET;
const log = [];

async function fund(kp, label) {
  const res = await fetch("https://friendbot.stellar.org/?addr=" + kp.publicKey());
  const j = await res.json();
  if (!res.ok) throw new Error("Friendbot failed for " + label + ": " + JSON.stringify(j).slice(0, 300));
  log.push({ step: "Friendbot fund " + label, account: kp.publicKey(), hash: j.hash });
  console.log("funded", label, kp.publicKey(), j.hash);
}

async function submit(kp, label, build) {
  const acct = await server.loadAccount(kp.publicKey());
  const tb = new Stellar.TransactionBuilder(acct, { fee: Stellar.BASE_FEE, networkPassphrase: NET }).setTimeout(120);
  build(tb);
  const tx = tb.build();
  tx.sign(kp);
  try {
    const r = await server.submitTransaction(tx);
    log.push({ step: label, account: kp.publicKey(), hash: r.hash, ledger: r.ledger });
    console.log("ok", label, r.hash);
    return r;
  } catch (e) {
    console.error("FAIL", label, JSON.stringify((e.response && e.response.data && e.response.data.extras) || e.message));
    throw e;
  }
}

const badIssuer = Stellar.Keypair.random();
const badHolder = Stellar.Keypair.random();
const goodIssuer = Stellar.Keypair.random();
const goodHolders = [Stellar.Keypair.random(), Stellar.Keypair.random(), Stellar.Keypair.random()];

await fund(badIssuer, "suspicious issuer");
await fund(badHolder, "suspicious holder");
await fund(goodIssuer, "clean issuer");
for (let i = 0; i < goodHolders.length; i++) await fund(goodHolders[i], "clean holder " + (i + 1));

// --- Suspicious: fake "USDC" lookalike with clawback + revocable, single master key
const FAKE = new Stellar.Asset("USDC", badIssuer.publicKey());
await submit(badIssuer, "suspicious issuer enables clawback + revocable", (tb) =>
  tb.addOperation(Stellar.Operation.setOptions({
    setFlags: Stellar.AuthClawbackEnabledFlag | Stellar.AuthRevocableFlag,
  })));
await submit(badHolder, "suspicious holder opens USDC trustline", (tb) =>
  tb.addOperation(Stellar.Operation.changeTrust({ asset: FAKE })));
await submit(badIssuer, "suspicious issuer mints 1,000,000 fake USDC", (tb) =>
  tb.addOperation(Stellar.Operation.payment({ destination: badHolder.publicKey(), asset: FAKE, amount: "1000000" })));

// --- Clean: MABSAFE, spread across holders, has an XLM market, flags immutable, issuer locked
const SAFE = new Stellar.Asset("MABSAFE", goodIssuer.publicKey());
const amounts = ["4000", "3500", "2500"];
for (let i = 0; i < goodHolders.length; i++) {
  await submit(goodHolders[i], "clean holder " + (i + 1) + " opens MABSAFE trustline", (tb) =>
    tb.addOperation(Stellar.Operation.changeTrust({ asset: SAFE })));
  await submit(goodIssuer, "clean issuer sends " + amounts[i] + " MABSAFE to holder " + (i + 1), (tb) =>
    tb.addOperation(Stellar.Operation.payment({ destination: goodHolders[i].publicKey(), asset: SAFE, amount: amounts[i] })));
}
await submit(goodHolders[0], "clean holder 1 places sell offer 500 MABSAFE at 0.1 XLM", (tb) =>
  tb.addOperation(Stellar.Operation.manageSellOffer({ selling: SAFE, buying: Stellar.Asset.native(), amount: "500", price: "0.1" })));
await submit(goodHolders[1], "clean holder 2 places buy offer for 300 MABSAFE at 0.08 XLM", (tb) =>
  tb.addOperation(Stellar.Operation.manageSellOffer({ selling: Stellar.Asset.native(), buying: SAFE, amount: "24", price: "12.5" })));
await submit(goodIssuer, "clean issuer sets flags immutable", (tb) =>
  tb.addOperation(Stellar.Operation.setOptions({ setFlags: Stellar.AuthImmutableFlag })));
await submit(goodIssuer, "clean issuer locks account (master weight 0)", (tb) =>
  tb.addOperation(Stellar.Operation.setOptions({ masterWeight: 0 })));

const out = {
  network: "testnet",
  createdAt: new Date().toISOString(),
  suspicious: {
    asset: "USDC:" + badIssuer.publicKey(),
    issuer: badIssuer.publicKey(),
    holder: badHolder.publicKey(),
    note: "Fake USDC lookalike. Clawback and revocable enabled, single master key, one holder with all supply, no home domain, no market.",
  },
  clean: {
    asset: "MABSAFE:" + goodIssuer.publicKey(),
    issuer: goodIssuer.publicKey(),
    holders: goodHolders.map((k) => k.publicKey()),
    note: "MABSAFE demo asset. Supply split across 3 holders, XLM order book on both sides, flags immutable, issuer master key weight set to 0.",
  },
  transactions: log,
};
await writeFile(new URL("../demo-assets.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify(out, null, 2));
