# DoraHacks submission

**Title:** Stellar Asset Scam Checker

**Tagline:** Paste any Stellar asset and instantly see a Low, Medium or High scam-risk verdict with plain-English reasons.

**Description:**

Stellar Asset Scam Checker helps people avoid fake and dangerous tokens on Stellar. Users paste an asset as CODE:ISSUER, or type just a code like USDC to see every issuer using it, and get a clear Low, Medium or High risk verdict with a 0–100 score and simple explanations.

It reads live public Stellar data and checks for lookalike codes of well-known assets such as USDC and EURC issued by someone else, issuer age, whether the issuer is locked, clawback, freeze and authorization flags, the home domain and whether its stellar.toml lists the asset, holder count, supply concentration, and liquidity against XLM and USDC.

The project includes a mobile-friendly static web app, a command-line checker, and an MCP server so AI agents can check an asset before suggesting a payment. All three share one scoring module.

On Stellar testnet we issued a fake USDC lookalike with clawback enabled (rated High, 100) and a cleaner MABSAFE asset (rated Medium, 31), and deployed a Soroban risk-report registry where anyone can record an asset's score. Transaction hashes and the contract ID are in the README.

Built by Crypto Man MAB.
