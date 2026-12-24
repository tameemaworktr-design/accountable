# Testing

`npm test` runs all three suites, always on temporary SQLite databases, signed in through a stand-in for Supabase with made-up people. They never touch Supabase and need no secrets. It fails if unit tests cover less than 80% of the frontend or the backend. The browser tests use ports from 8100, 5273 and 8200 upwards, a set for each test worker, so they can run beside the app.

- **Backend (pytest):** every route refusing without a good token, who added and changed each record, upgrading an older database, the settings that stop the app, people in two time zones, the SQL that only Postgres gets, every STG and deletion rule, card order, dashboard formulas against a small hand-worked set, dates around today and month ends, reset, and that a restart doesn't refill an emptied database.
- **Frontend (Vitest):** signing in and out, renewing a token, the search box, the themes, search and filter, money and date formats, column totals after a move, timelines, and form behavior.
- **Browser (Playwright in Chrome):** each section and the main actions in it, including dragging within and between columns, the keyboard, a refresh and a restart, failed saves, signing in and out, who added each record, search, each theme after a reload, and the built app served by the backend alone. Every test fails on a console error or warning, or a request to another computer. One run uses 500 of each record and checks each screen's load time.
- **On Supabase, by hand:** the tests check the Postgres SQL without running it, so run `npm start` after a change to the database or sign-in.
- **By hand:** passing tests isn't enough to call a change done. Use what changed in a real browser, and look at the screens at 1280 and 1440 px, in both modes.
