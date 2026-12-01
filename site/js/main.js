// Entry point: language first (so text is right before anything shows), then each part.
// The 3D cursor (three.js from the CDN in index.html's import map) loads on its own; until it
// draws, the leapfrog loader runs, and if it can't load at all the stage is removed.
import { initLang } from './i18n.js';
import { initLangMenu } from './lang-menu.js';
import { initReveal } from './reveal.js';
import { initBands } from './hero/bands.js';
import { initLoader } from './hero/loader.js';
import { initFeatures } from './sections/features.js';
import { initTour } from './sections/tour.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

initLang();
initLangMenu();
initBands(reduceMotion);
initLoader(reduceMotion);
initReveal();
initFeatures();
initTour(reduceMotion);

import('./hero/cursor3d.js')
  .then(({ initCursor3d }) => initCursor3d(reduceMotion))
  .catch(() => document.getElementById('stage')?.remove()); // no WebGL or the CDN is down: keep the rest of the hero
