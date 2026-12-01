// App tour: tabs over a strip of screenshots. Advances every 5 s while it's on screen;
// a tab click or a swipe takes over and stops the timer for good.
import { t } from '../i18n.js';

const INTERVAL_MS = 5000; // keep in step with the progress bar animation in css/sections.css
const SWIPE_PX = 40;

export function initTour(reduceMotion) {
  const tour = document.getElementById('tour');
  const track = document.getElementById('tourTrack');
  const caption = document.getElementById('tourCap');
  const tabs = [...tour.querySelectorAll('[role=tab]')];
  let current = 0;
  let timer = null;

  const go = k => {
    current = (k + tabs.length) % tabs.length;
    track.style.transform = `translateX(${-100 * current}%)`;
    tabs.forEach((tab, j) => tab.setAttribute('aria-selected', j === current));
    caption.textContent = t(`tour.cap${current}`);
    // restart the progress bar on the active tab
    const bar = tabs[current].querySelector('i');
    bar.style.animation = 'none';
    void bar.offsetWidth;
    bar.style.animation = '';
  };
  const stop = () => { clearInterval(timer); tour.classList.add('paused'); };

  tabs.forEach((tab, j) => tab.addEventListener('click', () => { stop(); go(j); }));

  let startX = null;
  track.addEventListener('pointerdown', e => { startX = e.clientX; });
  addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > SWIPE_PX) { stop(); go(current + (dx < 0 ? 1 : -1)); }
  });

  addEventListener('langchange', () => { caption.textContent = t(`tour.cap${current}`); });
  go(0);

  if (reduceMotion) { tour.classList.add('paused'); return; }
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (entry.isIntersecting && !tour.classList.contains('paused')) {
      go(current);
      timer = setInterval(() => go(current + 1), INTERVAL_MS);
    }
  }, { threshold: .4 }).observe(tour);
}
