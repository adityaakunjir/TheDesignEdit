export function initServices() {
  const items = [...document.querySelectorAll('.service-item')];
  const img = document.querySelector('[data-service-image]');
  if (!items.length || !img) return;

  let reqId = 0;

  const activate = (item) => {
    if (item.classList.contains('is-active')) return;
    items.forEach((el) => { el.classList.remove('is-active'); el.querySelector('button')?.setAttribute('aria-pressed', 'false'); });
    item.classList.add('is-active');
    item.querySelector('button')?.setAttribute('aria-pressed', 'true');

    const src = item.dataset.image;
    if (!src || img.getAttribute('src') === src) return;

    const currentReq = ++reqId;
    const loader = new Image();
    img.classList.add('is-swapping');
    loader.onload = () => {
      if (currentReq !== reqId) return;
      img.removeAttribute('srcset');
      img.src = src;
      img.classList.remove('is-swapping');
    };
    loader.onerror = () => {
      if (currentReq !== reqId) return;
      img.classList.remove('is-swapping');
    };
    loader.src = src;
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

  items.forEach((item) => {
    const btn = item.querySelector('.service-btn');
    if (!btn) return;
    btn.addEventListener('click', () => activate(item));
  });
}
