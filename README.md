# ShadowLinguist

A research platform for practising English speaking with the shadowing method
(PhD project, M. Zafarova). Students register, record themselves in 5 lessons,
and get scores and a certificate.

- `src/`: the React app (Vite)
- `api/study.js`, `server/`: the Vercel Function that saves registrations, scores and recordings
- `db/schema.sql`: the PostgreSQL tables

## Setup

1. Create a PostgreSQL database and run `psql "$DATABASE_URL" -f db/schema.sql`.
2. Set the variables from `.env.example` in Vercel. Redeploy after changing them.
3. Deploy the repository, not the built `dist` folder: `dist` alone has no API, so nothing is saved.

## Development

```
npm install
npm run dev      # the app only, without the API
npm run build
TEST_DATABASE_URL=postgres://... npm test   # needs an empty scratch database
```

## Scores

`attempts.scoring_method` says how a row was scored. `heuristic-v1` estimates scores from
word length, timing and volume. It does not recognise speech, so it is not a measure of pronunciation.
`fallback-undecoded` rows are placeholders: the browser could not read the recording.
