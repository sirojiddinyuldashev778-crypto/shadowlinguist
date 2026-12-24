import { answer, readJson, uuid, RequestError } from './http.js';
import { authenticate } from './studyApi.js';

/** Attempts of one participant, oldest first, with scores and the teacher's comment. */
export const attemptsOf = async (db, participantId) => {
  const { rows } = await db.query(
    `select a.id, a.lesson_id as "lessonId", a.created_at as "createdAt", a.rhythm, a.listen_count as "listenCount",
            s.accuracy, s.fluency, s.completeness, s.prosody, s.words, c.body as comment
     from attempts a
     left join assessments s on s.attempt_id = a.id
     left join comments c on c.attempt_id = a.id
     where a.participant_id = $1 order by a.created_at, a.id`,
    [participantId],
  );
  return rows;
};

/** The audio of an attempt; `participantId` limits it to that person's own. */
export const recordingResponse = async (db, attemptId, participantId = null) => {
  const { rows } = await db.query(
    `select r.mime_type, r.audio from recordings r join attempts a on a.id = r.attempt_id
     where a.id = $1 and ($2::uuid is null or a.participant_id = $2)`,
    [uuid(attemptId, 'attemptId'), participantId],
  );
  if (!rows[0]) throw new RequestError(404, 'Unknown recording');
  return new Response(rows[0].audio, {
    headers: { 'Content-Type': rows[0].mime_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
};

/** A participant's own results, or with `attemptId` the audio of one attempt. POST keeps the token out of addresses. */
export const handleProgressRequest = ({ db }, request) => answer(async () => {
  const body = await readJson(request);
  const participantId = await authenticate(db, body);
  if (body.attemptId !== undefined) return recordingResponse(db, body.attemptId, participantId);
  return { attempts: await attemptsOf(db, participantId) };
});
