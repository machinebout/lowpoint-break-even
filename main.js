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
  const s = { cur: "", unit: "unit", period: "month", price: 0, varAbs: 0, varPct: 0, fixed: [], sales: null, target: 0, scen: [] }, errors = [];
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), n = i + 1;
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    let m = /^(currency|unit|period|price|variable cost|sales|target profit)\s*:\s*(.+)$/i.exec(line);
    if (m) {
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "currency") s.cur = v;
      else if (k === "unit") s.unit = v;
      else if (k === "period") s.period = v;
      else if (k === "price") s.price = num(v);
      else if (k === "variable cost") { if (/%\s*$/.test(v)) s.varPct += num(v) / 100; else s.varAbs += num(v); }
      else if (k === "sales") s.sales = num(v);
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

function render(src, el) {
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
  "# what if: scenario | name | changes (price 55 sets, price +5 or price -10% changes)",
  "scenario | Raise price to 55 | price 55, sales -8%",
  "scenario | Cheaper supplier | variable cost -2",
  "scenario | Hire a helper | fixed cost +2600, sales +25%",
  "```",
  ""
].join("\n");

class LowpointBreakEven extends obsidian.Plugin {
  async onload() {
    this.registerMarkdownCodeBlockProcessor("breakeven", (src, el) => render(src, el));
    this.addCommand({
      id: "insert-break-even",
      name: "Insert a break even calculator",
      editorCallback: (editor) => editor.replaceSelection(TEMPLATE)
    });
  }
}

module.exports = LowpointBreakEven;
module.exports._test = { parseBlock: parseBlock, calc: calc, template: () => TEMPLATE };
