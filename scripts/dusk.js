// Dusk close: as the contact scene rises into view, the paper light gives way
// to evening and the room's lamps come on. Sets --dusk 0→1 on the section
// (0 when its top enters the viewport, 1 when its top reaches 20%).
// Everything it drives is opacity/transform, so it stays on the compositor.
export function initDusk() {
  const scene = document.querySelector('.dusk');
  if (!scene) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    scene.style.setProperty('--dusk', '1');
    return;
  }
  let queued = false;
  const update = () => {
    queued = false;
    const top = scene.getBoundingClientRect().top;
    const vh = window.innerHeight;
    const d = Math.min(1, Math.max(0, (vh - top) / (vh * 0.8)));
    scene.style.setProperty('--dusk', d.toFixed(4));
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}
