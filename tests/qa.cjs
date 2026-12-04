// Release QA for the built site (run `npm run build` first, then `npm run qa`).
// Serves dist/ with gzip like Vercel and checks, per viewport:
//   errors · horizontal overflow · every reveal fired after a full scroll ·
//   every image decoded · tap targets ≥ 44px (touch) · body text ≥ 16px (touch) ·
//   nav anchors resolve · one h1 · alt on meaningful images ·
// plus reduced motion, no-JS and a slow-3G first screen. Saves section
// captures to shots/qa/. Exit code 1 on any failure.
//
// Needs playwright-core and a Chromium. Set QA_CHROME to the browser path if
// the default (Playwright's headless shell) is not installed.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let chromium;
try { ({ chromium } = require('playwright-core')); }
catch { ({ chromium } = require('D:/GodReach/personal/out-there/Portfolio/node_modules/playwright-core')); }

const DIST = path.resolve(__dirname, '../dist');
const SHOTS = path.resolve(__dirname, '../shots/qa');
fs.mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.QA_CHROME
  || 'C:/Users/Aditya/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const WITH_3D = process.env.QA_3D === '1';

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || '/').split('?')[0]);
  const f = path.join(DIST, u === '/' ? 'index.html' : u);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(f);
  const h = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (/\.(html|css|js|svg|json)$/.test(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
    h['Content-Encoding'] = 'gzip'; res.writeHead(200, h);
    return fs.createReadStream(f).pipe(zlib.createGzip()).pipe(res);
  }
  res.writeHead(200, h); fs.createReadStream(f).pipe(res);
});

const results = [];
const check = (scope, name, ok, detail = '') => results.push({ scope, name, ok, detail });

const SECTIONS = ['.room-hero', '.statement', '.approach', '.work', '.services', '.process', '.studio', '.dusk', '.site-footer'];

async function open(browser, url, opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  // SwiftShader WebGL is too slow for layout checks; the poster stands in.
  if (!WITH_3D) await page.route(/room-scene|\.glb/, (r) => r.abort());
  await page.goto(url, { waitUntil: 'load' });
  return { ctx, page, errors };
}

async function walk(page) {
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight * 0.4)) {
      scrollTo(0, y); await new Promise((r) => setTimeout(r, 70));
    }
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(1800);
}

async function viewport(browser, url, w, h, touch) {
  const scope = `${w}px`;
  const { ctx, page, errors } = await open(browser, url, { viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await walk(page);
  const r = await page.evaluate((touch) => {
    const vis = (el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
    const overflow = document.documentElement.scrollWidth - innerWidth;
    const pending = [...document.querySelectorAll('[data-reveal],[data-split],[data-mask]')].filter((el) => !el.classList.contains('is-in')).map((el) => el.className || el.tagName);
    const imgs = [...document.querySelectorAll('img')].filter((i) => vis(i) || i.closest('.light-layer,.service-media,.sv-layer'));
    const broken = imgs.filter((i) => i.loading !== 'lazy' || i.getBoundingClientRect().top < scrollY + innerHeight)
      .filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src);
    const noAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).map((i) => i.src);
    const anchors = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.querySelector(h));
    let small = [], tiny = [];
    if (touch) {
      small = [...document.querySelectorAll('a[href],button')].filter(vis)
        .filter((el) => !el.closest('.footer-col,.studio-quote') && !el.matches('.skip-link'))
        .map((el) => [el, el.getBoundingClientRect()]).filter(([, b]) => b.height < 44 || b.width < 44)
        .map(([el, b]) => `${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)} ${Math.round(b.width)}x${Math.round(b.height)}`);
      tiny = [...document.querySelectorAll('main p, .site-footer p')].filter(vis)
        .filter((p) => !p.closest('.label,.statement-proof,.contact-where,.footer-copy,.light-time') && parseFloat(getComputedStyle(p).fontSize) < 16)
        .map((p) => `${p.className || p.parentElement.className}: ${getComputedStyle(p).fontSize}`);
    }
    return { overflow, pending, broken, noAlt, anchors, small, tiny, h1: document.querySelectorAll('h1').length };
  }, touch);
  check(scope, 'no console/page errors', errors.length === 0, errors.join(' | '));
  check(scope, 'no horizontal overflow', r.overflow <= 0, `${r.overflow}px`);
  check(scope, 'all reveals fired after scroll', r.pending.length === 0, r.pending.slice(0, 5).join(', '));
  check(scope, 'images decode', r.broken.length === 0, r.broken.slice(0, 3).join(', '));
  check(scope, 'every <img> has alt', r.noAlt.length === 0, r.noAlt.join(', '));
  check(scope, 'in-page anchors resolve', r.anchors.length === 0, r.anchors.join(', '));
  check(scope, 'exactly one h1', r.h1 === 1, String(r.h1));
  if (touch) {
    check(scope, 'tap targets ≥ 44px', r.small.length === 0, r.small.join(' | '));
    check(scope, 'body text ≥ 16px', r.tiny.length === 0, [...new Set(r.tiny)].join(' | '));
  }
  for (const s of SECTIONS) {
    const el = await page.$(s);
    if (!el) { check(scope, `section ${s} exists`, false); continue; }
    await page.evaluate((s) => { const e = document.querySelector(s); scrollTo(0, e.getBoundingClientRect().top + scrollY + (s === '.room-hero' ? 0 : -1)); }, s);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOTS, `${w}-${s.replace(/\W/g, '')}.jpg`), quality: 55 });
  }
  await ctx.close();
}

async function reducedMotion(browser, url) {
  const scope = 'reduced-motion';
  const { ctx, page, errors } = await open(browser, url, { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true, isMobile: true });
  const r = await page.evaluate(() => {
    const hidden = [...document.querySelectorAll('[data-reveal],[data-split] .wi,[data-mask]')].filter((el) => parseFloat(getComputedStyle(el).opacity) < 1).length;
    const hero = document.querySelector('.room-hero');
    return { hidden, heroH: hero.offsetHeight, vh: innerHeight, stmt: getComputedStyle(document.querySelector('.statement')).marginTop, lit: document.querySelectorAll('.hw.is-on').length, words: document.querySelectorAll('.hw').length };
  });
  check(scope, 'no errors', errors.length === 0, errors.join(' | '));
  check(scope, 'nothing hidden waiting for motion', r.hidden === 0, `${r.hidden} hidden`);
  check(scope, 'hero is one screen, no scroll-jack', r.heroH <= r.vh * 1.05, `${r.heroH}px`);
  check(scope, 'statement does not overlap hero', r.stmt === '0px', r.stmt);
  check(scope, 'quote fully lit', r.lit === r.words, `${r.lit}/${r.words}`);
  await ctx.close();
}

async function noJs(browser, url) {
  const scope = 'no-js';
  const { ctx, page } = await open(browser, url, { viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const r = await page.evaluate(() => {
    const keys = ['.statement-copy', '.approach-heading', '.work .figure-card', '.service-item', '.process-step', '.studio-head h2', '.studio-quote p', '.contact-title', '.btn-paper'];
    return keys.map((k) => { const el = document.querySelector(k); if (!el) return `${k}: missing`; const s = getComputedStyle(el); return parseFloat(s.opacity) < 1 || s.visibility === 'hidden' || s.display === 'none' ? `${k}: hidden` : null; }).filter(Boolean);
  });
  check(scope, 'all key content visible', r.length === 0, r.join(', '));
  await ctx.close();
}

async function slow3g(browser, url) {
  const scope = 'slow-3G mobile';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8, connectionType: 'cellular3g' });
  if (!WITH_3D) await page.route(/room-scene|\.glb/, (r) => r.abort());
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const lcp = await page.evaluate(() => new Promise((res) => {
    let last = 0;
    new PerformanceObserver((l) => { const e = l.getEntries(); last = e[e.length - 1].startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    setTimeout(() => res(Math.round(last)), 7000);
  }));
  const cls = await page.evaluate(() => new Promise((res) => {
    let v = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) v += e.value; })).observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => res(+v.toFixed(3)), 500);
  }));
  check(scope, 'first screen (LCP) < 6s', lcp > 0 && lcp < 6000, `${lcp}ms`);
  check(scope, 'layout shift (CLS) < 0.05', cls < 0.05, String(cls));
  await ctx.close();
}

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('dist/ missing: run npm run build'); process.exit(1); }
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, args: WITH_3D ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
  try {
    await viewport(browser, url, 390, 844, true);
    await viewport(browser, url, 768, 1024, true);
    await viewport(browser, url, 1440, 900, false);
    await viewport(browser, url, 1920, 1080, false);
    await reducedMotion(browser, url);
    await noJs(browser, url);
    await slow3g(browser, url);
  } finally {
    await browser.close(); server.close();
  }
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  [${r.scope}] ${r.name}${r.ok ? '' : `  → ${r.detail}`}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed · captures in shots/qa/`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
