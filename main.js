"use strict";
// Lowpoint Break Even: break even point, profit and price what ifs from a ```breakeven code block in any note.
const obsidian = require("obsidian");

const SVGNS = "http://www.w3.org/2000/svg";

function num(v) { if (typeof v === "number") return isFinite(v) ? v : 0; const x = parseFloat(String(v == null ? "" : v).replace(/[,\s%]/g, "")); return isFinite(x) ? x : 0; }

// Block syntax, one item per line:
//   currency: USD    unit: order    period: month
//   price: 49              (selling price per unit)
//   variable cost: 12      (cost per unit: materials, fees, shipping)
//   variable cost: 6%      (a percent of the price, e.g. card or platform fees; lines add up)
//   fixed cost | 8000 | Salaries      (per period, repeatable)
//   sales: 260             (units you expect to sell per period, optional)
//   target profit: 3000    (optional)
//   scenario | Raise price to 59 | price 59, sales -10%
function parseBlock(src) {
  const s = { cur: "", unit: "unit", period: "month", price: 0, varAbs: 0, varPct: 0, fixed: [], sales: null, target: 0, scen: [], step: 10 }, errors = [];
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), n = i + 1;
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    let m = /^(currency|unit|period|price|variable cost|sales|target profit|step)\s*:\s*(.+)$/i.exec(line);
    if (m) {
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "currency") s.cur = v;
      else if (k === "unit") s.unit = v;
      else if (k === "period") s.period = v;
      else if (k === "price") s.price = num(v);
      else if (k === "variable cost") { if (/%\s*$/.test(v)) s.varPct += num(v) / 100; else s.varAbs += num(v); }
      else if (k === "sales") s.sales = num(v);
      else if (k === "step") s.step = Math.min(50, Math.max(1, Math.round(num(v)) || 10));
      else s.target = num(v);
      return;
    }
    const parts = line.split("|").map((x) => x.trim()), head = parts[0].toLowerCase();
    if (head === "fixed cost" || head === "fixed") {
      if (!num(parts[1])) { errors.push(n + ": expected fixed cost | amount per " + s.period + " | name"); return; }
      s.fixed.push({ amount: num(parts[1]), what: parts[2] || "" });
      return;
    }
    if (head === "scenario") {
      const changes = [], bad = [];
      (parts[2] || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean).forEach((c) => {
        const q = /^(price|variable cost|fixed cost|fixed|sales)\s+([+-]?)\s*([\d,.]+)\s*(%)?$/i.exec(c);
        if (!q) { bad.push(c); return; }
        changes.push({ what: q[1].toLowerCase() === "fixed" ? "fixed cost" : q[1].toLowerCase(), sign: q[2], value: num(q[3]), percent: !!q[4] });
      });
      if (!parts[1] || !changes.length || bad.length) { errors.push(n + ": expected scenario | name | price 59, variable cost -10%, fixed cost +2000, sales +15%" + (bad.length ? " (not understood: " + bad.join(", ").slice(0, 40) + ")" : "")); return; }
      s.scen.push({ name: parts[1], changes: changes });
      return;
    }
    errors.push(n + ": not understood: " + line.slice(0, 60));
  });
  return { state: s, errors: errors };
}

// "price 59" sets, "price +5" / "price -10%" changes.
function apply(v, c) {
  if (!c.sign) return c.percent ? v * c.value / 100 : c.value;
  const d = c.percent ? v * c.value / 100 : c.value;
  return c.sign === "-" ? v - d : v + d;
}

function calc(s, changes) {
  let price = s.price, varAbs = s.varAbs, fixed = s.fixed.reduce((t, x) => t + x.amount, 0), sales = s.sales;
  (changes || []).forEach((c) => {
    if (c.what === "price") price = apply(price, c);
    else if (c.what === "variable cost") varAbs = apply(varAbs, c);
    else if (c.what === "fixed cost") fixed = apply(fixed, c);
    else if (sales !== null) sales = apply(sales, c);
  });
  const varCost = varAbs + price * s.varPct, cm = price - varCost;
  const r = { price: price, varCost: varCost, fixed: fixed, cm: cm, cmPct: price ? cm / price : 0, sales: sales, possible: cm > 0 };
  r.beUnits = r.possible ? fixed / cm : null;
  r.beRevenue = r.possible ? r.beUnits * price : null;
  r.targetUnits = r.possible && s.target ? (fixed + s.target) / cm : null;
  if (sales !== null) {
    r.profit = sales * cm - fixed;
    r.safety = r.possible && sales > 0 ? (sales - r.beUnits) / sales : null;
  }
  return r;
}

// What moves your break even: each move alone, by step % (price up, cost per unit down, each fixed cost down). Best (lowest) first.
function levers(s) {
  const k = s.step, out = [{ name: "Raise the price by " + k + "%", ch: [{ what: "price", sign: "+", value: k, percent: true }] }];
  if (s.varAbs > 0) out.push({ name: "Cut the cost per " + s.unit + " by " + k + "%", ch: [{ what: "variable cost", sign: "-", value: k, percent: true }] });
  s.fixed.forEach((f) => out.push({ name: "Cut " + (f.what || "a fixed cost") + " by " + k + "%", ch: [{ what: "fixed cost", sign: "-", value: f.amount * k / 100, percent: false }] }));
  const key = (x) => (x.r.possible ? x.r.beUnits : Infinity);
  return out.map((x) => ({ name: x.name, r: calc(s, x.ch) })).sort((a, b) => key(a) - key(b));
}

function fmt(n, d) { if (n === null || n === undefined || !isFinite(n)) return "n/a"; const p = Math.pow(10, d || 0), v = Math.round(n * p) / p, a = Math.abs(v).toFixed(d || 0).split("."); return (v < 0 ? "-" : "") + a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (a[1] ? "." + a[1] : ""); }
function units(n) { return n === null ? "n/a" : fmt(Math.ceil(n - 1e-9)); }
function pc(x) { return x === null || x === undefined ? "n/a" : fmt(x * 100, 1) + "%"; }

function svg(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k])));
  if (parent) parent.appendChild(e);
  return e;
}

// Profit by units sold, from 0 to about twice the break even point (or the expected sales).
function drawChart(el, r) {
  if (!r.possible) return;
  const w = 640, h = 190, pad = 12;
  const maxU = Math.max(1, r.beUnits * 2, (r.sales || 0) * 1.2), lo = -r.fixed, hi = maxU * r.cm - r.fixed, span = (hi - lo) || 1;
  const x = (u) => pad + (w - 2 * pad) * (u / maxU), y = (v) => pad + (h - 2 * pad) * (1 - (v - lo) / span);
  const s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "lb-chart", role: "img", "aria-label": "Profit by units sold" }, el);
  svg("rect", { x: x(0), y: y(0), width: x(r.beUnits) - x(0), height: y(lo) - y(0), class: "lb-loss" }, s);
  svg("rect", { x: x(r.beUnits), y: y(hi), width: x(maxU) - x(r.beUnits), height: y(0) - y(hi), class: "lb-gain" }, s);
  svg("line", { x1: x(0), x2: x(maxU), y1: y(0), y2: y(0), class: "lb-zero" }, s);
  svg("line", { x1: x(0), x2: x(maxU), y1: y(lo), y2: y(hi), class: "lb-line" }, s);
  svg("circle", { cx: x(r.beUnits), cy: y(0), r: 6, class: "lb-dot" }, s);
  if (r.sales !== null) svg("line", { x1: x(r.sales), x2: x(r.sales), y1: pad, y2: h - pad, class: "lb-sales" }, s);
}


// ---- Lowpoint Pro (optional, paid): license check + Copy as Markdown + Export CSV ----
const PRO_PRODUCT_ID = "SwUTTnDUFGDDcmzZxdZ3Jw==";
const PRO_URL = "https://machinebout.gumroad.com/l/lowpoint-pro-obsidian";
const PRO_DEFAULTS = { licenseKey: "", pro: false };

async function verifyLicense(key) {
  const k = String(key || "").trim();
  if (!k) return { ok: false, msg: "Paste the license key from your receipt first." };
  try {
    const r = await obsidian.requestUrl({
      url: "https://api.gumroad.com/v2/licenses/verify",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: "product_id=" + encodeURIComponent(PRO_PRODUCT_ID) + "&license_key=" + encodeURIComponent(k) + "&increment_uses_count=false",
      throw: false
    });
    let j = null;
    try { j = r.json; } catch (e) { j = null; }
    const p = j && j.purchase;
    if (j && j.success && p && !p.refunded && !p.chargebacked && !p.disputed) return { ok: true, msg: "Pro is on. Thank you!" };
    return { ok: false, msg: "This key was not accepted. Check it against your receipt email." };
  } catch (e) {
    return { ok: false, msg: "Could not reach the license check. Are you online?" };
  }
}

function mdTable(head, rows) {
  const esc = (v) => String(v).replace(/\|/g, "\\|");
  return ["| " + head.map(esc).join(" | ") + " |", "|" + head.map(() => " --- |").join(""), ...rows.map((r) => "| " + r.map(esc).join(" | ") + " |")].join("\n");
}

function csvText(head, rows) {
  const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
}

class ProModal extends obsidian.Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const c = this.contentEl;
    c.createEl("h3", { text: "Lowpoint Pro" });
    c.createEl("p", { text: "Pro shows which move lowers your break even most (price, cost per unit or each fixed cost, one at a time), and adds Copy as Markdown (summary and tables ready to paste into an update, email or review note) and Export CSV (opens in Excel or Google Sheets) under every Lowpoint block, plus 6 ready money notes. One license key, paid once, works in every Lowpoint plugin (Cash Flow, Runway, Break Even, MRR, Rate, Hire)." });
    const a = c.createEl("a", { text: "Get a license key (paid, US$12)", href: PRO_URL });
    a.setAttr("target", "_blank");
    c.createEl("p", { text: "Already have a key? Paste it here. It is checked once with Gumroad's license service; nothing else is sent." });
    const inp = c.createEl("input", { type: "text", placeholder: "License key" });
    inp.style.width = "100%";
    const msg = c.createDiv();
    const b = c.createEl("button", { text: "Verify", cls: "mod-cta" });
    b.onclick = async () => {
      msg.setText("Checking...");
      const r = await this.plugin.setLicense(inp.value);
      msg.setText(r.msg);
      if (r.ok) setTimeout(() => this.close(), 900);
    };
  }
  onClose() { this.contentEl.empty(); }
}

class ProSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    c.createEl("p", { text: "The calculator is free and complete. Lowpoint Pro (optional, paid once) adds Copy as Markdown and Export CSV buttons under each block. Verifying a key sends it once to Gumroad's license service (api.gumroad.com); nothing else leaves your vault." });
    let val = this.plugin.settings.licenseKey;
    const st = new obsidian.Setting(c).setName("License key").setDesc(this.plugin.settings.pro ? "Pro is on." : "Not verified yet.")
      .addText((t) => t.setPlaceholder("License key").setValue(val).onChange((v) => { val = v; }))
      .addButton((b) => b.setButtonText("Verify").setCta().onClick(async () => {
        st.setDesc("Checking...");
        const r = await this.plugin.setLicense(val);
        st.setDesc(r.msg);
      }));
    new obsidian.Setting(c).setName("Get Lowpoint Pro").setDesc("US$12, one time, includes 6 ready money notes.")
      .addButton((b) => b.setButtonText("Open the page").onClick(() => window.open(PRO_URL)));
  }
}

function proBar(plugin, box, ctx, kind, getMd, getCsv) {
  if (!plugin) return;
  const bar = box.createDiv({ cls: "lp-pro-bar" });
  const tag = plugin.settings.pro ? "" : " (Pro)";
  const b1 = bar.createEl("button", { text: "Copy as Markdown" + tag });
  const b2 = bar.createEl("button", { text: "Export CSV" + tag });
  b1.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    await navigator.clipboard.writeText(getMd());
    new obsidian.Notice("Copied as Markdown.");
  };
  b2.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    const src = (ctx && ctx.sourcePath) || "Lowpoint.md";
    const base = src.replace(/\.md$/i, "");
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const path = obsidian.normalizePath(base + " " + kind + " " + day + ".csv");
    const ex = plugin.app.vault.getAbstractFileByPath(path);
    if (ex instanceof obsidian.TFile) await plugin.app.vault.modify(ex, getCsv()); else await plugin.app.vault.create(path, getCsv());
    new obsidian.Notice("Saved " + path);
  };
}
// ---- end Lowpoint Pro ----

function render(src, el, ctx, plugin) {
  const p = parseBlock(src), s = p.state, r = calc(s), cur = s.cur ? s.cur + " " : "", per = " a " + s.period;
  const box = el.createDiv({ cls: "lb-box" });
  const head = box.createDiv({ cls: "lb-summary" });
  if (!r.possible) {
    head.createDiv({ cls: "lb-big lb-bad", text: "No break even point" });
    head.createDiv({ text: "Each " + s.unit + " costs " + cur + fmt(r.varCost, 2) + " to deliver but sells for " + cur + fmt(r.price, 2) + ", so more sales only add to the loss. Raise the price or cut the cost per " + s.unit + "." });
  } else {
    const big = head.createDiv({ cls: "lb-big" });
    big.createSpan({ cls: "lb-num", text: units(r.beUnits) + " " + s.unit + (units(r.beUnits) === "1" ? "" : "s") });
    big.createSpan({ text: per + " to break even" });
    const lines = ["That is " + cur + fmt(r.beRevenue) + " in sales" + per + ". Each " + s.unit + " leaves " + cur + fmt(r.cm, 2) + " (" + pc(r.cmPct) + ") toward fixed costs of " + cur + fmt(r.fixed) + "."];
    if (r.sales !== null) lines.push("At " + fmt(r.sales) + " " + s.unit + "s you make " + (r.profit >= 0 ? "a profit of " : "a loss of ") + cur + fmt(Math.abs(r.profit)) + per + (r.safety !== null ? (r.safety >= 0 ? ", and sales could fall " + pc(r.safety) + " before you lose money." : ", " + units(r.beUnits - r.sales) + " " + s.unit + "s short of break even.") : "."));
    if (r.targetUnits !== null) lines.push("For a profit of " + cur + fmt(s.target) + " you need " + units(r.targetUnits) + " " + s.unit + "s (" + cur + fmt(r.targetUnits * r.price) + " in sales).");
    head.createDiv({ cls: "lb-lines", text: lines.join(" ") });
  }
  drawChart(box, r);
  const rows = [["Base case", r]].concat(s.scen.map((x) => [x.name, calc(s, x.changes)]));
  const t = box.createEl("table", { cls: "lb-table" });
  const hr = t.createEl("thead").createEl("tr");
  ["Case", "Price", "Cost per " + s.unit, "Margin", "Break even", "Break even sales"].concat(s.sales !== null ? ["Profit" + per] : []).forEach((x) => hr.createEl("th", { text: x }));
  const tb = t.createEl("tbody");
  rows.forEach((row) => {
    const q = row[1], tr = tb.createEl("tr", { cls: row[1] === r ? "lb-base" : "" });
    [row[0], fmt(q.price, 2), fmt(q.varCost, 2), pc(q.cmPct), q.possible ? units(q.beUnits) : "none", q.possible ? fmt(q.beRevenue) : "none"]
      .concat(s.sales !== null ? [fmt(q.profit)] : []).forEach((v, k) => tr.createEl("td", { text: v, cls: k === 6 && q.profit < 0 ? "lb-neg" : "" }));
  });
  const tblHead = ["Case", "Price", "Cost per " + s.unit, "Margin", "Break even " + s.unit + "s", "Break even sales"].concat(s.sales !== null ? ["Profit" + per] : []);
  const tblRows = rows.map((row) => { const q = row[1]; return [row[0], fmt(q.price, 2), fmt(q.varCost, 2), pc(q.cmPct), q.possible ? units(q.beUnits) : "none", q.possible ? fmt(q.beRevenue) : "none"].concat(s.sales !== null ? [fmt(q.profit)] : []); });
  const lv = r.possible ? levers(s) : [];
  const lvHead = ["Move (alone, sales unchanged)", "Break even " + s.unit + "s", "Change"].concat(s.sales !== null ? ["Profit" + per] : []);
  const lvRows = lv.map((x) => [x.name, x.r.possible ? units(x.r.beUnits) : "none", x.r.possible ? "-" + fmt(Math.ceil(r.beUnits - 1e-9) - Math.ceil(x.r.beUnits - 1e-9)) : "n/a"].concat(s.sales !== null ? [fmt(x.r.profit)] : []));
  if (lv.length && lv[0].r.possible) {
    const lb = box.createDiv({ cls: "lb-levers" });
    lb.createEl("strong", { text: "What moves your break even" });
    let h = "Your best single " + s.step + "% move lowers break even from " + units(r.beUnits) + " to " + units(lv[0].r.beUnits) + " " + s.unit + "s" + per + ".";
    if (s.sales !== null) h += " At your sales that is " + (lv[0].r.profit >= 0 ? "a profit of " : "a loss of ") + cur + fmt(Math.abs(lv[0].r.profit)) + per + ".";
    h += " " + lv.length + " moves tried.";
    lb.createDiv({ cls: "lb-levers-head", text: h });
    if (plugin && plugin.settings.pro) {
      const lt = lb.createEl("table", { cls: "lb-table" });
      const lh = lt.createEl("thead").createEl("tr");
      lvHead.forEach((x) => lh.createEl("th", { text: x }));
      const lbody = lt.createEl("tbody");
      lvRows.forEach((row) => { const tr = lbody.createEl("tr"); row.forEach((v) => tr.createEl("td", { text: v })); });
    } else if (plugin) {
      const sb = lb.createEl("button", { text: "See which move and all " + lv.length + " (Pro)" });
      sb.onclick = () => new ProModal(plugin.app, plugin).open();
    }
  }
  proBar(plugin, box, ctx, "break even", () => {
    const big = head.firstChild ? head.firstChild.textContent : "", rest = head.childNodes.length > 1 ? head.childNodes[1].textContent : "";
    return "**" + big + "**\n\n" + rest + "\n\n" + mdTable(tblHead, tblRows) + "\n" + (lvRows.length ? "\n**What moves your break even** (each move alone, " + s.step + "%)\n\n" + mdTable(lvHead, lvRows) + "\n" : "");
  }, () => csvText(tblHead, rows.map((row) => { const q = row[1]; return [row[0], q.price, Math.round(q.varCost * 100) / 100, Math.round(q.cmPct * 1000) / 10 + "%", q.possible ? Math.ceil(q.beUnits - 1e-9) : "", q.possible ? Math.round(q.beRevenue) : ""].concat(s.sales !== null ? [Math.round(q.profit)] : []); })));

  box.createDiv({ cls: "lb-note", text: "Break even = fixed costs / (price - cost per " + s.unit + "), rounded up to whole " + s.unit + "s. Percent variable costs are taken from the price in each case." });
  if (p.errors.length) {
    const er = box.createDiv({ cls: "lb-errors" });
    er.createEl("strong", { text: "Lines skipped" });
    p.errors.forEach((x) => er.createDiv({ text: "Line " + x }));
  }
}

const TEMPLATE = [
  "```breakeven",
  "currency: USD",
  "unit: order",
  "period: month",
  "price: 48",
  "# cost per unit: amount, or a percent of the price for fees",
  "variable cost: 14",
  "variable cost: 4%",
  "# fixed costs every period: fixed cost | amount | name",
  "fixed cost | 4200 | Salaries",
  "fixed cost | 1100 | Rent",
  "fixed cost | 400 | Software",
  "sales: 210",
  "target profit: 2500",
  "# what moves your break even: size of each move in percent",
  "step: 10",
  "# what if: scenario | name | changes (price 55 sets, price +5 or price -10% changes)",
  "scenario | Raise price to 55 | price 55, sales -8%",
  "scenario | Cheaper supplier | variable cost -2",
  "scenario | Hire a helper | fixed cost +2600, sales +25%",
  "```",
  ""
].join("\n");

class LowpointBreakEven extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, PRO_DEFAULTS, await this.loadData());
    this.addSettingTab(new ProSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("breakeven", (src, el, ctx) => render(src, el, ctx, this));
    this.addCommand({
      id: "insert-break-even",
      name: "Insert a break even calculator",
      editorCallback: (editor) => editor.replaceSelection(TEMPLATE)
    });
  }
}

LowpointBreakEven.prototype.setLicense = async function (key) {
  const r = await verifyLicense(key);
  this.settings.licenseKey = String(key || "").trim();
  this.settings.pro = r.ok;
  await this.saveData(this.settings);
  return r;
};

module.exports = LowpointBreakEven;
module.exports._test = { mdTable: mdTable, csvText: csvText, verifyLicense: verifyLicense, parseBlock: parseBlock, calc: calc, levers: levers, render: render, template: () => TEMPLATE };
