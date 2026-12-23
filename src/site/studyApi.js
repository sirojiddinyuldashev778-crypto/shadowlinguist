const API_URL = '/api/study';

// Rhythm is the correlation of two loudness curves; it does not recognise speech.
// Change this name whenever the scoring changes, so that results from different
// methods are never mixed in the analysis.
const SCORING_METHOD = 'rhythm-loudness-v1';

const send = async (options) => {
  const response = await fetch(API_URL, { method: 'POST', ...options });
  if (!response.ok) throw Object.assign(new Error(`Study API answered ${response.status}`), { status: response.status });
  return response.json();
};

/** Saves a registration. Resolves to { participantId, token }. */
export const registerParticipant = (form) => send({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(form),
});

/** Saves the result and the recording. Safe to repeat with the same attemptId. */
export const saveAttempt = ({ participant, attemptId, lessonId, listenCount, rhythm, durationSeconds, audioBlob }) => {
  const body = new FormData();
  body.append('details', JSON.stringify({
    participantId: participant.participantId, token: participant.token, attemptId, lessonId, listenCount,
    durationSeconds, scores: { rhythm }, scoringMethod: SCORING_METHOD,
  }));
  // Drop the codec: "audio/webm;codecs=opus" is stored as "audio/webm".
  body.append('recording', new Blob([audioBlob], { type: audioBlob.type.split(';')[0] }), 'recording');
  return send({ body });
};
