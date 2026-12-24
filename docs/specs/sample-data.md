# Sample data

- **DATA-1** 25 organizations in 10 industries, 60 contacts, 60 deals and 150 activities. All people and companies are invented, and emails use `example.com` addresses.
- **DATA-2** Contacts at every status and deals at every stage. Won and lost deals are spread over the past 12 months, with at least one won in each. Expected closes run over the next 4 months, and 4 open deals are late.
- **DATA-3** 5 overdue follow-ups, 2 due today and 16 more in the next two weeks.
- **DATA-4** The data is the same each time apart from the dates, and follows the rules above. For example, a won deal's main contact is a customer, and timelines match each deal's stage.
- **DATA-5** Dates are set relative to the day the data is created, so after a few weeks many deals and follow-ups look late. Run `npm run seed` before a demonstration on the local file. On Supabase the sample data is added once, when the database is new, and no command puts it back.
