import { randomUUID } from 'node:crypto';
import { handleCodeRequest } from '../server/codeApi.js';

/** Asks for a code the way the page does, and returns what the email would have said. */
export const giveCode = async (db, email) => {
  let sent;
  const request = new Request('http://localhost/api/code', {
    method: 'POST', body: JSON.stringify({ action: 'send', email }), headers: { 'x-real-ip': randomUUID() },
  });
  await handleCodeRequest({ db, sendCode: async (to, code) => { sent = code; } }, request);
  return sent;
};
