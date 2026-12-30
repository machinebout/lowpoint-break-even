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
| `unit:` / `period:` / `currency:` | Labels only (defaults: unit, month, none). |
| `scenario \| name \| changes` | A what if case. `price 55` sets a value, `price +5` or `price -10%` changes it. Works for `price`, `variable cost`, `fixed cost` and `sales`. |

Break even = fixed costs / (price minus cost per unit), rounded up to whole units. If the cost per unit is higher than the price, the plugin tells you there is no break even point. Lines the plugin cannot read are listed under the result, never silently dropped.

## Privacy

Everything is calculated in your vault. The plugin makes no network requests, collects nothing, needs no account and is free.

## Related

- Months of runway and burn rate: [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (free plugin).
- Week by week cash planning: [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (free plugin).
- Paid, optional: [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-cash-flow-forecast), US$29 one time: an Excel workbook and an offline app with a 13 week forecast and a stress test (late payers, lost customers). The plugin is complete without it.

## License

MIT
