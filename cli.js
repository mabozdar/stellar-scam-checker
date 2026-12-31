#!/usr/bin/env node
// Command-line checker. Usage:
//   node cli.js USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN [mainnet|testnet]
//   node cli.js USDC [mainnet|testnet]      (lists issuers using that code)
import { checkInput } from "./scoring.js";

const [, , input, network = "mainnet"] = process.argv;
if (!input) {
  console.error("Usage: node cli.js <CODE:ISSUER | CODE> [mainnet|testnet] [--json]");
  process.exit(1);
}
try {
  const out = await checkInput(input, network);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(out, null, 2));
  } else if (out.type === "report") {
    const r = out.report;
    console.log(r.asset.code + (r.asset.issuer ? ":" + r.asset.issuer : "") + " on " + r.network);
    console.log("Verdict: " + r.verdict + " risk (score " + r.score + "/100)");
    for (const x of r.reasons) console.log("  [" + x.level + "] " + x.text);
  } else {
    console.log(out.candidates.count + " issuer(s) for " + out.candidates.code + " on " + network + ":");
    for (const a of out.candidates.results.slice(0, 25)) {
      console.log("  " + a.code + ":" + a.issuer + "  holders=" + a.holders + (a.official ? "  (official)" : ""));
    }
  }
} catch (e) {
  console.error("Error: " + e.message);
  process.exit(1);
}
