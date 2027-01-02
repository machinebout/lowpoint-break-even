# Lowpoint Break Even

How many sales do you need each month to cover your costs? Write your price, your cost per unit and your fixed costs in a `breakeven` code block, and the plugin shows your break even point in units and in sales, your margin per unit, your profit at the sales you expect, and how far sales could fall before you lose money. Add what if cases (raise the price, find a cheaper supplier, hire someone) and compare them in one table.

![Break even in a note](https://raw.githubusercontent.com/machinebout/lowpoint-break-even/main/images/break-even.png)

## Quick start

Run **Lowpoint Break Even: Insert a break even calculator** from the command palette. It inserts an example block. Change the numbers to yours.

## Block format

One item per line. Lines starting with `#` are comments.

````
```breakeven
currency: USD
unit: order
period: month
price: 48
variable cost: 14
variable cost: 4%
fixed cost | 4200 | Salaries
fixed cost | 1100 | Rent
sales: 210
target profit: 2500
scenario | Raise price to 55 | price 55, sales -8%
scenario | Cheaper supplier | variable cost -2
scenario | Hire a helper | fixed cost +2600, sales +25%
```
````

| Line | Meaning |
| --- | --- |
| `price:` | Selling price per unit. |
| `variable cost:` | Cost per unit (materials, shipping). A percent such as `4%` is taken from the price (card or platform fees). Several lines add up. |
| `fixed cost \| amount \| name` | Costs you pay every period whatever you sell. Use as many lines as you like. |
| `sales:` | Units you expect to sell per period (optional). Adds profit and margin of safety. |
| `target profit:` | Optional. Shows the units and sales you need to reach it. |
| `step:` | Size of each move in What moves your break even, in percent (default 10, 1 to 50). |
| `unit:` / `period:` / `currency:` | Labels only (defaults: unit, month, none). |
| `scenario \| name \| changes` | A what if case. `price 55` sets a value, `price +5` or `price -10%` changes it. Works for `price`, `variable cost`, `fixed cost` and `sales`. |

Break even = fixed costs / (price minus cost per unit), rounded up to whole units. If the cost per unit is higher than the price, the plugin tells you there is no break even point. Lines the plugin cannot read are listed under the result, never silently dropped.

**What moves your break even**: under every block the plugin tries each move alone, by `step:` percent (default 10): raising the price, cutting the cost per unit, and cutting each fixed cost line. Free: how far your best single move lowers your break even (and the profit it gives at your sales). Pro: which move it is, the full table of every move, and the table in Copy as Markdown.

## Lowpoint Pro (optional, paid)

The calculator is free and complete. [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-pro-obsidian) (US$12, one time) shows **which move lowers your break even most** (the full What moves your break even table, see above) and adds two buttons under each block: **Copy as Markdown** (summary and case table, ready to paste into a pricing note, a partner email or a monthly review) and **Export CSV** (saves the case table next to your note for Excel or Google Sheets). It also includes 6 ready money notes for common business types. Without a key the buttons only explain Pro.

To turn Pro on, paste your key in Settings > Lowpoint Break Even and press Verify.

## Privacy and network use

Everything is calculated in your vault. The plugin collects nothing, has no telemetry and needs no account. It makes exactly one kind of network request: when YOU press Verify for a Lowpoint Pro license key, the key and the product id are sent to Gumroad's license API (`https://api.gumroad.com/v2/licenses/verify`) to confirm the purchase. Nothing else is ever sent.

## Related

New: [Lowpoint Price](https://community.obsidian.md/plugins/lowpoint-price) (what a price increase or a discount does to profit), [Lowpoint Sales Goal](https://community.obsidian.md/plugins/lowpoint-sales-goal) (leads and deals needed for a revenue goal) and [Lowpoint Cash Cycle](https://community.obsidian.md/plugins/lowpoint-cash-cycle) (cash tied up in unpaid invoices and stock). The same Lowpoint Pro key works in all of them.

- Months of runway and burn rate: [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (free plugin).
- Subscription revenue, churn, LTV and CAC payback: [Lowpoint MRR](https://community.obsidian.md/plugins/lowpoint-mrr) (free plugin).
- What hourly and day rate to charge as a freelancer: [Lowpoint Rate](https://community.obsidian.md/plugins/lowpoint-rate) (free plugin).
- True cost of a new hire, payback month and cash needed: [Lowpoint Hire](https://community.obsidian.md/plugins/lowpoint-hire) (free plugin).
- Week by week cash planning: [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (free plugin).
- Paid, optional: [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-cash-flow-forecast), US$29 one time: an Excel workbook and an offline app with a 13 week forecast and a stress test (late payers, lost customers). The plugin is complete without it.

## License

MIT

## Support

This plugin is free and stays free. If it saves you time, you can leave a tip of any amount here: https://machinebout.gumroad.com/l/support-obsidian-plugins . A tip unlocks nothing; it helps pay for fixes and new features.
