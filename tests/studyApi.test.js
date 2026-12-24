// Needs an empty scratch database: TEST_DATABASE_URL=postgres://... npm test
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { handleStudyRequest } from '../server/studyApi.js';
import { giveCode } from './giveCode.js';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : 'TEST_DATABASE_URL is not set' };
const messages = [];
let notify = async (text) => { messages.push(text); };
let db;

before(async () => {
  if (!url) return;
  db = new pg.Pool({ connectionString: url });
  await db.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
});
after(() => db?.end());

const post = async (init) => {
  const request = new Request('http://localhost/api/study', { method: 'POST', ...init });
  const response = await handleStudyRequest({ db, notify: (text) => notify(text) }, request);
  return { status: response.status, body: await response.json() };
};
const person = { fullName: "O'g'iloy <b>", academicGroup: '101', languageLevel: 'Intermediate', gender: 'female', consent: true };
const register = async (changes) => {
  const email = `${randomUUID()}@example.com`;
  return post({ body: JSON.stringify({ ...person, email, code: await giveCode(db, email), ...changes }) });
};
const attempt = (participant, changes, audio = new Blob(['sound'], { type: 'audio/webm' })) => {
  const body = new FormData();
  body.append('details', JSON.stringify({
    ...participant, attemptId: randomUUID(), lessonId: 1, durationSeconds: 9.5, listenCount: 3, scoringMethod: 'heuristic-v1',
    scores: { pronunciation: 70, fluency: 80, rhythm: 90, overall: 80 }, ...changes,
  }));
  if (audio) body.append('recording', audio, 'recording');
  return post({ body });
};

test('registration is stored, announced, and keeps only a hash of the token', options, async () => {
  const { status, body } = await register();
  assert.equal(status, 200);
  const { rows } = await db.query('select * from participants where id = $1', [body.participantId]);
  assert.equal(rows[0].full_name, person.fullName);
  assert.notEqual(rows[0].token_hash, body.token);
  assert.match(messages.at(-1), /O'g'iloy/);
});

test('registration survives a Telegram failure', options, async () => {
  const working = notify;
  notify = async () => { throw new Error('down'); };
  assert.equal((await register()).status, 200);
  notify = working;
});

test('invalid registrations are refused', options, async () => {
  for (const bad of [{ consent: false }, { fullName: ' ' }, { fullName: 'a\0b' }, { gender: 'x' }, { languageLevel: 'C2' }, { email: 'a@b' }]) {
    assert.equal((await register(bad)).status, 400);
  }
  assert.equal((await post({ body: 'not json' })).status, 400);
});

test('an attempt is stored with its audio, once, even when repeated', options, async () => {
  const { body: participant } = await register();
  const attemptId = randomUUID();
  assert.equal((await attempt(participant, { attemptId })).status, 200);
  assert.equal((await attempt(participant, { attemptId })).status, 200);
  const { rows } = await db.query(
    'select a.*, r.audio, r.mime_type from attempts a join recordings r on r.attempt_id = a.id where participant_id = $1',
    [participant.participantId],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].audio.toString(), 'sound');
  assert.equal(rows[0].fluency, 80);
});

test('a participant cannot act for another one', options, async () => {
  const { body: one } = await register();
  const { body: two } = await register();
  assert.equal((await attempt({ ...one, token: two.token })).status, 401);
  assert.equal((await attempt({ ...one, participantId: randomUUID() })).status, 401);
  const attemptId = randomUUID();
  await attempt(one, { attemptId });
  assert.equal((await attempt(two, { attemptId })).status, 409);
});

test('invalid attempts are refused and nothing is stored', options, async () => {
  const { body: participant } = await register();
  assert.equal((await attempt(participant, { scores: { pronunciation: 101 } })).status, 400);
  assert.equal((await attempt(participant, { lessonId: '1' })).status, 400);
  assert.equal((await attempt(participant, {}, null)).status, 400);
  assert.equal((await attempt(participant, {}, new Blob(['x'], { type: 'text/html' }))).status, 400);
  assert.equal((await attempt(participant, {}, new Blob([new Uint8Array(4194305)], { type: 'audio/webm' }))).status, 413);
  const { rows } = await db.query('select count(*)::int as n from attempts where participant_id = $1', [participant.participantId]);
  assert.equal(rows[0].n, 0);
});

test('scores that were not measured are stored as null, with the listen count', options, async () => {
  const { body } = await register();
  const attemptId = randomUUID();
  assert.equal((await attempt(body, { attemptId, scores: { rhythm: 61 }, scoringMethod: 'rhythm-loudness-v1' })).status, 200);
  const { rows } = await db.query('select pronunciation, fluency, overall, rhythm, listen_count from attempts where id = $1', [attemptId]);
  assert.deepEqual(rows[0], { pronunciation: null, fluency: null, overall: null, rhythm: 61, listen_count: 3 });
  assert.equal((await attempt(body, { listenCount: undefined })).status, 400);
});
