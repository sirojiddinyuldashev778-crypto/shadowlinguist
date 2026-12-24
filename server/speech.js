import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createScorer } from 'pronunciada';
import { RequestError } from './http.js';

// Pronunciada runs inside our own function, so a recording is not sent to another company.
// Model: ZIPA (CC BY 4.0), see NOTICE. The name is stored with every score; change it when the method changes.
export const PROVIDER = 'pronunciada-1.4.0';
const MAX_SECONDS = 30;
const HEADER = 44;
const BYTES_PER_SECOND = 32_000; // 16 kHz, 16 bit, mono
// On L2-ARCTIC (6 first languages, not used to train the model) 86% of the words marked at this limit were marked by
// experts too, but only 5% of the experts' marks are found: an unmarked word is not proof of a correct one.
const UNCLEAR = 0.3;
// With another text read aloud 83% or more of the words fail, and the model still answers about 40%. Such a number would
// mislead, so nothing is scored above this share.
const TOO_MUCH_MISSING = 0.6;

/** Checks a WAV file made by the site (44-byte header, 16 kHz mono PCM) and returns its length in seconds. */
export const wavSeconds = (bytes) => {
  const ok = bytes.length > HEADER
    && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 16) === 'WAVEfmt '
    && bytes.readUInt16LE(20) === 1 && bytes.readUInt16LE(22) === 1
    && bytes.readUInt32LE(24) === 16_000 && bytes.readUInt16LE(34) === 16;
  if (!ok) throw new RequestError(400, 'Invalid speech');
  const seconds = (bytes.length - HEADER) / BYTES_PER_SECOND;
  if (seconds > MAX_SECONDS) throw new RequestError(413, 'Speech is too long');
  return seconds;
};

const samplesOf = (wav) =>
  Float32Array.from({ length: Math.floor((wav.length - HEADER) / 2) }, (_, i) => wav.readInt16LE(HEADER + i * 2) / 32768);

/** Turns the model's answer into our own shape. Words come back in the order of the lesson's text. */
export const readScores = ({ completeness, scores, words }) => {
  const errorOf = ({ omitted, prob }) => (omitted ? 'Omission' : prob < UNCLEAR ? 'Mispronunciation' : 'None');
  if (words.filter((word) => errorOf(word) !== 'None').length >= words.length * TOO_MUCH_MISSING) {
    throw new RequestError(422, 'The lesson text was not recognised', 'no-speech');
  }
  const percent = (share) => Math.round(Math.max(0, Math.min(1, share)) * 100);
  return {
    accuracy: percent(scores.accuracy),
    fluency: percent(scores.fluency),
    completeness: percent(completeness),
    prosody: percent(scores.prosodic),
    overall: percent(scores.total),
    words: words.map((word, index) => ({
      index,
      word: word.text,
      accuracy: word.omitted ? 0 : percent(word.score / 10),
      error: errorOf(word),
      start: word.omitted ? null : word.start,
      duration: word.omitted ? null : Math.round((word.end - word.start) * 100) / 100,
    })),
  };
};

/** Returns assess(wavBytes, lessonText), or null when the model files are missing (npm run model). */
export const createSpeech = () => {
  if (!existsSync(new URL('model/model.onnx', import.meta.url))) return null;
  let loading = null;
  const load = async () => {
    const [model, bundle, targets] = await Promise.all(
      ['model/model.onnx', 'model/pronunciada-en.bin', 'targets.json'].map((path) => readFile(new URL(path, import.meta.url))));
    return { scorer: await createScorer({ lang: 'en', model, bundle }), targets: JSON.parse(targets) };
  };
  return async (wav, text) => {
    loading ??= load().catch((error) => {
      loading = null;
      throw error;
    });
    const { scorer, targets } = await loading;
    if (!targets[text]) throw new Error('Text without a target: run scripts/make-targets.py');
    return readScores(scorer.score(samplesOf(wav), targets[text]));
  };
};
