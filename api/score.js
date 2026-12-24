import { db } from '../server/db.js';
import { answer } from '../server/http.js';
import { handleScoreRequest } from '../server/scoreApi.js';
import { createSpeech } from '../server/speech.js';
import { LESSONS } from '../src/data/course.js';
import { toWav } from '../src/site/wav.js';

const assess = createSpeech();
// 8 hours of speech: about 2,400 lessons a month. It keeps scoring inside the free plan's 4 processor hours.
const monthlySeconds = 8 * 3600;

export const POST = (request) => handleScoreRequest({ db, assess, monthlySeconds }, request);

// Tells whether the model works on this server, by scoring silence. Done once per running copy, so it cannot be used to
// spend processor time.
let trial = null;
const tryModel = async () => {
  const started = performance.now();
  const outcome = await assess?.(Buffer.from(toWav(new Float32Array(16_000 * 8))), LESSONS[0].text).catch((error) => error.code);
  return { works: outcome === 'no-speech', milliseconds: Math.round(performance.now() - started) };
};
export const GET = () => answer(() => (trial ??= tryModel()));
