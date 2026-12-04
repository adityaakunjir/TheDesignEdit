export function initServices() {
  const items = [...document.querySelectorAll('.service-item')];
  const img = document.querySelector('[data-service-image]');
  if (!items.length || !img) return;

  // Desktop figure: one stacked layer per service, cross-faded (no src swaps,
  // so there is never a blank frame while the next picture decodes).
  const fig = img.closest('figure');
  const layers = items.map((item, i) => {
    if (i === 0) return img;
    const l = document.createElement('img');
    l.className = 'sv-layer';
    l.src = item.dataset.image;
    l.srcset = `${item.dataset.image.replace('-1600.', '-800.')} 800w, ${item.dataset.image} 1600w`;
    l.sizes = img.sizes;
    l.alt = '';
    l.loading = 'lazy';
    l.decoding = 'async';
    fig?.append(l);
    return l;
  });

  const activate = (item) => {
    if (item.classList.contains('is-active')) return;
    const at = items.indexOf(item);
    items.forEach((el, i) => {
      el.classList.toggle('is-active', i === at);
      el.querySelector('button')?.setAttribute('aria-pressed', String(i === at));
    });
    layers.forEach((l, i) => i > 0 && l.classList.toggle('is-on', i <= at));
  };

  // Mobile accordion: each service carries its own picture, which opens under
  // the row when tapped (CSS hides these on desktop, where the large figure
  // beside the list does the job). Lazy, so closed rows cost nothing.
  items.forEach((item) => {
    const src = item.dataset.image;
    if (!src || item.querySelector('.service-media')) return;
    const media = document.createElement('div');
    media.className = 'service-media';
    const inner = document.createElement('div');
    const pic = document.createElement('img');
    pic.src = src.replace('-1600.', '-800.');
    pic.alt = '';
    pic.loading = 'lazy';
    pic.width = 800; pic.height = 500;
    inner.append(pic);
    media.append(inner);
    item.append(media);
  });

  // Desktop: the section pins and scrolling walks through the services;
  // a click jumps the scroll to that service. Mobile keeps tap-to-open.
  const section = document.querySelector('.services');
  const desk = window.matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
  const sync = () => section?.classList.toggle('is-driven', desk.matches);
  sync();
  desk.addEventListener?.('change', sync);

  let queued = false;
  const update = () => {
    queued = false;
    if (!section || !desk.matches) return;
    const r = section.getBoundingClientRect();
    const span = r.height - window.innerHeight;
    if (span <= 0) return;
    const p = Math.min(1, Math.max(0, -r.top / span));
    const f = p * items.length;
    const at = Math.min(items.length - 1, Math.floor(f));
    activate(items[at]);
    section.style.setProperty('--sf', (at === items.length - 1 && p >= 1 ? 1 : f - at).toFixed(3));
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();

  items.forEach((item, i) => {
    const btn = item.querySelector('.service-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (section && desk.matches) {
        const top = section.getBoundingClientRect().top + window.scrollY;
        const span = section.offsetHeight - window.innerHeight;
        window.scrollTo({ top: top + span * ((i + 0.5) / items.length), behavior: 'smooth' });
      }
      activate(item);
    });
  });
}
