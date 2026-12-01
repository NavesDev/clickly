// Language menu in the nav (vanilla port of Hirael's Language Switcher, MIT; see css/base.css).
// The trigger shows the current language's own name; each item shows its own name, plus its name
// in the current language when that differs, and a check on the current one.
import { getLang, setLang, t } from './i18n.js';

const NATIVE = { en: 'English', pt: 'Português' };

export function initLangMenu() {
  const btn = document.getElementById('langBtn');
  const menu = document.getElementById('langMenu');
  const current = document.getElementById('langCur');
  const items = [...menu.querySelectorAll('[data-lang]')];

  const render = () => {
    const lang = getLang();
    current.textContent = NATIVE[lang];
    for (const item of items) {
      const code = item.dataset.lang;
      item.setAttribute('aria-checked', code === lang);
      const hint = t(`lang.${code}`);
      item.querySelector('[data-hint]').textContent = hint !== NATIVE[code] ? hint : '';
    }
  };

  const open = on => {
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', on);
    if (on) (items.find(i => i.dataset.lang === getLang()) ?? items[0]).focus();
  };

  btn.addEventListener('click', () => open(menu.hidden));
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); open(true); } });
  for (const item of items) item.addEventListener('click', () => { setLang(item.dataset.lang); open(false); btn.focus(); });

  // keyboard inside the menu: arrows, Home/End, Esc closes, Tab leaves
  menu.addEventListener('keydown', e => {
    const k = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(k + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
    if (e.key === 'Home') items[0].focus();
    if (e.key === 'End') items.at(-1).focus();
    if (e.key === 'Escape') { open(false); btn.focus(); }
    if (e.key === 'Tab') open(false);
  });
  addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#lang')) open(false); });

  addEventListener('langchange', render);
  render();
}
