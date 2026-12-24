import { DRILLS, LESSONS } from '../src/data/course.js';
import { PROVIDER, wavSeconds } from './azureSpeech.js';
import { RequestError, answer, readMultipart, uuid } from './http.js';
import { authenticate } from './studyApi.js';

const MAX_REQUESTS_PER_PARTICIPANT = 300;

const publicFields = 'accuracy, fluency, completeness, prosody, overall, words';

/** Scores one recording: an attempt that is already saved (attemptId), or one exercise word (drill). */
export const handleScoreRequest = ({ db, assess, monthlySeconds }, request) => answer(async () => {
  if (!assess) throw new RequestError(503, 'Scoring is not set up', 'off');
  const { details, file } = await readMultipart(request, 'speech');
  const participantId = await authenticate(db, details);

  let attemptId = null;
  let reference = details.drill;
  if (details.drill === undefined) {
    attemptId = uuid(details.attemptId, 'attemptId');
    const { rows } = await db.query('select lesson_id from attempts where id = $1 and participant_id = $2', [attemptId, participantId]);
    const lesson = LESSONS[rows[0]?.lesson_id - 1];
    if (!lesson) throw new RequestError(404, 'Unknown attempt');
    reference = lesson.text;
    const done = await db.query(`select ${publicFields} from assessments where attempt_id = $1`, [attemptId]);
    if (done.rows[0]) return done.rows[0];
  } else if (!Object.hasOwn(DRILLS, String(reference))) {
    throw new RequestError(400, 'Invalid drill');
  }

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

  const countUsage = () => db.query(
    'insert into scoring_usage (participant_id, seconds) values ($1, greatest($2::numeric, 0.1))', [participantId, seconds]);
  let result;
  try {
    result = await assess(wav, reference);
  } catch (error) {
    // Audio without speech is counted by the service too; a refused request is not.
    if (error.code === 'no-speech') await countUsage();
    throw error;
  }
  await countUsage();

  if (attemptId) {
    await db.query(
      `insert into assessments (attempt_id, provider, accuracy, fluency, completeness, prosody, overall, words)
       values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (attempt_id) do nothing`,
      [attemptId, PROVIDER, result.accuracy, result.fluency, result.completeness, result.prosody, result.overall,
        JSON.stringify(result.words)],
    );
    return result;
  }

  const said = result.words.find((word) => word.index === 0);
  if (!said || said.error === 'Omission') throw new RequestError(422, 'The word was not heard', 'no-speech');
  const sounds = said.phonemes.filter(([name, value]) => DRILLS[reference].includes(name) && value !== null).map(([, value]) => value);
  const soundScore = sounds.length ? Math.min(...sounds) : null;
  const accuracy = said.accuracy ?? result.accuracy;
  await db.query('insert into drill_attempts (participant_id, word, accuracy, sound_score) values ($1, $2, $3, $4)',
    [participantId, reference, accuracy, soundScore]);
  return { accuracy, soundScore };
});
