import { addDevice, checkCode, emailAddress, newToken, verifiedParticipant } from './codeApi.js';
import { RequestError, answer, integer, oneOf, readMultipart, sha256, text, uuid } from './http.js';

const LEVELS = ['Intermediate', 'Upper Intermediate'];
const GENDERS = ['male', 'female'];
const MIME_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg'];

// Vercel rejects request bodies over 4.5 MB.
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

// The endpoint is public, so these limits keep a script from filling the database.
const MAX_REGISTRATIONS_PER_HOUR = 300;
const MAX_ATTEMPTS_PER_PARTICIPANT = 100;

// A score this version does not measure is stored as null, never as a guess.
const optionalScore = (value, name) => (value == null ? null : integer(value, name, 0, 100));

const register = async ({ db, notify }, form) => {
  const values = [
    text(form.fullName, 'fullName', 120),
    text(form.academicGroup, 'academicGroup', 60),
    oneOf(form.languageLevel, 'languageLevel', LEVELS),
    oneOf(form.gender, 'gender', GENDERS),
    emailAddress(form.email),
  ];
  if (form.consent !== true) throw new RequestError(400, 'Consent is required');

  const codeId = await checkCode(db, values[4], form.code);
  // The code proves that the address is theirs, so a second registration opens the first account.
  const existing = await verifiedParticipant(db, values[4]);
  if (existing) return addDevice(db, existing, codeId);

  const recent = await db.query(
    "select count(*)::int as n from participants where created_at > now() - interval '1 hour'",
  );
  if (recent.rows[0].n >= MAX_REGISTRATIONS_PER_HOUR) throw new RequestError(429, 'Too many registrations');

  const token = newToken();
  const { rows } = await db.query(
    `with used as (update email_codes set used_at = now() where id = $7 and used_at is null returning id)
     insert into participants (full_name, academic_group, language_level, gender, email, token_hash, email_verified_at)
     select $1, $2, $3, $4, $5, $6, now() from used returning id`,
    [...values, sha256(token), codeId],
  );
  if (!rows[0]) throw new RequestError(400, 'The code is already used', 'expired');

  try {
    await notify(`New registration (ShadowLinguist)\nName: ${values[0]}\nGroup/ID: ${values[1]}\nLevel: ${values[2]}`);
  } catch (error) {
    // The registration is already saved, so a failed notification must not fail it.
    console.error('Telegram notification failed:', error.message);
  }
  return { participantId: rows[0].id, token, fullName: values[0] };
};

export const authenticate = async (db, details) => {
  const id = uuid(details.participantId, 'participantId');
  const { rows } = await db.query(
    `select 1 from participants where id = $1 and token_hash = $2
     union all select 1 from participant_devices where participant_id = $1 and token_hash = $2`,
    [id, sha256(text(details.token, 'token', 200))],
  );
  if (!rows[0]) throw new RequestError(401, 'Unknown participant', 'gone');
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

/**
 * JSON body: registers a participant, with the code sent to their email. Multipart body: saves an attempt.
 * `db` needs a node-postgres style query(sql, values).
 */
export const handleStudyRequest = (deps, request) => answer(async () => {
  if ((request.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const { details, file } = await readMultipart(request, 'recording');
    return saveAttempt(deps, details, file);
  }
  return register(deps, (await request.json().catch(() => null)) ?? {});
});
