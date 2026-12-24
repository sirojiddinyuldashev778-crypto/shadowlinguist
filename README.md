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

## Email codes

Registration needs a 4-digit code sent to the student's email through [Resend](https://resend.com) (free plan: 100
emails a day). The same kind of code signs a registered student in on another device. Four digits are easy to guess, so
a code lasts 10 minutes and 5 tries, and an address gets 6 codes and 10 wrong tries a day. The limits are at the top of
`server/codeApi.js`.

## Scores

Pronunciation is scored by [Pronunciada](https://pronunciada.dev) inside `api/score.js`; the audio goes to no other
company. The result is stored in `assessments`, one row per attempt. An attempt without a row was not scored; it is
never filled with an estimate. `npm run build` downloads the model (`scripts/fetch-model.js`). After changing a lesson
text run `scripts/make-targets.py`.

Measured on 2026-12-24 with open recordings rated by experts, none of them by Uzbek speakers:

- overall score against the experts' accuracy: correlation 0.80 (speechocean762, 900 recordings, Mandarin speakers;
  the model's calibration used other recordings of the same collection)
- words marked "Noaniq aytilgan" (probability under 0.3): 86% right on L2-ARCTIC, 56% on speechocean762, but they are
  only 5% and 41% of the words the experts marked. An unmarked word may still be wrong
- single sounds (th, w, v) and word stress: not reliable, so the site teaches them and does not score them
- the teacher's own recordings get about 89%, so 100% is not the practical top

`attempts.rhythm` compares loudness curves and does not recognise speech.
Exercise recordings stay in the browser.

`attempts.scoring_method` says how a row was scored. `heuristic-v1` estimates scores from
word length, timing and volume. It does not recognise speech, so it is not a measure of pronunciation.
`fallback-undecoded` rows are placeholders: the browser could not read the recording.
