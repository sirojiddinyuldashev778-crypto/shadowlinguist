import { LESSONS } from '../data/course.js';
import { CRITERIA, PASS, standingOf } from '../data/grading.js';
import { day, t } from '../i18n/index.js';
import { el } from '../pages/el.js';
import { loadAttempts, loadRecording } from './studyApi.js';

const percent = (value) => (value === null ? t('unscored') : `${value}%`);

const stars = (n) => {
  const row = el('span', { className: 'yulduz' }, '★'.repeat(n), el('i', { textContent: '★'.repeat(5 - n) }));
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', t('stars.of', { n }));
  return row;
};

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

/** The student's own page: the way to the certificate, every lesson with the teacher's grade, first and latest recordings. */
export const createResults = (root, { audio, context, off, participant, record }) => {
  let source = null;
  let shown = 0;
  const stop = () => {
    if (source) {
      source.onended = null;
      source.stop();
      source = null;
    }
    root.querySelectorAll('.play').forEach((b) => {
      b.dataset.on = '';
      b.textContent = t('listen');
    });
  };

  const card = (attempt, title) => {
    const holder = el('div', { className: 'wave' });
    const button = el('button', { type: 'button', className: 'main play', textContent: t('listen') });
    button.setAttribute('aria-label', t('res.your-voice', { title }));
    let buffer = null;
    button.onclick = async () => {
      const again = !!button.dataset.on;
      off();
      stop();
      if (again) return;
      try {
        await audio();
        buffer ??= await context().decodeAudioData(await (await loadRecording(participant(), attempt.id)).arrayBuffer());
      } catch {
        holder.textContent = t('res.unplayable');
        return;
      }
      holder.replaceChildren(wave(buffer));
      source = context().createBufferSource();
      source.buffer = buffer;
      source.connect(context().destination);
      source.onended = stop;
      source.start();
      button.dataset.on = '1';
      button.textContent = t('stop');
    };
    return el('article', {},
      el('h2', { textContent: title }),
      el('p', { textContent: day(attempt.createdAt) }),
      holder,
      el('p', { className: 'big', textContent: `${t('m.pron')} ${percent(attempt.accuracy)}` }),
      el('p', { textContent: `${t('m.rhythm')} ${attempt.rhythm}%` }),
      button);
  };

  const comparison = (attempts) => {
    const first = attempts.find((a) => a.lessonId === 1);
    const reached = Math.max(...attempts.map((a) => a.lessonId));
    const latest = attempts.findLast((a) => a.lessonId === reached);
    if (!first || reached === 1) return [el('p', { textContent: t('res.two') })];
    const change = first.accuracy === null || latest.accuracy === null ? null : latest.accuracy - first.accuracy;
    return [
      el('div', { className: 'pairs' }, card(first, t('n-lesson', { n: 1 })), card(latest, t('n-lesson', { n: reached }))),
      ...(change === null ? [] : [el('p', {
        textContent: t('res.change', { a: first.accuracy, b: latest.accuracy, d: `${change > 0 ? '+' : ''}${change}` }),
      })]),
    ];
  };

  // The way to the gold certificate: what is done, and what to do next
  const path = ({ done, graded, average, status }, certificate) => {
    const steps = [done === LESSONS.length, !!certificate || done === LESSONS.length, graded === LESSONS.length, status === 'approved'];
    const now = steps.indexOf(false);
    return el('section', { className: `yol${status === 'approved' ? ' oltin' : ''}` },
      el('h2', { textContent: t('path.h') }),
      el('ol', {}, ...steps.map((ready, i) => {
        const step = el('li', { className: ready ? 'done' : i === now ? 'now' : '' },
          el('i', { textContent: ready ? '✓' : i + 1 }), el('span', { textContent: t(`path.${i + 1}`) }));
        step.firstChild.setAttribute('aria-hidden', 'true');
        if (ready) step.append(el('span', { className: 'faqat', textContent: t('path.done') }));
        if (i === now) step.setAttribute('aria-current', 'step');
        return step;
      })),
      el('p', {
        textContent: t(`path.${status}`, {
          n: status === 'learning' ? LESSONS.length - done : status === 'approved' ? certificate.teacherScore : average, pass: PASS,
        }),
      }));
  };

  const teacherBlock = ({ grade, comment }) => el('div', { className: 'ustozdan' },
    el('strong', { textContent: `✓ ${t('res.checked', { name: grade.gradedBy })}` }),
    el('span', { textContent: day(grade.gradedAt) }),
    el('ul', {}, ...CRITERIA.map((name) => el('li', {}, el('span', { textContent: t(`c.${name}`) }), stars(grade[name])))),
    el('span', { className: 'big', textContent: `${grade.percent}%` }),
    ...(comment ? [el('q', { textContent: comment })] : []));

  const lessonRows = ({ lessons, status }) => lessons.flatMap(({ attempts: mine, graded, waiting }, i) => {
    if (!mine.length) return [];
    const last = mine.at(-1);
    // Comments written before grades existed
    const loose = mine.filter((a) => a.comment && a !== graded);
    const again = el('button', { type: 'button', className: 'quiet', textContent: t('res.rerecord') });
    again.onclick = () => record(i);
    return [el('li', {},
      el('h3', { textContent: t('n-lesson', { n: i + 1 }) }),
      el('span', { textContent: `${t('res.system')}: ${t('m.pron')} ${percent(last.accuracy)}, ${t('m.rhythm')} ${last.rhythm}%` }),
      el('span', { textContent: t('res.counts', { a: last.listenCount ?? 0, b: mine.length }) }),
      ...(graded ? [teacherBlock(graded)] : []),
      ...(waiting ? [el('span', { className: 'kutish', textContent: t(graded ? 'res.waiting-new' : 'res.waiting') })] : []),
      ...loose.map((a) => el('q', { textContent: a.comment })),
      ...(status === 'approved' ? [] : [again]))];
  });

  let data = null;
  const draw = () => {
    stop();
    const { attempts, certificate } = data;
    if (!attempts.length) return root.replaceChildren(el('p', { textContent: t('res.none') }));
    const standing = standingOf(attempts, certificate?.approvedAt);
    return root.replaceChildren(
      path(standing, certificate),
      el('h2', { textContent: t('res.lessons') }),
      el('ul', { className: 'lessons' }, ...lessonRows(standing)),
      el('h2', { textContent: t('res.growth') }),
      ...comparison(attempts));
  };

  /** Loads and shows everything. Resolves to true when all lessons are finished. */
  const show = async () => {
    const mine = ++shown;
    data = null;
    root.replaceChildren(el('p', { textContent: t('loading') }));
    let loaded;
    try {
      loaded = await loadAttempts(participant());
    } catch {
      if (mine === shown) root.replaceChildren(el('p', { textContent: t('res.failed') }));
      return false;
    }
    if (mine !== shown) return false;
    data = loaded;
    draw();
    return new Set(data.attempts.map((a) => a.lessonId)).size === LESSONS.length;
  };
  return { show, stop, redraw: () => (data ? draw() : show()) };
};
