# Stellar Asset Scam Checker

**By Crypto Man MAB** · Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)

Paste a Stellar asset and get a **Low / Medium / High scam-risk verdict** with plain-English reasons, computed live from public Stellar network data.

## What it does

Many scams on Stellar use fake tokens that copy the code of a trusted asset such as USDC, or issuers that can freeze or claw back balances. This tool checks an asset (`CODE:ISSUER`) and explains the risk in simple language.

It checks:

| Signal | Why it matters |
|---|---|
| Lookalike code | Same code as USDC, EURC, XLM, AQUA, yXLM or SHX but from a different issuer, including codes with Cyrillic or digit lookalike characters |
| Issuer age | First activity of the issuer account. Very new issuers are riskier |
| Issuer control | Whether the issuer is locked (master key weight 0), multisig, or a single master key that can mint more |
| Asset flags | Clawback (issuer can take tokens back), revocable (issuer can freeze), authorization required, immutable |
| Home domain and stellar.toml | Whether the issuer has a home domain and whether its `stellar.toml` lists this exact asset. If the file cannot be fetched (for example CORS), it is reported as "could not verify" |
| Holders | How many accounts hold the asset |
| Supply concentration | For assets with up to 200 holders, the share held by the largest holder |
| Liquidity | Order book offers against XLM (and USDC on mainnet) and XLM liquidity pools |

The points are added up into a score from 0 to 100: **0–24 Low, 25–49 Medium, 50–100 High**. A lookalike of a well-known asset is never rated Low.

You can also type just a code such as `USDC` to see every issuer using that code, with the official one marked, and check any of them.

## Who it is for

- People who receive or buy Stellar assets and want to know if a token is the real one before trusting it
- Wallet and community moderators who answer "is this token legit?" questions
- AI agents, through the included MCP server, which can check an asset before suggesting or making a payment

## Components

| Path | What it is |
|---|---|
| `index.html`, `app.js`, `style.css` | Static web app (no build step, works on GitHub Pages), dark theme, mobile friendly, mainnet/testnet toggle |
| `scoring.js` | Shared scoring logic used by the web app, the CLI and the MCP server. No dependencies |
| `mcp-server.js` | MCP server over stdio with tools `check_stellar_asset` and `search_stellar_asset_code`. No dependencies |
| `cli.js` | Command-line checker |
| `contracts/` | Soroban risk-report registry contract (Rust), plus the deployed `risk_registry.wasm` |
| `scripts/setup-testnet.mjs` | Recreates the testnet demo assets (generates keys at runtime, never saves them) |
| `demo-assets.json` | Public addresses and transaction hashes of the demo assets and registry |

## How to run

Requirements: any modern browser. For the CLI, MCP server and testnet script: Node.js 18 or newer. No API keys or environment variables are needed. The app only calls public endpoints: `https://horizon.stellar.org`, `https://horizon-testnet.stellar.org` and issuers' public `stellar.toml` files.

### Web app (demo)

```bash
git clone https://github.com/mabozdar/stellar-scam-checker.git
cd stellar-scam-checker
python3 -m http.server 8080
```

Open http://localhost:8080 . (Any static file server works. Opening `index.html` directly from disk will not work because browsers block ES modules on `file://`.)

Try these:
- Official USDC on mainnet: `USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`
- Search all issuers using a code: `USDC`
- Testnet fake USDC (suspicious demo asset): `USDC:GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV`
- Testnet clean demo asset: `MABSAFE:GAAD2SMYGHYERR3ICKZ5BW67K4IFHYHNC456WFGBY3WWZVNUVSPLQ3XM`

Deep links work too, for example `?asset=USDC&network=mainnet`.

### Command line

```bash
node cli.js USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN
node cli.js USDC:GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV testnet
node cli.js EURC
```

### MCP server (for AI agents)

```bash
node mcp-server.js
```

Example client config (Claude Desktop or any MCP client):

```json
{
  "mcpServers": {
    "stellar-asset-scam-checker": {
      "command": "node",
      "args": ["/absolute/path/to/stellar-scam-checker/mcp-server.js"]
    }
  }
}
```

Tools:
- `check_stellar_asset`: arguments `asset` (`CODE:ISSUER` or a code), or `code` + `issuer`, and optional `network` (`mainnet` or `testnet`)
- `search_stellar_asset_code`: arguments `code`, optional `network`

Quick manual test:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"check_stellar_asset","arguments":{"asset":"USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN"}}}' | node mcp-server.js
```

### Environment variables

None required. No secrets are used anywhere in the project.

## On-chain proof (Stellar testnet)

### Demo assets

- **Suspicious demo asset**, a fake USDC lookalike: `USDC:GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV`
  Clawback and revocable enabled, single master key, one holder owns 100% of the supply, no home domain, no market. Checker result: **High, 100/100**.
- **Cleaner demo asset**: `MABSAFE:GAAD2SMYGHYERR3ICKZ5BW67K4IFHYHNC456WFGBY3WWZVNUVSPLQ3XM`
  Supply split across 3 holders (largest 40%), XLM order book on both sides, flags immutable, issuer master key weight set to 0. Checker result: **Medium, 31/100**, because it was created today, has only 3 holders and no home domain. See limitations.

### Risk report registry contract

- Contract ID (testnet): `CDMRDHSSINLYL7MAGFUT47OKOS74IRETI7UOYGYKKEKYQGJYHH5T62ZI` ([Stellar Lab](https://lab.stellar.org/r/testnet/contract/CDMRDHSSINLYL7MAGFUT47OKOS74IRETI7UOYGYKKEKYQGJYHH5T62ZI))
- Anyone can call `submit_report(reporter, asset_code, issuer, network, score, verdict)`. Read with `report_count`, `get_report`, `reports_for_asset` and `latest_report`.
- Two reports were recorded: #1 fake USDC score 100 High, #2 MABSAFE score 31 Medium.
- Read it without signing:

```bash
stellar contract invoke --id CDMRDHSSINLYL7MAGFUT47OKOS74IRETI7UOYGYKKEKYQGJYHH5T62ZI --network testnet --source <any-funded-testnet-identity> --send=no -- report_count
```

### Transactions

| Step | Transaction | Ledger |
|---|---|---|
| Friendbot fund suspicious issuer | [`090960f0b0ba1f3e44abfe4413ff95092f73d13f1fd59374ab3c658ea4dd0279`](https://stellar.expert/explorer/testnet/tx/090960f0b0ba1f3e44abfe4413ff95092f73d13f1fd59374ab3c658ea4dd0279) | None |
| Friendbot fund suspicious holder | [`f61fe176fb1f6dbf6028710a8faad009626c8c24d38f2d8b457b45c9349d0966`](https://stellar.expert/explorer/testnet/tx/f61fe176fb1f6dbf6028710a8faad009626c8c24d38f2d8b457b45c9349d0966) | None |
| Friendbot fund clean issuer | [`691499cd016cba48bb804458dd6754e34c21e461811f990d2ef92c40196cdd3c`](https://stellar.expert/explorer/testnet/tx/691499cd016cba48bb804458dd6754e34c21e461811f990d2ef92c40196cdd3c) | None |
| Friendbot fund clean holder 1 | [`f3bdfe32f3978b3e76ebb8b3ba6c1a2aa2f16cc8efc4905186dea39327116cfc`](https://stellar.expert/explorer/testnet/tx/f3bdfe32f3978b3e76ebb8b3ba6c1a2aa2f16cc8efc4905186dea39327116cfc) | None |
| Friendbot fund clean holder 2 | [`d3474d2a30a20c510ca9398ceb77d85a916895f29bd7c3ef1ef0a340b4adf8fd`](https://stellar.expert/explorer/testnet/tx/d3474d2a30a20c510ca9398ceb77d85a916895f29bd7c3ef1ef0a340b4adf8fd) | None |
| Friendbot fund clean holder 3 | [`7279f012d9f9e4423fd78fa9852f5a979874052126ed6da111d65496b13e8bbb`](https://stellar.expert/explorer/testnet/tx/7279f012d9f9e4423fd78fa9852f5a979874052126ed6da111d65496b13e8bbb) | None |
| suspicious issuer enables clawback + revocable | [`9c0191b9aa6fe770dfe31be17dbbda8b01783fca50bb4ab3bac58e2dc806ec2e`](https://stellar.expert/explorer/testnet/tx/9c0191b9aa6fe770dfe31be17dbbda8b01783fca50bb4ab3bac58e2dc806ec2e) | 6539369 |
| suspicious holder opens USDC trustline | [`923b4b89b9b0f8cbf9e26dea3d5e222eb7a885ff2b8258202e1e113272b057d5`](https://stellar.expert/explorer/testnet/tx/923b4b89b9b0f8cbf9e26dea3d5e222eb7a885ff2b8258202e1e113272b057d5) | 6539370 |
| suspicious issuer mints 1,000,000 fake USDC | [`da8a960c31610d6324ac80b93d2542c78a32acfa5b38a78522c3b43c0c3f9a5f`](https://stellar.expert/explorer/testnet/tx/da8a960c31610d6324ac80b93d2542c78a32acfa5b38a78522c3b43c0c3f9a5f) | 6539371 |
| clean holder 1 opens MABSAFE trustline | [`59bda0ca483858799ecbc5b4b9789680843e9eaa13e594357fc4430737f75ae9`](https://stellar.expert/explorer/testnet/tx/59bda0ca483858799ecbc5b4b9789680843e9eaa13e594357fc4430737f75ae9) | 6539372 |
| clean issuer sends 4000 MABSAFE to holder 1 | [`3ccd5e19539cf33711c7390e04ed74cee86d509c939d2f07b28bbe54524de5eb`](https://stellar.expert/explorer/testnet/tx/3ccd5e19539cf33711c7390e04ed74cee86d509c939d2f07b28bbe54524de5eb) | 6539373 |
| clean holder 2 opens MABSAFE trustline | [`af85815214f052e83bca8be90a039a1bd5b77bf9d6164911cf2c6ae59417a9ec`](https://stellar.expert/explorer/testnet/tx/af85815214f052e83bca8be90a039a1bd5b77bf9d6164911cf2c6ae59417a9ec) | 6539374 |
| clean issuer sends 3500 MABSAFE to holder 2 | [`13d552f56c41919be624bf2aeb558412051587749c6f972d5f722dd698c2221e`](https://stellar.expert/explorer/testnet/tx/13d552f56c41919be624bf2aeb558412051587749c6f972d5f722dd698c2221e) | 6539375 |
| clean holder 3 opens MABSAFE trustline | [`9639c843ed5a6a1dd2ad12e14c1521dcfcc5f0f21d63f751e191555402f1536d`](https://stellar.expert/explorer/testnet/tx/9639c843ed5a6a1dd2ad12e14c1521dcfcc5f0f21d63f751e191555402f1536d) | 6539376 |
| clean issuer sends 2500 MABSAFE to holder 3 | [`524c3153048e30f3207bad5a2a92d23099af41bcb0e26e3bc3af67ba9348f27e`](https://stellar.expert/explorer/testnet/tx/524c3153048e30f3207bad5a2a92d23099af41bcb0e26e3bc3af67ba9348f27e) | 6539377 |
| clean holder 1 places sell offer 500 MABSAFE at 0.1 XLM | [`f7be3b2055f07a692f9147cb8e1cdee426ee6429ff7f080cb6339d91f966fbfe`](https://stellar.expert/explorer/testnet/tx/f7be3b2055f07a692f9147cb8e1cdee426ee6429ff7f080cb6339d91f966fbfe) | 6539378 |
| clean holder 2 places buy offer for 300 MABSAFE at 0.08 XLM | [`f7b7e17cd2460d12eadc1782199c80cb3169206feaab5d07d9ea0f42083fe634`](https://stellar.expert/explorer/testnet/tx/f7b7e17cd2460d12eadc1782199c80cb3169206feaab5d07d9ea0f42083fe634) | 6539379 |
| clean issuer sets flags immutable | [`cc2b4d3c4ef3c10eca818339eea1a25420b4b52041f4a9699833f301c717397d`](https://stellar.expert/explorer/testnet/tx/cc2b4d3c4ef3c10eca818339eea1a25420b4b52041f4a9699833f301c717397d) | 6539380 |
| clean issuer locks account (master weight 0) | [`5acb44b162e6d74b7f168bd3c9142ecc0d754140a171dc56f91c64cf2f9c7414`](https://stellar.expert/explorer/testnet/tx/5acb44b162e6d74b7f168bd3c9142ecc0d754140a171dc56f91c64cf2f9c7414) | 6539381 |
| Deploy risk registry contract | [`bbfff0e0e2aad6bc2623ff2280fa161fab90f1d04f12668e3127a685290291cc`](https://stellar.expert/explorer/testnet/tx/bbfff0e0e2aad6bc2623ff2280fa161fab90f1d04f12668e3127a685290291cc) | 6539450 |
| Record report #1: fake USDC, score 100 High | [`6e9a78aa020ef59856650b4bc4aa1f72a9fe6787a09ac5adca19dd155e3abee2`](https://stellar.expert/explorer/testnet/tx/6e9a78aa020ef59856650b4bc4aa1f72a9fe6787a09ac5adca19dd155e3abee2) | 6539452 |
| Record report #2: MABSAFE, score 31 Medium | [`ea93067c8cfa69512e461f5f60e9e7fdc2651b950661014ab616dfb6fa6f37ed`](https://stellar.expert/explorer/testnet/tx/ea93067c8cfa69512e461f5f60e9e7fdc2651b950661014ab616dfb6fa6f37ed) | 6539453 |

All hashes were checked as successful on `horizon-testnet.stellar.org`.

## Verified results (Dec 31, 2026)

| Asset | Network | Result |
|---|---|---|
| USDC `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN` (Circle) | mainnet | Low, 0 |
| EURC `GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2` (Circle) | mainnet | Low, 0 |
| AQUA `GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA` | mainnet | Low, 0 |
| USDC `GAGGWBSH2H3GI5ZOWCUXSXISOIKVGA33WYMHH22S7S2EGNCSRTMTST6T` (not Circle) | mainnet | High, 52 |
| USDC `GAVU7F5JQFKGWNJXAEML466TBS6J6APVWRWOVN5KWOTPBPMRFJF2NX5Y` (not Circle) | mainnet | Medium, 38 |
| USDC `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (Circle testnet) | testnet | Low, 0 |
| Fake USDC `GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV` | testnet | High, 100 |
| MABSAFE `GAAD2SMYGHYERR3ICKZ5BW67K4IFHYHNC456WFGBY3WWZVNUVSPLQ3XM` | testnet | Medium, 31 |

The web page was loaded in headless Chrome at desktop and mobile widths and showed the same results.

## Limitations and unfinished work

- **Heuristic, not proof.** A Low score does not guarantee an asset is safe, and a High score does not prove fraud. Not financial advice.
- **Issuer age is limited by Horizon history.** Public Horizon keeps about one year of history, so for older issuers the tool can only say the account is "older than Horizon's history window".
- **Holder concentration** is only scanned for assets with up to 200 holders, and only counts account balances (not contracts or claimable balances).
- **stellar.toml** files that do not allow browser requests (CORS) or are offline are reported as "could not verify". Some legitimate issuers may be missing a toml.
- **Lookalike list** covers a small set of well-known assets (USDC, EURC, XLM, AQUA, yXLM, SHX). Other copied codes are not flagged as lookalikes.
- **Non-official issuers of a known code are not always scams.** For example a bridge or exchange can issue its own USDC. The tool flags them as lookalikes so the user checks the issuer, which is why some land on Medium rather than High.
- **New assets score higher.** A brand-new, honest asset (like the clean demo asset) gets points for being new, having few holders and having no home domain, so it can land on Medium.
- **Registry contract** is written and deployed, and reports were recorded with the Stellar CLI. The web app does not yet write to it (that needs a wallet connection such as Freighter). Reports are self-reported by the caller; the contract does not verify the score. The contract's unit tests could not be run in the build environment because of a Rust dependency conflict, but the deployed contract was exercised on testnet.
- Code search shows up to the first 200 issuers returned by Horizon.

## License

MIT
