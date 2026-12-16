# Session-timeout drift demo

A small Nuxt page that shows why a session-timeout countdown built with
`setInterval` drifts away from real time, and how to fix it.

- **Counting ticks** (`app/components/NaiveCountdown.vue`): `remaining -= 1` every
  1000 ms. Intentionally naive: every late or skipped tick becomes permanent drift.
- **Reading the clock** (`app/components/FixedCountdown.vue`): stores a deadline once
  and recomputes `remaining` from `Date.now()` on every update, plus immediately when
  the tab becomes visible again.
- **Drift panel** (`app/components/DriftPanel.vue`): real vs. counted elapsed time,
  tick gaps, and `visibilitychange` events. One `console.log` line per tick.

## Making it drift

- Click **Block main thread for 3 s**: the naive countdown falls about 2 s behind.
- Pick **15 min**, start, then leave the tab for more than 5 minutes: Chrome's intensive
  throttling lets timers run only once a minute.
- Freeze the tab in `chrome://discards`, or put the computer to sleep.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
```

## Deploy to Vercel

Import the repository in Vercel. The Nuxt preset is detected automatically
(build command `nuxt build`), no extra settings needed. Or from the CLI:

```bash
npx vercel        # preview deployment
npx vercel --prod # production
```
