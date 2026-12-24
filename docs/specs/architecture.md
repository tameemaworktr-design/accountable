# Technical design

## Structure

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

## Libraries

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

## Data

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

## API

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
