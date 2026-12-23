const API_URL = '/api/study';

// Current scores are estimated from word length, timing and volume, without
// speech recognition. Change this name whenever the scoring changes, so that
// results from different methods are never mixed in the analysis.
const SCORING_METHOD = 'heuristic-v1';
// The browser could not read the recording, so the scores are placeholders.
const FALLBACK_METHOD = 'fallback-undecoded';

const send = async (options) => {
  const response = await fetch(API_URL, { method: 'POST', ...options });
  if (!response.ok) throw new Error(`Study API answered ${response.status}`);
  return response.json();
};

/** Saves a registration. Resolves to { participantId, token }. */
export const registerParticipant = (form) => send({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(form),
});

/** Saves the scores and the recording. Safe to repeat with the same attemptId. */
export const saveAttempt = ({ participant, attemptId, lessonId, audioBlob, scores, durationSeconds, audioDecoded }) => {
  const body = new FormData();
  body.append('details', JSON.stringify({
    ...participant, attemptId, lessonId, scores, durationSeconds,
    scoringMethod: audioDecoded ? SCORING_METHOD : FALLBACK_METHOD,
  }));
  // Drop the codec: "audio/webm;codecs=opus" is stored as "audio/webm".
  body.append('recording', new Blob([audioBlob], { type: audioBlob.type.split(';')[0] }), 'recording');
  return send({ body });
};
