import { RequestError } from './http.js';

// Speech to text REST API for short audio, with pronunciation assessment:
// https://learn.microsoft.com/azure/ai-services/speech-service/rest-speech-to-text-short
export const PROVIDER = 'azure-speech-v1';
const MAX_SECONDS = 30;
const BYTES_PER_SECOND = 32_000; // 16 kHz, 16 bit, mono

/** Checks a WAV file made by the site (44-byte header, 16 kHz mono PCM) and returns its length in seconds. */
export const wavSeconds = (bytes) => {
  const ok = bytes.length > 44
    && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 16) === 'WAVEfmt '
    && bytes.readUInt16LE(20) === 1 && bytes.readUInt16LE(22) === 1
    && bytes.readUInt32LE(24) === 16_000 && bytes.readUInt16LE(34) === 16;
  if (!ok) throw new RequestError(400, 'Invalid speech');
  const seconds = (bytes.length - 44) / BYTES_PER_SECOND;
  if (seconds > MAX_SECONDS) throw new RequestError(413, 'Speech is too long');
  return seconds;
};

const score = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : null);
const plain = (word) => word.toLowerCase().replace(/[^a-z0-9']/g, '');
// The REST API puts scores on the object itself; the Speech SDK's format nests them.
const scoresOf = (item) => item?.PronunciationAssessment ?? item ?? {};
const seconds = (ticks) => (Number.isFinite(ticks) ? Math.round(ticks / 1e5) / 100 : null);

/** Turns the service's answer into our own shape, with every word tied to its place in the reference text. */
export const readAssessment = (result, referenceText) => {
  const best = result?.NBest?.[0];
  if (result?.RecognitionStatus !== 'Success' || !best?.Words?.length) {
    throw new RequestError(422, 'No speech was recognised', 'no-speech');
  }
  const reference = referenceText.split(' ').map(plain);
  let next = 0;
  const words = best.Words.map((item) => {
    const own = scoresOf(item);
    const error = own.ErrorType ?? 'None';
    let index = null;
    if (error !== 'Insertion') {
      const found = reference.indexOf(plain(item.Word), next);
      if (found >= 0) {
        index = found;
        next = found + 1;
      }
    }
    const omitted = error === 'Omission';
    return {
      index,
      word: item.Word,
      accuracy: omitted ? 0 : score(own.AccuracyScore),
      error,
      start: omitted ? null : seconds(item.Offset),
      duration: omitted ? null : seconds(item.Duration),
      phonemes: omitted ? [] : (item.Phonemes ?? []).map((p) => [p.Phoneme, score(scoresOf(p).AccuracyScore)]),
    };
  });
  const all = scoresOf(best);
  const accuracy = score(all.AccuracyScore);
  if (accuracy === null) throw new Error('The speech service returned no scores');
  return {
    accuracy,
    fluency: score(all.FluencyScore),
    completeness: score(all.CompletenessScore),
    prosody: score(all.ProsodyScore),
    overall: score(all.PronScore),
    words,
  };
};

/** Returns assess(wavBytes, referenceText), or null when the service is not set up. */
export const createAzureSpeech = ({ key, region, fetch = globalThis.fetch }) => {
  if (!key || !region) return null;
  const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;
  return async (wav, referenceText) => {
    const settings = {
      ReferenceText: referenceText,
      GradingSystem: 'HundredMark',
      Granularity: 'Phoneme',
      Dimension: 'Comprehensive',
      EnableMiscue: 'True',
      EnableProsodyAssessment: 'True',
    };
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
        Accept: 'application/json',
        'Pronunciation-Assessment': Buffer.from(JSON.stringify(settings)).toString('base64'),
      },
      body: wav,
      signal: AbortSignal.timeout(30_000),
    });
    // The free tier takes one request at a time, so a class speaking together gets this; the page tries again.
    if (response.status === 429) throw new RequestError(503, 'The speech service is busy', 'busy');
    if (!response.ok) throw new Error(`Speech service answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
    return readAssessment(await response.json(), referenceText);
  };
};
