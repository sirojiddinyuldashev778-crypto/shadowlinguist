// Needs an empty scratch database: TEST_DATABASE_URL=postgres://... npm test
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { handleCertificateRequest } from '../server/certificateApi.js';
import { RequestError } from '../server/http.js';
import { handleProgressRequest } from '../server/progressApi.js';
import { handleScoreRequest } from '../server/scoreApi.js';
import { createSpeech, readScores, wavSeconds } from '../server/speech.js';
import { handleStudyRequest } from '../server/studyApi.js';
import { handleTeacherRequest } from '../server/teacherApi.js';
import { giveCode } from './giveCode.js';
import { SOUND_GROUPS, adviceFor, exerciseFor } from '../src/site/tovushlar.js';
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
const register = async () => {
  const email = `${randomUUID()}@example.com`;
  return (await read(await handleStudyRequest({ db, notify: async () => {} }, json({
    fullName: 'Olim', academicGroup: '101', languageLevel: 'Intermediate', gender: 'male', email, consent: true,
    code: await giveCode(db, email),
  })))).body;
};
const save = async (who, lessonId, rhythm = 60, listenCount = 2) => {
  const attemptId = randomUUID();
  const { status } = await read(await handleStudyRequest({ db }, multipart({
    ...who, attemptId, lessonId, listenCount, durationSeconds: 9, scores: { rhythm }, scoringMethod: 'rhythm-loudness-v1',
  }, 'recording', new Blob([`sound ${lessonId}`], { type: 'audio/webm' }))));
  assert.equal(status, 200);
  return attemptId;
};

// The shape of the model's answer.
const answerFor = (text, changes = {}) => ({
  completeness: 0.96,
  scores: { accuracy: 0.814, fluency: 0.9, prosodic: 0.702, total: 0.8 },
  words: text.split(' ').map((word, i) => ({
    text: word.replace(/[.,]/g, ''), prob: 0.98, score: 9.51, omitted: false, start: i, end: i + 0.456, ...changes[i],
  })),
});
const good = async (wav, text) => readScores(answerFor(text));
const scoreWith = async (assess, details, file = speech(), monthlySeconds = 1e6) =>
  read(await handleScoreRequest({ db, assess, monthlySeconds }, multipart(details, 'speech', file)));

test('unclear and missing words are marked, and a mostly unrecognised text gets no score', () => {
  const text = 'We stayed near the hotel';
  const { accuracy, prosody, words } = readScores(answerFor(text, { 1: { prob: 0.29, score: 4 }, 2: { prob: 0, omitted: true } }));
  assert.deepEqual([accuracy, prosody], [81, 70]);
  assert.deepEqual(words.map((w) => w.error), ['None', 'Mispronunciation', 'Omission', 'None', 'None']);
  assert.deepEqual(words[1], { index: 1, word: 'stayed', accuracy: 40, error: 'Mispronunciation', start: 1, duration: 0.46 });
  assert.deepEqual([words[2].accuracy, words[2].start], [0, null]);
  const low = { prob: 0.1 };
  assert.throws(() => readScores(answerFor(text, { 0: low, 1: low, 2: low })), { code: 'no-speech' });
});

test('every lesson has a target with the same words', async () => {
  const targets = JSON.parse(await readFile(new URL('../server/targets.json', import.meta.url), 'utf8'));
  const plain = (word) => word.replace(/[.,]/g, '');
  for (const lesson of LESSONS) {
    assert.deepEqual(targets[lesson.text].words.map((w) => plain(w.text)), wordsOf(lesson).map(plain));
  }
});

test('every exercise word has its sound', async () => {
  for (const { pairs, words } of Object.values(SOUND_GROUPS)) {
    for (const word of [...pairs.flat(), ...words]) await access(new URL(`../public/audio/mashq/${word}.mp3`, import.meta.url));
  }
});

test('advice follows the spelling of the unclear word', () => {
  assert.equal(adviceFor('everything').length, 2);
  assert.equal(adviceFor('who').length, 0);
  assert.equal(exerciseFor([{ word: 'west', error: 'None' }, { word: 'the', error: 'Mispronunciation' }]), 'th');
  assert.equal(exerciseFor([{ word: 'hotel', error: 'Omission' }]), null);
});

const speechModel = createSpeech();
test('the real model hears no speech in silence', { skip: speechModel ? false : 'run npm run model first' }, async () => {
  await assert.rejects(speechModel(Buffer.from(toWav(new Float32Array(16_000 * 8))), LESSONS[0].text), { code: 'no-speech' });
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

test('scoring refuses other people and too much use, and keeps nothing when it fails', options, async () => {
  const [one, two] = [await register(), await register()];
  const attemptId = await save(one, 1);
  assert.equal((await scoreWith(good, { ...two, attemptId })).status, 404);
  assert.equal((await scoreWith(good, { ...one, token: 'x', attemptId })).status, 401);
  assert.equal((await scoreWith(good, { ...one, attemptId }, speech(), 1)).body.code, 'limit');
  assert.equal((await scoreWith(null, { ...one, attemptId })).body.code, 'off');
  const silent = async () => { throw new RequestError(422, 'x', 'no-speech'); };
  assert.equal((await scoreWith(silent, { ...one, attemptId })).body.code, 'no-speech');
  assert.equal((await scoreWith(async () => { throw new Error('broken'); }, { ...one, attemptId })).status, 500);
  const { rows } = await db.query('select count(*)::int as n from assessments where attempt_id = $1', [attemptId]);
  assert.equal(rows[0].n, 0);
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
  for (const action of ['students', 'student', 'recording', 'grade', 'approve', 'withdraw', 'delete']) {
    assert.equal((await ask({ action, attemptId, participantId: who.participantId, ...stars(5) })).status, 401);
  }
  const { status, headers } = await ask({ action: 'sign-in', password });
  assert.equal(status, 200);
  assert.match(headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  const signedIn = { cookie: headers.get('set-cookie').split(';')[0] };
  const later = signedIn.cookie.replace(/=\d+/, '=9999999999');
  assert.equal((await ask({ action: 'students' }, { cookie: later })).status, 401);
  assert.equal((await ask({ action: 'students' }, signedIn, 'another long password')).status, 401);

  // Every visit starts the 90 days again
  const visit = await ask({ action: 'students' }, signedIn);
  assert.match(visit.headers.get('set-cookie'), /Max-Age=7776000;/);
  const renewed = { cookie: visit.headers.get('set-cookie').split(';')[0] };
  assert.equal((await ask({ action: 'students' }, renewed)).status, 200);
  assert.equal((await ask({ action: 'students' }, renewed, 'another long password')).status, 401);
  const list = visit.body.students;
  assert.ok(list.some((s) => s.id === who.participantId && s.attempts === 1));
  assert.ok(!JSON.stringify(list).includes('token'));
  assert.equal((await ask({ action: 'recording', attemptId }, signedIn)).body, 'sound 1');
});

const stars = (n, changes) => ({ pronunciation: n, intonation: n, fluency: n, ...changes });
const teacher = async () => {
  const cookie = (await read(await handleTeacherRequest({ db, password }, json({ action: 'sign-in', password })))).headers
    .get('set-cookie').split(';')[0];
  return async (body) => read(await handleTeacherRequest({ db, password }, json(body, { cookie })));
};
const profile = async (who) => (await read(await handleProgressRequest({ db }, json(who)))).body;

test('a grade reaches the student, and the system score stays hidden until it is given', options, async () => {
  const who = await register();
  const attemptId = await save(who, 1, 61);
  await scoreWith(good, { ...who, attemptId });
  const ask = await teacher();
  const seen = async () => (await ask({ action: 'student', participantId: who.participantId })).body.attempts[0];
  const before = await seen();
  for (const name of ['accuracy', 'rhythm', 'fluency', 'completeness', 'prosody', 'words']) assert.equal(before[name], null, name);
  const listed = (await ask({ action: 'students' })).body.students.find((s) => s.id === who.participantId);
  assert.ok(!('accuracy' in listed) && !('rhythm' in listed));

  assert.equal((await ask({ action: 'grade', attemptId, ...stars(4, { fluency: 3 }), comment: ' Yaxshi ' })).status, 200);
  const after = await seen();
  assert.deepEqual([after.accuracy, after.rhythm], [81, 61]);
  const mine = (await profile(who)).attempts[0];
  assert.equal(mine.comment, 'Yaxshi');
  assert.equal(mine.fluency, 90);
  const { gradedAt, ...grade } = mine.grade;
  assert.ok(gradedAt);
  assert.deepEqual(grade, { pronunciation: 4, intonation: 4, fluency: 3, percent: 73, gradedBy: 'Malika Zafarova' });

  // The newest grade counts, the first one is kept, and an empty comment removes the old one
  await ask({ action: 'grade', attemptId, ...stars(5), comment: ' ' });
  const changed = (await profile(who)).attempts[0];
  assert.deepEqual([changed.grade.percent, changed.comment], [100, null]);
  assert.equal((await db.query('select 1 from grades where attempt_id = $1', [attemptId])).rowCount, 2);

  for (const bad of [stars(0), stars(6), stars(4.5), stars(4, { fluency: undefined })]) {
    assert.equal((await ask({ action: 'grade', attemptId, ...bad })).status, 400);
  }
  assert.equal((await ask({ action: 'grade', attemptId: randomUUID(), ...stars(5) })).status, 404);
});

test('the teacher approves a certificate only with all lessons graded and 70% or more', options, async () => {
  const who = await register();
  const ask = await teacher();
  const approve = () => ask({ action: 'approve', participantId: who.participantId });
  const status = async () => (await ask({ action: 'students' })).body.students.find((s) => s.id === who.participantId).status;
  const ids = [];
  for (const lesson of [1, 2, 3, 4]) ids.push(await save(who, lesson));
  assert.equal(await status(), 'learning');
  ids.push(await save(who, 5));
  assert.equal(await status(), 'waiting');
  for (const attemptId of ids.slice(1)) await ask({ action: 'grade', attemptId, ...stars(4) });
  assert.equal((await approve()).body.code, 'not-passed');
  // 48 stars from four lessons and 4 from the first make 52 of 75: 69%
  await ask({ action: 'grade', attemptId: ids[0], ...stars(1, { fluency: 2 }) });
  assert.equal(await status(), 'below');
  assert.equal((await approve()).status, 409);
  assert.equal((await profile(who)).certificate, null);

  const again = await save(who, 1);
  assert.equal(await status(), 'waiting');
  assert.equal((await approve()).status, 409);
  await ask({ action: 'grade', attemptId: again, ...stars(5) });
  assert.equal(await status(), 'ready');
  assert.equal((await approve()).status, 200);
  assert.equal(await status(), 'approved');
  const { certificate } = await profile(who);
  assert.deepEqual([certificate.approvedBy, certificate.teacherScore], ['Malika Zafarova', 84]);
  const publicPage = await read(await handleCertificateRequest({ db }, new Request(`http://localhost/api?code=${certificate.code}`)));
  assert.deepEqual(publicPage.body, certificate);

  await ask({ action: 'withdraw', participantId: who.participantId });
  const plain = (await profile(who)).certificate;
  assert.deepEqual([plain.code, plain.approvedAt, plain.teacherScore], [certificate.code, null, null]);
});

test('deleting a student removes everything of theirs and nothing of others', options, async () => {
  const [who, other] = [await register(), await register()];
  const ask = await teacher();
  const ids = [];
  for (const lesson of [1, 2, 3, 4, 5]) ids.push(await save(who, lesson));
  const kept = await save(other, 1);
  await scoreWith(good, { ...who, attemptId: ids[0] });
  for (const attemptId of [...ids, kept]) await ask({ action: 'grade', attemptId, ...stars(5), comment: 'Yaxshi' });
  await ask({ action: 'approve', participantId: who.participantId });
  const { code } = (await profile(who)).certificate;
  const { email } = (await db.query('select email from participants where id = $1', [who.participantId])).rows[0];

  assert.deepEqual((await ask({ action: 'delete', participantId: who.participantId })).body, { deleted: true });
  for (const table of ['attempts', 'certificates', 'participant_devices']) {
    assert.equal((await db.query(`select 1 from ${table} where participant_id = $1`, [who.participantId])).rowCount, 0, table);
  }
  for (const table of ['recordings', 'assessments', 'comments', 'grades']) {
    assert.equal((await db.query(`select 1 from ${table} where attempt_id = any($1)`, [ids])).rowCount, 0, table);
  }
  assert.equal((await db.query('select 1 from email_codes where email = $1', [email])).rowCount, 0);
  assert.equal((await read(await handleCertificateRequest({ db }, new Request(`http://localhost/api?code=${code}`)))).status, 404);
  const gone = await read(await handleProgressRequest({ db }, json(who)));
  assert.deepEqual([gone.status, gone.body.code], [401, 'gone']);
  assert.equal((await ask({ action: 'delete', participantId: who.participantId })).status, 404);
  assert.deepEqual((await profile(other)).attempts.map((a) => [a.id, a.comment]), [[kept, 'Yaxshi']]);
});

test('password guessing is slowed down per address', options, async () => {
  const guess = async (address, given) =>
    (await handleTeacherRequest({ db, password }, json({ action: 'sign-in', password: given }, { 'x-real-ip': address }))).status;
  for (let i = 0; i < 10; i += 1) assert.equal(await guess('1.1.1.1', 'wrong'), 401);
  assert.equal(await guess('1.1.1.1', password), 429);
  assert.equal(await guess('2.2.2.2', password), 200);
});
