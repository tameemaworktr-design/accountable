This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails, or if unit tests cover less than 80% of the frontend or the backend
- `npm run check` runs every check: formatting, lint, types, secrets and `npm test`
- `npm run check:quick` runs the same checks without the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

The checks use:

- Prettier and ESLint for the frontend, end-to-end tests and scripts, with the recommended TypeScript, React Hooks and accessibility rules
- ruff for the backend's formatting and lint
- A maximum cyclomatic complexity of 15 per function, in both languages
- `tsc` and ty for types
- gitleaks for secrets, in the files and in Git's history. The git-ignored `.env` is allowed. It's installed separately

`tsc` is TypeScript 7. typescript-eslint doesn't support that yet, so the `typescript` package is Microsoft's TypeScript 6 compatibility package, and `@typescript/native` is TypeScript 7.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
