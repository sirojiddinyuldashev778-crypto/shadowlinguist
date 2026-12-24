import { handleCodeRequest } from '../server/codeApi.js';
import { db } from '../server/db.js';
import { createSendCode } from '../server/email.js';

const sendCode = createSendCode(process.env.RESEND_API_KEY);

export const POST = (request) => handleCodeRequest({ db, sendCode }, request);
