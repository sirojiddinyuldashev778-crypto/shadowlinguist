import './pages.css';
import { day, el } from './el.js';

const main = document.getElementById('main');

const ask = (message = '') => {
  const code = el('input', { id: 'kod', autocomplete: 'off', required: true, maxLength: 24 });
  const form = el('form', {}, el('label', { htmlFor: 'kod', textContent: 'Sertifikat kodi' }), code, el('button', { textContent: 'Tekshirish' }));
  form.onsubmit = (event) => {
    event.preventDefault();
    location.search = new URLSearchParams({ k: code.value });
  };
  main.replaceChildren(
    el('h1', { textContent: message ? 'Sertifikat topilmadi' : 'Sertifikatni tekshirish' }),
    el('p', { className: message ? 'bad' : '', textContent: message || 'Sertifikatdagi QR kodni oching yoki kodni shu yerga yozing.' }),
    form,
  );
};

const show = ({ fullName, issuedAt, accuracy, rhythm, listenCount, code }) => {
  const rows = [
    ['Dastur', 'Shadowlinguist, 5 ta dars'],
    ['Berilgan sana', day(issuedAt)],
    ...(accuracy === null ? [] : [['Talaffuz aniqligi', `${accuracy}%`]]),
    ['Ritm mosligi', `${rhythm}%`],
    ['Audioni eshitish soni', listenCount],
    ['Kod', code.match(/.{4}/g).join(' ')],
  ];
  main.replaceChildren(
    el('p', { className: 'ok', textContent: 'Sertifikat haqiqiy' }),
    el('h1', { textContent: fullName }),
    el('dl', {}, ...rows.flatMap(([name, value]) => [el('dt', { textContent: name }), el('dd', { textContent: value })])),
  );
};

const code = new URLSearchParams(location.search).get('k');
if (!code) ask();
else {
  main.replaceChildren(el('p', { textContent: 'Tekshirilmoqda' }));
  try {
    const response = await fetch(`/api/certificate?${new URLSearchParams({ code })}`);
    if (response.ok) show(await response.json());
    else ask(response.status === 404 ? 'Bunday kod bilan sertifikat berilmagan.' : 'Hozir tekshirib bo‘lmadi. Keyinroq urinib ko‘ring.');
  } catch {
    ask('Internetga ulanib bo‘lmadi.');
  }
}
