# Spec: Accountable

This describes the whole product as it stands today, and it is the authority on what Accountable does. Each change updates it, so it always matches the code. The stack is in `docs/TECH_STACK.md` and the look builds on the brand skill (`.claude/skills/brand/SKILL.md`).

Requirements have IDs, such as STG-2, that code, tests and plans can refer to. Keep an ID's meaning when editing, and give new requirements new IDs.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a sales CRM for one person, running on their own computer. It does the everyday CRM essentials well, and should feel sharp, modern and professional. It is meant to grow into a full business management system, including ERP.

Today it is a demonstration, used in the role of one salesperson working at a laptop or desktop every day. No real business depends on it yet, and no other systems are connected to it.

It has five sections:

- **Dashboard**, the landing page: how sales are going, what happened lately and what needs following up.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the lead status, so there is no separate list of leads.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

It keeps four kinds of record:

- **Organization**: has many contacts and many deals.
- **Contact**: a person, who can belong to one organization.
- **Deal**: a potential sale, which can have one organization and one main contact.
- **Activity**: a note, call or email logged on a contact or deal, which can have a follow-up date. The app adds an entry of its own when a deal changes stage.

Links between records are optional, so a deal can be added before its organization or main contact is known.

### Not in the product

- Starting with an empty database. Sample records can be deleted by hand.
- Sign-in, user accounts, several users, or a record of who did what
- Use from any computer other than the one it runs on
- A layout for phones
- Following the computer's own dark mode setting
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields, or changing the pipeline stages
- Importing or exporting data

## Requirements

### Running the app

- **RUN-1** `npm run dev` installs anything missing, starts the backend and frontend, and prints the address to open. Node.js and uv must already be installed. If either is missing, or Node.js is too old, a message says what to install.
- **RUN-2** A new database is filled with sample data. An existing one is never refilled on start, even if the user has deleted every record. A first start that is interrupted never leaves a half-filled database.
- **RUN-3** `npm run seed` puts the sample data back and discards every change, whether or not the app is running.
- **RUN-4** Every change is saved to disk before the screen reports success, and survives a refresh and a restart.
- **RUN-5** The first start needs the internet to download libraries. After that, the app makes no request to any other computer. Fonts come packaged with it.
- **RUN-6** Each screen loads within about a second with 500 organizations, contacts, deals and activities.
- **RUN-7** If a port is already in use, starting fails with a message that says which one.

### All tables

- **TAB-1** Organizations, Contacts and Deals each have a search box, sortable columns, an add button, and edit and delete on every row.
- **TAB-2** Search filters as you type, ignores upper and lower case and spaces around the text, and matches any part of a field.
- **TAB-3** A table starts sorted by name. Clicking a heading sorts ascending, then descending. Blanks always come last. Stage sorts in pipeline order, status as lead, qualified, customer, and value and dates as numbers and dates.
- **TAB-4** The record's name opens its page. Linked organizations and contacts open theirs.
- **TAB-5** The table shows how many records match. A search with no matches shows a message and a "Clear search" button.

### Organizations

- **ORG-1** Fields: name (required), website, industry, notes.
- **ORG-2** The table shows name, industry, website, number of contacts, number of deals and open deal value. Search covers name, industry and website.
- **ORG-3** The page shows the details, open deal value, its contacts and its deals. "Add contact" and "Add deal" start with this organization filled in.
- **ORG-4** Deleting keeps its contacts and deals, with no organization.

### Contacts

- **CON-1** Fields: name (required), email, phone, job title, organization, status (lead, qualified or customer). A new contact is a lead unless changed.
- **CON-2** The table shows name, job title, organization, status, email and phone. Search covers all of these except status.
- **CON-3** A filter shows All, Leads, Qualified or Customers, with a count for each. It works together with search.
- **CON-4** The page shows the details, organization, deals where they are the main contact, and timeline. "Add deal" starts with this contact and their organization filled in.
- **CON-5** Deleting keeps their deals, with no main contact. Activities also linked to a deal are kept. Other activities are deleted.

### Deals

- **DEAL-1** Fields: name (required), organization, main contact, stage, value, probability, close date. A new deal starts at New unless changed. Values are whole US dollars, and a deal with no value counts as $0 in totals.
- **DEAL-2** The table shows name, organization, main contact, stage, value, probability and close date. Search covers name, organization and main contact.
- **DEAL-3** The page shows the details, links to its organization and main contact, expected revenue and timeline.
- **DEAL-4** An open deal is late when its close date is before today. It gets a "Late" label in tables and lists, on its card and on its page.
- **DEAL-5** The close date is labelled "Expected close" for an open deal and "Closed" for a won or lost one. The deals table, which mixes both, says "Close date".
- **DEAL-6** Deleting keeps the organization and contact. Activities linked to a contact are kept and still show the deleted deal's name. Other activities are deleted.

### Changing a deal's stage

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

### Pipeline

- **PIPE-1** Six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Every deal has a card showing its name, organization, value, probability, close date and "Late" label. The name opens the deal's page.
- **PIPE-2** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh. Cards can also be moved with the keyboard: Space picks up and drops, Left and Right go to the next column, Up and Down go one place, and Escape cancels.
- **PIPE-3** The board shows the number, total value and expected revenue of open deals. Each open column shows its own.
- **PIPE-4** The Won and Lost columns show their number and total value. They aren't part of the board's totals.
- **PIPE-5** Totals change the moment a card is dropped. If saving fails, the card and totals go back and a message explains, including when the board has changed in another tab.
- **PIPE-6** Each column has an "Add deal" button that opens the form at that stage.
- **PIPE-7** A deal added to a stage, or moved there through the form, goes to the top of the column.

### Activities and follow-ups

- **ACT-1** Fields: type (note, call or email), description (required), when it happened (starts as now, can't be in the future), optional follow-up date, and whether the follow-up is done.
- **ACT-2** An activity can be logged from any contact or deal page, and edited or deleted from any timeline. The automatic stage entries can't be edited or deleted, as they are a record of what happened.
- **ACT-3** Timelines are newest first, by when things happened.
- **ACT-4** A follow-up not marked done appears on the dashboard: overdue if its date is before today, otherwise upcoming. Today's are labelled "Due today". Timelines label overdue ones and today's too.
- **ACT-5** Follow-ups can be marked done from the dashboard or timeline, and reopened from the timeline. A short message offers "Undo" each time.
- **ACT-6** Removing a follow-up date also clears "done".
- **ACT-7** Something logged on a deal also shows on the timeline of the deal's main contact at that time. It stays with that contact if the main contact changes later. Stage entries work the same way.

### Deleting

- **DEL-1** Deleting always asks first, naming the record and what will happen, with real counts. For example: "Delete Northwind Trading?" with "Its 4 contacts and 2 deals will be kept, with no organization." Deleting an activity asks too, quoting its description and naming the timelines it will leave.
- **DEL-2** Deleting never removes other organizations, contacts or deals. An activity goes only when it has no contact or deal left, or is deleted itself.
- **DEL-3** Deleting can't be undone. The address of a deleted record is never reused for a new one.

### Dashboard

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

### Sample data

- **DATA-1** 25 organizations in 10 industries, 60 contacts, 60 deals and 150 activities. All people and companies are invented, and emails use `example.com` addresses.
- **DATA-2** Contacts at every status and deals at every stage. Won and lost deals are spread over the past 12 months, with at least one won in each. Expected closes run over the next 4 months, and 4 open deals are late.
- **DATA-3** 5 overdue follow-ups, 2 due today and 16 more in the next two weeks.
- **DATA-4** The data is the same each time apart from the dates, and follows the rules above. For example, a won deal's main contact is a customer, and timelines match each deal's stage.
- **DATA-5** Dates are set relative to the day the data is created, so after a few weeks many deals and follow-ups look late. Run `npm run seed` before a demonstration.

### Light and dark mode

- **MODE-1** The app has a light and a dark mode. It starts in light mode, whatever the computer's own setting is.
- **MODE-2** A small icon button at the top of the sidebar, beside the name "Accountable", switches the mode on every page. It has no visible label, so it has a name for screen readers.
- **MODE-3** The switch happens straight away, without a reload, and keeps the page and anything typed as they are.
- **MODE-4** The choice is remembered in the browser. It survives a refresh, a restart and `npm run seed`, and each browser keeps its own. A page opens in the remembered mode, with no flash of the other one.
- **MODE-5** Everything on the screen follows the mode, including charts, dialogs, form controls and messages.

### Quality

- **QUAL-1** Designed for 1280 to 1920 px wide screens, in light and dark mode. At 1280 px the page itself doesn't scroll sideways, even with very long names, though the board may scroll inside its own area.
- **QUAL-2** Everything works by keyboard with a visible focus ring. A dialog starts on its first field and gives focus back when it closes. Text contrast is at least 4.5:1 in both modes. Color is never the only sign of a state.
- **QUAL-3** Every screen has a loading, empty and error state. The error state has a "Try again" button.
- **QUAL-4** No errors or warnings in the browser console.
- **QUAL-5** A missing record or unknown address shows a page that says so, with a link back.

## Look and feel

### Overall

A Midnight sidebar holds the name "Accountable", the light and dark mode button and the five sections, with the current one in Sea Green. Content sits in white rounded panels on the `#F0F4F5` page. Panels have no outline and no edge borders. Spacing and a very soft shadow separate them. There are no gradients.

Dark mode keeps the same layout, type and spacing, with black panels on a `#04232E` page.

The dashboard gets the boldest treatment. The other screens stay quiet so the records are easy to read.

### Color

The colors of both modes are theme values in `frontend/src/theme.css`, the only place a color is set. This section gives the light mode colors, then what changes in dark mode.

| Use | Color |
|---|---|
| Main button | Sea Green `#06D6A0`, Midnight text |
| Text | Midnight `#073B4C`, quieter text `#4A6B78` |
| Links | Dark Cerulean `#0D6A89` |
| Input outlines | `#6F8B96` |
| Delete button, errors | Dark Raspberry `#B8274B`, white text on the button |
| Focus ring | 2 px Midnight, or Sea Mist on dark areas |

White on the brand's Cerulean (3.96:1) and Raspberry (3.62:1) is too faint for small text, so solid areas with white text use the dark versions. Small labels use a pale tint with a darkened version of the color. All of these pairs were calculated at 5.2:1 or better:

| Label | Text | Background |
|---|---|---|
| Green | `#04725A` | `#DDF8F0` |
| Marigold | `#7D5600` | `#FFF3DA` |
| Coral | `#9A3F1D` | `#FEE9E2` |
| Cerulean | `#0D6A89` | `#E0F1F6` |
| Raspberry | `#B8274B` | `#FDE8ED` |

**Stages:** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean, the brand's order. Won is solid Midnight with white text. Lost is grey `#E3EAEC` with Midnight text. The Negotiation column's heading uses Dark Cerulean with white text. The stage name always appears with its color, because Marigold and Coral are hard to tell apart alone.

**Contact status:** lead is Marigold, qualified is Cerulean, customer is Green.

**Late and overdue:** Raspberry, always with the word. Raspberry isn't used for anything decorative. "Due today" is Marigold.

#### Dark mode

| Use | Color |
|---|---|
| Page | `#04232E` |
| Panels, cards and dialogs | Black `#000000` |
| Main button | Sea Green `#06D6A0`, Midnight text, as in light mode |
| Text | Sea Mist `#CDD8DB`, quieter text `#9DB2BA` |
| Links | `#5CC0E0` |
| Input outlines | `#6F8B96`, as in light mode |
| Delete button | Dark Raspberry `#B8274B`, white text, as in light mode |
| Errors | `#FF8FA8` |
| Focus ring | 2 px Sea Mist everywhere |

Labels swap to a dark tint with a lightened version of the color. All of these text pairs were calculated at 5.4:1 or better, on black, the page and Midnight where they are used:

| Label | Text | Background |
|---|---|---|
| Green | `#5FE8C4` | `#04392F` |
| Marigold | `#FFD27A` | `#3D2C05` |
| Coral | `#FBB199` | `#42200F` |
| Cerulean | `#7CCCE6` | `#0A3442` |
| Raspberry | `#FF9DB3` | `#47121F` |

**What stays Midnight:** the sidebar, the dashboard's lead panel, the Won stage and the pop-up messages, all with the same text colors as in light mode.

**Stages:** the column headings keep their light mode colors, apart from Lost, which is `#2B3F47` with Sea Mist text. The counts in the Negotiation and Lost headings sit on a darker patch. Stage and status labels use the table above.

**Things that float:** a soft shadow doesn't show on black. Dialogs sit on a Midnight backdrop, and chart hover boxes, a dragged card and plain buttons are Midnight. Dialogs, hover boxes and a dragged card also have a soft Midnight glow, so their edges can be seen.

### Type

| Use | Font |
|---|---|
| Headings, labels and body | Instrument Sans: page titles 28 px, panel titles 18 px, body 15 px, smallest 13 px |
| Money, dates, percentages and counts | JetBrains Mono, right-aligned in number columns |
| The date line on the dashboard and empty-state messages | Instrument Serif, 22 px or larger |

Money is written `$48,000` in tables and cards. A label near each total or chart says "US dollars" or "US$". Large chart axis values are shortened, such as `$120K`. Dates are written `22 Dec 2026`. Timeline entries show the time too, with "Today" or "Yesterday" for recent ones.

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

- **Lead panel:** the one dark panel on the page in light mode, and the one Midnight panel in dark mode. Expected revenue is the largest number in the app, at 56 px. Below it, one bar shows open pipeline value split by stage in the stage colors, with small gaps. The name, value and expected revenue of each stage sit underneath. Choosing a stage opens the pipeline board.
- **Revenue won:** line chart in Cerulean with a pale fill below it, covering 12 months including the current one, whose point is labelled.
- **Deals won:** bar chart, the same 12 months, Sea Green, with the number above each bar. It is separate from revenue because dollars and counts need different scales.
- **Sales funnel:** New, Qualified, Proposal, Negotiation and Won in a single Cerulean hue. Each step is labelled with its value and its percentage of the first step.
- **Follow-ups:** in two groups, overdue and upcoming, each with a count and oldest first. Each follow-up has a "Done" checkbox, description, linked record and date. All of them are listed, and the panel scrolls.
- **Recent activity:** the 10 latest entries, including stage changes.

Charts show exact figures on hover. The line and bar charts also show them with the arrow keys, and the funnel's are always written beside it. Each chart has a "View as table" button. In dark mode the lines, bars and funnel keep their colors, and the axis text, grid lines and gaps between funnel steps change to suit black. Charts and numbers don't animate on load. Pages and dialogs have one short fade, which is skipped when the computer asks for reduced motion.

### Other screens

- **Tables:** title and count, then search, filter and add button in one row, then the table in one panel. The heading row stays in view while scrolling. Rows are separated by space and a hover tint. Edit and delete are icon buttons with names for screen readers.
- **Record pages:** a link back to the list, with edit and delete at the top. Details are in a narrower left panel, with linked records and the timeline on the right. "Log activity" is the main button on contacts and deals.
- **Pipeline:** totals across the top, then six columns that each scroll. Each column's heading carries its stage color. A dragged card lifts slightly and a gap shows where it will land.
- **Forms:** a dialog, with required fields marked. Errors appear beside the field and keep what was typed. Closing a changed form asks first. In the deal form, choosing a stage updates the probability and close date fields straight away, so the user sees them before saving. Choosing a contact fills in a blank organization.
- **Messages:** "Deal saved", "Couldn't save the deal. Check that Accountable is still running, then try again."

## Technical design

### Structure

```text
package.json           npm scripts and the frontend workspace
pyproject.toml, uv.lock
scripts/               the install and port check, and the wait for the backend
backend/app/           main, config, db, tables, schemas, errors, clock, stages, seed, sample_data
  routes/              one file per kind of record, plus dashboard
  services/            the rules: deals, activities, deletion, dashboard, records
backend/tests/
frontend/src/          pages, components, api, lib, theme.css
e2e/                   browser tests
data/accountable.db    created on first start, ignored by Git
```

Routes check the input and call a service. Services hold the rules, and each change runs in one transaction, one change at a time. The frontend repeats only what it needs for instant feedback, and the backend's answer always replaces it.

### Libraries

| Job | Library |
|---|---|
| Pages and addresses | React Router |
| Loading, caching and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | `@dnd-kit/core` and `@dnd-kit/sortable` |
| Dialogs | Radix UI |
| Forms | React Hook Form |
| Styling | Tailwind CSS, with the brand colors as theme values |
| Icons, short messages | Lucide, Sonner |
| Fonts | Fontsource packages for the three brand fonts |
| Starting both parts together | concurrently |

### Data

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `close_date`, `lost_from_stage`, `position`, `created_at` |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `deleted_deal_name`, `description`, `happened_at`, `follow_up_date`, `done`, `created_at` |

- `value` is a whole number of dollars from 0 to 1,000,000,000, or blank. `probability` is a whole number from 0 to 100.
- Text is limited to 200 characters, a website to 500, and notes and descriptions to 5,000. Spaces at either end are removed.
- `activities.type` is `note`, `call`, `email` or `stage_change`. Only the app creates `stage_change`. Each activity has a contact, a deal or both.
- `lost_from_stage` is the open stage a deal was in when it was lost, for the funnel. It is blank for a deal added as Lost or moved from Won to Lost. Leaving Lost clears it.
- `position` is the card's place in its column, from 0. A move, an added deal or a deletion renumbers the columns it affects.
- Links use foreign keys that set themselves to blank on delete. The deletion service first removes activities that would be left with neither link, and saves the deal's name on those that stay.
- Foreign keys are switched on for each connection with Python's `sqlite3.Connection.setconfig`, which avoids raw SQL.
- Times are stored in UTC and shown in local time. Close and follow-up dates are plain dates. "Today" is the computer's local date. In the backend it comes from one function that tests can replace.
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
| `GET` `/health` | Says the backend is ready, so the frontend can wait for it |

- Lists return every record with the names of linked ones. Search, sort and filter happen in the browser, which is quick enough for 500.
- In an edit, a field left out stays as it is and a field sent as null is cleared. The forms send only what changed.
- Invalid input returns 422 with a message for each field. A missing record returns 404.
- Moving a card updates the screen first, then saves. Moves are sent one at a time, in order. If one fails, the ones waiting behind it are dropped.
- Any saved change marks all loaded data as out of date, so it reloads when next shown.
- Website links open only `http` and `https` addresses. `https://` is added when missing.
- The app listens only on this computer (`127.0.0.1`), backend on 8000 and frontend on 5173. The backend refuses requests addressed to any other host name, so other websites can't reach the data.
- Resetting replaces the records in one transaction and keeps the file, because Windows won't delete a file that is in use.

## Testing

`npm test` runs all three suites, always on temporary databases. It fails if unit tests cover less than 80% of the frontend or the backend. The browser tests use ports from 8100 and 5273 upwards, one pair for each test worker, so they can run beside the app.

- **Backend (pytest):** every STG and deletion rule, card order, dashboard formulas against a small hand-worked set, dates around today and month ends, reset, and that a restart doesn't refill an emptied database.
- **Frontend (Vitest):** search and filter, money and date formats, column totals after a move, timelines, and form behavior.
- **Browser (Playwright in Chrome):** each section and the main actions in it, including dragging within and between columns, the keyboard, a refresh and a restart, failed saves, and switching to dark mode and finding it still on after a reload. Every test fails on a console error or warning, or a request to another computer. One run uses 500 of each record and checks each screen's load time.
- **By hand:** passing tests isn't enough to call a change done. Use what changed in a real browser, and look at the screens at 1280 and 1440 px, in both modes.
