import { initMotion } from './motion.js';
import { initProcess } from './process.js';
import { initDusk } from './dusk.js';
import { initLights, initHighlight } from './lights.js';
import { initNav } from './nav.js';
import { initWork } from './work.js';
import { initServices } from './services.js';
import { initStudio } from './studio.js?v=atelier10';

// 3D room: its own code-split chunk (tree-shaken three + loader). On a good
// connection it is requested at once, in parallel with the poster. On a slow or
// data-saving one it waits for the page's load event, so the poster, type and
// first screen get the bandwidth first; the room still arrives, just second.
const roomCanvas = document.getElementById('roomCanvas');
if (roomCanvas) {
  const net = navigator.connection;
  const slow = !!net && (net.saveData || /(^|-)2g$|^3g$/.test(net.effectiveType || ''));
  const start = () => import('./room-scene.js')
    .then(({ startRoomScene }) => startRoomScene(roomCanvas))
    .catch((err) => console.warn('3D room unavailable; keeping poster', err));
  if (slow && document.readyState !== 'complete') window.addEventListener('load', start, { once: true });
  else start();
}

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

  // The last stretch of the hero is the "doorway": chapters are done and the
  // room brightens into the paper page. --exit (0→1) drives the CSS overlay;
  // room-scene.js reads the same split from data-exit.
  const EXIT = parseFloat(hero.dataset.exit) || 0.8;
  const update = () => {
    const rect = hero.getBoundingClientRect();
    const max = Math.max(1, hero.offsetHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, -rect.top / max));
    const q = Math.min(1, p / EXIT);
    const exit = Math.min(1, Math.max(0, (p - EXIT) / (1 - EXIT)));
    hero.style.setProperty('--exit', exit.toFixed(4));
    const idx = Math.min(chapters.length - 1, Math.floor(q * chapters.length));
    chapters.forEach((c, i) => c.classList.toggle('is-active', i === idx));
    if (num) num.textContent = String(idx + 1).padStart(2, '0');
    if (bar) bar.style.transform = `scaleX(${Math.max(0.25, q).toFixed(3)})`;
  };
  update();
  window.addEventListener('scroll', update, { passive: true });
}

function boot() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  initMotion();
  initHeroChapters(reduced);
  initNav();
  initServices();
  initProcess();
  initDusk();
  initLights();
  initHighlight();
  initWork();
  initStudio();
  initLenis(reduced);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
