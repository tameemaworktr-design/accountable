# Start and test the app

## Before the first time

Install these:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv)

Then open a new terminal, so that it finds them.

## Start

In the `accountable` folder, run:

```
npm run dev
```

Then open http://127.0.0.1:5173 in your browser.

The first start needs the internet to install libraries, so it takes longer. After that it works offline.

## Stop

Press Ctrl+C in the terminal. Your data is kept in `data/accountable.db`.

## Reset the sample data

```
npm run seed
```

This **discards every change you've made** in the app. It works while the app is running. Refresh the page afterwards.

## Run the checks and tests

| Command | What it does |
|---|---|
| `npm run check` | Runs everything: formatting, lint, types, secrets and all the tests. Run this before calling a change done. |
| `npm run check:quick` | The same without the end-to-end tests. |
| `npm test` | Runs all the tests, without the other checks. |
| `npm run test:backend` | Only the backend tests. |
| `npm run test:frontend` | Only the frontend unit tests. |
| `npm run test:e2e` | Only the end-to-end tests, which use the app in a real browser. |
| `npm run format` | Fixes the formatting. |

The three `test:` commands don't install missing libraries, so run `npm run dev` or `npm test` once first.

The end-to-end tests need Google Chrome, and the two `check` commands need [gitleaks](https://github.com/gitleaks/gitleaks). The tests use temporary databases, so your data isn't touched, and the app doesn't need to be running.

## If it doesn't start

| What you see | What to do |
|---|---|
| `Missing script: "start"` or `Unknown command: "serve"` | The command is `npm run dev`. |
| `Port 5173 is already in use`, or port 8000 | The app may already be running in another terminal. Stop it there, then try again. |
| `Accountable needs uv` or `Accountable needs Node.js 24 or later` | Install it from the links above, then open a new terminal. |
| The libraries didn't install | Check the internet connection, then try again. |
