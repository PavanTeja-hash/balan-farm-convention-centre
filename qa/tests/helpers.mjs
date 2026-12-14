// Shared helpers for the Balan Farm QA suite. Nothing here ships to ./public.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

export const QA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ART = path.join(QA_DIR, 'artifacts');
export const RESULTS = path.join(ART, 'results.jsonl');
fs.mkdirSync(ART, { recursive: true });

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Recorded into the page before any site script runs. */
export const INIT = `
(() => {
  window.__frames = []; window.__longtasks = []; window.__violations = []; window.__ctxCanvases = new Set();
  window.__done = null; window.__errs = [];
  const rafLoop = (t) => { window.__frames.push(t); requestAnimationFrame(rafLoop); };
  requestAnimationFrame(rafLoop);
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__longtasks.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  const oc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    if (/webgl/.test(type)) window.__ctxCanvases.add(this);
    return oc.call(this, type, ...a);
  };
  window.addEventListener('intro:done', () => { window.__done = performance.now(); });
  // Curtain (.rv) must not start before its picture has decoded.
  new MutationObserver((ms) => {
    for (const m of ms) {
      const el = m.target;
      if (el.nodeType === 1 && el.classList.contains('is-shown')) {
        const img = el.querySelector('img');
        if (img && !(img.complete && img.naturalWidth > 0)) window.__violations.push({ alt: (img.alt || img.dataset.img || '').slice(0, 50), t: Math.round(performance.now()) });
      }
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
})();
`;

/* Append one result line. pass: true | false | null (null = informational). */
export function record(project, test, check, pass, detail) {
  const line = JSON.stringify({ project, test, check, pass, detail, at: new Date().toISOString() });
  fs.appendFileSync(RESULTS, line + '\n');
}

/* Attach console errors, page errors and failed network responses to a page. */
export function watchErrors(page) {
  const bag = { console: [], pageerror: [], failed: [], http: [] };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bag.console.push(`${m.type()}: ${m.text()}`.slice(0, 220)); });
  page.on('pageerror', (e) => bag.pageerror.push(String(e.message).slice(0, 220)));
  page.on('requestfailed', (r) => bag.failed.push(`${r.url().split('?')[0].slice(0, 120)} ${r.failure()?.errorText || ''}`));
  page.on('response', (r) => { if (r.status() >= 400) bag.http.push(`${r.status()} ${r.url().split('?')[0].slice(0, 120)}`); });
  return bag;
}

/* Chromium-only CDP throttling. Returns false on WebKit (cannot be throttled through CDP). */
export async function throttle(page, { cpu = 1, net = null } = {}) {
  const cdp = await page.context().newCDPSession(page).catch(() => null);
  if (!cdp) return null;
  try {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    if (net) await cdp.send('Network.enable').then(() => cdp.send('Network.emulateNetworkConditions', { offline: false, ...net }));
  } catch (e) { return null; }
  return cdp;
}
export const NET = {
  fast3g: { latency: 563, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  slow4g: { latency: 400, downloadThroughput: (4 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 },
};

/* Real touch swipe on Chromium: raw touch events through CDP (the scroll-gesture helper does not move the page here).
   dy < 0 moves the finger up, which scrolls the page down. WebKit falls back to a wheel approximation. */
export async function swipe(page, cdp, dy, x) {
  const vh = await page.evaluate(() => innerHeight);
  const xx = Math.round(x ?? (await page.evaluate(() => innerWidth / 2)));
  const y0 = dy < 0 ? Math.round(vh * 0.75) : Math.round(vh * 0.25), steps = 12;
  if (cdp) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: xx, y: y0 }] });
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: xx, y: y0 + (dy * i) / steps }] });
      await new Promise((r) => setTimeout(r, 16));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return 'touch';
  }
  await page.mouse.wheel(0, -dy);
  return 'wheel';
}

/* Mean and spread of luminance from a PNG buffer; used to detect black/blank frames. */
export function luma(buf, box) {
  const png = PNG.sync.read(buf);
  const x0 = box ? Math.max(0, box.x) : 0, y0 = box ? Math.max(0, box.y) : 0;
  const x1 = box ? Math.min(png.width, box.x + box.w) : png.width, y1 = box ? Math.min(png.height, box.y + box.h) : png.height;
  let n = 0, s = 0, s2 = 0;
  for (let y = y0; y < y1; y += 6) for (let x = x0; x < x1; x += 6) {
    const i = (y * png.width + x) * 4; const l = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
    n++; s += l; s2 += l * l;
  }
  const mean = s / n; return { mean: +mean.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - mean * mean)).toFixed(1) };
}

export function shotPath(project, name) {
  const dir = path.join(ART, 'shots', project); fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name + '.png');
}
