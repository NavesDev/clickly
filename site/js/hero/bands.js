// Hero background: blurred diagonal light bands that drift, each with a slow streak of light,
// leaning a little toward the pointer. Styles in css/hero.css.

// width px, opacity, blur px, drift s, color, second color, streak s
const BANDS = [
  [70, .2, 20, 13, 'var(--b3)', null, 11], [120, .32, 16, 10, 'var(--b3)', 'var(--b1)', 8],
  [90, .45, 12, 12, 'var(--b1)', 'var(--b3)', 9], [150, .42, 16, 9, 'var(--b3)', 'var(--b1)', 7],
  [100, .45, 12, 11, 'var(--b1)', null, 10], [130, .32, 18, 14, 'var(--b3)', 'var(--b1)', 12],
  [80, .25, 16, 10, 'var(--b4)', 'var(--b3)', 9], [60, .18, 22, 12, 'var(--b3)', null, 13],
];

export function initBands(reduceMotion) {
  const host = document.getElementById('bands');
  for (const [w, o, blur, drift, c, c2, streak] of BANDS) {
    const band = document.createElement('div');
    band.className = 'band';
    // random negative delays so the bands don't move in step
    band.style.cssText = `--w:${w}px;--o:${o};--blur:${blur}px;--d:${drift}s;--c:${c};${c2 ? `--c2:${c2};` : ''}`
      + `--s:${streak}s;--sd:-${(Math.random() * streak).toFixed(1)}s;animation-delay:-${(Math.random() * drift).toFixed(1)}s`;
    host.appendChild(band);
  }
  if (reduceMotion) return;
  addEventListener('pointermove', e => {
    host.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3));
    host.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3));
  }, { passive: true });
}
