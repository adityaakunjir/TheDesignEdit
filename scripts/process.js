// Process: a brass rail draws itself as the track crosses the viewport
// (horizontal on desktop, vertical on mobile — orientation is pure CSS via
// --p), and each step lights up as the rail reaches it.
export function initProcess() {
  const track = document.querySelector('.process-track');
  if (!track) return;
  const steps = [...track.querySelectorAll('.process-step')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    track.style.setProperty('--p', '1');
    steps.forEach((s) => s.classList.add('is-lit'));
    return;
  }

  let queued = false;
  const update = () => {
    queued = false;
    const r = track.getBoundingClientRect();
    const vh = window.innerHeight;
    // 0 when the track's top reaches 80% of the viewport, 1 when its bottom reaches 55%.
    const start = vh * 0.8, end = vh * 0.55;
    const p = Math.min(1, Math.max(0, (start - r.top) / (r.height + start - end)));
    track.style.setProperty('--p', p.toFixed(4));
    steps.forEach((s, i) => s.classList.toggle('is-lit', p >= (i + 0.35) / steps.length));
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}
