// Page language: the saved choice, else the browser's (any pt-* gets Portuguese), else English.
// Fills [data-i18n] (inner HTML) and [data-i18n-aria|alt|title] (attributes) from the string tables,
// and fires a "langchange" event on window so scripted text can follow.
import en from './i18n/en.js';
import ptBR from './i18n/pt-BR.js';

const STRINGS = { en, pt: ptBR };
const HTML_LANG = { en: 'en', pt: 'pt-BR' };
const STORAGE_KEY = 'clickly-lang';
const ATTRS = { aria: 'aria-label', alt: 'alt', title: 'title' };

let lang = 'en';

export const getLang = () => lang;
export const t = key => STRINGS[lang][key] ?? en[key] ?? key;

export function setLang(next) {
  lang = STRINGS[next] ? next : 'en';
  document.documentElement.lang = HTML_LANG[lang];
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  for (const [suffix, attr] of Object.entries(ATTRS)) {
    for (const el of document.querySelectorAll(`[data-i18n-${suffix}]`)) el.setAttribute(attr, t(el.getAttribute(`data-i18n-${suffix}`)));
  }
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode: the choice just isn't remembered */ }
  dispatchEvent(new Event('langchange'));
}

export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* see above */ }
  setLang(saved || ((navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en'));
}
