// Sections fade up the first time they scroll into view (.reveal gets .seen; see css/base.css).
export function initReveal() {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('seen');
      io.unobserve(e.target);
    }
  }, { threshold: .15 });
  for (const el of document.querySelectorAll('.reveal')) io.observe(el);
}
