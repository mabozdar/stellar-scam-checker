# AGENTS.md

Notes for AI agents and judges running **Stellar Asset Scam Checker** (by Crypto Man MAB).

## Start the demo

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080. No install, build step, API key or environment variable is needed.

## Command line

```bash
node cli.js USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN          # mainnet official USDC -> Low
node cli.js USDC:GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV testnet  # testnet fake USDC -> High
node cli.js MABSAFE:GAAD2SMYGHYERR3ICKZ5BW67K4IFHYHNC456WFGBY3WWZVNUVSPLQ3XM testnet # clean demo asset -> Medium
node cli.js USDC                                                                  # list issuers using code USDC
```

Add `--json` for machine-readable output.

## MCP server

```bash
node mcp-server.js
```

stdio transport, newline-delimited JSON-RPC. Tools:

- `check_stellar_asset` with `{ "asset": "CODE:ISSUER", "network": "mainnet" | "testnet" }`, or `{ "code": "...", "issuer": "G..." }`. A bare code returns the list of issuers.
- `search_stellar_asset_code` with `{ "code": "USDC" }`.

## Layout

- `scoring.js`: all scoring logic, shared by web, CLI and MCP. Edit scoring here only.
- `app.js`: browser UI.
- `contracts/`: Soroban risk-report registry. Deployed on testnet at `CDMRDHSSINLYL7MAGFUT47OKOS74IRETI7UOYGYKKEKYQGJYHH5T62ZI`.
- `demo-assets.json`: public demo addresses and transaction hashes.

## Rules

- Never commit secret keys. `scripts/setup-testnet.mjs` generates testnet keys at runtime and does not save them. It needs `npm install` (only for `@stellar/stellar-sdk`) and creates new demo assets, so do not run it unless you want new ones.
- Data comes from public Horizon endpoints; no secrets are required.
