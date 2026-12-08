# Summit 99.99

CAT preparation command centre: 3D roadmap and progress tracker, weekly study plan with daily log, and mock exam analytics.
React + Vite + three.js, Firebase (Google sign-in + Firestore), hosted on Vercel.

## Run locally
```bash
npm install
npm run dev
npm test
```
Without Firebase settings the app saves to the browser's local storage.

## Enable Firebase sync
1. Create a project at https://console.firebase.google.com and add a Web app.
2. Authentication → Sign-in method → enable **Google**.
3. Firestore Database → create database → paste `firestore.rules` into the Rules tab and publish.
4. Copy `.env.example` to `.env` and fill in the web app config. Add the same variables in Vercel, then redeploy.
5. Authentication → Settings → Authorized domains → add your Vercel domain.

## Notes
Exam date, percentile gates, section targets and the score target are estimates. Date, percentile and score targets are editable in Settings.
