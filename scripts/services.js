// AVIF/WebP <picture> for a client image, from its "-1600.webp" path,
// using the same size ladder as the markup (assets/client/source/manifest.json).
const LADDER = { cafe: [[480, 480], [800, 800], [1600, 1152]], dining: [[480, 480], [800, 800], [1600, 1152]], gym: [[480, 480], [800, 800], [1200, 1200], [1600, 1600]] };
const DEFAULT = [[480, 480], [800, 800], [1200, 1200], [1600, 1600]];
// The build fingerprints images used in the markup (cafe-1600-Ab3dE9xY.avif);
// reuse those URLs when the page already references the same file, so a
// picture shared with another section is never downloaded twice.
let known;
function resolve(url) {
  if (!known) {
    known = new Map();
    document.querySelectorAll('source[srcset], img[srcset]').forEach((el) => {
      el.getAttribute('srcset').split(',').forEach((part) => {
        const u = part.trim().split(/\s+/)[0];
        const m = u.match(/([^/]+)-[\w-]{8}\.(avif|webp)$/);
        if (m) known.set(`${m[1]}.${m[2]}`, u);
      });
    });
  }
  return known.get(url.split('/').pop()) || url;
}
function picture(src1600, sizes, cls) {
  const base = src1600.replace(/-1600\.webp$/, '');
  const steps = LADDER[base.split('/').pop()] || DEFAULT;
  const set = (ext) => steps.map(([n, w]) => `${resolve(`${base}-${n}.${ext}`)} ${w}w`).join(', ');
  const pic = document.createElement('picture');
  pic.className = 'pic';
  const source = document.createElement('source');
  source.type = 'image/avif'; source.srcset = set('avif'); source.sizes = sizes;
  const img = document.createElement('img');
  if (cls) img.className = cls;
  img.src = resolve(`${base}-800.webp`); img.srcset = set('webp'); img.sizes = sizes;
  img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
  pic.append(source, img);
  return img;
}

export function initServices() {
  const items = [...document.querySelectorAll('.service-item')];
  const img = document.querySelector('[data-service-image]');
  if (!items.length || !img) return;

  // Desktop figure: one stacked layer per service, cross-faded (no src swaps,
  // so there is never a blank frame while the next picture decodes).
  const fig = img.closest('figure');
  const layers = items.map((item, i) => {
    if (i === 0) return img;
    const l = picture(item.dataset.image, img.sizes, 'sv-layer');
    fig?.append(l.parentElement);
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
    const pic = picture(src, '100vw');
    inner.append(pic.parentElement);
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
