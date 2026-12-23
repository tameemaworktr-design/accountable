# Plan: building the Accountable MVP

This is how to build what `docs/spec.md` describes. Codes such as STG-2 refer to requirements there, and "SC" is a success criterion in `docs/changes/mvp/intent.md`.

**Decide before phase 3:** which mockup in `docs/mockups/` to follow. This plan assumes **A, Overview**, because it matches the layout in the spec. B changes the sidebar and dashboard, and C changes the dashboard and the top of the board. Phases 1 and 2 are the same for all three.

## Files that change

The app doesn't exist yet, so nearly every file is new. Small helper files may be added along the way.

### Existing files

| File | Change |
|---|---|
| `docs/STATUS.md` | How to install, run, test and reset. Progress after each phase. |
| `docs/spec.md` | Only if the review changes a default, or the build proves something in it wrong |

`README.md`, `docs/changes/mvp/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/` and the brand skill stay as they are. `.gitignore` already covers the database, libraries and test output.

### New: project root

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json` | The `dev`, `test` and `seed` commands, and the frontend workspace |
| `pyproject.toml`, `uv.lock`, `.python-version` | Python 3.12, backend libraries and pytest settings |
| `scripts/setup.mjs` | Runs before `dev`: checks Node.js and uv, installs what's missing, checks the ports. Uses only what comes with Node.js, since nothing is installed yet. |

### New: backend, in `backend/`

| File | Purpose |
|---|---|
| `app/main.py`, `config.py` | The FastAPI app, database path and ports |
| `app/db.py`, `tables.py` | Connections, transactions, first-start creation and the four tables |
| `app/schemas.py` | Checks on input, and the shape of each answer |
| `app/clock.py` | The one place that says what "today" and "now" are |
| `app/seed.py` | Sample data and reset |
| `app/routes/` | `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` |
| `app/services/` | `deals.py` (stages, order), `deletion.py`, `activities.py`, `dashboard.py` |
| `tests/` | The pytest files listed under Proof, `conftest.py`, and `bulk_data.py`, which makes 500 of each record |

### New: frontend, in `frontend/`

| File | Purpose |
|---|---|
| `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json` | Setup, including passing `/api` to the backend |
| `src/main.tsx`, `App.tsx`, `theme.css` | Start-up, page addresses, brand colors and fonts |
| `src/api/` | API calls, types, and which screens reload after each change |
| `src/lib/` | `format.ts`, `dates.ts`, `money.ts`, `stages.ts`, `board.ts`, `tables.ts` |
| `src/components/` | Sidebar, data table, form dialog, delete dialog, labels, timeline, activity form, and loading, empty and error states |
| `src/components/charts/` | Stage bar, revenue line, deals won bars, funnel, and the "View as table" wrapper |
| `src/pages/` | Dashboard, three tables, three record pages, pipeline, not found |

Vitest files sit beside the code they test.

### New: browser tests, in `e2e/`

`playwright.config.ts`, `servers.ts` (starts, stops and restarts the app on a temporary database), `fixtures.ts` (fails a test on a console error or an outside request), and the test files listed under Proof.

## Order of work

Tests are written in the same phase as the code they cover. A phase is finished when its "Done when" is true, `npm test` passes and `docs/STATUS.md` is up to date. Each is a good point to commit.

### Phase 1: Foundations

1. Root setup, a minimal backend and frontend, and all three test suites running from `npm test`.
2. The four tables and the database connection, with foreign keys on.
3. Sample data and `npm run seed`. A new database is built in a temporary file and renamed when complete, so an interrupted first start can't leave a half-filled one.
4. `npm run dev`, with checks for missing tools and busy ports.
5. A throwaway drag-and-drop trial: `@dnd-kit` on React 19 with six columns and 500 cards, by mouse and keyboard. Delete it afterwards and note the result in `docs/STATUS.md`.

**Done when:** one command starts the app on a clean copy, the page shows a count read from the sample data, a restart keeps the data, and the drag trial has a clear yes or no.

### Phase 2: Rules and API

1. Add, open, edit, list and delete for organizations, contacts and deals.
2. Stage rules STG-1 to STG-6 in one function that adding, editing and moving all use.
3. Card order: moving, adding at the top, and closing gaps after a delete.
4. Deletion rules and the counts for the delete question.
5. Activities, follow-ups and timelines.
6. Dashboard figures.

**Done when:** every rule in the spec that the backend owns has a passing pytest test. No screens yet.

### Phase 3: Tables, forms and record pages

1. Theme, packaged fonts, sidebar, and the loading, empty and error states.
2. The shared table, form dialog and delete dialog, proved on Organizations.
3. Contacts, with the status filter.
4. Deals, with the "Late" label and the form's probability and close date updates.
5. The three record pages, with links between them.

**Done when:** SC 2 works in the browser, along with SC 3.

### Phase 4: Timelines and follow-ups

1. Timeline on contact and deal pages, including stage changes.
2. Log, edit and delete an activity.
3. Mark a follow-up done, undo and reopen.

**Done when:** SC 5 works, apart from the dashboard's part.

### Phase 5: Pipeline

1. The board, cards and totals, read only.
2. Dragging within and between columns, then the keyboard.
3. Instant totals, saving moves in order, and putting the card back if saving fails.
4. Asking for a new close date when a deal is reopened.
5. "Add deal" in each column.

**Done when:** SC 4 works, including after a refresh.

### Phase 6: Dashboard

1. Lead panel with expected revenue and the stage bar.
2. Follow-ups and recent activity.
3. Revenue line, deals won bars and sales funnel.
4. Hover and keyboard figures, and "View as table".

**Done when:** SC 5 and SC 6 work, apart from the speed check. All five sections now work.

### Phase 7: Speed, polish and walkthrough

1. Speed test with 500 of each record, fixing what is slow.
2. Compare every screen with the chosen mockup and the brand at 1280 and 1440 px, and check 1920 px.
3. Keyboard, focus and contrast pass.
4. A clean-copy start using only the instructions in `docs/STATUS.md`.
5. The walkthrough by hand (SC 8), fixing what it finds and running `npm test` again.

**Done when:** every row under Proof has passed. If time runs short, step 2 is what waits, but the MVP isn't done without it.

## Risks

Most likely to cause trouble first.

| Risk | What we do about it |
|---|---|
| **Drag and drop.** The dnd-kit packages date from 2024, and dropping into empty or scrolled columns is easy to get wrong. | Trial in phase 1. If it fails, compare Atlassian's Pragmatic drag and drop before building the board. |
| **Card and saved data disagree** after quick moves or a failed save. | Send moves one at a time and let the backend's answer replace the screen's. If one fails, drop the moves waiting behind it and reload the board. |
| **Stage rules drift apart** between dragging, editing and adding. | One backend function for all three, and one set of tests run through each route. |
| **An edit overwrites something it shouldn't**, such as a form resending an old probability. | Forms send only the fields that changed. The backend treats "not sent" and "blank" differently. |
| **Windows.** Stopping a program can leave its children running, holding a port or the database file. | Run the backend without auto-reload. Tests stop the whole process tree they started. Reset keeps the database file. |
| **"Quick start" fails offline** because a tool looks for updates. | Setup installs only when something is missing or changed, and `uv run` is told not to sync after that. Test a start with the network off. |
| **Dates.** UTC times against local dates, month ends, and a page left open past midnight. | One clock in the backend, one date module in the frontend, and tests around midnight and month ends. |
| **Resetting while the app runs.** Two programs write to one file, and open pages show old records. | Reset in one transaction, with a wait if the database is busy. Tell the user to refresh, and show the "no longer exists" page for old addresses. |
| **Speed with 500 cards** on the board, or on Vite's development server. | Redraw only the cards that change. Measure in phase 7 on the server people will really use, after one warm-up load. |
| **Chart warnings in the console** break QUAL-4. | The browser tests fail on any warning from the first screen onwards, so they show up early. |
| **The design is still open.** The mockup and the eight defaults in the spec haven't been confirmed. | Choose the mockup before phase 3. Of the defaults, 1 to 7 affect phase 2 and are cheapest to change before it. |
| **Sample data ages.** After a few weeks, most deals look late. | Say in `docs/STATUS.md` to run `npm run seed` before a demonstration. |

## Proof

`npm test` runs all the automated tests on temporary databases, so the user's data is never touched. A failing test is fixed at its cause, never skipped or loosened to pass.

### Unit tests: backend (pytest)

| File | What it proves |
|---|---|
| `test_database.py` | A new database gets sample data. An emptied one stays empty after a restart. An interrupted first start leaves no half-filled database. Foreign keys are on. |
| `test_seed.py` | Counts and spread match DATA-1 to DATA-4. Two runs on the same day match. Sample records obey the stage rules. Reset works while another connection is open. |
| `test_records.py` | Add, open, edit and list each kind. Only the name is required. Bad input gives 422 with the field named, and a missing record gives 404. `javascript:` website links are refused. |
| `test_stages.py` | STG-1 to STG-5, each through adding, editing and moving where it applies. Probability set by hand, Won to Lost, reopening, winning with and without a main contact, and close dates that are blank or in the future. |
| `test_stage_rollback.py` | STG-6: an error partway through leaves the deal, contact, order and timeline unchanged. |
| `test_card_order.py` | Moves to the top, middle and end, within a column, to another and into an empty one. New deals go on top. Positions have no gaps after a move or delete. |
| `test_deletion.py` | ORG-4, CON-5 and DEAL-6. Shared activities survive, others go, and the deleted deal's name is kept. The counts in the question match what happens. |
| `test_activities.py` | ACT-1, ACT-3 and ACT-6. Logging on a deal also links its main contact, and that link stays if the main contact changes. Stage changes can't be created, edited or deleted by hand. |
| `test_dashboard.py` | Every formula against a small set worked out by hand. Rounding per deal, blank values, lost deals in the funnel, 12 months including empty ones, and division by zero with no deals. |
| `test_dates.py` | Late, overdue and due today, the day before, on and after. Month and year ends. UTC times near local midnight. |

### Unit tests: frontend (Vitest)

| File | What it proves |
|---|---|
| `format.test.ts`, `dates.test.ts` | Money, shortened axis values, date formats, late and due today |
| `money.test.ts` | Expected revenue gives the same answers as the backend on a shared list of examples |
| `tables.test.ts` | Search ignores case and matches any part. Blanks sort last both ways. Stages sort in pipeline order. |
| `board.test.ts` | Order and totals after each kind of move, and after a failed one is undone |
| `DealForm.test.tsx` | Choosing a stage updates probability and close date. Choosing a contact fills in a blank organization. Only changed fields are sent. |
| `FormDialog.test.tsx` | Errors sit beside the field and keep what was typed. Closing a changed form asks first. |
| `DeleteDialog.test.tsx` | The question names the record and gives the right counts, including one and none |
| `ContactFilter.test.tsx` | Counts are right, and the filter works together with search |
| `Timeline.test.tsx` | Newest first, and no edit or delete on stage changes |

### End-to-end tests (Playwright in Chrome)

Every test also fails on a console error or warning, or a request to another computer.

| File | What it proves | SC |
|---|---|---|
| `start.spec.ts` | The app opens on the dashboard, and all five sections show sample data | 1 |
| `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` | Add, search, sort, edit and delete. Changes survive a refresh. Linked records are kept. | 2 |
| `restart.spec.ts` | Changes survive stopping and starting the app. Reset brings back the sample data while it runs. | 2 |
| `links.spec.ts` | The contact status filter, each record page's linked records, and the page for a missing record | 3 |
| `pipeline.spec.ts` | Drag to another column, within a column and into an empty one, then refresh. The same by keyboard. Totals change at once. Won sets the date and makes the contact a customer. Reopening asks for a date. A deal added in a column starts at that stage. Late cards are labelled. | 4 |
| `pipeline-failure.spec.ts` | When a save fails, the card and totals go back and a message explains | 4 |
| `activities.spec.ts` | Log, edit and delete on a contact and a deal. Stage changes appear. A follow-up shows on the dashboard until done, and undo works. | 5 |
| `dashboard.spec.ts` | Figures match the records. Winning a deal and adding a follow-up change them. Links open the right place. | 6 |
| `errors.spec.ts` | With the backend stopped, each screen shows its error state, and "Try again" works once it's back | 7 |
| `layout.spec.ts` | At 1280 px no page scrolls sideways | 7 |
| `speed.spec.ts` | With 500 of each record, every screen shows its data within about a second | 6 |

### Checked by hand

Tests can't settle these, so they are done in phase 7 and the results noted in `docs/STATUS.md`.

- Start from a clean copy with only the written instructions, then start again with the network off. Try a busy port and check the message.
- `npm run dev`, `npm test` and `npm run seed` on Windows, which this is being built on. Mac and Linux need someone with those machines, and `docs/STATUS.md` says so until it's done.
- Use every section and action in a real browser as a salesperson would, with the console open (SC 8).
- Look at every screen at 1280 and 1440 px against the brand and the chosen mockup (SC 7).
- Go through the whole app with only the keyboard.
