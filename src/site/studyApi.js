import { language } from '../i18n/index.js';

// Rhythm is the correlation of two loudness curves; it does not recognise speech.
// Change this name whenever the scoring changes, so that results from different
// methods are never mixed in the analysis.
const SCORING_METHOD = 'rhythm-loudness-v1';

const send = async (path, options) => {
  const response = await fetch(`/api/${path}`, options);
  if (!response.ok) {
    const { code, seconds, left } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`API answered ${response.status}`), { status: response.status, code, seconds, left });
  }
  return response;
};
const postJson = (path, body) =>
  send(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const postFile = (path, details, name, file) => {
  const body = new FormData();
  body.append('details', JSON.stringify(details));
  body.append(name, file, name);
  return send(path, { method: 'POST', body });
};
const own = ({ participantId, token }) => ({ participantId, token });

/** Emails a 4-digit code in the language of the page. Resolves to { seconds }: how long until another one can be asked for. */
export const sendCode = async (email) => (await postJson('code', { action: 'send', email, lang: language() })).json();
/** Opens an existing account. Resolves like registerParticipant. */
export const signIn = async (email, code) => (await postJson('code', { action: 'sign-in', email, code })).json();

/** Saves a registration. Resolves to { participantId, token, fullName }, with `returning` for an account that existed. */
export const registerParticipant = async (form) => (await postJson('study', form)).json();

/** Saves the result and the recording. Safe to repeat with the same attemptId. */
export const saveAttempt = async ({ participant, attemptId, lessonId, listenCount, rhythm, durationSeconds, audioBlob }) => {
  const details = {
    ...own(participant), attemptId, lessonId, listenCount, durationSeconds, scores: { rhythm }, scoringMethod: SCORING_METHOD,
  };
  // Drop the codec: "audio/webm;codecs=opus" is stored as "audio/webm".
  const recording = new Blob([audioBlob], { type: audioBlob.type.split(';')[0] });
  return (await postFile('study', details, 'recording', recording)).json();
};

/** Scores the recording of a saved attempt. */
export const scoreSpeech = async (participant, attemptId, wav) =>
  (await postFile('score', { ...own(participant), attemptId }, 'speech', wav)).json();

/** Resolves to { attempts, certificate }; the certificate is null until it is issued. */
export const loadAttempts = async (participant) => (await postJson('progress', own(participant))).json();
export const loadRecording = async (participant, attemptId) =>
  (await postJson('progress', { ...own(participant), attemptId })).blob();
export const issueCertificate = async (participant) => (await postJson('certificate', own(participant))).json();
