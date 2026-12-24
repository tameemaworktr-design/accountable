This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend uses SQLAlchemy Core with no raw SQL, and fills the database with the sample data when it is new. The shared app keeps its data in Postgres on Supabase. Local work and the tests use a SQLite file. Alembic makes and changes the tables in both.

Supabase Auth handles sign-in. Its library in the browser gets a token, and the backend checks it with PyJWT. `npm run dev` and the tests use a stand-in for it, `scripts/auth-stand-in.mjs`, with made-up people.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The app is deployed to Render's free plan as one Python web service, described in `render.yaml`. FastAPI serves both the built frontend and the API.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend, the frontend and the stand-in for sign-in together, on local data
- `npm start` builds the app and runs it on Supabase the way Render does, with the settings in `.env`
- `npm run build` builds the frontend
- `npm test` runs all the tests and fails if any test fails, or if unit tests cover less than 80% of the frontend or the backend
- `npm run check` runs every check: formatting, lint, types, secrets and `npm test`
- `npm run check:quick` runs the same checks without the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the local database to the sample data. It never touches Supabase

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

The checks use:

- Prettier and ESLint for the frontend, end-to-end tests and scripts, with the recommended TypeScript, React Hooks and accessibility rules
- ruff for the backend's formatting and lint
- A maximum cyclomatic complexity of 15 per function, in both languages
- `tsc` and ty for types
- gitleaks for secrets, in the files and in Git's history. The git-ignored `.env` is allowed. It's installed separately

`tsc` is TypeScript 7. typescript-eslint doesn't support that yet, so the `typescript` package is Microsoft's TypeScript 6 compatibility package, and `@typescript/native` is TypeScript 7.

Hooks run the checks without being asked:

- **Before each commit**, lefthook formats the staged files, then runs lint, types and gitleaks. The rules are in `lefthook.yml`, and any npm command that runs `scripts/setup.mjs`, such as `npm run check`, sets it up
- **When Claude Code finishes a turn**, it runs `npm run check:quick`. A failure goes back to Claude to fix, once
- **When Claude Code tries to change `.env`**, it is blocked. In shell commands this catches the usual ways to write a file, and not every one
- **When the reviewer subagent runs a shell command**, it is blocked unless it's on a list of commands that only read. Commands that would read `.env` are blocked too
- **When the ui-check subagent uses the browser**, it is blocked from opening other sites, saving files outside `.playwright-mcp/`, and running scripts that change the page. The script check catches the usual ways, and not every one. It can't tell whether a click saves or deletes something

The Claude Code hooks are in `.claude/hooks/`. `.claude/settings.json` turns them on, apart from the two for subagents, which are set in each subagent's own file.

Claude Code has two subagents, in `.claude/agents/`, both on Sonnet:

- **reviewer** reviews a branch or commit against `docs/REVIEW.md` and changes nothing
- **ui-check** checks the running app in the browser against the brand skill and `docs/spec.md`. Its screenshots go in `.playwright-mcp/`, which Git ignores

GitHub Actions runs `npm run check:quick` on every push to any branch, after a gitleaks check of its own that stops the run at the first secret. It leaves out the end-to-end tests, so run `npm run check` locally for those. The workflow is `.github/workflows/ci.yml`. Its gitleaks version and checksum are fixed there, so update them together.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database and sign-in of their own, so running them never changes your data and never touches Supabase.
