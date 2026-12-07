# Tripmate app

One codebase (Expo / React Native) for iPhone, Android and the web.

## Run it
1. `npm install`
2. Copy `.env.example` to `.env` and paste the Supabase Project URL and publishable key.
3. `npx expo start --web` (browser) or `npx expo start` (phone with a development build).

## Database
Run `supabase/migrations/0001_init.sql` once in Supabase: SQL Editor -> paste -> Run.
It creates the tables, the accept/decline and auto-accept rules, and row-level security so people only see their own data.

## Tests
`npm test` checks the repeat and ring-time logic in `src/lib/recurrence.ts`.
