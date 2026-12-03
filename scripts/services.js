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

  items.forEach((item) => {
    const btn = item.querySelector('.service-btn');
    if (!btn) return;
    btn.addEventListener('click', () => activate(item));
  });
}
