export function initWork() {
  const cards = [...document.querySelectorAll('.work .figure-card')];
  if (!cards.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduced && window.gsap && window.ScrollTrigger) {
    const { gsap } = window;
    cards.forEach((card) => {
      const frame = card.querySelector('.figure-frame');
      const img = card.querySelector('.figure-frame img');
      if (!frame || !img) return;

      gsap.fromTo(
        frame,
        { clipPath: 'inset(12% 0% 12% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.0,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 82%',
            once: true,
          },
        }
      );

      gsap.fromTo(
        img,
        { yPercent: -4, scale: 1.08 },
        {
          yPercent: 4,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: card,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    });
  }

  initGallery(cards);
}

// Mobile: the grid becomes a native scroll-snap gallery (CSS). Here we only
// drive the counter/progress and a sideways parallax inside each frame, so a
// swipe feels like moving past real rooms rather than sliding flat cards.
function initGallery(cards) {
  const track = document.querySelector('.work-grid');
  const count = document.querySelector('.work-count b');
  const bar = document.querySelector('.work-progress i');
  const mq = window.matchMedia('(max-width: 899px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!track) return;
  const imgs = cards.map((c) => c.querySelector('.figure-frame img'));

  let queued = false;
  const update = () => {
    queued = false;
    if (!mq.matches) return;
    const max = Math.max(1, track.scrollWidth - track.clientWidth);
    const p = track.scrollLeft / max;
    const idx = Math.round(p * (cards.length - 1));
    if (count) count.textContent = String(idx + 1).padStart(2, '0');
    if (bar) bar.style.transform = `scaleX(${(idx + 1) / cards.length})`;
    if (reduced) return;
    const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      const off = Math.max(-1, Math.min(1, (r.left + r.width / 2 - mid) / r.width));
      if (imgs[i]) imgs[i].style.translate = `${(-off * 9).toFixed(2)}% 0`;
    });
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  track.addEventListener('scroll', onScroll, { passive: true });
  mq.addEventListener('change', () => {
    if (!mq.matches) imgs.forEach((img) => img && (img.style.translate = ''));
    update();
  });
  update();
}
