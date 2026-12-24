import { randomBytes } from 'node:crypto';
import { LESSONS } from '../src/data/course.js';
import { RequestError, answer, readJson } from './http.js';
import { authenticate } from './studyApi.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const newCode = () => Array.from(randomBytes(16), (byte) => ALPHABET[byte % 32]).join('');

const FIELDS = `code, issued_at as "issuedAt", full_name as "fullName", accuracy, rhythm, listen_count as "listenCount",
  approved_at as "approvedAt", approved_by as "approvedBy", teacher_score as "teacherScore"`;

/** The certificate of a participant, or null when none was issued. */
export const certificateOf = async (db, participantId) =>
  (await db.query(`select ${FIELDS} from certificates where participant_id = $1`, [participantId])).rows[0] ?? null;

/** Issues the certificate, or returns the one that was issued before. */
export const issue = async (db, participantId) => {
  const existing = await certificateOf(db, participantId);
  if (existing) return existing;

  // The last attempt of every lesson counts. Accuracy is left out unless all of them were scored.
  const { rows } = await db.query(
    `select count(*)::int as lessons, count(accuracy)::int as scored, round(avg(accuracy))::int as accuracy,
            round(avg(rhythm))::int as rhythm,
            (select coalesce(sum(l.listens), 0)::int from
              (select max(listen_count) as listens from attempts where participant_id = $1 group by lesson_id) l) as listens
     from (select distinct on (a.lesson_id) a.rhythm, s.accuracy
           from attempts a left join assessments s on s.attempt_id = a.id
           where a.participant_id = $1 and a.lesson_id between 1 and $2
           order by a.lesson_id, a.created_at desc) last`,
    [participantId, LESSONS.length],
  );
  const total = rows[0];
  if (total.lessons < LESSONS.length) throw new RequestError(409, 'Lessons are not finished', 'unfinished');

  await db.query(
    `insert into certificates (code, participant_id, full_name, accuracy, rhythm, listen_count)
     select $1, id, full_name, $3, $4, $5 from participants where id = $2
     on conflict (participant_id) do nothing`,
    [newCode(), participantId, total.scored === LESSONS.length ? total.accuracy : null, total.rhythm, total.listens],
  );
  return certificateOf(db, participantId);
};

/** POST issues the participant's certificate (the same one every time). GET ?code= checks one; it needs no sign-in. */
export const handleCertificateRequest = ({ db }, request) => answer(async () => {
  if (request.method === 'POST') return issue(db, await authenticate(db, await readJson(request)));
  const code = (new URL(request.url).searchParams.get('code') ?? '').toUpperCase().replace(/[\s-]/g, '');
  const { rows } = /^[A-Z2-7]{16}$/.test(code)
    ? await db.query(`select ${FIELDS} from certificates where code = $1`, [code])
    : { rows: [] };
  if (!rows[0]) throw new RequestError(404, 'Unknown certificate');
  return rows[0];
});
