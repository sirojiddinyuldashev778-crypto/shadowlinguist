import { handleCertificateRequest } from '../server/certificateApi.js';
import { db } from '../server/db.js';

export const POST = (request) => handleCertificateRequest({ db }, request);
export const GET = POST;
