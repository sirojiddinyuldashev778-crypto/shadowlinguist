import { createHmac, timingSafeEqual } from 'node:crypto';
import { LESSONS } from '../src/data/course.js';
import { CRITERIA, TEACHER, standingOf } from '../src/data/grading.js';
import { certificateOf, issue } from './certificateApi.js';
import { RequestError, answer, integer, readJson, sha256, text, uuid } from './http.js';
import { attemptsOf, recordingResponse } from './progressApi.js';

const COOKIE = 'sl_teacher';
// A device stays signed in: every visit starts these 90 days again. Signing out or a new password ends it.
const SESSION_SECONDS = 90 * 24 * 60 * 60;
const MIN_PASSWORD = 12;
const MAX_FAILURES = 10; // per address in 15 minutes

const same = (a, b) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
// Signed with the password, so changing it signs everyone out.
const sign = (expires, password) => createHmac('sha256', `teacher-session:${password}`).update(String(expires)).digest('hex');
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/api/teacher; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
const withSession = (result, password) => {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return Response.json(result, { headers: { 'Set-Cookie': cookie(`${expires}.${sign(expires, password)}`, SESSION_SECONDS) } });
};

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
  return withSession({ ok: true }, password);
};

const requireSession = (request, password) => {
  const value = (request.headers.get('cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [expires, signature] = (value ?? '').split('.');
  if (!signature || !(Number(expires) > Date.now() / 1000) || !same(signature, sign(expires, password))) {
    throw new RequestError(401, 'Sign in first', 'signed-out');
  }
};

/** Every student with where they stand. The system's scores are left out: the teacher grades without seeing them. */
const students = async (db) => {
  const [people, attempts] = await Promise.all([
    db.query(
      `select p.id, p.full_name as "fullName", p.academic_group as "academicGroup", p.language_level as "languageLevel",
              p.email, p.created_at as "createdAt", c.approved_at as "approvedAt"
       from participants p left join certificates c on c.participant_id = p.id order by p.created_at desc`,
    ),
    db.query(
      `select a.participant_id as "participantId", a.lesson_id as "lessonId", a.created_at as "createdAt",
              case when g.id is not null then
                json_build_object('pronunciation', g.pronunciation, 'intonation', g.intonation, 'fluency', g.fluency) end as grade
       from attempts a left join lateral (select * from grades where attempt_id = a.id order by id desc limit 1) g on true
       order by a.created_at, a.id`,
    ),
  ]);
  const byPerson = Map.groupBy(attempts.rows, (attempt) => attempt.participantId);
  return {
    students: people.rows.map(({ approvedAt, ...person }) => {
      const mine = byPerson.get(person.id) ?? [];
      const { done, graded, average, status } = standingOf(mine, approvedAt);
      return { ...person, attempts: mine.length, lastAt: mine.at(-1)?.createdAt ?? null, lessons: done, graded, average, status };
    }),
  };
};

const SYSTEM_SCORES = { rhythm: null, accuracy: null, fluency: null, completeness: null, prosody: null, words: null };

/** One student's recordings. What the system thought of a recording is shown only once the teacher has graded it. */
const student = async (db, id) => {
  const [attempts, certificate] = await Promise.all([attemptsOf(db, id), certificateOf(db, id)]);
  const allGraded = standingOf(attempts).graded === LESSONS.length;
  return {
    attempts: attempts.map((attempt) => (attempt.grade ? attempt : { ...attempt, ...SYSTEM_SCORES })),
    // The code opens a page with the system's average.
    certificate: certificate && {
      issuedAt: certificate.issuedAt, approvedAt: certificate.approvedAt, approvedBy: certificate.approvedBy,
      teacherScore: certificate.teacherScore, code: allGraded ? certificate.code : null,
    },
  };
};

const grade = async (db, body) => {
  const attemptId = uuid(body.attemptId, 'attemptId');
  const stars = CRITERIA.map((name) => integer(body[name], name, 1, 5));
  const comment = typeof body.comment === 'string' && body.comment.trim() ? text(body.comment, 'comment', 1000) : null;
  // One statement, so the stars and the comment are saved together or not at all.
  const { rows } = await db.query(
    `with graded as (
       insert into grades (attempt_id, graded_by, pronunciation, intonation, fluency)
       select id, $2, $3, $4, $5 from attempts where id = $1 returning attempt_id
     ), written as (
       insert into comments (attempt_id, body) select attempt_id, $6::text from graded where $6::text is not null
       on conflict (attempt_id) do update set body = excluded.body, updated_at = now()
     ), removed as (
       delete from comments where attempt_id in (select attempt_id from graded) and $6::text is null
     )
     select attempt_id from graded`,
    [attemptId, TEACHER, ...stars, comment],
  );
  if (!rows[0]) throw new RequestError(404, 'Unknown attempt');
  return { saved: true };
};

/** Raises the system's certificate to the teacher's level. */
const approve = async (db, id) => {
  const { passed, average } = standingOf(await attemptsOf(db, id));
  if (!passed) throw new RequestError(409, 'Not all lessons are graded, or the average is too low', 'not-passed');
  await issue(db, id);
  await db.query(
    `update certificates set approved_at = now(), approved_by = $2, teacher_score = $3
     where participant_id = $1 and approved_at is null`,
    [id, TEACHER, average],
  );
  return { approved: true };
};

const withdraw = async (db, id) => {
  await db.query(
    'update certificates set approved_at = null, approved_by = null, teacher_score = null where participant_id = $1', [id]);
  return { approved: false };
};

/** Removes a student for good, with everything that belongs to them. Only the seconds of scoring used this month stay, without a name. */
const remove = async (db, id) => {
  const { rows } = await db.query(
    `with gone as (delete from participants where id = $1 returning email),
          codes as (delete from email_codes where email in (select email from gone))
     select 1 from gone`, [id]);
  if (!rows[0]) throw new RequestError(404, 'Unknown student');
  return { deleted: true };
};

/** The teacher's panel. Everything but signing in and out needs the session cookie. */
export const handleTeacherRequest = ({ db, password }, request) => answer(async () => {
  if (!password || password.length < MIN_PASSWORD) throw new RequestError(503, 'The panel is not set up', 'off');
  const body = await readJson(request);
  if (body.action === 'sign-in') return signIn({ db, password }, body, request);
  if (body.action === 'sign-out') return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie('', 0) } });
  requireSession(request, password);
  switch (body.action) {
    case 'students': return withSession(await students(db), password); // the first request of every visit
    case 'student': return student(db, uuid(body.participantId, 'participantId'));
    case 'recording': return recordingResponse(db, body.attemptId);
    case 'grade': return grade(db, body);
    case 'approve': return approve(db, uuid(body.participantId, 'participantId'));
    case 'withdraw': return withdraw(db, uuid(body.participantId, 'participantId'));
    case 'delete': return remove(db, uuid(body.participantId, 'participantId'));
    default: throw new RequestError(400, 'Invalid action');
  }
});
