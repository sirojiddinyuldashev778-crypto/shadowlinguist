import { LESSONS } from '../src/data/course.js';
import { RequestError, answer, readMultipart, uuid } from './http.js';
import { PROVIDER, wavSeconds } from './speech.js';
import { authenticate } from './studyApi.js';

const MAX_REQUESTS_PER_PARTICIPANT = 300;

const publicFields = 'accuracy, fluency, completeness, prosody, overall, words';

/** Scores the recording of an attempt that is already saved. */
export const handleScoreRequest = ({ db, assess, monthlySeconds }, request) => answer(async () => {
  if (!assess) throw new RequestError(503, 'Scoring is not set up', 'off');
  const { details, file } = await readMultipart(request, 'speech');
  const participantId = await authenticate(db, details);

  const attemptId = uuid(details.attemptId, 'attemptId');
  const { rows } = await db.query('select lesson_id from attempts where id = $1 and participant_id = $2', [attemptId, participantId]);
  const lesson = LESSONS[rows[0]?.lesson_id - 1];
  if (!lesson) throw new RequestError(404, 'Unknown attempt');
  const done = await db.query(`select ${publicFields} from assessments where attempt_id = $1`, [attemptId]);
  if (done.rows[0]) return done.rows[0];

  if (!(file instanceof Blob)) throw new RequestError(400, 'Invalid speech');
  const wav = Buffer.from(await file.arrayBuffer());
  const seconds = wavSeconds(wav);

  const used = await db.query(
    `select coalesce(sum(seconds), 0)::float as seconds, count(*) filter (where participant_id = $1)::int as mine
     from scoring_usage where created_at >= date_trunc('month', now())`,
    [participantId],
  );
  if (used.rows[0].mine >= MAX_REQUESTS_PER_PARTICIPANT) throw new RequestError(429, 'Too many requests', 'limit');
  if (used.rows[0].seconds + seconds > monthlySeconds) throw new RequestError(429, 'Monthly limit is used up', 'limit');

  // Counted before scoring: audio without speech costs processor time too.
  await db.query(
    'insert into scoring_usage (participant_id, seconds) values ($1, greatest($2::numeric, 0.1))', [participantId, seconds]);
  const result = await assess(wav, lesson.text);
  await db.query(
    `insert into assessments (attempt_id, provider, accuracy, fluency, completeness, prosody, overall, words)
     values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (attempt_id) do nothing`,
    [attemptId, PROVIDER, result.accuracy, result.fluency, result.completeness, result.prosody, result.overall,
      JSON.stringify(result.words)],
  );
  return result;
});
