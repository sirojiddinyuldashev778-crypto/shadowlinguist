// Needs an empty scratch database: TEST_DATABASE_URL=postgres://... npm test
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { createAzureSpeech, readAssessment, wavSeconds } from '../server/azureSpeech.js';
import { handleCertificateRequest } from '../server/certificateApi.js';
import { handleProgressRequest } from '../server/progressApi.js';
import { handleScoreRequest } from '../server/scoreApi.js';
import { handleStudyRequest } from '../server/studyApi.js';
import { handleTeacherRequest } from '../server/teacherApi.js';
import { toWav } from '../src/site/wav.js';
import { LESSONS, wordsOf } from '../src/data/course.js';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : 'TEST_DATABASE_URL is not set' };
const schema = 'features_test';
const password = 'a long enough password';
let db;

before(async () => {
  if (!url) return;
  // Own schema, so this file can run at the same time as the others.
  const setup = new pg.Client({ connectionString: url });
  await setup.connect();
  await setup.query(`create schema ${schema}; set search_path to ${schema}`);
  await setup.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  await setup.end();
  db = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` });
});
after(() => db?.end());

const read = async (response) => ({
  status: response.status,
  headers: response.headers,
  body: response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text(),
});
const json = (body, headers = {}) => new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body), headers });
const speech = (seconds = 2) => new Blob([toWav(new Float32Array(16_000 * seconds).fill(0.1))], { type: 'audio/wav' });
const multipart = (details, name, file) => {
  const body = new FormData();
  body.append('details', JSON.stringify(details));
  if (file) body.append(name, file, name);
  return new Request('http://localhost/api', { method: 'POST', body });
};
const register = async () => (await read(await handleStudyRequest({ db, notify: async () => {} }, json({
  fullName: 'Olim', academicGroup: '101', languageLevel: 'Intermediate', gender: 'male', email: 'a@example.com', consent: true,
})))).body;
const save = async (who, lessonId, rhythm = 60, listenCount = 2) => {
  const attemptId = randomUUID();
  const { status } = await read(await handleStudyRequest({ db }, multipart({
    ...who, attemptId, lessonId, listenCount, durationSeconds: 9, scores: { rhythm }, scoringMethod: 'rhythm-loudness-v1',
  }, 'recording', new Blob([`sound ${lessonId}`], { type: 'audio/webm' }))));
  assert.equal(status, 200);
  return attemptId;
};

// The shape documented for the REST API: scores directly on each object.
const answerFor = (text, changes = {}) => ({
  RecognitionStatus: 'Success',
  NBest: [{
    AccuracyScore: 81.4, FluencyScore: 90, CompletenessScore: 96, ProsodyScore: 70.2, PronScore: 80,
    Words: text.split(' ').map((word, i) => ({
      Word: word.toLowerCase().replace(/[.,]/g, ''), Offset: i * 1e6, Duration: 5e5, AccuracyScore: 95, ErrorType: 'None',
      Phonemes: [{ Phoneme: 'th', AccuracyScore: 41.6 }], ...changes[i],
    })),
  }],
});
const fake = (respond) => createAzureSpeech({ key: 'k', region: 'r', fetch: async (address, init) => respond(address, init) });
const good = fake((_, init) => {
  const { ReferenceText } = JSON.parse(Buffer.from(init.headers['Pronunciation-Assessment'], 'base64'));
  return Response.json(answerFor(ReferenceText));
});
const scoreWith = async (assess, details, file = speech(), monthlySeconds = 1e6) =>
  read(await handleScoreRequest({ db, assess, monthlySeconds }, multipart(details, 'speech', file)));

test('words keep their place in the lesson when some are added, missing or repeated', () => {
  const text = 'We stayed near the hotel and the city.';
  const words = [
    ['we', 'None'], ['um', 'Insertion'], ['stayed', 'Mispronunciation'], ['near', 'Omission'], ['the', 'None'],
    ['hotel', 'None'], ['and', 'None'], ['the', 'None'], ['city', 'None'],
  ].map(([Word, ErrorType]) => ({ Word, PronunciationAssessment: { AccuracyScore: 50, ErrorType } }));
  const result = readAssessment({ RecognitionStatus: 'Success', NBest: [{ PronunciationAssessment: { AccuracyScore: 50 }, Words: words }] }, text);
  assert.deepEqual(result.words.map((w) => w.index), [0, null, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(result.words[3].accuracy, 0);
  assert.equal(result.prosody, null);
});

test('every lesson word is matched', () => {
  for (const lesson of LESSONS) {
    const { words } = readAssessment(answerFor(lesson.text), lesson.text);
    assert.deepEqual(words.map((w) => w.index), wordsOf(lesson).map((_, i) => i));
  }
});

test('only the WAV format we send is accepted', () => {
  assert.equal(wavSeconds(Buffer.from(toWav(new Float32Array(16_000)))), 1);
  assert.throws(() => wavSeconds(Buffer.from('not a sound')), { status: 400 });
  assert.throws(() => wavSeconds(Buffer.from(toWav(new Float32Array(16_000 * 31)))), { status: 413 });
});

test('an attempt is scored once and the result is kept', options, async () => {
  const who = await register();
  const attemptId = await save(who, 1);
  let calls = 0;
  const counting = (...args) => { calls += 1; return good(...args); };
  const first = await scoreWith(counting, { ...who, attemptId });
  assert.equal(first.status, 200);
  assert.equal(first.body.accuracy, 81);
  assert.equal(first.body.words.length, 25);
  const again = await scoreWith(counting, { ...who, attemptId });
  assert.deepEqual(again.body, first.body);
  assert.equal(calls, 1);
});

test('scoring refuses other people, unknown exercises and too much use, and reports a busy or silent service', options, async () => {
  const [one, two] = [await register(), await register()];
  const attemptId = await save(one, 1);
  assert.equal((await scoreWith(good, { ...two, attemptId })).status, 404);
  assert.equal((await scoreWith(good, { ...one, token: 'x', attemptId })).status, 401);
  assert.equal((await scoreWith(good, { ...one, drill: 'toString' })).status, 400);
  assert.equal((await scoreWith(good, { ...one, attemptId }, speech(), 1)).body.code, 'limit');
  assert.equal((await scoreWith(null, { ...one, attemptId })).body.code, 'off');
  assert.equal((await scoreWith(fake(() => new Response('', { status: 429 })), { ...one, attemptId })).body.code, 'busy');
  assert.equal((await scoreWith(fake(() => Response.json({ RecognitionStatus: 'NoMatch' })), { ...one, attemptId })).body.code, 'no-speech');
  assert.equal((await scoreWith(fake(() => new Response('key', { status: 401 })), { ...one, attemptId })).status, 500);
  const { rows } = await db.query('select count(*)::int as n from assessments where attempt_id = $1', [attemptId]);
  assert.equal(rows[0].n, 0);
});

test('an exercise word returns the score of the sound it practises', options, async () => {
  const who = await register();
  const { status, body } = await scoreWith(good, { ...who, drill: 'think' });
  assert.equal(status, 200);
  assert.deepEqual(body, { accuracy: 95, soundScore: 42 });
});

test('a participant reads only their own results and audio', options, async () => {
  const [one, two] = [await register(), await register()];
  const attemptId = await save(one, 1);
  const ask = async (body) => read(await handleProgressRequest({ db }, json(body)));
  assert.equal((await ask(one)).body.attempts.length, 1);
  assert.equal((await ask({ ...one, attemptId })).body, 'sound 1');
  assert.equal((await ask({ ...two, attemptId })).status, 404);
  assert.equal((await ask({ ...one, token: two.token })).status, 401);
});

test('a certificate needs all lessons, is issued once, and can be checked by its code', options, async () => {
  const who = await register();
  const issue = async () => read(await handleCertificateRequest({ db }, json(who)));
  const check = async (code) => read(await handleCertificateRequest({ db }, new Request(`http://localhost/api?code=${code}`)));
  for (const lesson of [1, 2, 3, 4]) await save(who, lesson, 50, 2);
  assert.equal((await issue()).body.code, 'unfinished');
  await save(who, 5, 10, 3);
  await save(who, 5, 100, 4);
  const { status, body } = await issue();
  assert.equal(status, 200);
  assert.equal(body.rhythm, 60);
  assert.equal(body.listenCount, 12);
  assert.equal(body.accuracy, null);
  await save(who, 1, 0);
  assert.deepEqual((await issue()).body, body);
  assert.deepEqual((await check(body.code.toLowerCase())).body, body);
  assert.equal((await check('A'.repeat(16))).status, 404);
  assert.equal((await check("' or 1=1")).status, 404);
});

test('the teacher panel is closed without a session', options, async () => {
  const who = await register();
  const attemptId = await save(who, 1);
  const ask = async (body, headers, secret = password) => read(await handleTeacherRequest({ db, password: secret }, json(body, headers)));
  assert.equal((await ask({ action: 'sign-in', password: 'short' }, {}, 'short')).body.code, 'off');
  assert.equal((await ask({ action: 'sign-in', password: '' }, {}, '')).status, 503);
  for (const action of ['students', 'student', 'recording', 'comment']) {
    assert.equal((await ask({ action, attemptId, participantId: who.participantId, comment: 'x' })).status, 401);
  }
  const { status, headers } = await ask({ action: 'sign-in', password });
  assert.equal(status, 200);
  assert.match(headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  const signedIn = { cookie: headers.get('set-cookie').split(';')[0] };
  const later = signedIn.cookie.replace(/=\d+/, '=9999999999');
  assert.equal((await ask({ action: 'students' }, { cookie: later })).status, 401);
  assert.equal((await ask({ action: 'students' }, signedIn, 'another long password')).status, 401);

  const list = (await ask({ action: 'students' }, signedIn)).body.students;
  assert.ok(list.some((s) => s.id === who.participantId && s.attempts === 1));
  assert.ok(!JSON.stringify(list).includes('token'));
  assert.equal((await ask({ action: 'recording', attemptId }, signedIn)).body, 'sound 1');
  assert.equal((await ask({ action: 'comment', attemptId, comment: 'Yaxshi' }, signedIn)).status, 200);
  assert.equal((await ask({ action: 'comment', attemptId: randomUUID(), comment: 'x' }, signedIn)).status, 404);
  const mine = async () => (await read(await handleProgressRequest({ db }, json(who)))).body.attempts[0].comment;
  assert.equal(await mine(), 'Yaxshi');
  await ask({ action: 'comment', attemptId, comment: ' ' }, signedIn);
  assert.equal(await mine(), null);
});

test('password guessing is slowed down per address', options, async () => {
  const guess = async (address, given) =>
    (await handleTeacherRequest({ db, password }, json({ action: 'sign-in', password: given }, { 'x-real-ip': address }))).status;
  for (let i = 0; i < 10; i += 1) assert.equal(await guess('1.1.1.1', 'wrong'), 401);
  assert.equal(await guess('1.1.1.1', password), 429);
  assert.equal(await guess('2.2.2.2', password), 200);
});
