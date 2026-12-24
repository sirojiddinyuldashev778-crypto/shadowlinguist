import './pages.css';
import { LESSONS, wordsOf } from '../data/course.js';
import { day, el } from './el.js';

const main = document.getElementById('main');
const percent = (value) => (value === null ? 'baholanmagan' : `${value}%`);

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
  if (error.code === 'off') {
    return main.replaceChildren(el('h1', { textContent: 'Panel hali yoqilmagan' }), el('p', { textContent: 'Saytga o‘qituvchi paroli qo‘yilmagan.' }));
  }
  return main.replaceChildren(el('p', { className: 'bad', textContent: 'Ma’lumot ochilmadi. Sahifani yangilang.' }));
};

const PROBLEMS = { wrong: 'Parol noto‘g‘ri.', limit: 'Juda ko‘p urinish. 15 daqiqadan keyin qayta kiring.' };
function signIn() {
  const password = el('input', { id: 'parol', type: 'password', autocomplete: 'current-password', required: true });
  const problem = el('p', { className: 'bad' });
  problem.setAttribute('role', 'alert');
  const button = el('button', { textContent: 'Kirish' });
  const form = el('form', {}, el('label', { htmlFor: 'parol', textContent: 'Parol' }), password, button, problem);
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    try {
      await call({ action: 'sign-in', password: password.value });
      await list();
    } catch (error) {
      problem.textContent = PROBLEMS[error.code] ?? 'Kirib bo‘lmadi. Qayta urinib ko‘ring.';
      button.disabled = false;
    }
  };
  main.replaceChildren(el('h1', { textContent: 'O‘qituvchi paneli' }), form);
  password.focus();
}

async function list() {
  try {
    const { students } = await (await call({ action: 'students' })).json();
    const exit = el('button', { className: 'quiet', textContent: 'Chiqish' });
    exit.onclick = () => call({ action: 'sign-out' }).then(signIn, failed);
    const head = ['Talaba', 'Guruh', 'Darslar', 'Urinishlar', 'Talaffuz', 'Ritm', 'Oxirgi mashg‘ulot'];
    const rows = students.map((s) => {
      const name = el('button', { className: 'name', textContent: s.fullName });
      name.onclick = () => open(s);
      const cells = [s.academicGroup, `${s.lessons}/${LESSONS.length}`, s.attempts,
        s.attempts ? percent(s.accuracy) : '', s.attempts ? percent(s.rhythm) : '', day(s.lastAt)];
      return el('tr', {}, el('td', {}, name, el('small', { textContent: s.languageLevel })), ...cells.map((c) => el('td', { textContent: c })));
    });
    main.replaceChildren(
      el('div', { className: 'bar' }, el('h1', { textContent: 'Talabalar' }), exit),
      students.length
        ? el('div', { className: 'scroll' }, el('table', {},
          el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col', textContent: h })))), el('tbody', {}, ...rows)))
        : el('p', { textContent: 'Hali hech kim ro‘yxatdan o‘tmagan.' }),
    );
  } catch (error) {
    failed(error);
  }
}

const lessonText = ({ lessonId, words }) => {
  const marks = new Map((words ?? []).filter((w) => w.index !== null).map((w) => [w.index, w]));
  return el('p', { className: 'text', lang: 'en' }, ...wordsOf(LESSONS[lessonId - 1]).flatMap((word, i) => {
    const mark = marks.get(i);
    const kind = { Mispronunciation: 't', Omission: 'u' }[mark?.error] ?? '';
    return [el('span', { className: kind, title: mark ? `${mark.accuracy}%` : '', textContent: word }), ' '];
  }));
};

const attemptCard = (attempt) => {
  const listen = el('button', { className: 'quiet', textContent: 'Ovozini eshitish' });
  listen.onclick = async () => {
    listen.disabled = true;
    try {
      const blob = await (await call({ action: 'recording', attemptId: attempt.id })).blob();
      const player = el('audio', { controls: true, src: URL.createObjectURL(blob) });
      listen.replaceWith(player);
      await player.play().catch(() => {});
    } catch (error) {
      if (error.code === 'signed-out') return failed(error);
      listen.textContent = 'Ochilmadi, qayta bosing';
      listen.disabled = false;
    }
  };
  const id = `izoh-${attempt.id}`;
  const note = el('textarea', { id, rows: 2, maxLength: 1000, value: attempt.comment ?? '' });
  const save = el('button', { textContent: 'Izohni saqlash' });
  const state = el('span', {});
  state.setAttribute('role', 'status');
  save.onclick = async () => {
    save.disabled = true;
    try {
      await call({ action: 'comment', attemptId: attempt.id, comment: note.value });
      state.textContent = 'Saqlandi. Talaba «Natijalarim» sahifasida ko‘radi.';
    } catch {
      state.textContent = 'Saqlanmadi. Qayta urinib ko‘ring.';
    }
    save.disabled = false;
  };
  const scores = [
    `Talaffuz ${percent(attempt.accuracy)}`,
    ...[['Ravonlik', attempt.fluency], ['To‘liqlik', attempt.completeness], ['Ohang', attempt.prosody]]
      .filter(([, value]) => value !== null).map(([name, value]) => `${name} ${value}%`),
    `Ritm ${attempt.rhythm}%`,
    `Eshitish soni ${attempt.listenCount ?? 0}`,
  ];
  return el('article', {},
    el('h2', { textContent: `${attempt.lessonId}-dars, ${new Date(attempt.createdAt).toLocaleString('ru-RU')}` }),
    el('p', { textContent: scores.join(', ') }),
    lessonText(attempt),
    listen,
    el('label', { htmlFor: id, textContent: 'Talabaga izoh' }), note,
    el('div', { className: 'bar' }, save, state));
};

async function open(student) {
  try {
    const { attempts, drills } = await (await call({ action: 'student', participantId: student.id })).json();
    const back = el('button', { className: 'quiet', textContent: 'Hamma talabalar' });
    back.onclick = list;
    main.replaceChildren(
      back,
      el('h1', { style: 'margin-top:24px', textContent: student.fullName }),
      el('p', { textContent: `${student.academicGroup}, ${student.languageLevel}, ${student.email ?? ''}` }),
      ...(attempts.some((a) => a.words) ? [el('p', {}, el('span', { className: 't', textContent: 'Xato talaffuz' }), '  ', el('span', { className: 'u', textContent: 'Tushib qolgan' }))] : []),
      ...(drills.length ? [el('p', { textContent: `Mashqlardagi eng yaxshi natija: ${drills.map((d) => `${d.word} ${d.best}%`).join(', ')}` })] : []),
      ...(attempts.length ? attempts.toReversed().map(attemptCard) : [el('p', { textContent: 'Hali yozuv yo‘q.' })]),
    );
    scrollTo(0, 0);
  } catch (error) {
    failed(error);
  }
}

list();
