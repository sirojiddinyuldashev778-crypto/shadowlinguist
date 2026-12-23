import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const LEVELS = ['Intermediate', 'Upper Intermediate'];
const GENDERS = ['male', 'female'];
const MIME_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Vercel rejects request bodies over 4.5 MB.
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

// The endpoint is public, so these limits keep a script from filling the database.
const MAX_REGISTRATIONS_PER_HOUR = 300;
const MAX_ATTEMPTS_PER_PARTICIPANT = 100;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

const text = (value, name, max) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean || clean.length > max || clean.includes('\0')) throw new RequestError(400, `Invalid ${name}`);
  return clean;
};

const oneOf = (value, name, allowed) => {
  if (!allowed.includes(value)) throw new RequestError(400, `Invalid ${name}`);
  return value;
};

const uuid = (value, name) => {
  if (typeof value !== 'string' || !UUID.test(value)) throw new RequestError(400, `Invalid ${name}`);
  return value.toLowerCase();
};

const integer = (value, name, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max) throw new RequestError(400, `Invalid ${name}`);
  return value;
};

// A score this version does not measure is stored as null, never as a guess.
const optionalScore = (value, name) => (value == null ? null : integer(value, name, 0, 100));

const email = (value) => {
  const clean = text(value, 'email', 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) throw new RequestError(400, 'Invalid email');
  return clean;
};

const register = async ({ db, notify }, form) => {
  const values = [
    text(form.fullName, 'fullName', 120),
    text(form.academicGroup, 'academicGroup', 60),
    oneOf(form.languageLevel, 'languageLevel', LEVELS),
    oneOf(form.gender, 'gender', GENDERS),
    email(form.email),
  ];
  if (form.consent !== true) throw new RequestError(400, 'Consent is required');

  const recent = await db.query(
    "select count(*)::int as n from participants where created_at > now() - interval '1 hour'",
  );
  if (recent.rows[0].n >= MAX_REGISTRATIONS_PER_HOUR) throw new RequestError(429, 'Too many registrations');

  const token = randomBytes(32).toString('hex');
  const { rows } = await db.query(
    `insert into participants (full_name, academic_group, language_level, gender, email, token_hash)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [...values, sha256(token)],
  );

  try {
    await notify(`New registration (ShadowLinguist)\nName: ${values[0]}\nGroup/ID: ${values[1]}\nLevel: ${values[2]}`);
  } catch (error) {
    // The registration is already saved, so a failed notification must not fail it.
    console.error('Telegram notification failed:', error.message);
  }
  return { participantId: rows[0].id, token };
};

const authenticate = async (db, details) => {
  const id = uuid(details.participantId, 'participantId');
  const given = Buffer.from(sha256(text(details.token, 'token', 200)));
  const { rows } = await db.query('select token_hash from participants where id = $1', [id]);
  if (!rows[0] || !timingSafeEqual(given, Buffer.from(rows[0].token_hash))) {
    throw new RequestError(401, 'Unknown participant');
  }
  return id;
};

const saveAttempt = async ({ db }, details, recording) => {
  const participantId = await authenticate(db, details);
  const attemptId = uuid(details.attemptId, 'attemptId');
  const scores = details.scores ?? {};
  const duration = details.durationSeconds;
  if (duration !== null && !(typeof duration === 'number' && duration >= 0 && duration < 100_000)) {
    throw new RequestError(400, 'Invalid durationSeconds');
  }
  if (!(recording instanceof Blob) || recording.size === 0) throw new RequestError(400, 'Invalid recording');
  if (recording.size > MAX_AUDIO_BYTES) throw new RequestError(413, 'Recording is too large');
  const values = [
    attemptId,
    participantId,
    integer(details.lessonId, 'lessonId', 1, 1000),
    optionalScore(scores.pronunciation, 'pronunciation'),
    optionalScore(scores.fluency, 'fluency'),
    integer(scores.rhythm, 'rhythm', 0, 100),
    optionalScore(scores.overall, 'overall'),
    text(details.scoringMethod, 'scoringMethod', 40),
    duration,
    oneOf(recording.type, 'recording type', MIME_TYPES),
    Buffer.from(await recording.arrayBuffer()),
    integer(details.listenCount, 'listenCount', 0, 10_000),
  ];

  // The browser retries with the same id, so an attempt that is already saved is a success.
  const existing = await db.query('select participant_id from attempts where id = $1', [attemptId]);
  if (existing.rows[0]) {
    if (existing.rows[0].participant_id !== participantId) throw new RequestError(409, 'Attempt id is already used');
    return { saved: true };
  }

  const { rows } = await db.query('select count(*)::int as n from attempts where participant_id = $1', [participantId]);
  if (rows[0].n >= MAX_ATTEMPTS_PER_PARTICIPANT) throw new RequestError(429, 'Too many attempts');

  // One statement, so the scores and the audio are saved together or not at all.
  await db.query(
    `with attempt as (
       insert into attempts (id, participant_id, lesson_id, pronunciation, fluency, rhythm, overall,
                             scoring_method, duration_seconds, listen_count)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $12)
       on conflict (id) do nothing
       returning id
     )
     insert into recordings (attempt_id, mime_type, audio) select id, $10, $11 from attempt`,
    values,
  );
  return { saved: true };
};

const route = async (deps, request) => {
  if ((request.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    let details, recording;
    try {
      const form = await request.formData();
      details = JSON.parse(form.get('details'));
      recording = form.get('recording');
    } catch {
      throw new RequestError(400, 'Invalid form');
    }
    return saveAttempt(deps, details ?? {}, recording);
  }
  const body = await request.json().catch(() => null);
  return register(deps, body ?? {});
};

/**
 * JSON body: registers a participant. Multipart body: saves an attempt.
 * `db` needs a node-postgres style query(sql, values).
 */
export const handleStudyRequest = async (deps, request) => {
  try {
    return Response.json(await route(deps, request));
  } catch (error) {
    if (error instanceof RequestError) return Response.json({ error: error.message }, { status: error.status });
    console.error('study API failed:', error);
    return Response.json({ error: 'Something went wrong' }, { status: 500 });
  }
};
