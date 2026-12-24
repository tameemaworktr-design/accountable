# Spec: Accountable

This file is a summary, and the detail is in one file per area in `docs/specs/`. Together they describe the whole product as it stands today, and they are the authority on what Accountable does. Each change updates them, so they always match the code. The stack is in `docs/TECH_STACK.md` and the look builds on the brand skill (`.claude/skills/brand/SKILL.md`).

Requirements have IDs, such as STG-2, that code, tests and plans can refer to. Keep an ID's meaning when editing, and give new requirements new IDs.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a sales CRM for one person, running on their own computer. It does the everyday CRM essentials well, and should feel sharp, modern and professional. It is meant to grow into a full business management system, including ERP.

Today it is a demonstration, used in the role of one salesperson working at a laptop or desktop every day. No real business depends on it yet, and no other systems are connected to it.

It has five sections:

- **Dashboard**, the landing page: how sales are going, what happened lately and what needs following up.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the lead status, so there is no separate list of leads.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

It keeps four kinds of record:

- **Organization**: has many contacts and many deals.
- **Contact**: a person, who can belong to one organization.
- **Deal**: a potential sale, which can have one organization and one main contact.
- **Activity**: a note, call or email logged on a contact or deal, which can have a follow-up date. The app adds an entry of its own when a deal changes stage.

Links between records are optional, so a deal can be added before its organization or main contact is known.

### Not in the product

- Starting with an empty database. Sample records can be deleted by hand.
- Sign-in, user accounts, several users, or a record of who did what
- Use from any computer other than the one it runs on
- A layout for phones
- Following the computer's own dark mode setting
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields, or changing the pipeline stages
- Importing or exporting data

## The detail, by area

Each area has its own file in `docs/specs/`. Read the ones your change touches.

| File | What it covers | IDs |
|---|---|---|
| [running.md](specs/running.md) | Starting the app, the database, resetting it and speed | RUN |
| [tables.md](specs/tables.md) | Search, sorting and layout shared by the three tables | TAB |
| [organizations.md](specs/organizations.md) | Fields, table, page and deleting | ORG |
| [contacts.md](specs/contacts.md) | Fields, table, status filter, page and deleting | CON |
| [deals.md](specs/deals.md) | Fields, table, page, late deals, deleting and the rules for changing stage | DEAL, STG |
| [pipeline.md](specs/pipeline.md) | The board, moving cards and the totals | PIPE |
| [activities.md](specs/activities.md) | Timelines and follow-ups | ACT |
| [deleting.md](specs/deleting.md) | The delete question and what is kept | DEL |
| [dashboard.md](specs/dashboard.md) | The figures, their formulas and the design | DASH |
| [sample-data.md](specs/sample-data.md) | What a new database is filled with | DATA |
| [look-and-feel.md](specs/look-and-feel.md) | Colors, type, record pages, forms (including the deal form), messages, light and dark mode, and quality rules for every screen | MODE, QUAL |
| [architecture.md](specs/architecture.md) | Code structure, libraries, database tables and columns, and the API | |
| [testing.md](specs/testing.md) | What the tests cover | |
