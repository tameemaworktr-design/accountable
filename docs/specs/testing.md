# Testing

`npm test` runs all three suites, always on temporary databases. It fails if unit tests cover less than 80% of the frontend or the backend. The browser tests use ports from 8100 and 5273 upwards, one pair for each test worker, so they can run beside the app.

- **Backend (pytest):** every STG and deletion rule, card order, dashboard formulas against a small hand-worked set, dates around today and month ends, reset, and that a restart doesn't refill an emptied database.
- **Frontend (Vitest):** search and filter, money and date formats, column totals after a move, timelines, and form behavior.
- **Browser (Playwright in Chrome):** each section and the main actions in it, including dragging within and between columns, the keyboard, a refresh and a restart, failed saves, and switching to dark mode and finding it still on after a reload. Every test fails on a console error or warning, or a request to another computer. One run uses 500 of each record and checks each screen's load time.
- **By hand:** passing tests isn't enough to call a change done. Use what changed in a real browser, and look at the screens at 1280 and 1440 px, in both modes.
