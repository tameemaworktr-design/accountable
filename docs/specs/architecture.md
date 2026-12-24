# Technical design

## Structure

```text
render.yaml            how Render builds and runs the app
package.json           npm scripts and the frontend workspace
pyproject.toml, uv.lock
scripts/               the install and port check, npm run dev, npm start and the stand-in for sign-in
backend/app/           main, config, db, tables, schemas, errors, clock, stages, seed, sample_data
                       auth (checks tokens), caller (who is asking, and their date), migrate, website
  migrations/          one file for each change to the tables
  routes/              one file per kind of record, plus dashboard
  services/            the rules: deals, activities, deletion, dashboard, records, people
backend/tests/
frontend/src/          pages, components, api, lib, theme.css
e2e/                   browser tests
data/accountable.db    the local database, created on first start and ignored by Git
```

Routes check the input and call a service. Services hold the rules, and each change runs in one transaction, one change at a time. On Postgres a lock in the database keeps that true for every copy of the app. The frontend repeats only what it needs for instant feedback, and the backend's answer always replaces it.

## Libraries

| Job | Library |
|---|---|
| Sign-in, in the browser | `@supabase/supabase-js` |
| Checking tokens, in the backend | PyJWT |
| Changes to the tables | Alembic |
| Postgres, and time zones on Windows | psycopg, tzdata |
| Pages and addresses | React Router |
| Loading, caching and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | `@dnd-kit/core` and `@dnd-kit/sortable` |
| Dialogs and the user menu | Radix UI |
| Forms | React Hook Form |
| Styling | Tailwind CSS, with the brand colors as theme values |
| Icons, short messages | Lucide, Sonner |
| Fonts | Fontsource packages for the three brand fonts |
| Starting both parts together | concurrently |

## Data

| Table | Columns |
|---|---|
| `people` | `id`, `name`, `email` |
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `close_date`, `lost_from_stage`, `position`, `created_at` |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `deleted_deal_name`, `description`, `happened_at`, `follow_up_date`, `done`, `created_at` |

- The other four tables also have `added_by_id` and `changed_by_id`, which link to `people`. A person is saved when they first change something. Their `id` is Supabase's, and `name` is what the app shows, so it holds the email of someone with no name.
- On Supabase the tables are in a schema called `accountable`. Its own Data API shows only `public`, so the publishable key can't reach them.
- `value` is a whole number of dollars from 0 to 1,000,000,000, or blank. `probability` is a whole number from 0 to 100.
- Text is limited to 200 characters, a website to 500, and notes and descriptions to 5,000. Spaces at either end are removed.
- `activities.type` is `note`, `call`, `email` or `stage_change`. Only the app creates `stage_change`. Each activity has a contact, a deal or both.
- `lost_from_stage` is the open stage a deal was in when it was lost, for the funnel. It is blank for a deal added as Lost or moved from Won to Lost. Leaving Lost clears it.
- `position` is the card's place in its column, from 0. A move, an added deal or a deletion renumbers the columns it affects.
- Links use foreign keys that set themselves to blank on delete. The deletion service first removes activities that would be left with neither link, and saves the deal's name on those that stay.
- On SQLite, foreign keys are switched on for each connection with Python's `sqlite3.Connection.setconfig`, which avoids raw SQL.
- Times are stored in UTC and shown in local time. Close and follow-up dates are plain dates. "Today" is the date where the person asking is: the browser sends its time zone in `X-Time-Zone`, and an unknown one counts as UTC. Only the sample data uses the server's own date.
- Expected revenue uses whole-number arithmetic in both languages: `floor((value x probability + 50) / 100)`.

## API

All under `/api`, in JSON. Every route but `/health` needs `Authorization: Bearer` and the token from Supabase, or it returns 401. If a token can't be checked just now, it returns 503.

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

- Every record and activity comes with `added_by` and `changed_by`, which are names.
- Lists return every record with the names of linked ones. Search, sort and filter happen in the browser, which is quick enough for 500.
- In an edit, a field left out stays as it is and a field sent as null is cleared. The forms send only what changed.
- Invalid input returns 422 with a message for each field. A missing record returns 404.
- Moving a card updates the screen first, then saves. Moves are sent one at a time, in order. If one fails, the ones waiting behind it are dropped.
- Any saved change marks all loaded data as out of date, so it reloads when next shown.
- Website links open only `http` and `https` addresses. `https://` is added when missing.
- `npm run dev` and `npm start` listen only on this computer (`127.0.0.1`): the backend on 8000, the frontend on 5173 and the stand-in for sign-in on 8001. On Render the app listens for everyone, on the port Render gives it. The backend refuses requests addressed to any host name but its own.
- With `npm start` and on Render, the backend also serves the built frontend. Any address outside `/api` that isn't a file gets the app, which works out what to show.
- Resetting the local file replaces the records in one transaction and keeps the file, because Windows won't delete a file that is in use.
