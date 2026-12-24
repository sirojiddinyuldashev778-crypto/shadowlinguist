// Rhythm is the correlation of two loudness curves; it does not recognise speech.
// Change this name whenever the scoring changes, so that results from different
// methods are never mixed in the analysis.
const SCORING_METHOD = 'rhythm-loudness-v1';

const send = async (path, options) => {
  const response = await fetch(`/api/${path}`, options);
  if (!response.ok) {
    const { code } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`API answered ${response.status}`), { status: response.status, code });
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
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** Saves a registration. Resolves to { participantId, token }. */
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

/** Scores speech; `what` is { attemptId } or { drill }. The free service takes one request at a time, so a busy answer is retried. */
export const scoreSpeech = async (participant, what, wav) => {
  for (let i = 1; ; i++) {
    try {
      return await (await postFile('score', { ...own(participant), ...what }, 'speech', wav)).json();
    } catch (error) {
      if (error.code !== 'busy' || i === 7) throw error;
      await wait(i * 1000 + Math.random() * 1500);
    }
  }
};

export const loadAttempts = async (participant) => (await (await postJson('progress', own(participant))).json()).attempts;
export const loadRecording = async (participant, attemptId) =>
  (await postJson('progress', { ...own(participant), attemptId })).blob();
export const issueCertificate = async (participant) => (await postJson('certificate', own(participant))).json();
