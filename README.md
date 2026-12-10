# Summit 99.99

CAT preparation command centre: 3D roadmap and progress tracker, weekly study plan with daily log, and mock exam analytics.
React + Vite + three.js, Supabase (email sign-in + Postgres), hosted on Vercel.

## Run locally
```bash
npm install
npm run dev
npm test
```
Without Supabase settings the app saves to the browser's local storage.

## Enable Supabase sync
1. Create a free project at https://supabase.com/dashboard.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Authentication → Users → Add user (your email and a password, auto-confirmed).
4. Authentication → Sign In / Providers → turn off **Allow new users to sign up**.
5. Copy `.env.example` to `.env` and fill in the project URL and publishable key. Add the same variables in Vercel, then redeploy.

Free projects pause after about a week without use; restore them from the Supabase dashboard.

## Notes
Exam date, percentile gates, section targets and the score target are estimates. Date, percentile and score targets are editable in Settings.
