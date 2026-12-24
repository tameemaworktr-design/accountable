# Running the app

- **RUN-1** `npm run dev` installs anything missing, starts the backend and frontend, and prints the address to open. Node.js and uv must already be installed. If either is missing, or Node.js is too old, a message says what to install.
- **RUN-2** A new database is filled with sample data. An existing one is never refilled on start, even if the user has deleted every record. A first start that is interrupted never leaves a half-filled database.
- **RUN-3** `npm run seed` puts the sample data back and discards every change, whether or not the app is running.
- **RUN-4** Every change is saved to disk before the screen reports success, and survives a refresh and a restart.
- **RUN-5** The first start needs the internet to download libraries. After that, the app makes no request to any other computer. Fonts come packaged with it.
- **RUN-6** Each screen loads within about a second with 500 organizations, contacts, deals and activities.
- **RUN-7** If a port is already in use, starting fails with a message that says which one.
