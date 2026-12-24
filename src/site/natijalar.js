import { LESSONS } from '../data/course.js';
import { day, el } from '../pages/el.js';
import { loadAttempts, loadRecording } from './studyApi.js';

const percent = (value) => (value === null ? 'baholanmagan' : `${value}%`);

/** Loudness of a recording as a row of bars. */
const wave = (buffer) => {
  const samples = buffer.getChannelData(0);
  const bars = 56;
  const size = Math.floor(samples.length / bars);
  const levels = Array.from({ length: bars }, (_, i) => {
    let sum = 0;
    for (let j = i * size; j < (i + 1) * size; j += 8) sum += samples[j] ** 2;
    return Math.sqrt(sum / (size / 8));
  });
  const top = Math.max(...levels, 0.001);
  const path = levels.map((v, i) => `M${i * 5 + 2.5} ${30 - (v / top) * 26 - 1}V${30 + (v / top) * 26 + 1}`).join('');
  const box = el('div', { className: 'wave' });
  box.innerHTML = `<svg viewBox="0 0 280 60" aria-hidden="true"><path d="${path}"/></svg>`;
  return box;
};

/** The student's own page: first and latest recordings side by side, every lesson, the teacher's comments. */
export const createResults = (root, { audio, context, off, participant }) => {
  let source = null;
  let shown = 0;
  const stop = () => {
    if (source) {
      source.onended = null;
      source.stop();
      source = null;
    }
    root.querySelectorAll('.play').forEach((b) => (b.textContent = 'Eshitish'));
  };

  const card = (attempt, title) => {
    const holder = el('div', { className: 'wave' });
    const button = el('button', { type: 'button', className: 'main play', textContent: 'Eshitish' });
    button.setAttribute('aria-label', `${title}: ovozingizni eshitish`);
    let buffer = null;
    button.onclick = async () => {
      const again = button.textContent !== 'Eshitish';
      off();
      stop();
      if (again) return;
      try {
        await audio();
        buffer ??= await context().decodeAudioData(await (await loadRecording(participant(), attempt.id)).arrayBuffer());
      } catch {
        button.textContent = 'Eshitish';
        holder.textContent = 'Bu yozuvni ochib bo‘lmadi.';
        return;
      }
      holder.replaceChildren(wave(buffer));
      source = context().createBufferSource();
      source.buffer = buffer;
      source.connect(context().destination);
      source.onended = stop;
      source.start();
      button.textContent = 'To‘xtatish';
    };
    return el('article', {},
      el('h2', { textContent: title }),
      el('p', { textContent: day(attempt.createdAt) }),
      holder,
      el('p', { className: 'big', textContent: `Talaffuz ${percent(attempt.accuracy)}` }),
      el('p', { textContent: `Ritm ${attempt.rhythm}%` }),
      button);
  };

  const comparison = (attempts) => {
    const first = attempts.find((a) => a.lessonId === 1);
    const reached = Math.max(...attempts.map((a) => a.lessonId));
    const latest = attempts.findLast((a) => a.lessonId === reached);
    if (!first || reached === 1) {
      return [el('p', { textContent: 'Ikkinchi darsni tugatsangiz, birinchi va oxirgi ovozingiz shu yerda yonma-yon turadi.' })];
    }
    const change = first.accuracy === null || latest.accuracy === null ? null : latest.accuracy - first.accuracy;
    return [
      el('div', { className: 'pairs' }, card(first, '1-dars'), card(latest, `${reached}-dars`)),
      ...(change === null ? [] : [el('p', {
        textContent: `Talaffuz aniqligi ${first.accuracy}% edi, hozir ${latest.accuracy}% (${change > 0 ? '+' : ''}${change}). Dars matnlari har xil, shuning uchun farq taxminiy.`,
      })]),
    ];
  };

  const lessonRows = (attempts) => LESSONS.flatMap((_, i) => {
    const mine = attempts.filter((a) => a.lessonId === i + 1);
    if (!mine.length) return [];
    const last = mine.at(-1);
    const comments = mine.filter((a) => a.comment);
    return [el('li', {},
      el('strong', { textContent: `${i + 1}-dars` }),
      el('span', { textContent: `Talaffuz ${percent(last.accuracy)}, ritm ${last.rhythm}%, eshitish soni ${last.listenCount ?? 0}, urinishlar ${mine.length}` }),
      ...comments.map((a) => el('q', { textContent: a.comment })))];
  });

  const show = async () => {
    const mine = ++shown;
    root.replaceChildren(el('p', { textContent: 'Yuklanmoqda' }));
    let attempts;
    try {
      attempts = await loadAttempts(participant());
    } catch {
      if (mine === shown) root.replaceChildren(el('p', { textContent: 'Natijalar ochilmadi. Internetni tekshirib, qayta kiring.' }));
      return 0;
    }
    if (mine !== shown) return 0;
    root.replaceChildren(...(attempts.length
      ? [...comparison(attempts), el('ul', { className: 'lessons' }, ...lessonRows(attempts))]
      : [el('p', { textContent: 'Hali saqlangan dars yo‘q.' })]));
    return new Set(attempts.map((a) => a.lessonId)).size;
  };
  return { show, stop };
};
