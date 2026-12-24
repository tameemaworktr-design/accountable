# Plan: sign-in, search and a user menu

How to build what `intent.md` asks for. Codes such as RUN-3 refer to requirements in `docs/specs/`, and SC1 to SC6 are the success criteria in `intent.md`.

**Approach**

- **Two ways to run it.** `npm run dev` and the tests use local SQLite and a small stand-in for Supabase Auth, with made-up people. They never read `.env`. `npm start` builds the app and runs it the way Render does, with the settings from `.env`, against Supabase.
- **One way to sign in.** The app always talks to whatever `SUPABASE_URL` names, through the same code. The stand-in is a separate program, so the app has no test mode that could be left on by mistake.
- **Who did what** comes from the checked token. The backend keeps a small `people` table and links records to it.
- **Search runs in the browser** over the lists the app already loads, with the same matching as the tables' search boxes. It never asks the database, so it can't differ between SQLite and Postgres.
- **The sidebar stays.** A new top bar sits above the page content, with search and the user menu.

## Files that change

Each file belongs to one part, and only that part edits it, in every phase. When something in another part's file has to change, ask that part. Tests belong to the same part as the code they sit beside.

### What the parts agree on

Settle these first, so that the parts can be built at the same time.

| Between | Agreed |
|---|---|
| Browser and backend | Every request sends `Authorization: Bearer <token>` and `X-Time-Zone`, such as `Europe/London`. A missing or bad token gets 401 with a `message`. If the signing keys can't be fetched, the answer is 503, so a network fault doesn't sign anyone out. |
| Open routes | Only `GET /api/health`, which says nothing but "ok". Render and the start scripts need it. |
| Records | Organizations, contacts, deals and activities gain `added_by` and `changed_by`, each a person's name as text. They are only ever sent by the backend, and a request that includes them is refused. |
| Token | ES256, with issuer `<SUPABASE_URL>/auth/v1` and audience `authenticated`. The person's name is `user_metadata.name`, then `user_metadata.full_name`, then the email. |
| Settings in the browser | `import.meta.env.VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, which `vite.config.ts` fills from `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. No other setting is passed on. |
| Session | `lib/session.ts` offers the signed-in person (name, email, initials), the current token, sign in and sign out. |
| Top bar | `TopBar.tsx` shows `<SearchBox />` and `<UserMenu />`. Neither takes any properties. |
| Theme | `localStorage` keeps `accountable-mode` as `light`, `dark` or `system`. Choices saved today still work. |
| Stand-in | `scripts/auth-stand-in.mjs`, on `ACCOUNTABLE_AUTH_PORT` (8001 by default). Alex Rivera has a name, and `sam@example.com` has only an email, so both cases get used. `npm run dev` prints how to sign in. |

### Part 1: Backend

New:

- `backend/app/auth.py`: checks the token against Supabase's public keys and gives the person. The keys are kept in memory and fetched again when a token names an unknown one.
- `backend/app/caller.py`: who is asking and their time zone, with "today" worked out from it.
- `backend/app/services/people.py`: saves the person's name and email when they first change something, and when either differs from last time.
- `backend/app/migrate.py` and `backend/app/migrations/`: Alembic, with `0001` as today's tables and `0002` adding people and the new columns.
- `backend/app/website.py`: serves the built frontend. An address such as `/deals/7` gets `index.html`, and an unknown `/api` address gets a 404 in JSON.
- `backend/tests/`: `test_auth.py`, `test_people.py`, `test_migrations.py`, `test_config.py`, `test_postgres.py` and `test_website.py`.

Changed:

- `config.py`: the three settings, `PORT`, the host to listen on and the host names to answer to. It refuses to start with a message when the settings don't make sense, as listed under Risks.
- `db.py`: opens SQLite or Postgres. On Postgres, the tables go in a schema called `accountable`, and `write()` takes a database lock as well as today's lock inside the program.
- `tables.py`: the `people` table, and `added_by_id` and `changed_by_id` on the four others.
- `main.py`: runs the migrations, requires sign-in on every router, serves the website and turns off FastAPI's own `/docs` and `/openapi.json`.
- `clock.py`, `errors.py`, `schemas.py`, `routes/*.py` and `services/*.py`: pass the caller through and return the names. `services/dashboard.py` also gets its comment corrected to name `docs/specs/dashboard.md`.
- `services/deals.py`: renumbers a column in one statement. Today it sends one for each card, which is slow when the database is across a network.
- `seed.py`: sample records are added by "Sample data". On Postgres it also moves the id counters past the sample records. `npm run seed` always uses the local file.
- `backend/tests/conftest.py`, `bulk_data.py` and the existing tests that sign in, set a time zone or start the app.
- `pyproject.toml` and `uv.lock`.

New libraries, each doing something we shouldn't write ourselves:

| Library | Why |
|---|---|
| `psycopg[binary]` | The Postgres driver. SQLAlchemy 2.1 already uses it by default. |
| `alembic` | Migrations, from SQLAlchemy's own authors. |
| `pyjwt[crypto]` | Checks token signatures. |
| `tzdata` | Time zones for Python on Windows, which has none. `ZoneInfo("Europe/London")` fails on this computer today. |

### Part 2: Running and deploying

- New `scripts/auth-stand-in.mjs`: password sign-in, refresh, sign-out and public keys, using only Node.js. It listens on `127.0.0.1` only and makes new keys each time it starts.
- New `scripts/start.mjs`: builds the frontend, then runs the backend with the settings from `.env`.
- New `render.yaml`: one free Python web service, with `healthCheckPath: /api/health`, `autoDeployTrigger: checksPass`, `sync: false` for the three settings, and `NODE_VERSION` and `UV_VERSION` fixed.
- New `.env.example`: the three names, with no values.
- `scripts/setup.mjs`: also checks the stand-in's port.
- `package.json`, `package-lock.json` and `frontend/package.json`: `npm start` and `npm run build`, `npm run dev` starting the stand-in and clearing the three settings, and one new library, `@supabase/supabase-js`. It keeps the session, refreshes the token and shares sign-out between tabs.
- `frontend/vite.config.ts`: the two settings for the browser.

`.github/workflows/ci.yml` doesn't change, because CI needs no secrets.

### Part 3: Sign-in and the app's frame

- New `frontend/src/lib/session.ts`, `components/SignIn.tsx` and `components/TopBar.tsx`, with tests.
- `main.tsx` and `App.tsx`: show the sign-in screen at every address until someone signs in, then the page they asked for.
- `api/client.ts`: sends the two headers. On a 401 it refreshes the token once and tries again, then shows the sign-in screen.
- `api/queries.ts`: loaded data is cleared on sign-out, so the next person never sees it.
- `components/RecordTable.tsx` and `pages/Pipeline.tsx`: heading rows and board height allow for the top bar.
- `App.test.tsx`, `api/client.test.ts`, `api/queries.test.tsx`, `pages/Pipeline.test.tsx` and `test/setup.ts`.

### Part 4: Who added it

- `api/types.ts`: the two new fields.
- `pages/records.tsx`: "Added by" and "Last changed by" in the Details panel.
- `components/Timeline.tsx` and `pages/Dashboard.tsx`: who added each activity, in timelines and recent activity.
- `test/render.tsx`, `pages/records.test.tsx`, `components/Timeline.test.tsx` and `pages/Dashboard.test.tsx`.

### Part 5: Search

- New `frontend/src/lib/search.ts`: finds and orders the matches, using `matches` from `lib/tables.ts`, which doesn't change.
- New `frontend/src/components/SearchBox.tsx`: the box and its results, grouped as organizations, contacts and deals.
- `search.test.ts` and `SearchBox.test.tsx`.

### Part 6: User menu and theme

- New `frontend/src/components/UserMenu.tsx` and its test, using the dropdown menu in Radix UI, which is already installed.
- `lib/mode.ts`, `lib/mode.test.ts` and `public/mode.js`: light, dark or system, and following the device while the page is open.
- `components/Sidebar.tsx`: the dark mode button goes.
- Deleted: `components/ModeToggle.tsx` and `ModeToggle.test.tsx`.

`theme.css` doesn't change. The new parts use the colors already there.

### Part 7: End-to-end tests

- `e2e/servers.ts`: starts a stand-in for each worker, on ports from 8200, and clears the real settings.
- `e2e/fixtures.ts`: every test starts signed in as Alex Rivera, and calls made straight to the API carry a token.
- New `sign-in.spec.ts`, `added-by.spec.ts`, `search.spec.ts`, `user-menu.spec.ts` and `built.spec.ts`.
- `mode.spec.ts`: uses the menu instead of the button.
- `command.spec.ts`: signs in, and checks the message about a busy port.
- `layout.spec.ts`, `pipeline.spec.ts` and `pipeline-failure.spec.ts`: their own calls to the API now need a token.

### Part 8: Documents and subagents

- `docs/spec.md`: the summary, the "Not in the product" list and the index.
- New `docs/specs/sign-in.md` and `docs/specs/search.md`.
- `docs/specs/`: `running.md`, `organizations.md`, `contacts.md`, `deals.md`, `activities.md`, `dashboard.md`, `sample-data.md`, `look-and-feel.md`, `architecture.md` and `testing.md`.
- `docs/TECH_STACK.md` and `docs/STATUS.md`.
- `.claude/agents/ui-check.md`: how to sign in to the stand-in, and the theme's new place. Its hook doesn't change, as the stand-in is on this computer.

## Order of work

Each phase ends with `npm run check` passing, and is a good point to commit.

### Phase 1: Sign-in and the database

**Before starting, a person does this**, since Claude can't change `.env`:

1. In Supabase, turn off "Allow new users to sign up", then add the team's people.
2. Put the three settings in `.env`. `DATABASE_URL` is the **Session pooler** string from Supabase's Connect button. The direct one works only over IPv6, which Render doesn't have.

**Then:**

1. **Agree** the table at the top of this plan.
2. **Try the riskiest step alone.** Create the tables in the `accountable` schema on Supabase with Alembic, and check that the publishable key can't read them. If the schema doesn't work out, stop and choose another way before building on it.
3. **Build parts 1, 2, 3 and 4 side by side.** Part 1 goes in this order:
   1. Speed up the two slow unit tests and the test databases' setup.
   2. Migrations and people.
   3. The token check.
   4. Who added each record, and "today".
   5. Serving the website.
4. **The top bar arrives** with a plain "Sign out" button. The dark mode button stays in the sidebar for now.
5. **Part 7** moves the existing end-to-end tests to signing in, then adds `sign-in`, `added-by` and `built`.
6. **Run `npm start` against Supabase** and go through the list under By hand.

**Done when:** SC2, SC3 and SC6 are met, and every test that passed before still passes.

### Phase 2: Search

1. Part 5 builds the matching, then the box.
2. Part 3 puts it in the top bar.
3. Part 7 adds `search.spec.ts`.

How it works:

- It looks in names. Each result also shows the organization, so two people with the same name can be told apart.
- Names that start with the text come first. Each group shows up to 6, and says how many more there are.
- Up and Down move through the results, Enter opens one and Escape closes the list.
- The lists load when the box is first used, and it has loading, error and "no matches" states (QUAL-3).

**Done when:** SC4 is met, by mouse and by keyboard.

### Phase 3: User menu

1. Part 6 builds the theme choice, then the menu.
2. Part 3 swaps the plain "Sign out" button for the menu.
3. Part 6 removes the dark mode button from the sidebar.
4. Part 7 moves `mode.spec.ts` to the menu and adds `user-menu.spec.ts`.

A browser with nothing saved still starts light (MODE-1). System is there to choose.

**Done when:** SC5 is met.

### Finish

1. Part 8 updates the documents, and ui-check looks at every screen in both modes.
2. Run `npm run check` with `.env` in place, and again with it moved away by the person (SC1).
3. Review, then merge. Set up Render from `render.yaml` in the region nearest Supabase's, as it can't be changed later.

## Risks

### Security

- **Anyone could make an account.** The publishable key is public, and Supabase accepts sign-ups through it unless they are turned off, even though we have no sign-up page. It's the first step of phase 1, and is checked by trying to sign up.
- **Supabase can show our tables directly.** Its Data API serves the `public` schema, and in some projects new tables there are open to anyone with the publishable key. Our tables go in their own schema, which it doesn't serve. Checked with the key itself, and with Supabase's security advisor.
- **The app starts with the wrong settings.** It refuses to start if `SUPABASE_URL` is missing, if it isn't `https` (apart from the stand-in on `127.0.0.1`), if real Supabase sign-in is paired with SQLite, or if the stand-in is paired with Postgres. Without this, a missing setting on Render would quietly put the team's data in a file that is lost at the next restart.
- **A route is left open.** Sign-in is required where the routers are added, not route by route, and a test goes through every route the app has.
- **Someone removed from Supabase** can carry on until their token runs out, an hour by default. We accept that for a small team, and the spec will say so.
- **People can change their own name** through Supabase. Records link to the person's id, so a new name never moves a record to someone else.

### Data

- **Upgrading a local database loses links.** On SQLite, Alembic can rebuild a table by dropping it, which would clear links between records because of our foreign keys. `0002` only adds columns. It works on a copy that replaces the file once complete, and a test compares every record before and after.
- **Existing local records have no author.** They are shown as added by "Before sign-in", because we don't know who added them.
- **The first new record on Supabase fails.** Sample records are added with set ids, which doesn't move Postgres's counter. `seed.py` moves it.
- **Two copies of the app write at once.** Render can overlap the old and new versions during a deploy. The database lock keeps "one change at a time" true, and covers migrations and the first fill.
- **Tests don't run on Postgres.** They have to work offline and without secrets, so they check the Postgres SQL without running it. The by-hand list covers the rest. This is the largest gap in the proof.

### Everyday use

- **"Today" is missed somewhere.** One call left on the server's clock would be wrong for only part of each day. "Today" comes only from the caller in the services, and tests use people on both sides of midnight. If the browser sends no zone or an unknown one, the backend uses UTC.
- **It feels slow.** Every query now crosses a network. Renumbering in one statement removes the worst case. Measure each screen against Supabase, with RUN-6's one second as the aim.
- **The first visit takes about a minute.** Render's free plan sleeps after 15 minutes without visitors. Free Supabase projects can also be paused when unused. Both go in the spec.
- **The top bar takes space.** It could cover the tables' heading rows or make the board scroll. The layout test and ui-check look at both.

### Tests

- **The stand-in differs from Supabase.** It copies only what the app uses. `npm start` against Supabase is the check.
- **Tests go over a second.** Two do today: emptying the sample database (1.6 s) and opening each section from the sidebar (1.2 s). The first will delete in one go and the second becomes one test for each section. Running the migrations for every test would slow all of them, so each test worker builds one database and copies it.

## Proof

### Unit tests: backend (pytest)

- `test_auth.py`:
  - every route except health refuses with no token
  - it also refuses a token that has expired, was signed by another key, is unsigned, or has the wrong issuer or audience
  - new signing keys are picked up, and unreachable keys give 503
- `test_people.py`:
  - each kind of record shows who added it and who last changed it
  - a stage change, and the contact it makes a customer, name the person who moved the deal
  - cards that only shift place keep their last changer
  - a person sent in the request is refused
  - a name is used if there is one, otherwise the email, and a changed name shows everywhere
- `test_migrations.py`: a new database matches `tables.py`, a database from before this change keeps every record and link, running twice changes nothing, and an interrupted upgrade leaves the old file as it was.
- `test_config.py`: each wrong mix of settings stops the app with a message, and the backend itself never reads `.env`.
- `test_postgres.py`: the SQL for the schema, the lock, the id counters and the renumbering is right for Postgres, without connecting.
- `test_website.py`: a page address gets the app, an unknown `/api` address gets a JSON 404, and files outside the build can't be reached.
- `test_dates.py`: at one moment, people in Auckland and Los Angeles get different answers for late deals, follow-ups, this month and the date a deal is won.
- `test_seed.py`: sample records are added by "Sample data", and `npm run seed` uses the local file even when `DATABASE_URL` is set.

### Unit tests: frontend (Vitest)

- `session.test.ts`: names and initials from a name, one word or an email.
- `SignIn.test.tsx`: signs in, explains a wrong password without saying which part was wrong, and says so when Supabase can't be reached.
- `client.test.ts`: sends both headers, retries once after a 401, then signs out.
- `App.test.tsx`: signed out, every address shows the sign-in screen and asks the API for nothing. Signing out clears the loaded data.
- `records.test.tsx`, `Timeline.test.tsx` and `Dashboard.test.tsx`: show who added each record and activity.
- `search.test.ts`: part of a name, any case, accents such as "É", spaces around the text, the order and the limit.
- `SearchBox.test.tsx`: opens results by mouse and keyboard, and shows its loading, error and "no matches" states.
- `mode.test.ts`: remembers each choice, keeps choices saved today, and follows the device only on System.
- `UserMenu.test.tsx`: shows the initials, the three themes with the current one marked, and signs out.

### End-to-end tests (Playwright)

| File | What it shows | Criterion |
|---|---|---|
| `sign-in.spec.ts` | Signed out, every page shows the sign-in screen. Signing in opens the page asked for. A reload stays signed in, and signing out in one tab signs out the other. | SC2 |
| `added-by.spec.ts` | Alex adds one of each record and an activity, Sam edits them, and each page shows both people. | SC3 |
| `search.spec.ts` | Finds an organization, a contact and a deal by part of a name in the wrong case, and opens each. | SC4 |
| `user-menu.spec.ts` | Each theme survives a reload with no flash. System changes when the device does, without a reload. | SC5 |
| `built.spec.ts` | The built app, served by FastAPI alone, opens at a record's address, signs in and saves a change. | Part of SC6 |
| Existing files | Everything works as before, signed in. | SC2 |

Every test still fails on a console error or any request to another computer, which is how SC1's "never touches Supabase" is proved in the browser. The speed test still allows about a second for each screen.

### Speed of the unit tests

Run each suite on its own on this computer, list the slowest tests, and confirm that none takes a second, including its setup. The result goes in `docs/STATUS.md`. The checks don't enforce the limit, because CI and a busy computer would fail it at random.

### By hand

With `npm start`, against Supabase:

- The first start creates the tables and the sample data, and a second start adds nothing.
- A real person signs in, adds, edits, moves and deletes records, and their name shows.
- Signing up with the publishable key is refused, and so is reading a table with it.
- Two people save changes at the same moment, and both are kept.
- Every screen loads in about a second.
- Supabase's security advisor finds nothing in our tables.

Also:

- `npm run check` passes with and without `.env`.
- Every new screen looks right at 1280 and 1440 px, in both modes and by keyboard.
- After the merge, the onrender.com address works from another computer.
