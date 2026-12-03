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

}
