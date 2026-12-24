import { LESSONS, wordsOf } from '../data/course.js';
import { el } from '../pages/el.js';
import { SOUND_GROUPS } from './tovushlar.js';
import { speechFrom } from './wav.js';

const MAX_SECONDS = 4;
/** The exercises step. `sound` lends the page's audio: { audio(type), context(), off(), lesson() }. */
export const createExercises = (root, sound) => {
  const clips = new Map();
  let playing = null;
  let recording = null;
  let group = 'th';

  const stop = () => {
    if (playing) {
      playing.onended = null;
      playing.stop();
      playing = null;
    }
    recording?.cancel();
    recording = null;
  };
  const play = (buffer, then, from = 0, length = buffer.duration) => {
    const source = (playing = sound.context().createBufferSource());
    source.buffer = buffer;
    source.connect(sound.context().destination);
    source.onended = () => {
      if (playing !== source) return;
      playing = null;
      then?.();
    };
    source.start(0, from, length);
  };
  const clip = async (word) => {
    if (!clips.has(word)) {
      const response = await fetch(`/audio/mashq/${word}.mp3`);
      clips.set(word, await sound.context().decodeAudioData(await response.arrayBuffer()));
    }
    return clips.get(word);
  };

  // Records one word: stops by itself after the word, or after MAX_SECONDS.
  const recordWord = async () => {
    await sound.audio('play-and-record');
    const ctx = sound.context();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, { mimeType: type });
    const meter = ctx.createAnalyser();
    const input = ctx.createMediaStreamSource(stream);
    input.connect(meter);
    const samples = new Float32Array(meter.fftSize);
    return new Promise((resolve) => {
      let floor = 0.006;
      let spoke = 0;
      let last = 0;
      const started = performance.now();
      const timer = setInterval(() => {
        meter.getFloatTimeDomainData(samples);
        const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
        const now = performance.now();
        if (level > 0.018 || level > Math.max(0.006, floor * 4)) {
          spoke ||= now;
          last = now;
        } else floor = Math.max(0.002, floor + (level - floor) * 0.05);
        if (now - started > MAX_SECONDS * 1000 || (spoke && now - last > 700)) finish(true);
      }, 40);
      const finish = (keep) => {
        clearInterval(timer);
        recording = null;
        recorder.ondataavailable = (event) => resolve(keep && spoke ? event.data : null);
        recorder.stop();
        stream.getTracks().forEach((track) => track.stop());
        input.disconnect();
      };
      recording = { cancel: () => finish(false) };
      recorder.start();
    });
  };

  // Records the word and plays the teacher's and then the student's own voice. The recording is not sent or kept.
  const say = async (word, button, output) => {
    if (button.disabled) return;
    sound.off();
    stop();
    root.querySelectorAll('.say').forEach((b) => (b.disabled = true));
    output.textContent = 'Ayting';
    try {
      const blob = await recordWord();
      if (!blob?.size) {
        output.textContent = 'So‘z eshitilmadi. Mikrofonga yaqinroq ayting.';
        return;
      }
      const { buffer: own } = await speechFrom(sound.context(), blob, 0, MAX_SECONDS);
      await sound.audio();
      output.textContent = 'Ustoz';
      play(await clip(word), () => {
        output.textContent = 'Siz';
        play(own, () => (output.textContent = 'Farqni eshitdingizmi?'));
      });
    } catch (error) {
      output.textContent = error.name === 'NotAllowedError' ? 'Mikrofonga ruxsat bering.' : 'Yozib bo‘lmadi. Qayta urinib ko‘ring.';
    } finally {
      root.querySelectorAll('.say').forEach((b) => (b.disabled = false));
    }
  };

  const listenButton = (start, name) => {
    const button = el('button', { type: 'button', className: 'quiet', textContent: 'Eshitish' });
    button.setAttribute('aria-label', `${name}: eshitish`);
    button.onclick = async () => {
      sound.off();
      stop();
      await sound.audio();
      await start();
    };
    return button;
  };

  // One of two similar words sounds; the student taps the one they heard. A new one is drawn after each right answer.
  const pairRows = ({ pairs }) => pairs.map((pair) => {
    const draw = () => pair[Math.floor(Math.random() * 2)];
    let hidden = draw();
    let played = false;
    const output = el('span', { className: 'res' });
    output.setAttribute('role', 'status');
    const choices = pair.map((word) => {
      const button = el('button', { type: 'button', className: 'syl', lang: 'en', textContent: word });
      button.onclick = () => {
        const right = word === hidden;
        output.className = !played ? 'res' : `res ${right ? 'good' : 'bad'}`;
        output.textContent = !played ? 'Avval eshiting' : right ? `To‘g‘ri: ${word}` : 'Yana eshitib ko‘ring';
        if (played && right) {
          hidden = draw();
          played = false;
        }
      };
      return button;
    });
    const listen = listenButton(async () => {
      output.textContent = '';
      play(await clip(hidden));
      played = true;
    }, 'Yashirin so‘z');
    return el('li', {}, el('span', { className: 'word parts' }, ...choices), listen, output);
  });

  const soundRows = ({ words }) => words.map((word) => {
    const output = el('span', { className: 'res' });
    output.setAttribute('role', 'status');
    const button = el('button', { type: 'button', className: 'quiet say', textContent: 'Aytish' });
    button.setAttribute('aria-label', `${word}: aytish`);
    button.onclick = () => say(word, button, output);
    return el('li', {}, el('span', { className: 'word', lang: 'en', textContent: word }),
      listenButton(async () => play(await clip(word)), word), button, output);
  });

  const stressRows = () => {
    const { buffer, index } = sound.lesson();
    const lesson = LESSONS[index];
    return Object.entries(lesson.stress).map(([place, pattern]) => {
      const word = wordsOf(lesson)[place].replace(/[.,]/g, '').toLowerCase();
      const [from, to] = lesson.times[place];
      const output = el('span', { className: 'res' });
      output.setAttribute('role', 'status');
      const parts = pattern.split('-').map((syllable) => {
        const button = el('button', { type: 'button', className: 'syl', lang: 'en', textContent: syllable.toLowerCase() });
        button.onclick = () => {
          const right = syllable === syllable.toUpperCase();
          button.classList.add(right ? 'good' : 'bad');
          output.className = `res ${right ? 'good' : 'bad'}`;
          output.textContent = right ? 'To‘g‘ri' : 'Yana eshitib ko‘ring';
        };
        return button;
      });
      return el('li', {}, el('span', { className: 'word parts' }, ...parts),
        listenButton(async () => play(buffer(), null, Math.max(0, from - 0.04), to - from + 0.1), word), output);
    });
  };

  const show = (name) => {
    stop();
    group = name;
    const tabs = [...Object.entries(SOUND_GROUPS).map(([key, { title }]) => [key, title]), ['urgu', 'So‘z urg‘usi']];
    const chosen = SOUND_GROUPS[name];
    root.replaceChildren(
      el('div', { className: 'tabs' }, ...tabs.map(([key, title]) => {
        const button = el('button', { type: 'button', textContent: title, onclick: () => show(key) });
        button.setAttribute('aria-pressed', key === group);
        return button;
      })),
      el('p', { textContent: chosen ? chosen.about : 'Darsdagi so‘zni eshiting va urg‘u tushgan bo‘g‘inni bosing.' }),
      ...(chosen
        ? [
          el('h2', { textContent: 'Qaysi so‘zni eshitdingiz?' }),
          el('ul', { className: 'drill' }, ...pairRows(chosen)),
          el('h2', { textContent: 'Ayting va solishtiring' }),
          el('p', { textContent: 'So‘zni aytganingizdan keyin avval ustoz, keyin sizning ovozingiz eshitiladi. Bu mashqqa baho qo‘yilmaydi, yozuv saqlanmaydi.' }),
          el('ul', { className: 'drill' }, ...soundRows(chosen)),
        ]
        : [el('ul', { className: 'drill' }, ...stressRows())]),
    );
  };
  return { show, stop };
};
