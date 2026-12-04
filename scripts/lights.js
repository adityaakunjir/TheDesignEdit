// Approach "Three lights": one room relit through the day as you read.
// --a runs 0→2 across the three steps (0 morning, 1 composed, 2 evening);
// CSS cross-fades three graded copies of the same image (one download).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function onFrame(fn) {
  let queued = false;
  const run = () => { queued = false; fn(); };
  const req = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req, { passive: true });
  run();
}

export function initLights() {
  const root = document.querySelector('[data-approach]');
  if (!root) return;
  const steps = [...root.querySelectorAll('.approach-step')];
  const stage = root.querySelector('.approach-stage');
  if (reduced()) {
    root.style.setProperty('--a', '1');
    root.dataset.light = '1';
    steps.forEach((s) => s.classList.add('is-reading'));
    return;
  }
  let last = -1;
  onFrame(() => {
    const vh = window.innerHeight;
    // On mobile the picture is pinned at the top, so read against the space below it.
    const line = stage && getComputedStyle(stage).position === 'sticky' && window.innerWidth < 900
      ? stage.getBoundingClientRect().bottom + (vh - stage.getBoundingClientRect().bottom) * 0.22
      : vh * 0.5;
    const mids = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    // Fractional index of the step sitting on the reading line.
    let a = 0;
    if (line <= mids[0]) a = 0;
    else if (line >= mids[mids.length - 1]) a = mids.length - 1;
    else for (let i = 0; i < mids.length - 1; i++) {
      if (line >= mids[i] && line < mids[i + 1]) { a = i + (line - mids[i]) / (mids[i + 1] - mids[i]); break; }
    }
    root.style.setProperty('--a', a.toFixed(4));
    const idx = Math.round(a);
    if (idx !== last) {
      last = idx;
      root.dataset.light = String(idx);
      steps.forEach((s, i) => s.classList.toggle('is-reading', i === idx));
    }
  });
}

// Pull quote: words brighten from faint to ink as the quote crosses the screen.
export function initHighlight() {
  const block = document.querySelector('[data-highlight]');
  const p = block?.querySelector('p');
  if (!p) return;
  const words = p.textContent.trim().split(/\s+/);
  p.setAttribute('aria-label', p.textContent.trim());
  p.innerHTML = words.map((w) => `<span class="hw" aria-hidden="true">${w}</span>`).join(' ');
  const spans = [...p.querySelectorAll('.hw')];
  if (reduced()) { spans.forEach((s) => s.classList.add('is-on')); return; }
  onFrame(() => {
    const r = p.getBoundingClientRect();
    const vh = window.innerHeight;
    // Start when the quote's top reaches 85% of the screen, finish when its bottom reaches 55%.
    const t = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.3), 0, 1);
    const n = Math.round(t * spans.length);
    spans.forEach((s, i) => s.classList.toggle('is-on', i < n));
  });
}
