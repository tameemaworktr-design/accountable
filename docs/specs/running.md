# Running the app

There are two ways to run it:

| Command | Data | Sign-in |
|---|---|---|
| `npm run dev`, for local work | A SQLite file on this computer | A stand-in with made-up people |
| `npm start`, and Render | Postgres on Supabase | Supabase |

- **RUN-1** `npm run dev` installs anything missing, starts the stand-in, the backend and the frontend, and prints how to sign in and the address to open. Node.js and uv must already be installed. If either is missing, or Node.js is too old, a message says what to install.
- **RUN-2** A new database is filled with sample data. An existing one is never refilled on start, even if the user has deleted every record. A first start that is interrupted never leaves a half-filled database.
- **RUN-3** `npm run seed` puts the sample data back in the local file and discards every change there, whether or not the app is running. It never touches Supabase, whatever the settings say.
- **RUN-4** Every change is saved to the database before the screen reports success, and survives a refresh and a restart.
- **RUN-5** The first start needs the internet to download libraries. After that, `npm run dev` and the tests make no request to any other computer, and `npm start` needs the internet for Supabase alone. Fonts come packaged with it.
- **RUN-6** Each screen loads within about a second with 500 organizations, contacts, deals and activities.
- **RUN-7** If a port is already in use, starting fails with a message that says which one.
- **RUN-8** `npm start` builds the app and runs it the way Render does, with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from `.env`. `npm run dev` and the tests never use them. `.env.example` lists them.
- **RUN-9** The app refuses to start, and says why, if the settings are missing or don't belong together: no `SUPABASE_URL`, one that isn't `https` (apart from the stand-in on this computer), Supabase's sign-in without its database, or the stand-in with a real one.
- **RUN-10** Starting brings the database's tables up to date, all at once or not at all. Records and their links are kept.
- **RUN-11** On Render, one free web service serves the screens and the API at its onrender.com address, as `render.yaml` describes. It deploys `main` after CI passes. The free plan sleeps after 15 minutes without visitors, and the next visit then takes about a minute. Supabase can pause a free project that isn't used.
