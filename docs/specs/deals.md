# Deals

- **DEAL-1** Fields: name (required), organization, main contact, stage, value, probability, close date. A new deal starts at New unless changed. Values are whole US dollars, and a deal with no value counts as $0 in totals.
- **DEAL-2** The table shows name, organization, main contact, stage, value, probability and close date. Search covers name, organization and main contact.
- **DEAL-3** The page shows the details, who added it and who last changed it, links to its organization and main contact, expected revenue and timeline.
- **DEAL-4** An open deal is late when its close date is before today. It gets a "Late" label in tables and lists, on its card and on its page.
- **DEAL-5** The close date is labelled "Expected close" for an open deal and "Closed" for a won or lost one. The deals table, which mixes both, says "Close date".
- **DEAL-6** Deleting keeps the organization and contact. Activities linked to a contact are kept and still show the deleted deal's name. Other activities are deleted.

## Changing a deal's stage

The stages are New, Qualified, Proposal and Negotiation, which are open, then Won and Lost. The same rules apply however the stage changes: dragging, editing, or adding a deal straight into a stage.

- **STG-1** The deal takes the new stage's usual probability, unless a different one is entered in the same form. A probability set by hand stays until the next stage change. Won and Lost can't be changed by hand.

  | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|
  | 10% | 25% | 50% | 75% | 100% | 0% |

- **STG-2** Moving to Won or Lost, including from one to the other, sets the close date to today, unless a different one is entered in the same form. It can be edited later, but can't be blank or in the future. A date already saved isn't checked again when something else is edited.
- **STG-3** Winning a deal makes its main contact a customer. Reopening or losing it later doesn't undo that, and the status can be changed by hand. Adding a main contact to a deal already won doesn't change their status.
- **STG-4** Moving from Won or Lost to an open stage clears the close date and asks for a new expected one. The user can skip it, and the deal then has no close date. Moving between open stages keeps the date.
- **STG-5** Every change of stage adds one timeline entry, such as "Moved from Proposal to Negotiation". Adding a deal or moving a card within its column adds none.
- **STG-6** All effects of a change are saved together or not at all.
