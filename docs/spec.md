# Spec: the Accountable MVP

This turns `docs/intent.md` into requirements and a design to build from. If the two disagree, the intent wins. The stack is in `docs/TECH_STACK.md` and the look is in the brand skill (`.claude/skills/brand/SKILL.md`).

## Check these first

The intent left these points open. Each has a default that the rest of this spec uses, so building can start without answers. The first four change what a user sees the most.

| # | Question | Default in this spec |
|---|---|---|
| 1 | Which stages does a lost deal count towards in the sales funnel? | Every stage up to the one it was lost from. An open deal counts up to its current stage, and a won deal counts in all of them. |
| 2 | Does something logged on a deal also show on the contact's timeline? | Yes. It is linked to the deal's main contact at that time, and stays with that contact if the main contact changes later. |
| 3 | What happens to the close date when a deal is reopened? | It is cleared and the user is asked for a new one. They can skip it, and the deal then has no close date. |
| 4 | Can the automatic "Moved from..." entries be edited or deleted? | No. They are a record of what happened. Notes, calls and emails can be edited and deleted. |
| 5 | What are the usual probabilities? | New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. Won and Lost can't be changed by hand. |
| 6 | Do deal values have cents? | No. Whole US dollars. A deal with no value yet counts as $0 in totals. |
| 7 | What if a main contact is added to a deal that is already won? | Their status isn't changed. It only changes at the moment a deal is won. |
| 8 | How far back do the monthly charts go? | 12 months, including the current one. |

**Two things to know**

- The first start needs the internet to download the app's libraries. After that it works offline. Fonts come packaged with the app instead of loading from Google.
- Sample dates are set relative to the day the data is created. After a few weeks many deals and follow-ups will look late. Run `npm run seed` before a demonstration, which also discards any changes made.

## Requirements

"SC" is the success criterion in the intent that each group supports.

### Running the app (SC 1, 2, 6)

- **RUN-1** `npm run dev` installs anything missing, starts the backend and frontend, and prints the address to open. Node.js and uv must already be installed, and `docs/STATUS.md` says how.
- **RUN-2** A new database is filled with sample data. An existing one is never refilled on start, even if the user has deleted every record.
- **RUN-3** `npm run seed` puts the sample data back, whether or not the app is running.
- **RUN-4** Every change is saved to disk before the screen reports success, and survives a refresh and a restart.
- **RUN-5** Once installed, the app makes no request to any other computer.
- **RUN-6** Each screen loads within about a second with 500 organizations, contacts, deals and activities.
- **RUN-7** If a port is already in use, starting fails with a message that says which one.

### All tables (SC 2)

- **TAB-1** Organizations, Contacts and Deals each have a search box, sortable columns, an add button, and edit and delete on every row.
- **TAB-2** Search filters as you type, ignores upper and lower case, and matches any part of the text.
- **TAB-3** Clicking a heading sorts ascending, then descending. Blanks always come last. Stage sorts in pipeline order, and value and dates sort as numbers and dates.
- **TAB-4** The record's name opens its page.
- **TAB-5** The table shows how many records match. No matches shows a message and a "Clear search" button.

### Organizations (SC 2, 3)

- **ORG-1** Fields: name (required), website, industry, notes.
- **ORG-2** The table shows name, industry, website, number of contacts, number of deals and open deal value. Search covers name, industry and website.
- **ORG-3** The page shows the details, its contacts and its deals. "Add contact" and "Add deal" start with this organization filled in.
- **ORG-4** Deleting keeps its contacts and deals, with no organization.

### Contacts (SC 2, 3, 5)

- **CON-1** Fields: name (required), email, phone, job title, organization, status. A new contact is a lead unless changed.
- **CON-2** The table shows name, job title, organization, status, email and phone. Search covers all of these except status.
- **CON-3** A filter shows All, Leads, Qualified or Customers, with a count for each. It works together with search.
- **CON-4** The page shows the details, organization, deals where they are the main contact, and timeline.
- **CON-5** Deleting keeps their deals, with no main contact. Activities also linked to a deal are kept. Other activities are deleted.

### Deals (SC 2, 3, 4)

- **DEAL-1** Fields: name (required), organization, main contact, stage, value, probability, close date. A new deal starts at New unless changed.
- **DEAL-2** The table shows name, organization, main contact, stage, value, probability and close date. Search covers name, organization and main contact.
- **DEAL-3** The page shows the details, links to its organization and main contact, expected revenue and timeline.
- **DEAL-4** An open deal is late when its close date is before today. It gets a "Late" label in the table, on its card and on its page.
- **DEAL-5** The close date is labelled "Expected close" for an open deal and "Closed" for a won or lost one.
- **DEAL-6** Deleting keeps the organization and contact. Activities linked to a contact are kept and still show the deleted deal's name. Other activities are deleted.

### Changing a deal's stage (SC 4)

The same rules apply however the stage changes: dragging, editing, or adding a deal straight into a stage.

- **STG-1** The deal takes the new stage's usual probability, unless a different one is entered in the same form. A probability set by hand stays until the next stage change.
- **STG-2** Moving to Won or Lost, including from one to the other, sets the close date to today, unless a different one is entered in the same form. It can be edited later, but can't be blank or in the future.
- **STG-3** Winning a deal makes its main contact a customer. Reopening or losing it later doesn't undo that.
- **STG-4** Moving from Won or Lost to an open stage clears the close date and asks for a new expected one.
- **STG-5** Every change of stage adds one timeline entry, such as "Moved from Proposal to Negotiation". Adding a deal or moving a card within its column adds none.
- **STG-6** All effects of a change are saved together or not at all.

### Pipeline (SC 4)

- **PIPE-1** Six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Every deal has a card showing its name, organization, value, probability, close date and "Late" label.
- **PIPE-2** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh. Cards can also be moved with the keyboard.
- **PIPE-3** The board shows the number, total value and expected revenue of open deals. Each open column shows its own.
- **PIPE-4** The Won and Lost columns show their number and total value. They aren't part of the board's totals.
- **PIPE-5** Totals change the moment a card is dropped. If saving fails, the card and totals go back and a message explains.
- **PIPE-6** Each column has an "Add deal" button that opens the form at that stage.
- **PIPE-7** A deal added to a stage, or moved there through the form, goes to the top of the column.

### Activities and follow-ups (SC 5)

- **ACT-1** Fields: type (note, call or email), description (required), when it happened (starts as now, can't be in the future), optional follow-up date, and whether it's done.
- **ACT-2** An activity can be logged from any contact or deal page, and edited or deleted from any timeline.
- **ACT-3** Timelines are newest first, by when things happened.
- **ACT-4** A follow-up not marked done appears on the dashboard: overdue if its date is before today, otherwise upcoming. Today's are labelled "Due today".
- **ACT-5** Follow-ups can be marked done from the dashboard or timeline. A short message offers "Undo". A done follow-up can be reopened from the timeline.
- **ACT-6** Removing a follow-up date also clears "done".

### Deleting (SC 2)

- **DEL-1** Deleting always asks first, naming the record and what will happen, with real counts. For example: "Delete Northwind Trading? Its 4 contacts and 2 deals will be kept, with no organization."

### Dashboard (SC 6, 7)

- **DASH-1** It shows everything in the dashboard design below, using the formulas in this table.
- **DASH-2** It reflects any change the next time it is shown, without a manual refresh.
- **DASH-3** Follow-ups, recent activity and pipeline stages link to the matching record or board.

| Figure | Formula |
|---|---|
| Open deals | Deals at New, Qualified, Proposal or Negotiation |
| Pipeline value | Sum of the open deals' values |
| Expected revenue | Sum over open deals of value x probability, each deal rounded to the nearest dollar before adding |
| Deals won in a month | Number of Won deals with a close date in that month |
| Revenue won in a month | Sum of those deals' values |
| Funnel value at a stage | Sum of the values of all deals that reached that stage, by the rule in question 1. The last step is Won. |
| Overdue follow-ups | Not done, with a follow-up date before today |

Rounding each deal first means the column figures always add up to the board's.

### Sample data (SC 1)

- **DATA-1** About 25 organizations in at least 6 industries, 60 contacts, 60 deals and 150 activities. All people and companies are invented, and emails use `example.com` addresses.
- **DATA-2** Contacts at every status and deals at every stage. Won and lost deals are spread over the past 12 months, with at least one won in each. Expected closes run over the next 4 months, and 3 to 5 open deals are late.
- **DATA-3** At least 4 overdue follow-ups, 2 due today and 6 in the next two weeks.
- **DATA-4** The data is the same each time apart from the dates, and follows the rules above. For example, a won deal's main contact is a customer, and timelines match each deal's stage.

### Quality (SC 7, 8)

- **QUAL-1** Designed for 1280 to 1920 px wide screens, in light mode. At 1280 px the page itself doesn't scroll sideways, though the board may scroll inside its own area.
- **QUAL-2** Everything works by keyboard with a visible focus ring. Text contrast is at least 4.5:1. Color is never the only sign of a state.
- **QUAL-3** Every screen has a loading, empty and error state. The error state has a "Try again" button.
- **QUAL-4** No errors or warnings in the browser console.

## Look and feel

### Overall

A Midnight sidebar holds the name "Accountable" and the five sections. Content sits in white rounded panels on the `#F0F4F5` page. Panels have no outline and no edge borders. Spacing and a very soft shadow separate them. There are no gradients.

The dashboard gets the boldest treatment. The other screens stay quiet so the records are easy to read.

### Color

| Use | Color |
|---|---|
| Main button | Sea Green `#06D6A0`, Midnight text |
| Text | Midnight `#073B4C`, quieter text `#4A6B78` |
| Links | Dark Cerulean `#0D6A89` |
| Input outlines | `#6F8B96` |
| Delete button, errors | Dark Raspberry `#B8274B`, white text |
| Focus ring | 2 px Midnight, or Sea Mist on the sidebar |

White on the brand's Cerulean (3.96:1) and Raspberry (3.62:1) is too faint for small text. Small labels use a pale tint with a darkened version of the color. All of these pairs were calculated at 5.2:1 or better:

| Label | Text | Background |
|---|---|---|
| Green | `#04725A` | `#DDF8F0` |
| Marigold | `#7D5600` | `#FFF3DA` |
| Coral | `#9A3F1D` | `#FEE9E2` |
| Cerulean | `#0D6A89` | `#E0F1F6` |
| Raspberry | `#B8274B` | `#FDE8ED` |

**Stages:** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean, the brand's order. Won is solid Midnight with white text. Lost is grey `#E3EAEC` with Midnight text. The stage name always appears with its color, because Marigold and Coral are hard to tell apart alone.

**Contact status:** lead is Marigold, qualified is Cerulean, customer is Green.

**Late and overdue:** Raspberry, always with the word. Raspberry isn't used for anything decorative.

### Type

| Use | Font |
|---|---|
| Headings, labels and body | Instrument Sans: page titles 28 px, panel titles 18 px, body 15 px, smallest 13 px |
| Money, dates, percentages and counts | JetBrains Mono, right-aligned in number columns |
| The date line on the dashboard and empty-state messages | Instrument Serif, 22 px or larger |

Money is written `$48,000` in tables and cards. A label near each total or chart says "US dollars". Large chart axis values are shortened, such as `$120K`. Dates are written `22 Dec 2026`.

### Dashboard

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

- **Lead panel:** the one dark panel on the page. Expected revenue is the largest number in the app, at 56 px. Below it, one bar shows open pipeline value split by stage in the stage colors, with small gaps. The name, value and expected revenue of each stage sit underneath. Choosing a stage opens the pipeline board.
- **Revenue won:** line chart, 12 months, Cerulean, with the current month's point labelled.
- **Deals won:** bar chart, the same 12 months, Sea Green, with the number above each bar. It is separate from revenue because dollars and counts need different scales.
- **Sales funnel:** New, Qualified, Proposal, Negotiation and Won in a single Cerulean hue. Each step is labelled with its value and its percentage of the first step.
- **Follow-ups:** oldest first, each with a "Done" checkbox, description, linked record and date. All of them are listed, and the panel scrolls.
- **Recent activity:** the 10 latest entries, including stage changes.

Charts show exact figures on hover and on keyboard focus, and have a "View as table" button. Charts and numbers don't animate on load, apart from one short fade that is skipped when the computer asks for reduced motion.

### Other screens

- **Tables:** title and count, then search, filter and add button in one row, then the table in one panel. The heading row stays in view while scrolling. Rows are separated by space and a hover tint. Edit and delete are icon buttons with names for screen readers.
- **Record pages:** details in a narrower left panel, linked records and timeline on the right. "Log activity" is the main button on contacts and deals.
- **Pipeline:** totals across the top, then six columns that each scroll. Each column's heading carries its stage color. A dragged card lifts slightly and a gap shows where it will land.
- **Forms:** a dialog, with only the name marked required. Errors appear beside the field and keep what was typed. Closing a changed form asks first. Choosing a stage updates the probability and close date fields straight away, so the user sees them before saving. Choosing a contact fills in a blank organization.
- **Messages:** "Deal saved", "Couldn't save the deal. Check that Accountable is still running, then try again."

## Technical design

### Structure

```text
package.json           npm scripts and the frontend workspace
pyproject.toml, uv.lock
scripts/               the install check run before npm run dev
backend/app/           main, config, db, tables, schemas, seed
  routes/              one file per kind of record, plus dashboard
  services/            the rules: deals, activities, deletion, dashboard
backend/tests/
frontend/src/          pages, components, api, lib, theme
e2e/
data/accountable.db    created on first start, ignored by Git
```

Routes check the input and call a service. Services hold all the rules, and each change runs in one transaction. The frontend repeats only what it needs for instant feedback, and the backend's answer always replaces it.

### Libraries

| Job | Library |
|---|---|
| Pages and addresses | React Router |
| Loading, caching and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | `@dnd-kit/core` and `@dnd-kit/sortable` |
| Dialogs, menus and other controls | Radix UI |
| Forms | React Hook Form |
| Styling | Tailwind CSS, with the brand colors as theme values |
| Icons, short messages | Lucide, Sonner |
| Fonts | Fontsource packages for the three brand fonts |
| Starting both parts together | concurrently |

dnd-kit's newer package, `@dnd-kit/react`, is still at version 0.5, so this uses the older stable pair. They were last released in December 2024 and accept React 19, but try them on the board early.

### Data

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `close_date`, `lost_from_stage`, `position`, `created_at` |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `deleted_deal_name`, `description`, `happened_at`, `follow_up_date`, `done`, `created_at` |

- `value` is a whole number of dollars from 0 to 1,000,000,000, or blank. `probability` is a whole number from 0 to 100.
- `activities.type` is `note`, `call`, `email` or `stage_change`. Only the app creates `stage_change`. Each activity has a contact, a deal or both.
- `lost_from_stage` is the open stage a deal was in when it was lost, for the funnel. A deal added as Lost, or moved from Won to Lost, has none: it counts at New only. Reopening clears it.
- `position` is the card's place in its column, from 0. A move renumbers the columns it affects.
- Links use foreign keys that set themselves to blank on delete. The deletion service first removes activities that would be left with neither link, and saves the deal's name on those that stay.
- Foreign keys are switched on for each connection with Python's `sqlite3.Connection.setconfig`, which avoids raw SQL.
- Times are stored in UTC and shown in local time. Close and follow-up dates are plain dates. "Today" is the computer's local date and comes from one backend function that tests can replace.
- Expected revenue uses whole-number arithmetic in both languages: `floor((value x probability + 50) / 100)`.

### API

All under `/api`, in JSON.

| Endpoint | Purpose |
|---|---|
| `GET`, `POST` `/organizations`, `/contacts`, `/deals` | List all, or add one |
| `GET`, `PATCH`, `DELETE` `/{kind}/{id}` | Open, edit or delete one |
| `GET` `/{kind}/{id}/delete-impact` | Counts for the delete question |
| `POST` `/deals/{id}/move` | `{ stage, before_deal_id }`, where a blank `before_deal_id` means the end of the column |
| `GET` `/activities?contact_id=` or `?deal_id=` | A timeline |
| `POST` `/activities`, `PATCH`, `DELETE` `/activities/{id}` | Log, edit, mark done or delete |
| `GET` `/dashboard` | Every dashboard figure in one answer |

- Lists return every record with the names of linked ones. Search, sort and filter happen in the browser, which is quick enough for 500.
- Invalid input returns 422 with a message for each field. A missing record returns 404, and its page says it no longer exists, with a link back to the list.
- Moving a card updates the screen first, then saves. Moves are sent one at a time, in order.
- Any saved change marks the related lists, pages and dashboard as out of date so they reload.
- Website links open only `http` and `https` addresses. `https://` is added when missing.
- The app listens only on this computer (`127.0.0.1`), backend on 8000 and frontend on 5173.
- Resetting replaces the records in one transaction and keeps the file, because Windows won't delete a file that is in use.

## Testing

`npm test` runs all three suites, always on temporary databases. The browser tests use ports from 8100 and 5273 upwards, one pair for each test worker, so they can run beside the app.

- **Backend (pytest):** every STG and deletion rule, card order, dashboard formulas against a small hand-worked set, dates around today and month ends, reset, and that a restart doesn't refill an emptied database.
- **Frontend (Vitest):** sorting with blanks, search and filter, money and date formats, column totals after a move, and form behavior.
- **Browser (Playwright in Chrome):** each success criterion from 1 to 6, including dragging within and between columns, a refresh and a restart, and failed saves. Every test fails on a console error or a request to another computer. One run uses 500 of each record and checks each screen's load time.
- **By hand (SC 8):** use every section and action in a real browser, and look at each screen at 1280 and 1440 px, before calling the MVP done.

## Build order

1. Project setup, database, sample data and one-command start.
2. Stage, deletion and activity rules, with the API and backend tests.
3. App frame and theme, then the three tables, forms and record pages.
4. Timelines and follow-ups.
5. Pipeline board. Try drag and drop first, as it carries the most risk.
6. Dashboard.
7. Speed check with 500 records, visual polish and the full walkthrough.

All five sections work by the end of step 6, in line with the intent's priority if time runs short.
