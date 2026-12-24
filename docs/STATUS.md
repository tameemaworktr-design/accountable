# Status

The MVP is built, following the intent and plan in `docs/changes/mvp/` and mockup A, Overview. `docs/spec.md` summarizes the product as it stands today, and the files in `docs/specs/` hold the detail, one per area.

The docs are now organized for future changes: each one gets a folder in `docs/changes/`, and `AGENTS.md` says how they're used.

## Sign-in, search and a user menu

Built on the `multi-user` branch, following `docs/changes/multi-user/`. A team can now share Accountable: everyone signs in, each record shows who added it, a search box finds any record, and the menu under your initials holds the theme and signing out.

- **Tried on the real Supabase project:** the tables and sample data were created by `npm start`, and every service was run on Postgres and rolled back. The publishable key can't read the tables, and signing up with it is refused. Two copies of the app writing at once wait their turn.
- **Unit tests:** none takes a second, including its setup. Two did before this change.
- **Still to do by a person:** sign in with a real account through `npm start`, run `npm run check` with `.env` moved away, and set up Render.
- **Found by ui-check and fixed:** the pipeline page scrolled down into blank space, which it had done since before this change. A test now checks it.
- **Nit, open:** at 1280 px, the "Probability" heading in the deals table is cut off by a letter. It was there before.
- **Found by ui-check and fixed:** sign-in fields filled in by the browser took the browser's own color, and a long list of search results had square corners on one side.
- **Already there, not fixed:** when a request fails, messages still say "Check that Accountable is still running". That suited an app on your own computer more than one on the web.

## Dark mode

Built on the `dark-mode` branch, following `docs/changes/dark-mode/`. A button at the top of the sidebar switched it, which is now the theme in the user menu. The browser remembers the choice. Screenshots of both modes are in the same folder.

- **Light mode is unchanged.** Pictures of 23 screens and states, at 1280 and 1440 px, were compared before and after. Only the new button differs.
- **Dark mode was checked** from the same set of pictures, and a browser test measures the contrast of the text on every screen and in the deal form.
- **Already there, not fixed:** in light mode, the count in the pipeline's Negotiation heading is 4.02:1, and the example text in empty form fields is also below the 4.5:1 rule. Both are fixed in dark mode only, because this change had to leave light mode as it was.

From the review against `docs/REVIEW.md`:

- **Important, open:** in dark mode, keyboard focus on a pop-up message can't be seen, because the message library draws its own see-through black ring in place of the app's. On the Undo button the ring is weak in both modes, and has been since the MVP. No test looks at focus on messages, so the fix needs one, in both modes.
- **Nit, open:** in dark mode, the fill under the Revenue won line is almost invisible.
- **Nit, open:** `docs/specs/look-and-feel.md` says `theme.css` is the only place a color is set, but the message text and some components use a fixed white.

## Subagents

Added on the `subagents` branch: `reviewer` and `ui-check`, described in `docs/TECH_STACK.md`. The product itself is unchanged. The hooks that limit what each one can do were tested on their own. Neither subagent has been tried on real work yet.

## Run it

Install these first:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv)

Then, in this folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable on local data. Open the address it prints, http://127.0.0.1:5173, and sign in as `alex@example.com` or `sam@example.com` with the password `accountable`. Press Ctrl+C to stop. |
| `npm start` | Builds Accountable and runs it on your Supabase project, as Render does. Needs the settings listed in `.env.example`, in `.env`. |
| `npm run seed` | Puts the sample data back in the local file and **discards every change made there**. Never touches Supabase. Works while the app is running; refresh the page afterwards. |
| `npm test` | Runs all the tests on temporary databases. Needs Google Chrome. |
| `npm run check` | Runs every check: formatting, lint, types, secrets and all the tests. Also needs [gitleaks](https://github.com/gitleaks/gitleaks). |
| `npm run check:quick` | The same without the end-to-end tests. |
| `npm run format` | Fixes the formatting. |

The first start needs the internet to install libraries. After that `npm run dev` works offline, with your data in `data/accountable.db`. `npm start` needs the internet, for Supabase.

To add someone to the shared app, add them in Supabase under Authentication, Users. Keep "Allow new users to sign up" turned off.

Sample dates are set from the day the data is created, so run `npm run seed` before a demonstration. After a few weeks, most deals look late.

## Progress

All seven phases of the plan are built.

- **Drag and drop trial (phase 1): yes.** `@dnd-kit` on React 19 with 500 cards worked by mouse and keyboard, within and between columns. The finished board's arrow keys couldn't reach an empty column until the fix listed under "Found in review".
- **Speed:** with 500 of each record, every screen showed its data in under half a second on the development server, on the Windows PC this was built on.

## Checks

`npm run check` was added after the MVP, and everything it found is fixed. Frontend unit tests went from under half of the code to over 90%, and the backend was already at 99%. The tools and rules are in `docs/TECH_STACK.md`.

Hooks now run most of these checks before each commit and when Claude Code finishes a turn. `docs/TECH_STACK.md` describes them.

`.github/workflows/ci.yml` runs `npm run check:quick` on GitHub after every push, so the end-to-end tests only run locally. Before they were left out, the full set passed there, on Linux, and a fake key pushed on a throwaway branch made it fail.

## Checked in phase 7

On Windows, in Chrome, driven by a script and checked from screenshots:

- A clean copy started with only `npm run dev`. It started again with outside connections blocked by a dead proxy, though not with the network physically off.
- A second start names the busy port. `npm run seed` works while the app is running.
- The main screens at 1280, 1440 and 1920 px were compared with mockup A and the brand.
- A keyboard-only pass covered adding and deleting an organization, logging an activity and marking a follow-up done. A browser test moves cards by keyboard.
- A later scripted pass, with an emptied database, very long names and quick moves, found two bugs. Both are fixed and have browser tests: long names made some pages scroll sideways, and a deal reopened then quickly won again was still asked for a new close date.

## Found in review

From the review against `docs/REVIEW.md`. All six are fixed, and all but the last have a test that failed before the fix.

- **Important, fixed:** on the pipeline, the arrow keys couldn't move a card into an empty column, and Right could move it down its own column instead. Left and Right now always go to the next column.
- **Nit, fixed:** when a move was refused because the board changed in another tab, the message didn't say so.
- **Nit, fixed:** a dashboard left open past midnight showed the new date above the old day's figures.
- **Nit, fixed:** in the deal form, a typed close date was lost after choosing Won or Lost and going back to an open stage.
- **Nit, fixed:** if the computer's date went back a day, a deal closed "today" couldn't be edited at all.
- **Nit, fixed:** `AGENTS.md` ended with invisible NUL bytes, so Git treated it as a binary file.

## Still to do

- **Someone needs to use the app end to end by hand** (success criterion 8 in `docs/changes/mvp/intent.md`), with the browser's console open.
- `npm run dev` and `npm run seed` haven't been tried by hand on Mac or Linux, and `npm test` hasn't been tried on Mac.
