export function initNav() {
  const nav = document.querySelector('.nav');
  const btn = document.querySelector('.menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (!nav) return;

  const onScroll = () => {
    const room = document.querySelector('.room-hero');
    const overRoom = room && room.getBoundingClientRect().bottom > nav.getBoundingClientRect().bottom;
    nav.classList.toggle('is-solid', !overRoom);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  // Magnetic primary CTA (fine pointer + no reduced motion)
  const cta = nav.querySelector('.nav-actions .pill');
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (cta && finePointer && !reduced && window.gsap) {
    const strength = 0.3;
    cta.addEventListener('mousemove', (e) => {
      const r = cta.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * strength;
      const dy = (e.clientY - (r.top + r.height / 2)) * strength;
      window.gsap.to(cta, { x: dx, y: dy, duration: 0.35, ease: 'power3.out' });
    });
    cta.addEventListener('mouseleave', () => {
      window.gsap.to(cta, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
    });
  }

  if (!btn || !drawer) return;
  const links = [...drawer.querySelectorAll('a')];
  let lastFocus = null;

  const setOpen = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      lastFocus = document.activeElement;
      links[0]?.focus();
    } else if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  };

  btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
  links.forEach((a) => a.addEventListener('click', () => setOpen(false)));

  document.addEventListener('keydown', (e) => {
    if (!drawer.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'Tab' && links.length) {
      const first = links[0];
      const last = links[links.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}
