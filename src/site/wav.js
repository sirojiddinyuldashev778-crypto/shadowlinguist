const RATE = 16_000;

/** 16 kHz mono samples (-1..1) as a 16-bit WAV file. */
export const toWav = (samples) => {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const tag = (at, name) => [...name].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Uint8Array(view.buffer);
};

/** Part of a recording as the WAV file the speech service needs, and the same sound for playing back. */
export const speechFrom = async (ctx, blob, from = 0, seconds = 28) => {
  const whole = await ctx.decodeAudioData(await blob.arrayBuffer());
  const length = Math.min(seconds, whole.duration - from);
  if (!(length > 0.2)) throw new Error('The recording is empty');
  const offline = new OfflineAudioContext(1, Math.floor(length * RATE), RATE);
  const source = offline.createBufferSource();
  source.buffer = whole;
  source.connect(offline.destination);
  source.start(0, from, length);
  const buffer = await offline.startRendering();
  return { wav: new Blob([toWav(buffer.getChannelData(0))], { type: 'audio/wav' }), buffer };
};
