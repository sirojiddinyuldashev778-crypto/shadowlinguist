import { createHmac, timingSafeEqual } from 'node:crypto';
import { RequestError, answer, readJson, sha256, text, uuid } from './http.js';
import { attemptsOf, recordingResponse } from './progressApi.js';

const COOKIE = 'sl_teacher';
const SESSION_SECONDS = 12 * 60 * 60;
const MIN_PASSWORD = 12;
const MAX_FAILURES = 10; // per address in 15 minutes

const same = (a, b) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
// Signed with the password, so changing it signs everyone out.
const sign = (expires, password) => createHmac('sha256', `teacher-session:${password}`).update(String(expires)).digest('hex');
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/api/teacher; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

const signIn = async ({ db, password }, body, request) => {
  // Vercel sets this header itself; a visitor cannot choose it.
  const source = sha256(`login:${request.headers.get('x-real-ip') ?? 'unknown'}`);
  const recent = await db.query(
    "select count(*)::int as n from teacher_login_failures where source_hash = $1 and created_at > now() - interval '15 minutes'",
    [source],
  );
  if (recent.rows[0].n >= MAX_FAILURES) throw new RequestError(429, 'Too many tries', 'limit');
  if (!same(text(body.password, 'password', 200), password)) {
    await db.query('insert into teacher_login_failures (source_hash) values ($1)', [source]);
    throw new RequestError(401, 'Wrong password', 'wrong');
  }
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(`${expires}.${sign(expires, password)}`, SESSION_SECONDS) } });
};

const requireSession = (request, password) => {
  const value = (request.headers.get('cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [expires, signature] = (value ?? '').split('.');
  if (!signature || !(Number(expires) > Date.now() / 1000) || !same(signature, sign(expires, password))) {
    throw new RequestError(401, 'Sign in first', 'signed-out');
  }
};

const students = async (db) => {
  const { rows } = await db.query(
    `select p.id, p.full_name as "fullName", p.academic_group as "academicGroup", p.language_level as "languageLevel",
            p.email, p.created_at as "createdAt",
            count(a.id)::int as attempts, count(distinct a.lesson_id)::int as lessons, max(a.created_at) as "lastAt",
            round(avg(s.accuracy))::int as accuracy, round(avg(a.rhythm))::int as rhythm
     from participants p
     left join attempts a on a.participant_id = p.id
     left join assessments s on s.attempt_id = a.id
     group by p.id order by max(a.created_at) desc nulls last, p.created_at desc`,
  );
  return { students: rows };
};

const drillsOf = async (db, participantId) => {
  const { rows } = await db.query(
    `select word, count(*)::int as tries, max(coalesce(sound_score, accuracy))::int as best
     from drill_attempts where participant_id = $1 group by word order by word`,
    [participantId],
  );
  return rows;
};

const comment = async (db, body) => {
  const attemptId = uuid(body.attemptId, 'attemptId');
  if (typeof body.comment === 'string' && !body.comment.trim()) {
    await db.query('delete from comments where attempt_id = $1', [attemptId]);
    return { saved: true };
  }
  const { rowCount } = await db.query(
    `insert into comments (attempt_id, body) select id, $2 from attempts where id = $1
     on conflict (attempt_id) do update set body = excluded.body, updated_at = now()`,
    [attemptId, text(body.comment, 'comment', 1000)],
  );
  if (!rowCount) throw new RequestError(404, 'Unknown attempt');
  return { saved: true };
};

/** The teacher's panel. Everything but signing in and out needs the session cookie. */
export const handleTeacherRequest = ({ db, password }, request) => answer(async () => {
  if (!password || password.length < MIN_PASSWORD) throw new RequestError(503, 'The panel is not set up', 'off');
  const body = await readJson(request);
  if (body.action === 'sign-in') return signIn({ db, password }, body, request);
  if (body.action === 'sign-out') return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie('', 0) } });
  requireSession(request, password);
  switch (body.action) {
    case 'students': return students(db);
    case 'student': {
      const id = uuid(body.participantId, 'participantId');
      return { attempts: await attemptsOf(db, id), drills: await drillsOf(db, id) };
    }
    case 'recording': return recordingResponse(db, body.attemptId);
    case 'comment': return comment(db, body);
    default: throw new RequestError(400, 'Invalid action');
  }
});
