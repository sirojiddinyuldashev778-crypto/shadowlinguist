// Needs an empty scratch database: TEST_DATABASE_URL=postgres://... npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import pg from 'pg';
import { handleCodeRequest } from '../server/codeApi.js';
import { createSendCode } from '../server/email.js';
import { handleProgressRequest } from '../server/progressApi.js';
import { handleStudyRequest } from '../server/studyApi.js';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : 'TEST_DATABASE_URL is not set' };
const schema = 'code_test';
const EMAIL = 'olim@example.com';
const person = { fullName: 'Olim', academicGroup: '101', languageLevel: 'Intermediate', gender: 'male', consent: true };
let db;
let inbox;

before(async () => {
  if (!url) return;
  const setup = new pg.Client({ connectionString: url });
  await setup.connect();
  await setup.query(`create schema ${schema}; set search_path to ${schema}`);
  await setup.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  await setup.end();
  db = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` });
});
beforeEach(async () => {
  inbox = [];
  await db?.query('truncate email_codes, participants cascade');
});
after(() => db?.end());

const call = async (handler, deps, body, ip = '1.1.1.1') => {
  const response = await handler({ db, ...deps }, new Request('http://localhost/api', {
    method: 'POST', body: JSON.stringify(body), headers: { 'x-real-ip': ip },
  }));
  return { status: response.status, ...await response.json() };
};
const deliver = async (to, code) => { inbox.push({ to, code }); };
const send = (email = EMAIL, { sendCode = deliver, ip } = {}) => call(handleCodeRequest, { sendCode }, { action: 'send', email }, ip);
const signIn = (code, email = EMAIL) => call(handleCodeRequest, {}, { action: 'sign-in', email, code });
const register = (code, email = EMAIL) => call(handleStudyRequest, { notify: async () => {} }, { ...person, email, code });
const progress = ({ participantId, token }) => call(handleProgressRequest, {}, { participantId, token });
const age = (interval) => db.query('update email_codes set created_at = created_at - $1::interval', [interval]);
const other = (code) => String((Number(code) + 1) % 10_000).padStart(4, '0');
const latest = () => inbox.at(-1).code;

test('only the emailed code registers, and it works once', options, async () => {
  assert.equal((await register('1234')).code, 'expired');
  assert.deepEqual(await send(' Olim@Example.com '), { status: 200, seconds: 60 });
  assert.equal(inbox[0].to, EMAIL);
  assert.match(latest(), /^\d{4}$/);
  const wrong = await register(other(latest()));
  assert.deepEqual([wrong.status, wrong.code, wrong.left], [400, 'wrong', 4]);
  const made = await register(latest());
  assert.equal(made.status, 200);
  assert.equal((await progress(made)).status, 200);
  assert.equal((await register(latest())).code, 'expired');
  const { rows } = await db.query('select email, email_verified_at from participants');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, EMAIL);
  assert.ok(rows[0].email_verified_at);
});

test('a returning student gets the same account on a second device, and the first stays signed in', options, async () => {
  await send();
  const first = await register(latest());
  await age('2 minutes');
  await send();
  const second = await signIn(latest());
  assert.deepEqual([second.participantId, second.fullName, second.returning], [first.participantId, 'Olim', true]);
  assert.notEqual(second.token, first.token);
  assert.equal((await progress(first)).status, 200);
  assert.equal((await progress(second)).status, 200);
  await age('2 minutes');
  await send();
  assert.equal((await register(latest())).participantId, first.participantId);
});

test('an unknown address is told so only with the right code, which can still register', options, async () => {
  await send();
  assert.equal((await signIn(other(latest()))).code, 'wrong');
  assert.equal((await signIn(latest())).code, 'unknown');
  assert.equal((await register(latest())).status, 200);
});

test('an address that was never confirmed does not open an account', options, async () => {
  await db.query(`insert into participants (full_name, academic_group, language_level, gender, email, token_hash)
                  values ('Old', '1', 'Intermediate', 'male', $1, 'x')`, [EMAIL]);
  await send();
  assert.equal((await signIn(latest())).code, 'unknown');
});

test('a code stops after 10 minutes, after 5 tries, and when a newer one is sent', options, async () => {
  await send();
  await age('11 minutes');
  assert.equal((await register(latest())).code, 'expired');
  await send();
  const guesses = await Promise.all(Array.from({ length: 8 }, () => register(other(latest()))));
  assert.equal(guesses.filter((g) => g.code === 'wrong').length, 4);
  assert.equal((await register(latest())).code, 'expired');
  await db.query('truncate email_codes');
  await send();
  const old = latest();
  do {
    await age('2 minutes');
    await send();
  } while (latest() === old);
  assert.notEqual((await register(old)).status, 200);
});

test('ten wrong tries in a day close the address, even for the right code', options, async () => {
  for (let i = 0; i < 2; i++) {
    await send();
    for (let j = 0; j < 5; j++) await register(other(latest()));
    await age('2 minutes');
  }
  assert.equal((await send()).code, 'limit');
  assert.equal((await register(latest())).code, 'limit');
  await age('1 day');
  assert.equal((await send()).status, 200);
});

test('sending is limited per address, per source and in all', options, async () => {
  await send();
  const again = await send();
  assert.equal(again.code, 'wait');
  assert.ok(again.seconds > 50 && again.seconds <= 60);
  for (let i = 0; i < 5; i++) {
    await age('2 minutes');
    assert.equal((await send()).status, 200);
  }
  await age('2 minutes');
  assert.equal((await send()).code, 'limit');
  for (let i = 0; i < 24; i++) assert.equal((await send(`a${i}@example.com`)).status, 200);
  assert.equal((await send('last@example.com')).code, 'busy');
  assert.equal((await send('last@example.com', { ip: '2.2.2.2' })).status, 200);
  await db.query("insert into email_codes (email, code_hash, source_hash) select 'b' || n, 'x', 'x' from generate_series(1, 70) n");
  assert.equal((await send('more@example.com', { ip: '3.3.3.3' })).code, 'busy');
});

test('a failed or missing email service is reported and does not start the wait', options, async () => {
  assert.equal((await send(EMAIL, { sendCode: async () => { throw new Error('down'); } })).code, 'not-sent');
  assert.equal((await send()).status, 200);
  assert.equal((await send('b@example.com', { sendCode: null })).code, 'off');
  assert.equal((await send('not an email')).status, 400);
});

test('the email goes to Resend with the code in it', async () => {
  assert.equal(createSendCode(undefined), null);
  let sent;
  await createSendCode('key', async (address, init) => { sent = { address, ...init, body: JSON.parse(init.body) }; return new Response('{}'); })(EMAIL, '0042', 10);
  assert.equal(sent.address, 'https://api.resend.com/emails');
  assert.equal(sent.headers.Authorization, 'Bearer key');
  assert.deepEqual(sent.body.to, [EMAIL]);
  for (const part of ['subject', 'text', 'html']) assert.match(sent.body[part], /0042/);
  await assert.rejects(createSendCode('key', async () => new Response('no', { status: 403 }))(EMAIL, '0042', 10), /403/);
});
