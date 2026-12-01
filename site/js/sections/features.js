// Features cards: live counters on the "several clicks" rows and the speed slider.
export function initFeatures() {
  // counters climb at each row's rate (clicks per second), wrapping at 1000
  const nums = [...document.querySelectorAll('.num[data-rate]')];
  const t0 = performance.now();
  setInterval(() => {
    const s = (performance.now() - t0) / 1000;
    for (const n of nums) n.textContent = Math.floor(s * Number(n.dataset.rate)) % 1000;
  }, 100);

  const input = document.getElementById('spdIn');
  const value = document.getElementById('spd');
  const show = () => { value.textContent = input.value; };
  input.addEventListener('input', show);
  show();
}
