#!/usr/bin/env node
// Stellar Asset Scam Checker - MCP server (stdio, newline-delimited JSON-RPC 2.0)
// No dependencies. Reuses scoring.js, the same logic as the web app.
// Author: Crypto Man MAB
import { createInterface } from "node:readline";
import { checkAsset, checkInput, searchAssetCode, NETWORKS } from "./scoring.js";

const VERSION = "1.0.0";

const TOOLS = [
  {
    name: "check_stellar_asset",
    description:
      "Check a Stellar asset for scam risk. Returns a Low / Medium / High verdict, a 0-100 risk score and plain-English reasons. " +
      "Looks at lookalike codes (e.g. fake USDC), issuer age, issuer lock, clawback/freeze flags, home domain and stellar.toml, holders, supply concentration and liquidity. " +
      "Input can be CODE:ISSUER, or just a code such as USDC to list issuers using that code.",
    inputSchema: {
      type: "object",
      properties: {
        asset: { type: "string", description: "Asset as CODE:ISSUER (e.g. USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN), or just a code to search." },
        code: { type: "string", description: "Asset code, if not using 'asset'." },
        issuer: { type: "string", description: "Issuer public key (G...), if not using 'asset'." },
        network: { type: "string", enum: ["mainnet", "testnet"], description: "Stellar network. Default mainnet." },
      },
    },
  },
  {
    name: "search_stellar_asset_code",
    description: "List issuers that use a given Stellar asset code, sorted by number of holders, marking the recognised official issuer.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string", description: "Asset code, e.g. USDC" },
        network: { type: "string", enum: ["mainnet", "testnet"], description: "Default mainnet." },
      },
      required: ["code"],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function ok(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function fail(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

function textResult(obj, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(obj, null, 2) }], isError };
}

async function callTool(name, args = {}) {
  const network = args.network || "mainnet";
  if (!NETWORKS[network]) throw new Error("network must be mainnet or testnet");
  if (name === "check_stellar_asset") {
    if (args.code && args.issuer) return checkAsset(args.code, args.issuer, network);
    if (args.asset) {
      const out = await checkInput(args.asset, network);
      return out.type === "report" ? out.report : out.candidates;
    }
    if (args.code) return searchAssetCode(args.code, network);
    throw new Error("Provide 'asset' (CODE:ISSUER or a code) or both 'code' and 'issuer'.");
  }
  if (name === "search_stellar_asset_code") {
    if (!args.code) throw new Error("'code' is required");
    return searchAssetCode(args.code, network);
  }
  const err = new Error("Unknown tool: " + name);
  err.code = -32601;
  throw err;
}

async function handle(msg) {
  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;
  switch (method) {
    case "initialize":
      return ok(id, {
        protocolVersion: (params && params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "stellar-asset-scam-checker", version: VERSION },
      });
    case "notifications/initialized":
    case "notifications/cancelled":
      return;
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      try {
        const result = await callTool(params && params.name, (params && params.arguments) || {});
        return ok(id, textResult(result));
      } catch (e) {
        if (e.code === -32601) return fail(id, -32601, e.message);
        return ok(id, textResult({ error: e.message || String(e) }, true));
      }
    }
    default:
      if (!isNotification) fail(id, -32601, "Method not found: " + method);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return fail(null, -32700, "Parse error");
  }
  try {
    await handle(msg);
  } catch (e) {
    if (msg.id !== undefined) fail(msg.id, -32603, e.message || String(e));
  }
});
