import './til.css';
import { waving } from './flags.js';
import { LANGS, TEXTS } from './texts.js';

const KEY = 'sl-til';
const NAMES = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' };
const stored = () => {
  try {
    const value = localStorage.getItem(KEY);
    return LANGS.includes(value) ? value : null;
  } catch {
    return null;
  }
};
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

/**
 * The switcher in the corner of a page: a waving flag for each language. Where there is no room (a lesson on a phone)
 * the style sheet leaves only the current flag, and pressing it opens the others.
 */
export const languageSwitch = (root) => {
  root.className = 'til';
  const row = document.createElement('div');
  const buttons = LANGS.map((code) => {
    const button = document.createElement('button');
    const name = document.createElement('span');
    name.textContent = NAMES[code];
    button.type = 'button';
    button.lang = code;
    button.title = NAMES[code];
    button.append(waving(code), name);
    button.onclick = () => {
      if (code !== lang) setLanguage(code);
      root.classList.toggle('open');
    };
    return button;
  });
  const draw = () => buttons.forEach((button) => button.setAttribute('aria-pressed', button.lang === lang));
  row.setAttribute('role', 'group');
  row.dataset.label = 'lang';
  row.setAttribute('aria-label', t('lang'));
  row.append(...buttons);
  root.append(row);
  const close = () => root.classList.remove('open');
  root.addEventListener('keydown', (event) => event.key === 'Escape' && close());
  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target)) close();
  });
  onLanguage(draw);
  draw();
};
apply();
