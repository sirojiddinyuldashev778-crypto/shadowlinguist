import './til.css';
import { LANGS, TEXTS } from './texts.js';

const KEY = 'sl-til';
const NAMES = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' };
const star = (x, y, r) => Array.from({ length: 10 }, (_, i) => {
  const q = i % 2 ? r * 0.4 : r;
  const angle = (i * Math.PI) / 5 - Math.PI / 2;
  return `${(x + q * Math.cos(angle)).toFixed(2)},${(y + q * Math.sin(angle)).toFixed(2)}`;
}).join(' ');
const FLAGS = {
  uz: `<path fill="#0099b5" d="M0 0h60v13.3H0z"/><path fill="#fff" d="M0 13.3h60v13.4H0z"/><path fill="#1eb53a" d="M0 26.7h60V40H0z"/><path fill="#ce1126" d="M0 12.7h60v1.3H0zM0 26h60v1.3H0z"/><circle cx="9" cy="6.6" r="4.6" fill="#fff"/><circle cx="10.6" cy="6.6" r="4.6" fill="#0099b5"/><g fill="#fff">${
    [[3, 2], [4, 1], [5, 0]].flatMap(([n, row]) => Array.from({ length: n }, (_, i) =>
      `<polygon points="${star(26.8 - (n - 1 - i) * 3, 2.7 + (2 - row) * 3.9, 1.35)}"/>`)).join('')}</g>`,
  ru: '<path fill="#fff" d="M0 0h60v13.3H0z"/><path fill="#0039a6" d="M0 13.3h60v13.4H0z"/><path fill="#d52b1e" d="M0 26.7h60V40H0z"/>',
  en: '<path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="m0 0 60 40M60 0 0 40"/><path stroke="#c8102e" stroke-width="3" d="m0 0 60 40M60 0 0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/>',
};
const flag = (code) => `<svg class="flag" viewBox="0 0 60 40" fill="none" aria-hidden="true">${FLAGS[code]}</svg>`;

const stored = () => {
  try {
    const value = localStorage.getItem(KEY);
    return LANGS.includes(value) ? value : null;
  } catch {
    return null;
  }
};
/** Whether this visitor has chosen a language before. */
export const chosen = stored() !== null;
let lang = stored() ?? 'uz';
const listeners = [];

export const language = () => lang;
/** The text of a key in the current language, with {name} filled in from params. */
export const t = (key, params = {}) =>
  TEXTS[key][LANGS.indexOf(lang)].replace(/\{(\w+)\}/g, (_, name) => params[name]);

const locale = () => (lang === 'en' ? 'en-GB' : 'ru-RU');
export const day = (iso) => (iso ? new Date(iso).toLocaleDateString(locale()) : '');
export const moment = (iso) => new Date(iso).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' });

const render = (node) => {
  node.textContent = node.words ? node.words() : t(node.dataset.t);
};
/** Writes a text that follows the language: a key with params, or a function that returns the text. */
export const say = (node, text, params) => {
  node.dataset.t = '';
  node.words = typeof text === 'function' ? text : text ? () => t(text, params) : () => '';
  render(node);
};

const apply = () => {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(render);
  document.querySelectorAll('[data-label]').forEach((node) => {
    const [key, n] = node.dataset.label.split(':');
    node.setAttribute('aria-label', t(key, { n }));
  });
};
export const onLanguage = (listener) => listeners.push(listener);
export const setLanguage = (code) => {
  lang = code;
  try {
    localStorage.setItem(KEY, code);
  } catch { /* the choice then lasts until the page is closed */ }
  apply();
  listeners.forEach((listener) => listener());
};

/** One button for each language, with its flag. */
export const languageButtons = (root, then) => {
  root.innerHTML = LANGS.map((code) => `<button type="button" lang="${code}" data-code="${code}">${flag(code)}<span>${NAMES[code]}</span></button>`).join('');
  root.querySelectorAll('button').forEach((button) => {
    button.onclick = () => {
      setLanguage(button.dataset.code);
      then?.();
    };
  });
};

/** The switcher at the top of a page: the current flag, which opens the list. */
export const languageSwitch = (root) => {
  root.className = 'til';
  root.innerHTML = '<button type="button" class="til-now" aria-expanded="false"></button><div class="til-list" hidden></div>';
  const [now, list] = root.children;
  const toggle = (open) => {
    list.hidden = !open;
    now.setAttribute('aria-expanded', open);
  };
  const draw = () => {
    now.innerHTML = `${flag(lang)}<span>${lang.toUpperCase()}</span>`;
    now.setAttribute('aria-label', t('lang.now', { name: NAMES[lang] }));
    list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.code === lang));
  };
  languageButtons(list, () => {
    toggle(false);
    now.focus();
  });
  now.onclick = () => toggle(list.hidden);
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    toggle(false);
    now.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target)) toggle(false);
  });
  onLanguage(draw);
  draw();
};
apply();
