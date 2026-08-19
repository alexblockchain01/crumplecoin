# $CRUMPLE site + Crumple Catch game

## What's in here
- `index.html` — full site + game (assets inlined)
- `api/leaderboard.js` — serverless leaderboard (GET + POST)
- `package.json` — `@vercel/kv` dependency

## Deploy on Vercel (required for scores to save globally)

1. Upload / import this folder as a Vercel project (Framework: **Other**).
2. **Storage → Create Database → KV** and connect it to the project.
3. Redeploy so `KV_REST_API_URL` / `KV_REST_API_TOKEN` env vars apply.

Without KV linked, the game still works but **Submit Score** and the shared leaderboard will fail.

## What saves where

| Data | Storage | Needs KV? |
|------|---------|-----------|
| Personal best (HUD "Best") | Browser `localStorage` | No |
| Best-run ghost path | Browser `localStorage` | No |
| Shared leaderboard scores | Vercel KV via `/api/leaderboard` | **Yes** |

## API
- `GET /api/leaderboard` — top scores (sorted)
- `POST /api/leaderboard` — `{ id, wallet, score }` (score capped at 20000)

On the site, **Sikka.fun ID is shown full**; **wallet is masked** (first 3 + xxxxxxx + last 3).

## Game features (current)
Swaying rugs, fake coins, shrinking basket, combo breaks, shield panty, magnet, chart bg, basket damage/shatter, near-miss sparks, combo flash, final-10s urgency, ghost line, top-X toasts, share score card, airdrop eligibility notice.
