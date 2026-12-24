# Signing in and who did what

## Signing in

- **AUTH-1** Until someone signs in, every address shows the sign-in screen and no records are loaded. The page they asked for opens once they have.
- **AUTH-2** Signing in takes an email and password, checked by Supabase. A wrong one says that they don't match, without saying which is wrong. A lost connection and too many tries each have their own message. The email typed is kept.
- **AUTH-3** People are added in Supabase's dashboard. There is no sign-up page, and new sign-ups must be turned off in Supabase, because its public key would otherwise let anyone make an account.
- **AUTH-4** A refresh or a restart stays signed in. The token is renewed without anyone noticing.
- **AUTH-5** "Sign out" is in the user menu. It signs out every tab of that browser, and leaves other computers signed in. The next person to sign in never sees what the last one had loaded.
- **AUTH-6** Every API route needs a valid token, apart from `/api/health`, which says only that the app is ready. The backend takes the person from the token, never from anything else in the request.
- **AUTH-7** If Supabase's public keys can't be fetched, the answer is an error to try again, and nobody is signed out.
- **AUTH-8** Someone removed from Supabase can carry on until their token runs out, an hour by default.

Everyone who signs in can see and change everything.

## Who did what

- **WHO-1** Each organization, contact, deal and activity records who added it and who last changed it.
- **WHO-2** A person is shown by their name if their Supabase account has one, otherwise by their email. The initials in the user menu come from the same text. A new name shows everywhere after that person's next change.
- **WHO-3** Changing a deal's stage names whoever moved it, on the deal, on the timeline entry, and on the main contact if winning made them a customer. Cards that only shift place, and records that only lose a link when another is deleted, keep their last changer.
- **WHO-4** Sample records are added by "Sample data". Records from a local database made before sign-in show "Before sign-in".
- **WHO-5** A request that tries to say who added or changed a record is refused.
