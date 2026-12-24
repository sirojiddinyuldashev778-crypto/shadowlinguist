import { db } from '../server/db.js';
import { handleProgressRequest } from '../server/progressApi.js';

export const POST = (request) => handleProgressRequest({ db }, request);
