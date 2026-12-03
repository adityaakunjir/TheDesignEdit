export function initStudio() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !window.gsap || !window.ScrollTrigger) return;

  const { gsap } = window;

  const approach = document.querySelector('.approach');
  if (approach) {
    const image = approach.querySelector('.approach-back img');
    if (image) gsap.fromTo(image, { scale: 1.08, yPercent: -3 }, {
      scale: 1, yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: approach, start: 'top 90%', end: 'center 45%', scrub: 0.6, invalidateOnRefresh: true }
    });
    approach.querySelectorAll('.approach-step').forEach(step => {
      window.ScrollTrigger.create({ trigger: step, start: 'top 78%', end: 'bottom 38%', toggleClass: { targets: step, className: 'is-reading' } });
    });
  }

  // A short camera-like drift gives the portfolio the same sense of depth as
  // the opening room, without pinning the page or adding a second 3D scene.
  document.querySelectorAll('.work .figure-frame img').forEach((image) => {
    gsap.fromTo(image, { scale: 1.06, yPercent: -1.5 }, {
      scale: 1, yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: image.closest('.figure-frame'), start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true }
    });
  });

  // Founder portrait scrubbed parallax (-6% -> 6%)
  const portrait = document.querySelector('[data-studio-img]');
  if (portrait) {
    gsap.fromTo(
      portrait,
      { yPercent: -6, scale: 1.12 },
      {
        yPercent: 6,
        scale: 1.12,
        ease: 'none',
        scrollTrigger: {
          trigger: portrait.closest('.studio-portrait') || portrait,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      }
    );
  }
}
