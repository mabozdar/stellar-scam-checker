// Stellar Asset Scam Checker - shared scoring module (browser + Node)
// Author: Crypto Man MAB. Written for Stellar Hacks: Full Orbit.
// Pure JS, no dependencies. Uses global fetch (browser, Node >= 18).

export const NETWORKS = {
  mainnet: {
    label: "Mainnet",
    horizon: "https://horizon.stellar.org",
    explorer: "https://stellar.expert/explorer/public",
  },
  testnet: {
    label: "Testnet",
    horizon: "https://horizon-testnet.stellar.org",
    explorer: "https://stellar.expert/explorer/testnet",
  },
};

// Well-known assets and the issuer(s) generally recognised as official.
// Used only to flag lookalikes: same or similar code from a different issuer.
export const WELL_KNOWN = {
  mainnet: [
    { code: "USDC", name: "USD Coin (Circle)", issuers: ["GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN"] },
    { code: "EURC", name: "Euro Coin (Circle)", issuers: ["GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2"] },
    { code: "XLM", name: "Stellar Lumens (native)", issuers: [] },
    { code: "AQUA", name: "Aquarius", issuers: ["GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA"] },
    { code: "yXLM", name: "Ultra Stellar yXLM", issuers: ["GARDNV3Q7YGT4AKSDF25LT32YSCCW4EV22Y2TV3I2PU2MMXJTEDL5T55"] },
    { code: "SHX", name: "Stronghold SHX", issuers: ["GDSTRSHXHGJ7ZIVRBXEYE5Q74XUVCUSEKEBR7UCHEUUEK72N7I7KJ6JH"] },
  ],
  testnet: [
    { code: "USDC", name: "USD Coin (Circle testnet)", issuers: ["GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"] },
    { code: "XLM", name: "Stellar Lumens (native)", issuers: [] },
  ],
};

const CYRILLIC = { "\u0410": "A", "\u0412": "B", "\u0421": "C", "\u0415": "E", "\u041D": "H", "\u041A": "K", "\u041C": "M", "\u041E": "O", "\u0420": "P", "\u0422": "T", "\u0425": "X", "\u0405": "S", "\u0406": "I", "\u0408": "J", "\u04AE": "Y", "\u0417": "Z" };
const DIGIT_LOOKALIKE = { "0": "O", "1": "I", "5": "S", "8": "B" };

export function normalizeCode(code) {
  let out = "";
  for (const ch of String(code)) {
    const up = ch.toUpperCase();
    out += CYRILLIC[ch] || CYRILLIC[up] || up;
  }
  return out;
}

function foldDigits(code) {
  return [...code].map((c) => DIGIT_LOOKALIKE[c] || c).join("");
}

export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

const ISSUER_RE = /^G[A-Z2-7]{55}$/;

export function isValidIssuer(id) {
  return ISSUER_RE.test(String(id || "").trim());
}

// Accepts "CODE:ISSUER", "CODE-ISSUER", "CODE ISSUER", "CODE" or "XLM".
export function parseAssetInput(input) {
  const raw = String(input || "").trim();
  if (!raw) return { kind: "empty" };
  if (/^(XLM|NATIVE)$/i.test(raw)) return { kind: "native" };
  const m = raw.match(/^([^:\-\s]+)\s*[:\-\s]\s*(G[A-Za-z2-7]{55})$/);
  if (m) return { kind: "asset", code: m[1], issuer: m[2].toUpperCase() };
  if (ISSUER_RE.test(raw.toUpperCase()) && raw.length === 56) return { kind: "issuer", issuer: raw.toUpperCase() };
  if (/^[^:\-\s]{1,12}$/.test(raw) && !/^G[A-Z2-7]{20,}$/.test(raw)) return { kind: "code", code: raw };
  return { kind: "invalid", raw };
}

async function getJson(url, fetchImpl, timeoutMs = 15000) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: "application/json" } });
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) return { status: res.status, data: null, error: "HTTP " + res.status };
    return { status: res.status, data: await res.json() };
  } catch (e) {
    return { status: 0, data: null, error: e && e.name === "AbortError" ? "timeout" : String(e && e.message || e) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function getText(url, fetchImpl, timeoutMs = 10000) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, { signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, status: res.status, text: await res.text() };
  } catch (e) {
    return { ok: false, status: 0, error: String(e && e.message || e) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function assetTypeFor(code) {
  return code.length <= 4 ? "credit_alphanum4" : "credit_alphanum12";
}

function holderCount(accounts) {
  if (!accounts) return 0;
  return (accounts.authorized || 0) + (accounts.authorized_to_maintain_liabilities || 0) + (accounts.unauthorized || 0);
}

// Minimal stellar.toml reader: returns CURRENCIES entries (code + issuer).
export function parseTomlCurrencies(text) {
  const lines = String(text).split(/\r?\n/);
  const currencies = [];
  let cur = null;
  let inCurrency = false;
  for (let line of lines) {
    line = line.replace(/#.*$/, "").trim();
    if (!line) continue;
    if (/^\[\[\s*CURRENCIES\s*\]\]$/i.test(line)) {
      cur = {};
      currencies.push(cur);
      inCurrency = true;
      continue;
    }
    if (/^\[/.test(line)) { inCurrency = false; cur = null; continue; }
    if (!inCurrency || !cur) continue;
    const kv = line.match(/^([A-Za-z_]+)\s*=\s*(.+)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    const q = v.match(/^"(.*)"$/) || v.match(/^'(.*)'$/);
    if (q) v = q[1];
    cur[kv[1].toLowerCase()] = v;
  }
  return currencies;
}

function daysBetween(a, b) {
  return (b.getTime() - a.getTime()) / 86400000;
}

function fmtAmount(n) {
  if (!isFinite(n)) return String(n);
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(n < 10 ? 2 : 0);
}

// Search issuers that use a given asset code.
export async function searchAssetCode(code, network = "mainnet", opts = {}) {
  const fetchImpl = opts.fetch || globalThis.fetch;
  const net = NETWORKS[network];
  if (!net) throw new Error("Unknown network: " + network);
  const url = net.horizon + "/assets?asset_code=" + encodeURIComponent(code) + "&limit=200";
  const r = await getJson(url, fetchImpl);
  if (!r.data) throw new Error("Horizon asset search failed" + (r.error ? ": " + r.error : " (" + r.status + ")"));
  const known = (WELL_KNOWN[network] || []).find((w) => w.code.toUpperCase() === normalizeCode(code));
  const list = r.data._embedded.records.map((a) => {
    const holders = holderCount(a.accounts);
    return {
      code: a.asset_code,
      issuer: a.asset_issuer,
      holders,
      toml: a._links && a._links.toml ? a._links.toml.href : null,
      official: !!(known && known.issuers.includes(a.asset_issuer)),
    };
  });
  list.sort((a, b) => (b.official - a.official) || (b.holders - a.holders));
  return { code, network, count: list.length, results: list };
}

// Main entry: check one asset.
export async function checkAsset(code, issuer, network = "mainnet", opts = {}) {
  const fetchImpl = opts.fetch || globalThis.fetch;
  const net = NETWORKS[network];
  if (!net) throw new Error("Unknown network: " + network);
  const now = opts.now ? new Date(opts.now) : new Date();
  code = String(code || "").trim();
  issuer = String(issuer || "").trim().toUpperCase();

  if (/^(XLM|NATIVE)$/i.test(code) && !issuer) {
    return {
      network, asset: { code: "XLM", issuer: null, native: true },
      score: 0, verdict: "Low",
      summary: "XLM is the native Stellar asset. It has no issuer, so issuer-based scam checks do not apply.",
      reasons: [{ level: "good", points: 0, text: "Native XLM cannot be issued by a fake issuer. Beware only of tokens that use the name XLM." }],
      signals: {}, links: {},
    };
  }
  if (!code || code.length > 12) throw new Error("Asset code must be 1 to 12 characters.");
  if (!isValidIssuer(issuer)) throw new Error("Issuer must be a valid Stellar public key (G..., 56 characters).");

  const H = net.horizon;
  const reasons = [];
  const signals = {};
  let score = 0;
  const add = (level, points, text) => { reasons.push({ level, points, text }); score += points; };

  // 1. Asset record
  const assetRes = await getJson(H + "/assets?asset_code=" + encodeURIComponent(code) + "&asset_issuer=" + issuer, fetchImpl);
  if (!assetRes.data) throw new Error("Horizon request failed" + (assetRes.error ? ": " + assetRes.error : ""));
  const asset = assetRes.data._embedded.records.find((a) => a.asset_code === code && a.asset_issuer === issuer) || null;

  // 2. Issuer account
  const acctRes = await getJson(H + "/accounts/" + issuer, fetchImpl);
  if (acctRes.status === 404) {
    return {
      network, asset: { code, issuer }, score: 100, verdict: "High",
      summary: "The issuer account does not exist on " + net.label + ". Nobody can hold this asset.",
      reasons: [{ level: "bad", points: 100, text: "Issuer account " + issuer + " was not found on " + net.label + ". Check the network and the issuer address." }],
      signals: { issuerExists: false }, links: { issuer: net.explorer + "/account/" + issuer },
    };
  }
  if (!acctRes.data) throw new Error("Horizon account request failed" + (acctRes.error ? ": " + acctRes.error : ""));
  const acct = acctRes.data;
  signals.issuerExists = true;

  const holders = asset ? holderCount(asset.accounts) : 0;
  signals.holders = holders;
  signals.assetFound = !!asset;
  if (!asset) add("warn", 10, "Horizon has no asset record for " + code + " from this issuer, so nobody appears to hold it yet.");

  // --- Lookalike check
  const norm = normalizeCode(code);
  const folded = foldDigits(norm);
  const knownList = WELL_KNOWN[network] || [];
  let lookalike = null;
  for (const w of knownList) {
    const wc = w.code.toUpperCase();
    const official = w.issuers.includes(issuer);
    if (official) { lookalike = { type: "official", known: w }; break; }
    if (norm === wc) { lookalike = { type: "same", known: w }; break; }
    if (folded === foldDigits(wc) || folded === wc) { lookalike = { type: "homoglyph", known: w }; break; }
    if (wc.length >= 3 && norm !== wc && levenshtein(norm, wc) === 1) { lookalike = lookalike || { type: "similar", known: w }; }
  }
  if (lookalike && lookalike.type === "official") {
    signals.official = true;
    add("good", -25, "This is the recognised official " + lookalike.known.code + " issuer (" + lookalike.known.name + ").");
  } else if (lookalike && (lookalike.type === "same" || lookalike.type === "homoglyph")) {
    signals.lookalike = lookalike.known.code;
    const how = lookalike.type === "homoglyph" || norm !== code.toUpperCase() ? "uses lookalike characters to imitate" : "copies the code of";
    const officialTxt = lookalike.known.issuers.length ? " The official issuer is " + lookalike.known.issuers[0] + "." : "";
    add("bad", 40, "This asset " + how + " " + lookalike.known.code + " (" + lookalike.known.name + ") but comes from a different issuer." + officialTxt);
  } else if (lookalike && lookalike.type === "similar") {
    signals.lookalike = lookalike.known.code;
    add("warn", 15, "The code \"" + code + "\" is very similar to the well-known asset " + lookalike.known.code + ". Make sure you picked the right one.");
  }

  // --- Issuer age (first operation seen by Horizon)
  const [opsRes, rootRes] = await Promise.all([
    getJson(H + "/accounts/" + issuer + "/operations?order=asc&limit=1", fetchImpl),
    getJson(H + "/", fetchImpl),
  ]);
  let elderClosed = null;
  if (rootRes.data && rootRes.data.history_elder_ledger) {
    const elder = await getJson(H + "/ledgers/" + rootRes.data.history_elder_ledger, fetchImpl);
    if (elder.data) elderClosed = new Date(elder.data.closed_at);
  }
  const firstOp = opsRes.data && opsRes.data._embedded.records[0];
  if (firstOp) {
    const first = new Date(firstOp.created_at);
    const atHistoryEdge = elderClosed && daysBetween(elderClosed, first) < 3;
    signals.firstSeen = firstOp.created_at;
    signals.firstSeenTx = firstOp.transaction_hash;
    if (atHistoryEdge) {
      signals.ageNote = "older than Horizon history window";
      add("good", -5, "The issuer account is older than Horizon's history window (active since at least " + first.toISOString().slice(0, 10) + "), so it is an established account.");
    } else {
      const age = daysBetween(first, now);
      signals.issuerAgeDays = Math.floor(age);
      if (age < 7) add("bad", 20, "The issuer account is very new: first activity " + Math.max(0, Math.floor(age)) + " day(s) ago (" + first.toISOString().slice(0, 10) + ").");
      else if (age < 30) add("warn", 12, "The issuer account is new: first activity " + Math.floor(age) + " days ago (" + first.toISOString().slice(0, 10) + ").");
      else if (age < 180) add("warn", 5, "The issuer account is fairly recent: first activity " + Math.floor(age) + " days ago (" + first.toISOString().slice(0, 10) + ").");
      else add("good", -5, "The issuer account has existed for " + Math.floor(age) + " days (since " + first.toISOString().slice(0, 10) + ").");
    }
  } else {
    signals.firstSeen = null;
    add("warn", 5, "No operations found for the issuer account in Horizon history.");
  }

  // --- Issuer control: can the issuer still sign?
  const signers = acct.signers || [];
  const master = signers.find((s) => s.key === issuer);
  const masterWeight = master ? master.weight : 0;
  const totalWeight = signers.reduce((s, x) => s + (x.weight || 0), 0);
  const high = acct.thresholds ? acct.thresholds.high_threshold : 0;
  const med = acct.thresholds ? acct.thresholds.med_threshold : 0;
  const locked = totalWeight < Math.max(high, med, 1);
  signals.masterWeight = masterWeight;
  signals.signerCount = signers.length;
  signals.issuerLocked = locked;
  if (locked) add("good", -10, "The issuer account is locked (signing weight " + totalWeight + " is below its thresholds), so it can no longer mint, change flags or claw back.");
  else if (masterWeight === 0) add("info", 0, "The master key is disabled, but " + (signers.length - (master ? 1 : 0)) + " other signer(s) can still control the issuer (multisig).");
  else add("warn", 5, "The issuer account is controlled by a single master key, so one key can mint more supply or change the asset's rules.");

  // --- Flags
  const flags = (asset && asset.flags) || acct.flags || {};
  signals.flags = {
    auth_required: !!flags.auth_required,
    auth_revocable: !!flags.auth_revocable,
    auth_clawback_enabled: !!flags.auth_clawback_enabled,
    auth_immutable: !!flags.auth_immutable,
  };
  if (flags.auth_immutable) add("good", -5, "Issuer flags are immutable, so the issuer cannot turn on clawback or authorization controls later.");
  if (flags.auth_clawback_enabled) {
    if (locked) add("info", 0, "Clawback is enabled, but the issuer is locked, so it cannot be used.");
    else add("bad", 15, "Clawback is enabled: the issuer can take this asset back out of any holder's wallet.");
  }
  if (flags.auth_revocable) {
    if (locked) add("info", 0, "Authorization is revocable, but the issuer is locked.");
    else add("warn", 8, "Authorization is revocable: the issuer can freeze a holder's balance.");
  }
  if (flags.auth_required) add("warn", 5, "Authorization is required: the issuer decides who may hold or trade this asset.");
  if (!flags.auth_clawback_enabled && !flags.auth_revocable && !flags.auth_required) add("good", 0, "No clawback, freeze or authorization controls are enabled on this asset.");

  // --- Home domain and stellar.toml
  const home = acct.home_domain || null;
  signals.homeDomain = home;
  if (!home) {
    add("warn", 10, "The issuer has not set a home domain, so there is no website publicly tied to this asset.");
  } else {
    const tomlUrl = "https://" + home + "/.well-known/stellar.toml";
    signals.tomlUrl = tomlUrl;
    const t = await getText(tomlUrl, fetchImpl);
    if (!t.ok) {
      signals.toml = "unverified";
      add("info", 3, "Home domain is " + home + ", but its stellar.toml could not be verified (" + (t.status ? "HTTP " + t.status : "blocked or unreachable, possibly CORS") + ").");
    } else {
      const currencies = parseTomlCurrencies(t.text);
      const listed = currencies.find((c) => (c.code || "").toUpperCase() === code.toUpperCase() && (c.issuer || "").toUpperCase() === issuer);
      const sameCodeOther = currencies.find((c) => (c.code || "").toUpperCase() === code.toUpperCase());
      if (listed) {
        signals.toml = "listed";
        signals.tomlName = listed.name || null;
        add("good", -10, "The stellar.toml on " + home + " lists " + code + " with this exact issuer" + (listed.name ? " (\"" + listed.name + "\")" : "") + ".");
      } else if (sameCodeOther && signals.official) {
        signals.toml = "listed_other_network";
        add("info", 0, "The stellar.toml on " + home + " lists " + code + " with the issuer used on another network, which is normal for official testnet assets.");
      } else if (sameCodeOther) {
        signals.toml = "mismatch";
        add("bad", 15, "The stellar.toml on " + home + " lists " + code + " but with a different issuer. This asset is not the one the domain claims.");
      } else {
        signals.toml = "not_listed";
        add("warn", 8, "The issuer's home domain " + home + " has a stellar.toml, but it does not list " + code + " from this issuer.");
      }
    }
  }

  // --- Holders and supply concentration
  const supply = asset ? ["authorized", "authorized_to_maintain_liabilities", "unauthorized"].reduce((s, k) => s + parseFloat(asset.balances[k] || 0), 0)
    + parseFloat(asset.claimable_balances_amount || 0) + parseFloat(asset.liquidity_pools_amount || 0) + parseFloat(asset.contracts_amount || 0) : 0;
  signals.supply = supply;
  if (holders === 0) add("warn", 10, "No accounts currently hold this asset.");
  else if (holders < 10) add("warn", 12, "Only " + holders + " account(s) hold this asset, so it has almost no adoption.");
  else if (holders < 100) add("warn", 6, "Only " + holders + " accounts hold this asset.");
  else if (holders < 1000) add("info", 0, holders + " accounts hold this asset.");
  else add("good", -5, fmtAmount(holders) + " accounts hold this asset, a sign of real usage.");

  if (holders > 0 && holders <= 200 && supply > 0) {
    const hr = await getJson(H + "/accounts?asset=" + encodeURIComponent(code + ":" + issuer) + "&limit=200", fetchImpl);
    if (hr.data) {
      const bals = hr.data._embedded.records.map((a) => {
        const b = (a.balances || []).find((x) => x.asset_code === code && x.asset_issuer === issuer);
        return { account: a.account_id, balance: b ? parseFloat(b.balance) : 0 };
      }).sort((a, b) => b.balance - a.balance);
      const top = bals[0];
      const topShare = top ? top.balance / supply : 0;
      const top5Share = bals.slice(0, 5).reduce((s, b) => s + b.balance, 0) / supply;
      signals.topHolder = top ? top.account : null;
      signals.topHolderShare = topShare;
      signals.top5Share = top5Share;
      signals.concentrationScanned = bals.length;
      const pct = (x) => (x * 100).toFixed(1) + "%";
      if (topShare >= 0.9) add("bad", 12, "One account holds " + pct(topShare) + " of the supply, so the price can be dumped by a single holder.");
      else if (topShare >= 0.5) add("warn", 6, "One account holds " + pct(topShare) + " of the supply.");
      else add("good", 0, "Supply is spread out: the largest holder has " + pct(topShare) + ".");
    }
  } else if (holders > 200) {
    signals.concentrationScanned = 0;
    reasons.push({ level: "info", points: 0, text: "Holder concentration was not scanned because the asset has more than 200 holders." });
  }

  // --- Liquidity against XLM (and USDC on mainnet)
  const type = assetTypeFor(code);
  const ob = (buyingType, buyingCode, buyingIssuer) => {
    let u = H + "/order_book?selling_asset_type=" + type + "&selling_asset_code=" + encodeURIComponent(code) + "&selling_asset_issuer=" + issuer + "&buying_asset_type=" + buyingType;
    if (buyingCode) u += "&buying_asset_code=" + buyingCode + "&buying_asset_issuer=" + buyingIssuer;
    return getJson(u + "&limit=50", fetchImpl);
  };
  const usdc = knownList.find((w) => w.code === "USDC");
  const [obXlm, poolsXlm, obUsdc] = await Promise.all([
    ob("native"),
    getJson(H + "/liquidity_pools?reserves=" + encodeURIComponent("native," + code + ":" + issuer) + "&limit=10", fetchImpl),
    network === "mainnet" && usdc && usdc.issuers[0] !== issuer ? ob("credit_alphanum4", "USDC", usdc.issuers[0]) : Promise.resolve(null),
  ]);
  const depth = (r) => r && r.data ? (r.data.bids || []).length + (r.data.asks || []).length : 0;
  const xlmOrders = depth(obXlm);
  const usdcOrders = depth(obUsdc);
  let poolXlm = 0;
  let poolCount = 0;
  if (poolsXlm.data) {
    for (const p of poolsXlm.data._embedded.records) {
      poolCount++;
      const n = p.reserves.find((r) => r.asset === "native");
      if (n) poolXlm += parseFloat(n.amount);
    }
  }
  signals.orderBookXlmLevels = xlmOrders;
  signals.orderBookUsdcLevels = usdcOrders;
  signals.xlmPools = poolCount;
  signals.xlmInPools = poolXlm;
  signals.liquidityPoolsTotal = asset ? asset.num_liquidity_pools : 0;
  if (xlmOrders === 0 && usdcOrders === 0 && poolXlm < 1) {
    add("warn", 10, "No liquidity found: there are no order book offers against XLM" + (network === "mainnet" ? " or USDC" : "") + " and no XLM liquidity pool, so it may be hard or impossible to sell.");
  } else if (xlmOrders + usdcOrders < 3 && poolXlm < 100) {
    add("warn", 4, "Liquidity is thin (" + (xlmOrders + usdcOrders) + " order book levels, " + fmtAmount(poolXlm) + " XLM in pools).");
  } else {
    add("good", -5, "The asset has a market: " + (xlmOrders + usdcOrders) + " order book levels against XLM/USDC" + (poolCount ? " and " + fmtAmount(poolXlm) + " XLM in " + poolCount + " liquidity pool(s)" : "") + ".");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  let verdict = score >= 50 ? "High" : score >= 25 ? "Medium" : "Low";
  // A lookalike of a well-known asset is never "Low".
  if (signals.lookalike && verdict === "Low" && lookalike && lookalike.type !== "similar") verdict = "Medium";

  const order = { bad: 0, warn: 1, info: 2, good: 3 };
  reasons.sort((a, b) => order[a.level] - order[b.level]);

  const summary = verdict === "High"
    ? "High scam risk: several strong warning signs were found. Avoid this asset unless you fully trust the issuer."
    : verdict === "Medium"
      ? "Medium risk: some warning signs were found. Do your own research before holding or trading it."
      : "Low risk based on on-chain signals. This is not a guarantee; always double-check the issuer address.";

  return {
    network,
    asset: { code, issuer, type },
    score,
    verdict,
    summary,
    reasons,
    signals,
    links: {
      asset: net.explorer + "/asset/" + code + "-" + issuer,
      issuer: net.explorer + "/account/" + issuer,
      toml: signals.tomlUrl || null,
    },
    checkedAt: now.toISOString(),
    disclaimer: "Heuristic risk signals from public Stellar data. Not financial advice.",
  };
}

// Convenience: accept any supported input form. Returns either a report or a list of candidates.
export async function checkInput(input, network = "mainnet", opts = {}) {
  const p = parseAssetInput(input);
  if (p.kind === "native") return { type: "report", report: await checkAsset("XLM", "", network, opts) };
  if (p.kind === "asset") return { type: "report", report: await checkAsset(p.code, p.issuer, network, opts) };
  if (p.kind === "code") return { type: "candidates", candidates: await searchAssetCode(p.code, network, opts) };
  if (p.kind === "issuer") {
    const fetchImpl = opts.fetch || globalThis.fetch;
    const r = await getJson(NETWORKS[network].horizon + "/assets?asset_issuer=" + p.issuer + "&limit=50", fetchImpl);
    const results = r.data ? r.data._embedded.records.map((a) => ({ code: a.asset_code, issuer: a.asset_issuer, holders: holderCount(a.accounts), official: false })) : [];
    return { type: "candidates", candidates: { code: p.issuer, network, count: results.length, results } };
  }
  throw new Error("Enter an asset as CODE:ISSUER, or just a code such as USDC to search.");
}
