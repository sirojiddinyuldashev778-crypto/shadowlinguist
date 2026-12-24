import { randomBytes, randomInt } from 'node:crypto';
import { RequestError, answer, oneOf, readJson, sha256, text } from './http.js';

const CODE_MINUTES = 10;
const RESEND_SECONDS = 60;
// Four digits are easy to guess, so the number of guesses is what protects an account.
const MAX_TRIES_PER_CODE = 5;
const MAX_WRONG_TRIES_PER_DAY = 10; // per address
const MAX_CODES_PER_DAY = 6; // per address
const MAX_CODES_PER_SOURCE = 30; // an hour; a whole class may share one address on the network
const MAX_CODES_IN_ALL = 95; // a day; Resend's free plan stops at 100

export const newToken = () => randomBytes(32).toString('hex');
const hashOf = (email, code) => sha256(`code:${email}:${code}`);

export const emailAddress = (value) => {
  const clean = text(value, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) throw new RequestError(400, 'Invalid email');
  return clean;
};

const requestCode = async ({ db, sendCode }, body, request) => {
  if (!sendCode) throw new RequestError(503, 'Email is not set up', 'off');
  const email = emailAddress(body.email);
  const lang = oneOf(body.lang ?? 'uz', 'lang', ['uz', 'ru', 'en']);
  // Vercel sets this header itself; a visitor cannot choose it.
  const source = sha256(`code:${request.headers.get('x-real-ip') ?? 'unknown'}`);

  await db.query("delete from email_codes where created_at < now() - interval '2 days'");
  const { rows } = await db.query(
    `select count(*)::int as total,
            count(*) filter (where email = $1)::int as mine,
            coalesce(sum(tries) filter (where email = $1 and used_at is null), 0)::int as wrong,
            count(*) filter (where source_hash = $2 and created_at > now() - interval '1 hour')::int as source,
            ceil($3 - extract(epoch from now() - max(created_at) filter (where email = $1)))::int as wait
     from email_codes where created_at > now() - interval '1 day'`,
    [email, source, RESEND_SECONDS],
  );
  const sent = rows[0];
  if (sent.wait > 0) throw new RequestError(429, 'A code was just sent', 'wait', { seconds: sent.wait });
  if (sent.mine >= MAX_CODES_PER_DAY || sent.wrong >= MAX_WRONG_TRIES_PER_DAY) {
    throw new RequestError(429, 'Too many codes for this address', 'limit');
  }
  if (sent.source >= MAX_CODES_PER_SOURCE || sent.total >= MAX_CODES_IN_ALL) {
    console.error(`Email code refused: ${sent.source} from this source, ${sent.total} in all`);
    throw new RequestError(429, 'Too many codes', 'busy');
  }

  const code = String(randomInt(10_000)).padStart(4, '0');
  const saved = await db.query(
    'insert into email_codes (email, code_hash, source_hash) values ($1, $2, $3) returning id',
    [email, hashOf(email, code), source],
  );
  try {
    await sendCode(email, code, CODE_MINUTES, lang);
  } catch (error) {
    // Without the row the student can ask again at once.
    await db.query('delete from email_codes where id = $1', [saved.rows[0].id]);
    console.error('Email code was not sent:', error.message);
    throw new RequestError(502, 'The email was not sent', 'not-sent');
  }
  return { seconds: RESEND_SECONDS };
};

/** Checks a guess against the newest code of an address. Resolves to the code's id; the caller marks it used. */
export const checkCode = async (db, email, value) => {
  const code = text(value, 'code', 4);
  if (!/^\d{4}$/.test(code)) throw new RequestError(400, 'Invalid code');
  const day = await db.query(
    `select coalesce(sum(tries), 0)::int as wrong from email_codes
     where email = $1 and used_at is null and created_at > now() - interval '1 day'`,
    [email],
  );
  if (day.rows[0].wrong >= MAX_WRONG_TRIES_PER_DAY) throw new RequestError(429, 'Too many tries', 'limit');
  // Counts the guess before looking at it, so guesses sent at the same time are all counted.
  const { rows } = await db.query(
    `update email_codes set tries = tries + 1
     where id = (select id from email_codes where email = $1 order by id desc limit 1)
       and used_at is null and tries < $2 and created_at > now() - make_interval(mins => $3)
     returning id, code_hash, tries`,
    [email, MAX_TRIES_PER_CODE, CODE_MINUTES],
  );
  if (!rows[0]) throw new RequestError(400, 'The code no longer works', 'expired');
  if (rows[0].code_hash !== hashOf(email, code)) {
    const left = MAX_TRIES_PER_CODE - rows[0].tries;
    throw new RequestError(400, 'Wrong code', left ? 'wrong' : 'expired', { left });
  }
  return rows[0].id;
};

/** The account with this confirmed address, if there is one. */
export const verifiedParticipant = async (db, email) => {
  const { rows } = await db.query(
    'select id, full_name as "fullName" from participants where email = $1 and email_verified_at is not null',
    [email],
  );
  return rows[0];
};

/** Uses up the code and signs the participant in on one more device. */
export const addDevice = async (db, { id, fullName }, codeId) => {
  const token = newToken();
  const { rowCount } = await db.query(
    `with used as (update email_codes set used_at = now() where id = $1 and used_at is null returning id)
     insert into participant_devices (token_hash, participant_id) select $2, $3 from used`,
    [codeId, sha256(token), id],
  );
  if (!rowCount) throw new RequestError(400, 'The code is already used', 'expired');
  return { participantId: id, token, fullName, returning: true };
};

const signIn = async ({ db }, body) => {
  const email = emailAddress(body.email);
  const codeId = await checkCode(db, email, body.code);
  const participant = await verifiedParticipant(db, email);
  // Said only to someone who has the code, so it does not reveal who takes part.
  if (!participant) throw new RequestError(404, 'Nobody registered with this address', 'unknown');
  return addDevice(db, participant, codeId);
};

/** `send` emails a code, for registering or signing in. `sign-in` opens an existing account with one. */
export const handleCodeRequest = (deps, request) => answer(async () => {
  const body = await readJson(request);
  if (body.action === 'send') return requestCode(deps, body, request);
  if (body.action === 'sign-in') return signIn(deps, body);
  throw new RequestError(400, 'Invalid action');
});
