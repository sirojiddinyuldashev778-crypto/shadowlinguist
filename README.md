# ShadowLinguist

A research platform for practising English speaking with the shadowing method
(PhD project, M. Zafarova). Students register, record themselves in 5 lessons,
and get scores and a certificate.

- `index.html`, `src/site/`: the site (Vite, no framework). The React files next to it are the old version, unused
- `ustoz.html`, `src/pages/ustoz.js`: the teacher's panel, at `/ustoz`
- `tekshir.html`, `src/pages/tekshir.js`: checks a certificate, at `/tekshir?k=CODE` (the QR code opens it)
- `src/data/course.js`: lesson texts, word times and exercise words, shared by the site and the API
- `api/`, `server/`: the Vercel Functions
- `db/schema.sql`: the PostgreSQL tables. `db/migrations/`: changes for databases that already exist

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

Pronunciation comes from Azure Speech pronunciation assessment and is stored in `assessments`, one row per attempt.
An attempt without a row was not scored; it is never filled with an estimate. Word stress is not scored by the service,
so the site only teaches it. `attempts.rhythm` compares loudness curves and does not recognise speech.
Exercise words are scored too (`drill_attempts`), but their audio is not kept.

`attempts.scoring_method` says how a row was scored. `heuristic-v1` estimates scores from
word length, timing and volume. It does not recognise speech, so it is not a measure of pronunciation.
`fallback-undecoded` rows are placeholders: the browser could not read the recording.
