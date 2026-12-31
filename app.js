import { checkInput, checkAsset, NETWORKS } from "./scoring.js";

let network = "mainnet";
let demo = { bad: null, good: null };

const $ = (id) => document.getElementById(id);
const form = $("form");
const input = $("q");
const statusEl = $("status");
const candEl = $("candidates");
const resultEl = $("result");

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setNetwork(n) {
  network = n;
  document.querySelectorAll(".net-btn").forEach((b) => b.classList.toggle("active", b.dataset.net === n));
}

function setStatus(msg, isError = false) {
  statusEl.hidden = !msg;
  statusEl.textContent = msg || "";
  statusEl.classList.toggle("error", isError);
}

function shortKey(k) {
  return k ? k.slice(0, 6) + "…" + k.slice(-6) : "";
}

function renderReport(r) {
  candEl.hidden = true;
  const s = r.signals || {};
  const icon = { bad: "⛔", warn: "⚠️", good: "✅", info: "ℹ️" };
  const reasons = r.reasons.map((x) => {
    const pts = x.points > 0 ? "+" + x.points : x.points < 0 ? String(x.points) : "";
    return '<li class="' + x.level + '"><span>' + (icon[x.level] || "") + '</span><span>' + esc(x.text) + '</span>' + (pts ? '<span class="pts">' + pts + "</span>" : "") + "</li>";
  }).join("");

  const meta = [];
  const yn = (v) => (v ? "Yes" : "No");
  if (!r.asset.native) {
    meta.push(["Network", NETWORKS[r.network].label]);
    if (s.holders !== undefined) meta.push(["Holders", s.holders.toLocaleString()]);
    if (s.issuerAgeDays !== undefined) meta.push(["Issuer age", s.issuerAgeDays + " days"]);
    else if (s.ageNote) meta.push(["Issuer age", "Older than Horizon history"]);
    if (s.issuerLocked !== undefined) meta.push(["Issuer locked", yn(s.issuerLocked)]);
    if (s.flags) meta.push(["Clawback", yn(s.flags.auth_clawback_enabled)], ["Revocable", yn(s.flags.auth_revocable)], ["Auth required", yn(s.flags.auth_required)], ["Immutable", yn(s.flags.auth_immutable)]);
    meta.push(["Home domain", s.homeDomain || "None"]);
    if (s.toml) meta.push(["stellar.toml", { listed: "Lists this asset", not_listed: "Does not list asset", mismatch: "Issuer mismatch", unverified: "Could not verify" }[s.toml] || s.toml]);
    if (s.topHolderShare !== undefined) meta.push(["Largest holder", (s.topHolderShare * 100).toFixed(1) + "%"]);
    if (s.orderBookXlmLevels !== undefined) meta.push(["Order book levels", s.orderBookXlmLevels + (s.orderBookUsdcLevels || 0)]);
    if (s.liquidityPoolsTotal !== undefined) meta.push(["Liquidity pools", s.liquidityPoolsTotal]);
  }

  const links = [];
  if (r.links.asset && !r.asset.native) links.push('<a target="_blank" rel="noopener" href="' + esc(r.links.asset) + '">Asset on stellar.expert</a>');
  if (r.links.issuer) links.push('<a target="_blank" rel="noopener" href="' + esc(r.links.issuer) + '">Issuer on stellar.expert</a>');
  if (r.links.toml) links.push('<a target="_blank" rel="noopener" href="' + esc(r.links.toml) + '">stellar.toml</a>');

  resultEl.innerHTML =
    '<div class="verdict v-' + r.verdict + '">' +
      '<div class="gauge" style="--p:' + r.score + '"><div><b>' + r.score + '</b><small>risk / 100</small></div></div>' +
      '<div style="flex:1; min-width:220px">' +
        '<span class="badge">' + r.verdict.toUpperCase() + " RISK</span>" +
        '<p class="asset-title" style="margin-top:8px">' + esc(r.asset.code) + "</p>" +
        (r.asset.issuer ? '<div class="issuer">' + esc(r.asset.issuer) + "</div>" : "") +
        '<p class="summary">' + esc(r.summary) + "</p>" +
      "</div>" +
    "</div>" +
    '<ul class="reasons">' + reasons + "</ul>" +
    (meta.length ? '<div class="meta">' + meta.map(([k, v]) => "<div><small>" + esc(k) + "</small><span>" + esc(v) + "</span></div>").join("") + "</div>" : "") +
    '<div class="links">' + links.join("") + "</div>" +
    '<p class="disc">' + esc(r.disclaimer || "") + "</p>";
  resultEl.hidden = false;
}

function renderCandidates(c) {
  resultEl.hidden = true;
  if (!c.results.length) {
    candEl.innerHTML = "<p>No assets found for <strong>" + esc(c.code) + "</strong> on " + NETWORKS[c.network].label + ".</p>";
    candEl.hidden = false;
    return;
  }
  const rows = c.results.slice(0, 50).map((a) =>
    "<tr><td>" + esc(a.code) + (a.official ? '<span class="tag">official</span>' : "") + '</td><td class="mono" title="' + esc(a.issuer) + '">' + esc(shortKey(a.issuer)) + "</td><td>" + a.holders.toLocaleString() + '</td><td><button type="button" class="pick" data-code="' + esc(a.code) + '" data-issuer="' + esc(a.issuer) + '">Check</button></td></tr>'
  ).join("");
  candEl.innerHTML = "<p><strong>" + c.count + (c.count >= 200 ? "+" : "") + "</strong> issuer(s) found for <strong>" + esc(c.code) + "</strong> on " + NETWORKS[c.network].label + ". Pick one to check. Many copies of a famous code are lookalikes.</p>" +
    '<div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Issuer</th><th>Holders</th><th></th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  candEl.hidden = false;
}

async function run(value) {
  const v = (value ?? input.value).trim();
  if (!v) { setStatus("Enter an asset first.", true); return; }
  setStatus("Checking " + NETWORKS[network].label + "…");
  $("go").disabled = true;
  resultEl.hidden = true;
  candEl.hidden = true;
  try {
    const out = await checkInput(v, network);
    setStatus("");
    if (out.type === "report") renderReport(out.report);
    else renderCandidates(out.candidates);
  } catch (e) {
    setStatus(e.message || String(e), true);
  } finally {
    $("go").disabled = false;
  }
}

form.addEventListener("submit", (e) => { e.preventDefault(); run(); });

document.querySelectorAll(".net-btn").forEach((b) => b.addEventListener("click", () => setNetwork(b.dataset.net)));

document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => {
  setNetwork(b.dataset.net);
  let fill = b.dataset.fill;
  if (fill === "demo-bad") fill = demo.bad || "";
  if (fill === "demo-good") fill = demo.good || "";
  if (!fill) { setStatus("Demo asset not configured yet.", true); return; }
  input.value = fill;
  run(fill);
}));

candEl.addEventListener("click", async (e) => {
  const b = e.target.closest(".pick");
  if (!b) return;
  input.value = b.dataset.code + ":" + b.dataset.issuer;
  setStatus("Checking " + NETWORKS[network].label + "…");
  try {
    const r = await checkAsset(b.dataset.code, b.dataset.issuer, network);
    setStatus("");
    renderReport(r);
    resultEl.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    setStatus(err.message || String(err), true);
  }
});

// Demo assets created on testnet for this project (public addresses only).
fetch("demo-assets.json").then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (d) demo = { bad: d.suspicious ? d.suspicious.asset : null, good: d.clean ? d.clean.asset : null };
}).catch(() => {});

// Deep link: ?asset=CODE:ISSUER&network=testnet
const params = new URLSearchParams(location.search);
if (params.get("network") && NETWORKS[params.get("network")]) setNetwork(params.get("network"));
if (params.get("asset")) { input.value = params.get("asset"); run(params.get("asset")); }
