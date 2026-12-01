// Leapfrog loader shown while the 3D cursor loads: the back dot jumps over the others to the
// front and the rest step back one slot. Stops once the stage is .ready (set by cursor3d.js).

export const loaderStartedAt = performance.now();

const SLOTS = [0, 25, 50]; // x of each dot, px

export function initLoader(reduceMotion) {
  const stage = document.getElementById('stage');
  const dots = [...document.querySelectorAll('#frog i')];
  let order = [0, 1, 2]; // order[slot] = dot index
  dots.forEach((d, i) => { d.style.transform = `translateX(${SLOTS[i]}px)`; });

  const step = () => {
    if (!stage.isConnected || stage.classList.contains('ready')) return clearInterval(timer);
    const [first, ...rest] = order;
    dots[first].animate([
      { transform: `translateX(${SLOTS[0]}px) scale(1.15, .8)` },
      { transform: `translateX(${SLOTS[1]}px) translateY(-24px) scale(.9, 1.1)`, offset: .5 },
      { transform: `translateX(${SLOTS[2]}px) scale(1.15, .85)`, offset: .9 },
      { transform: `translateX(${SLOTS[2]}px)` },
    ], { duration: 520, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
    rest.forEach((d, k) => dots[d].animate(
      [{ transform: `translateX(${SLOTS[k + 1]}px)` }, { transform: `translateX(${SLOTS[k]}px)` }],
      { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }));
    order = [...rest, first];
  };
  const timer = setInterval(step, reduceMotion ? 1400 : 600);
  step(); // first hop right away
}
