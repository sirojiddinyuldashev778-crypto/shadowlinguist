import './pages.css';
import { LESSONS, wordsOf } from '../data/course.js';
import { CRITERIA, PASS, percentOf, standingOf } from '../data/grading.js';
import { day, languageSwitch, moment, onLanguage, t } from '../i18n/index.js';
import { el } from './el.js';

const main = document.getElementById('main');
const percent = (value) => (value === null ? t('unscored') : `${value}%`);
// Draws the screen that is open now again, after the language changes
let redraw = () => {};

const call = async (body) => {
  const response = await fetch('/api/teacher', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!response.ok) {
    const { code } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`API answered ${response.status}`), { code });
  }
  return response;
};
const failed = (error) => {
  if (error.code === 'signed-out') return signIn();
  redraw = () => failed(error);
  if (error.code === 'off') {
    return main.replaceChildren(el('h1', { textContent: t('p.off-h') }), el('p', { textContent: t('p.off') }));
  }
  return main.replaceChildren(el('p', { className: 'bad', textContent: t('p.failed') }));
};
const live = (node) => {
  node.setAttribute('role', 'status');
  return node;
};

function signIn() {
  redraw = signIn;
  // Password managers save and fill a password only together with a name, so the form carries a fixed one
  const name = el('input', { className: 'nom', name: 'username', autocomplete: 'username', value: 'ustoz', readOnly: true, tabIndex: -1 });
  name.setAttribute('aria-hidden', 'true');
  const password = el('input', { id: 'parol', name: 'password', type: 'password', autocomplete: 'current-password', required: true });
  const show = el('input', { type: 'checkbox' });
  show.onchange = () => (password.type = show.checked ? 'text' : 'password');
  const problem = el('p', { className: 'bad' });
  problem.setAttribute('role', 'alert');
  const button = el('button', { textContent: t('p.enter') });
  const form = el('form', {}, name, el('label', { htmlFor: 'parol', textContent: t('p.password') }), password,
    el('label', { className: 'show' }, show, t('p.show')), button, problem);
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    show.checked = false;
    password.type = 'password';
    try {
      await call({ action: 'sign-in', password: password.value });
      // Loading the page again is what makes the browser offer to save the password
      location.reload();
    } catch (error) {
      problem.textContent = t({ wrong: 'p.wrong', limit: 'p.limit' }[error.code] ?? 'p.no-entry');
      button.disabled = false;
    }
  };
  main.replaceChildren(el('h1', { textContent: t('p.h') }), form);
  password.focus();
}

/* ---------- all students, those who need the teacher first ---------- */
const ORDER = ['ready', 'waiting', 'below', 'learning', 'approved'];
const badge = (status) => el('span', { className: `holat ${status}`, textContent: t(`s.${status}`) });

/** Asks once more before a student is deleted, and shows who it is: test registrations often share a name. */
const askToDelete = (student) => {
  const yes = el('button', { className: 'danger', textContent: t('p.delete-yes') });
  const no = el('button', { className: 'quiet', textContent: t('p.delete-no'), autofocus: true });
  const problem = live(el('p', { className: 'bad' }));
  const title = el('h2', { id: 'ochir', textContent: t('p.delete-h') });
  const box = el('dialog', {}, title,
    el('p', {}, el('strong', { textContent: student.fullName }), el('br'),
      [student.email, student.academicGroup, day(student.createdAt)].filter(Boolean).join(', ')),
    el('p', { textContent: t('p.delete-has', { a: student.lessons, b: student.attempts }) }),
    el('p', { textContent: t('p.delete-p') }), problem,
    el('div', { className: 'bar start' }, no, yes));
  box.setAttribute('aria-labelledby', 'ochir');
  no.onclick = () => box.close();
  box.onclose = () => box.remove();
  yes.onclick = async () => {
    yes.disabled = true;
    try {
      await call({ action: 'delete', participantId: student.id });
      box.close();
      await list(student.fullName);
    } catch (error) {
      if (error.code === 'signed-out') {
        box.close();
        return failed(error);
      }
      problem.textContent = t('p.delete-failed');
      yes.disabled = false;
    }
  };
  document.body.append(box);
  box.showModal();
};

const drawList = (students, deleted) => {
  redraw = () => drawList(students);
  const exit = el('button', { className: 'quiet', textContent: t('p.exit') });
  exit.onclick = () => call({ action: 'sign-out' }).then(signIn, failed);
  const head = ['student', 'group', 'lessons', 'graded', 'grade', 'status', 'last'];
  const sorted = students.toSorted((a, b) =>
    ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
  const rows = sorted.map((s) => {
    const name = el('button', { className: 'name', textContent: s.fullName });
    name.onclick = () => open(s);
    const remove = el('button', { className: 'small', textContent: t('p.delete') });
    remove.setAttribute('aria-label', t('p.delete-name', { name: s.fullName }));
    remove.onclick = () => askToDelete(s);
    const cells = [s.academicGroup, `${s.lessons}/${LESSONS.length}`, `${s.graded}/${LESSONS.length}`,
      s.average === null ? '' : `${s.average}%`, badge(s.status), day(s.lastAt), remove];
    return el('tr', {}, el('td', {}, name, el('small', { textContent: s.email ?? '' }), el('small', { textContent: s.languageLevel })), ...cells.map((c) => el('td', {}, c)));
  });
  main.replaceChildren(
    el('div', { className: 'bar' }, el('h1', { textContent: t('p.students') }), exit),
    ...(deleted ? [live(el('p', { className: 'ok', textContent: t('p.deleted', { name: deleted }) }))] : []),
    students.length
      ? el('div', { className: 'scroll' }, el('table', {},
        el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col', textContent: t(`p.${h}`) })), el('th'))), el('tbody', {}, ...rows)))
      : el('p', { textContent: t('p.none') }),
  );
};
async function list(deleted) {
  try {
    drawList((await (await call({ action: 'students' })).json()).students, deleted);
  } catch (error) {
    failed(error);
  }
}

/* ---------- one student ---------- */
// What is typed but not saved yet, by attempt, so that changing the lesson or the language does not lose it
const drafts = new Map();

const lessonText = ({ lessonId, words }) => {
  const marks = new Map((words ?? []).filter((w) => w.index !== null).map((w) => [w.index, w]));
  return el('p', { className: 'text', lang: 'en' }, ...wordsOf(LESSONS[lessonId - 1]).flatMap((word, i) => {
    const mark = marks.get(i);
    const kind = { Mispronunciation: 't', Omission: 'u' }[mark?.error] ?? '';
    return [el('span', { className: kind, title: mark ? `${mark.accuracy}%` : '', textContent: word }), ' '];
  }));
};

const player = (attempt) => {
  const listen = el('button', { textContent: `▶ ${t('p.play')}` });
  listen.onclick = async () => {
    listen.disabled = true;
    try {
      const blob = await (await call({ action: 'recording', attemptId: attempt.id })).blob();
      const audio = el('audio', { controls: true, src: URL.createObjectURL(blob) });
      listen.replaceWith(audio);
      await audio.play().catch(() => {});
    } catch (error) {
      if (error.code === 'signed-out') return failed(error);
      listen.textContent = t('p.play-failed');
      listen.disabled = false;
    }
  };
  return listen;
};

/** Five stars as radio buttons, so that they also work from the keyboard. */
const starRow = (attempt, name, draft, changed) => {
  const title = t(`c.${name}`);
  const labels = [1, 2, 3, 4, 5].map((n) => {
    const input = el('input', { type: 'radio', name: `${name}-${attempt.id}`, value: n, checked: draft[name] === n });
    input.setAttribute('aria-label', t('p.stars', { name: title, n }));
    input.onchange = () => {
      draft[name] = n;
      paint();
      changed();
    };
    return el('label', {}, input, el('span', { textContent: '★' }));
  });
  const paint = () => labels.forEach((label, i) => label.classList.toggle('on', i < (draft[name] ?? 0)));
  paint();
  return el('fieldset', { className: 'stars' }, el('legend', { textContent: title }), el('div', {}, ...labels));
};

const gradeForm = (attempt, saved) => {
  if (!drafts.has(attempt.id)) drafts.set(attempt.id, { ...attempt.grade, comment: attempt.comment ?? '' });
  const draft = drafts.get(attempt.id);
  const id = `izoh-${attempt.id}`;
  const total = live(el('p', { className: 'total' }));
  const note = el('textarea', { id, rows: 3, maxLength: 1000, value: draft.comment });
  note.oninput = () => (draft.comment = note.value);
  const save = el('button', { textContent: t('p.save') });
  const state = live(el('span', {}));
  const changed = () => {
    const full = CRITERIA.every((name) => draft[name]);
    total.textContent = full ? t('p.total', { n: percentOf(draft) }) : t('p.pick');
    total.classList.toggle('big', full);
    save.disabled = !full;
    state.textContent = '';
  };
  const form = el('form', { className: 'grade' },
    el('h3', { textContent: t('p.give') }),
    ...CRITERIA.map((name) => starRow(attempt, name, draft, changed)), total,
    el('label', { htmlFor: id, textContent: t('p.comment') }), note,
    el('div', { className: 'bar' }, save, state));
  form.onsubmit = async (event) => {
    event.preventDefault();
    save.disabled = true;
    try {
      const { pronunciation, intonation, fluency, comment } = draft;
      await call({ action: 'grade', attemptId: attempt.id, pronunciation, intonation, fluency, comment });
      drafts.delete(attempt.id);
      await saved();
    } catch (error) {
      if (error.code === 'signed-out') return failed(error);
      state.textContent = t('p.unsaved');
      save.disabled = false;
    }
  };
  changed();
  return form;
};

const attemptCard = (attempt, saved, note) => {
  const scores = Object.entries({
    pron: attempt.accuracy, fluency: attempt.fluency, complete: attempt.completeness, prosody: attempt.prosody, rhythm: attempt.rhythm,
  }).filter(([name, value]) => value !== null || name === 'pron').map(([name, value]) => `${t(`m.${name}`)} ${percent(value)}`);
  return el('article', {},
    el('p', { textContent: `${t('p.recorded', { date: moment(attempt.createdAt) })}. ${t('p.listened', { n: attempt.listenCount ?? 0 })}.` }),
    player(attempt),
    lessonText(attempt),
    ...(attempt.words
      ? [el('p', { className: 'key' }, el('span', { className: 't', textContent: t('unclear') }), el('span', { className: 'u', textContent: t('missing') }))]
      : []),
    el('p', { textContent: attempt.grade ? t('p.system', { scores: scores.join(', ') }) : t('p.blind') }),
    gradeForm(attempt, saved),
    ...(note ? [live(el('p', { className: 'ok', textContent: t('p.saved') }))] : []));
};

const certificateBox = (student, { certificate }, { done, graded, average, passed }, refresh) => {
  const act = (action, text, className) => {
    const button = el('button', { className, textContent: t(text) });
    button.onclick = async () => {
      button.disabled = true;
      try {
        await call({ action, participantId: student.id });
        await refresh();
      } catch (error) {
        if (error.code === 'signed-out') return failed(error);
        button.disabled = false;
        problem.textContent = t('p.unsaved');
      }
    };
    return button;
  };
  const problem = live(el('span', { className: 'bad' }));
  const line = (key, params) => el('p', { textContent: t(key, params) });
  const approved = certificate?.approvedAt;
  const view = certificate?.code && el('a', { href: `/tekshir?k=${certificate.code}`, target: '_blank', rel: 'noopener', textContent: t('p.cert-open') });
  return el('article', { className: approved ? 'cert gold' : 'cert' },
    el('h2', { textContent: t('p.cert') }),
    certificate ? line('p.cert-system', { date: day(certificate.issuedAt) }) : line(done === LESSONS.length ? 'p.cert-late' : 'p.cert-none'),
    ...(approved ? [line('p.cert-approved', { name: certificate.approvedBy, date: day(approved), n: certificate.teacherScore })] : []),
    ...(average === null || approved ? [] : [line('p.average', { a: graded, n: average })]),
    ...(approved || passed ? [] : [line('p.need', { pass: PASS })]),
    ...(certificate && !view ? [line('p.cert-code')] : []),
    el('div', { className: 'bar start' },
      ...(approved ? [act('withdraw', 'p.withdraw', 'quiet')] : passed ? [act('approve', 'p.approve', '')] : []),
      ...(view ? [view] : []), problem));
};

const drawStudent = (student, data, chosen, note = false) => {
  redraw = () => drawStudent(student, data, chosen);
  const standing = standingOf(data.attempts, data.certificate?.approvedAt);
  const lesson = standing.lessons[chosen];
  const refresh = async (saved) => drawStudent(student, await load(student), chosen, saved);
  const back = el('button', { className: 'quiet', textContent: `← ${t('p.all')}` });
  back.onclick = () => list();

  const tabs = standing.lessons.map(({ attempts, graded, waiting }, i) => {
    const state = !attempts.length ? t('p.lesson-none')
      : graded ? `${graded.grade.percent}%${waiting ? `, ${t('p.lesson-new')}` : ''}` : t('p.lesson-wait');
    const tab = el('button', { className: `tab${waiting ? ' waiting' : ''}` },
      el('strong', { textContent: t('n-lesson', { n: i + 1 }) }), el('span', { textContent: state }));
    tab.setAttribute('aria-pressed', i === chosen);
    tab.onclick = () => drawStudent(student, data, i);
    return tab;
  });
  const [newest, ...older] = lesson.attempts.toReversed();
  const card = (attempt) => attemptCard(attempt, () => refresh(attempt.id), note === attempt.id);

  main.replaceChildren(
    back,
    el('div', { className: 'bar', style: 'margin-top:24px' }, el('h1', { textContent: student.fullName }), badge(standing.status)),
    el('p', { textContent: [student.academicGroup, student.languageLevel, student.email].filter(Boolean).join(', ') }),
    certificateBox(student, data, standing, refresh),
    el('div', { className: 'tabs' }, ...tabs),
    ...(newest ? [card(newest)] : [el('p', { textContent: t('p.empty') })]),
    ...(older.length
      ? [el('details', { open: older.some((a) => a.id === note) }, el('summary', { textContent: t('p.older', { n: older.length }) }), ...older.map(card))]
      : []),
  );
};
const load = async (student) => (await call({ action: 'student', participantId: student.id })).json();
async function open(student) {
  try {
    const data = await load(student);
    // Opens at the first lesson that still has to be graded
    drawStudent(student, data, Math.max(0, standingOf(data.attempts).lessons.findIndex((l) => l.waiting)));
    scrollTo(0, 0);
  } catch (error) {
    failed(error);
  }
}

languageSwitch(document.getElementById('til'));
onLanguage(() => redraw());
list();
