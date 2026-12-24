import './pages.css';
import { day, languageSwitch, onLanguage, t } from '../i18n/index.js';
import { el } from './el.js';

const main = document.getElementById('main');

let draw = () => {};
const ask = (problem = null) => {
  draw = () => ask(problem);
  const code = el('input', { id: 'kod', autocomplete: 'off', required: true, maxLength: 24 });
  const form = el('form', {}, el('label', { htmlFor: 'kod', textContent: t('chk.code') }), code, el('button', { textContent: t('chk.go') }));
  form.onsubmit = (event) => {
    event.preventDefault();
    location.search = new URLSearchParams({ k: code.value });
  };
  main.replaceChildren(
    el('h1', { textContent: t(problem === 'chk.none' ? 'chk.none-h' : 'chk.h') }),
    el('p', { className: problem ? 'bad' : '', textContent: t(problem ?? 'chk.p') }),
    form,
  );
};

const show = (certificate) => {
  draw = () => show(certificate);
  const { fullName, issuedAt, accuracy, rhythm, listenCount, approvedAt, approvedBy, teacherScore } = certificate;
  const rows = [
    ['chk.level', t(approvedAt ? 'cert.gold' : 'cert.system')],
    ...(approvedAt
      ? [['chk.teacher', approvedBy], ['chk.teacher-score', `${teacherScore}%`], ['chk.approved', day(approvedAt)]]
      : []),
    ['chk.program', t('chk.program-v')],
    ['chk.issued', day(issuedAt)],
    ...(accuracy === null ? [] : [['chk.accuracy', `${accuracy}%`]]),
    ['chk.rhythm', `${rhythm}%`],
    ['chk.listens', listenCount],
    ['chk.code-v', certificate.code.match(/.{4}/g).join(' ')],
  ];
  main.replaceChildren(
    el('p', { className: approvedAt ? 'gold' : 'ok', textContent: `✓ ${t('chk.real')}` }),
    el('h1', { textContent: fullName }),
    el('dl', {}, ...rows.flatMap(([name, value]) => [el('dt', { textContent: t(name) }), el('dd', { textContent: value })])),
  );
};

languageSwitch(document.getElementById('til'));
onLanguage(() => draw());
const code = new URLSearchParams(location.search).get('k');
if (!code) ask();
else {
  draw = () => main.replaceChildren(el('p', { textContent: t('chk.busy') }));
  draw();
  try {
    const response = await fetch(`/api/certificate?${new URLSearchParams({ code })}`);
    if (response.ok) show(await response.json());
    else ask(response.status === 404 ? 'chk.none' : 'chk.failed');
  } catch {
    ask('chk.offline');
  }
}
