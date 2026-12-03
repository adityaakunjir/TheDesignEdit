import { initReveal } from './reveal.js';
import { initNav } from './nav.js';
import { initWork } from './work.js';
import { initServices } from './services.js';
import { initStudio } from './studio.js?v=approach-motion7';

function initLenis(reduced) {
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  if (reduced || !finePointer || !window.Lenis) return null;

  const lenis = new window.Lenis({
    duration: 1.1,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  if (window.gsap && window.ScrollTrigger) {
    lenis.on('scroll', window.ScrollTrigger.update);
    window.gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    window.gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }
  return lenis;
}

function initHeroChapters(reduced) {
  const hero = document.querySelector('.room-hero');
  const chapters = [...document.querySelectorAll('.room-chapter')];
  const num = document.querySelector('.room-meter-num');
  const bar = document.querySelector('.room-meter-bar i');
  if (!hero || !chapters.length || reduced) return;

  const update = () => {
    const rect = hero.getBoundingClientRect();
    const max = Math.max(1, hero.offsetHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, -rect.top / max));
    const idx = Math.min(chapters.length - 1, Math.floor(p * chapters.length));
    chapters.forEach((c, i) => c.classList.toggle('is-active', i === idx));
    if (num) num.textContent = String(idx + 1).padStart(2, '0');
    if (bar) bar.style.transform = `scaleX(${Math.max(0.25, p).toFixed(3)})`;
  };
  update();
  window.addEventListener('scroll', update, { passive: true });
}

function boot() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  initReveal();
  initHeroChapters(reduced);
  initNav();
  initServices();
  initWork();
  initStudio();
  initLenis(reduced);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
