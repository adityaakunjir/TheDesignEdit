// One motion vocabulary for the whole page (see SITE_AUDIT_AND_REVAMP.md §8).
//
//   [data-reveal]  lift + fade                     (copy, rows, small blocks)
//   [data-split]   focus pull: words rise out of a line mask and un-blur
//   [data-mask]    mask wipe: clip-path opens, image settles from 1.12 scale
//
// Everything is CSS-driven; this file only splits words and adds .is-in once.
// Hidden states apply only under html.motion-ready, which is set here, so if
// this script never runs nothing is ever hidden.

const splitWords = (el) => {
  if (el.dataset.splitDone) return;
  el.dataset.splitDone = '1';
  const plain = el.cloneNode(true);
  plain.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
  el.setAttribute('aria-label', plain.textContent.replace(/\s+/g, ' ').trim());
  let i = 0;
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(' '); continue; }
          const outer = document.createElement('span');
          outer.className = 'w';
          outer.setAttribute('aria-hidden', 'true');
          const inner = document.createElement('span');
          inner.className = 'wi';
          inner.style.setProperty('--w', i++);
          inner.textContent = part;
          outer.append(inner);
          frag.append(outer);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child);
      }
    }
  };
  walk(el);
};

export function initMotion() {
  const root = document.documentElement;
  document.querySelectorAll('[data-split]').forEach(splitWords);
  const targets = document.querySelectorAll('[data-reveal], [data-split], [data-mask]');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-in'));
    root.classList.add('motion-ready');
    return;
  }

  const pending = new Set(targets);
  const show = (el) => { el.classList.add('is-in'); io.unobserve(el); pending.delete(el); };
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && show(e.target)),
    { threshold: 0, rootMargin: '0px 0px -8% 0px' }
  );
  targets.forEach((el) => io.observe(el));

  // A fast fling (touch, Lenis, anchor jump) can carry a small element from
  // below the fold to above it between two frames, so IO never sees it
  // intersect. Release anything that is already above the fold line.
  let queued = false;
  const sweep = () => {
    queued = false;
    const line = window.innerHeight * 0.92;
    for (const el of pending) if (el.getBoundingClientRect().top < line) show(el);
    if (!pending.size) window.removeEventListener('scroll', onScroll);
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(sweep); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  root.classList.add('motion-ready');
}
