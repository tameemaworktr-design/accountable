# Dashboard

- **DASH-1** It shows everything in the dashboard design below, using the formulas in this table.
- **DASH-2** It reflects any change the next time it is shown, without a manual refresh. Left open past midnight, it moves on to the new day's figures.
- **DASH-3** Follow-ups, recent activity and pipeline stages link to the matching record or board.

| Figure | Formula |
|---|---|
| Open deals | Deals at New, Qualified, Proposal or Negotiation |
| Pipeline value | Sum of the open deals' values |
| Expected revenue | Sum over open deals of value x probability, each deal rounded to the nearest dollar before adding |
| Deals won in a month | Number of Won deals with a close date in that month |
| Revenue won in a month | Sum of those deals' values |
| Funnel value at a stage | Sum of the values of all deals that reached that stage. The last step is Won. |
| Funnel percentage | A step's value as a share of the first step's, to the nearest whole percent |
| Overdue follow-ups | Not done, with a follow-up date before today |

Rounding each deal first means the column figures always add up to the board's.

In the funnel, an open deal counts up to its current stage and a won deal counts in every step. A lost deal counts up to the stage it was lost from. If it was added as Lost, or moved from Won to Lost, it counts at New only.

## Design

```text
+----------+-----------------------------------------------------------+
| Sidebar  | Dashboard                             Tuesday 22 December |
|          | +-------------------------------------------------------+ |
|          | | MIDNIGHT PANEL                                        | |
|          | | Expected revenue   Pipeline value  Won this month     | |
|          | | $412,300           $986,000        $74,000 / 3 deals  | |
|          | | [ New    | Qualified   | Proposal      | Negotiation] | |
|          | +-------------------------------------------------------+ |
|          | +---------------------------+ +-------------------------+ |
|          | | Revenue won (line)        | | Deals won (bars)        | |
|          | +---------------------------+ +-------------------------+ |
|          | +---------------------------+ +-------------------------+ |
|          | | Sales funnel              | | Follow-ups              | |
|          | |                           | | Overdue, then upcoming  | |
|          | +---------------------------+ +-------------------------+ |
|          | +-------------------------------------------------------+ |
|          | | Recent activity                                       | |
|          | +-------------------------------------------------------+ |
+----------+-----------------------------------------------------------+
```

- **Lead panel:** the one dark panel on the page in light mode, and the one Midnight panel in dark mode. Expected revenue is the largest number in the app, at 56 px. Below it, one bar shows open pipeline value split by stage in the stage colors, with small gaps. The name, value and expected revenue of each stage sit underneath. Choosing a stage opens the pipeline board.
- **Revenue won:** line chart in Cerulean with a pale fill below it, covering 12 months including the current one, whose point is labelled.
- **Deals won:** bar chart, the same 12 months, Sea Green, with the number above each bar. It is separate from revenue because dollars and counts need different scales.
- **Sales funnel:** New, Qualified, Proposal, Negotiation and Won in a single Cerulean hue. Each step is labelled with its value and its percentage of the first step.
- **Follow-ups:** in two groups, overdue and upcoming, each with a count and oldest first. Each follow-up has a "Done" checkbox, description, linked record and date. All of them are listed, and the panel scrolls.
- **Recent activity:** the 10 latest entries, including stage changes, each with who added it.

Charts show exact figures on hover. The line and bar charts also show them with the arrow keys, and the funnel's are always written beside it. Each chart has a "View as table" button. In dark mode the lines, bars and funnel keep their colors, and the axis text, grid lines and gaps between funnel steps change to suit black. Charts and numbers don't animate on load. Pages and dialogs have one short fade, which is skipped when the computer asks for reduced motion.
