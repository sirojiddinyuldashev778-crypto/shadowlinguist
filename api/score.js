import { db } from '../server/db.js';
import { handleScoreRequest } from '../server/scoreApi.js';
import { createSpeech } from '../server/speech.js';

const assess = createSpeech();
// 8 hours of speech: about 2,400 lessons a month. It keeps scoring inside the free plan's 4 processor hours.
const monthlySeconds = 8 * 3600;

export const POST = (request) => handleScoreRequest({ db, assess, monthlySeconds }, request);
