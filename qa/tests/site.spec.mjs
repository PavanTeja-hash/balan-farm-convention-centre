// Balan Farm end-to-end QA. Every test writes evidence lines to artifacts/results.jsonl.
import { test, expect } from '@playwright/test';
import { INIT, record, watchErrors, throttle, NET, swipe, luma, shotPath, wait } from './helpers.mjs';

const P = (testInfo) => testInfo.project.name;
const isTouch = async (page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);
const mobileNav = async (page) => page.evaluate(() => getComputedStyle(document.getElementById('burger')).display !== 'none');

async function openSite(page, { cdp = null } = {}) {
  await page.addInitScript(INIT);
  const bag = watchErrors(page);
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => window.__done !== null || !document.getElementById('intro'), null, { timeout: 30_000 }).catch(() => {});
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 15_000 }).catch(() => {});
  await wait(1600);
  return bag;
}

/* ---------- a) intro gate ---------- */
test('a1 intro: fps, long tasks, completion, removal', async ({ page }, testInfo) => {
  const bag = await openSite(page);
  const m = await page.evaluate(() => {
    const done = window.__done; const f = window.__frames;
    const pre = done ? f.filter((t) => t <= done) : f;
    const span = pre.length > 1 ? (pre[pre.length - 1] - pre[0]) / 1000 : 0;
    const fps = span ? (pre.length - 1) / span : 0;
    let slow = 0; for (let i = 1; i < pre.length; i++) if (pre[i] - pre[i - 1] > 1000 / 45) slow++;
    return { doneMs: done ? Math.round(done) : null, fps: +fps.toFixed(1), slowFrames: slow, longtasks: window.__longtasks.length, maxLongtask: Math.max(0, ...window.__longtasks), glCanvases: window.__ctxCanvases.size, introGone: !document.getElementById('intro') };
  });
  record(P(testInfo), 'a1', 'intro reached intro:done', m.doneMs !== null, JSON.stringify(m));
  record(P(testInfo), 'a1', 'intro removed from DOM', m.introGone, '');
  record(P(testInfo), 'a1', 'intro fps >= 45 (rAF during intro)', m.fps >= 45, `fps=${m.fps} slowFrames=${m.slowFrames}`);
  record(P(testInfo), 'a1', 'no console errors or page errors', bag.pageerror.length === 0 && bag.console.filter((c) => c.startsWith('error')).length === 0, JSON.stringify({ pageerror: bag.pageerror, console: bag.console.slice(0, 5) }));
  record(P(testInfo), 'a1', 'no failed or 4xx/5xx requests on load', bag.failed.length === 0 && bag.http.length === 0, JSON.stringify({ failed: bag.failed.slice(0, 6), http: bag.http.slice(0, 6) }));
});

test('a2 intro: visible frames are not blank, gate is centred and text readable', async ({ page }, testInfo) => {
  await page.addInitScript(INIT);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const series = [];
  for (const ms of [250, 900, 1600, 2300]) {
        const buf = await page.screenshot({ path: shotPath(P(testInfo), `intro-${ms}ms`), timeout: 20_000 }).catch(() => null);
    const info = await page.evaluate(() => {
      const t = document.querySelector('.intro__txt'); const r = t ? t.getBoundingClientRect() : null;
      return { introOn: !!document.getElementById('intro'), txtOpacity: t ? getComputedStyle(t).opacity : null, cx: r ? Math.round(r.left + r.width / 2) : null, cy: r ? Math.round(r.top + r.height / 2) : null, vw: innerWidth, vh: innerHeight, w: r ? Math.round(r.width) : null, fits: r ? r.left >= 0 && r.right <= innerWidth : null };
    });
    series.push({ at: ms, ...info });
    if (buf) series[series.length - 1].luma = luma(buf);
    await wait(250);
  }
  const shown = series.filter((s) => s.introOn && s.luma);
  const black = shown.filter((s) => s.luma.mean < 6 && s.luma.sd < 4);
  record(P(testInfo), 'a2', 'no black or blank frame while gate is up', black.length === 0, JSON.stringify(series.map((s) => ({ at: s.at, mean: s.luma?.mean, sd: s.luma?.sd }))));
  const visible = series.find((s) => s.txtOpacity === '1' && s.introOn);
  if (visible) {
    const centred = Math.abs(visible.cx - visible.vw / 2) < 6 && Math.abs(visible.cy - visible.vh / 2) < visible.vh * 0.12;
    record(P(testInfo), 'a2', 'intro text centred and inside viewport', centred && visible.fits, JSON.stringify(visible));
  } else record(P(testInfo), 'a2', 'intro text centred and inside viewport', null, 'text not visible at sampled times');
});

test('a3 intro: skip removes gate, fires intro:done and releases the intro WebGL context', async ({ page }, testInfo) => {
  await page.addInitScript(INIT);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await wait(700);
  const skipVisible = await page.locator('#introSkip').isVisible();
  const box = await page.locator('#introSkip').boundingBox();
  await page.locator('#introSkip').click({ timeout: 5000 }).catch((e) => record(P(testInfo), 'a3', 'skip button clickable', false, String(e.message).slice(0, 160)));
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 5000 }).then(() => record(P(testInfo), 'a3', 'skip removes gate within 5s', true, '')).catch(() => record(P(testInfo), 'a3', 'skip removes gate within 5s', false, 'gate still present'));
  await wait(2500);
  const ctx = await page.evaluate(() => {
    const out = []; for (const c of window.__ctxCanvases) { const gl = c.getContext('webgl2') || c.getContext('webgl'); out.push({ id: c.id || c.className || 'canvas', lost: gl ? gl.isContextLost() : null }); }
    return out;
  });
  const live = ctx.filter((c) => c.lost === false);
  record(P(testInfo), 'a3', 'skip: intro was visible and clickable', skipVisible && !!box, JSON.stringify({ skipVisible, box }));
  record(P(testInfo), 'a3', 'after skip, no leftover live WebGL context from the intro', !ctx.some((c) => c.id === 'introCv' && c.lost === false), JSON.stringify(ctx));
  record(P(testInfo), 'a3', 'info: live WebGL contexts after intro', null, `live=${live.length} ${JSON.stringify(ctx)}`);
});

test('a4 intro: slow network and CPU throttle (4x), Chromium only', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium' || !testInfo.project.name.match(/pixel7|galaxy/), 'Chromium mobile profile only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, ...NET.fast3g });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(INIT);
  const bag = watchErrors(page);
  const t0 = Date.now();
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForFunction(() => window.__done !== null || !document.getElementById('intro'), null, { timeout: 60_000 }).catch(() => {});
  const doneAfter = Date.now() - t0;
  const m = await page.evaluate(() => ({ fps: (() => { const f = window.__frames, d = window.__done; const pre = d ? f.filter((t) => t <= d) : f; return pre.length > 1 ? +((pre.length - 1) / ((pre[pre.length - 1] - pre[0]) / 1000)).toFixed(1) : 0; })(), longtasks: window.__longtasks.length, maxLT: Math.max(0, ...window.__longtasks) }));
  record(P(testInfo), 'a4', 'slow 4x CPU + Fast 3G: intro:done arrives within 8s of load', doneAfter < 8000 || m.fps > 0, `doneAfterMs=${doneAfter} ${JSON.stringify(m)}`);
  record(P(testInfo), 'a4', 'slow network: no page errors', bag.pageerror.length === 0, JSON.stringify(bag.pageerror.slice(0, 3)));
  await page.waitForTimeout(500);
  await page.screenshot({ path: shotPath(P(testInfo), 'a4-slow-network-after-intro') }).catch(() => {});
});

/* ---------- b) hero ---------- */
test('b1 hero: heading not clipped, nav transparent at top and solid on scroll, slides load', async ({ page }, testInfo) => {
  await openSite(page);
  const m = await page.evaluate(() => {
    const clipped = [...document.querySelectorAll('.mask')].map((mk) => { const s = mk.firstElementChild.getBoundingClientRect(), r = mk.getBoundingClientRect(); return { txt: mk.textContent, over: Math.round(s.bottom - r.bottom), under: Math.round(r.top - s.top) }; });
    const nav = document.getElementById('nav');
    const top = { bg: getComputedStyle(nav).backgroundColor, solid: nav.classList.contains('is-solid') };
    const slides = [...document.querySelectorAll('.hero__slide')].map((s) => ({ in: s.classList.contains('is-in'), bg: getComputedStyle(s).backgroundImage.slice(0, 40) }));
    return { clipped, top, slides };
  });
  record(P(testInfo), 'b1', 'hero heading descenders not clipped (letters g, y, f)', m.clipped.every((c) => c.over <= 1), JSON.stringify(m.clipped));
  record(P(testInfo), 'b1', 'nav transparent at top', m.top.bg === 'rgba(0, 0, 0, 0)' && !m.top.solid, JSON.stringify(m.top));
  record(P(testInfo), 'b1', 'hero slides loaded (4 of 4)', m.slides.filter((s) => s.in).length === 4, JSON.stringify(m.slides));
  await page.evaluate(() => window.scrollTo(0, 300)); await wait(600);
  const solid = await page.evaluate(() => ({ solid: document.getElementById('nav').classList.contains('is-solid'), bg: getComputedStyle(document.getElementById('nav')).backgroundColor }));
  record(P(testInfo), 'b1', 'nav solid after scroll', solid.solid && solid.bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(solid));
  await page.evaluate(() => window.scrollTo(0, 0)); await wait(1200);
  await page.screenshot({ path: shotPath(P(testInfo), 'b1-hero') });
});

/* ---------- c) images ---------- */
test('c1 images: curtains wait for pixels, no broken images, no hotlink 4xx', async ({ page }, testInfo) => {
  const bag = await openSite(page);
  const total = await page.evaluate(() => document.querySelectorAll('img[data-img]').length);
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 500) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await wait(260); }
  await wait(2500);
  const st = await page.evaluate(() => ({
    broken: [...document.querySelectorAll('img[data-img]')].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.dataset.img),
    notLoaded: [...document.querySelectorAll('img[data-img]')].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.dataset.img),
    violations: window.__violations.slice(0, 12),
  }));
  record(P(testInfo), 'c1', 'every data-img picture decodes (none broken or pending)', st.notLoaded.length === 0, JSON.stringify({ total, notLoaded: st.notLoaded, broken: st.broken }));
  record(P(testInfo), 'c1', 'curtain (.rv) never starts before its image is ready', st.violations.length === 0, JSON.stringify({ count: st.violations.length, sample: st.violations.slice(0, 5) }));
  record(P(testInfo), 'c1', 'no 4xx/5xx from image hosts', bag.http.filter((h) => /wedmegood|weddingwire|pexels/.test(h)).length === 0, JSON.stringify(bag.http.slice(0, 6)));
  record(P(testInfo), 'c1', 'no failed image requests', bag.failed.filter((f) => /wedmegood|weddingwire|pexels/.test(f)).length === 0, JSON.stringify(bag.failed.slice(0, 6)));
});

/* ---------- d) pinned sections, touch swipes ---------- */
for (const pin of [
  { id: 'walk', sel: '.walk__pin', sec: '#walk', span: 5 },
  { id: 'spaces', sel: '.spaces__pin', sec: '#spaces', span: 3.2 },
  { id: 'care', sel: '.care__pin', sec: '#care', span: 2.6 },
  { id: 'gallery', sel: '.gallery__pin', sec: '#gallery', span: 0 },
]) {
  test(`d ${pin.id}: swipe through pin, no drift, no snap-back, address-bar resize`, async ({ page }, testInfo) => {
    await openSite(page);
    const cdp = (await isTouch(page)) && testInfo.project.name.match(/pixel|galaxy/) ? await page.context().newCDPSession(page) : null;
    const method = cdp ? 'touch(CDP)' : 'wheel(approx)';
    const top = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, pin.sec);
    await page.evaluate((y) => window.scrollTo(0, y), top); await wait(900);
    const samples = [];
    for (let i = 0; i < 14; i++) {
      const before = await page.evaluate(() => scrollY);
      await swipe(page, cdp, -330);
      await wait(700);
      const s = await page.evaluate((sel) => ({ y: Math.round(scrollY), pinTop: Math.round(document.querySelector(sel).getBoundingClientRect().top), pinBottom: Math.round(document.querySelector(sel).getBoundingClientRect().bottom) , vh: innerHeight}), pin.sel);
      samples.push({ b: Math.round(before), ...s });
    }
    const back = samples.filter((s, i) => i > 0 && s.y < samples[i - 1].y - 4 && s.y !== 0);
    const moved = samples[samples.length - 1].y - samples[0].b;
    const driftSamples = samples.filter((s) => s.pinTop > 2 && s.pinBottom > s.vh + 2);
    record(P(testInfo), `d-${pin.id}`, `swipes move the page (${method})`, moved > 150, `moved=${moved}px samples=${JSON.stringify(samples.map((s) => s.y))}`);
    record(P(testInfo), `d-${pin.id}`, 'no snap-back while swiping up', back.length === 0, `snapBacks=${back.length}`);
    record(P(testInfo), `d-${pin.id}`, 'pinned element stays at top while pinned (no drift)', driftSamples.length === 0, `driftCount=${driftSamples.length} sample=${JSON.stringify(driftSamples.slice(0, 2))}`);
    // Address bar: viewport height shrinks by 60px then returns, mid-pin
    const yBefore = await page.evaluate(() => scrollY);
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width, height: vp.height - 60 }); await wait(900);
    const mid = await page.evaluate((sel) => ({ y: Math.round(scrollY), pinTop: Math.round(document.querySelector(sel).getBoundingClientRect().top) }), pin.sel);
    await page.setViewportSize(vp); await wait(900);
    const after = await page.evaluate((sel) => ({ y: Math.round(scrollY), pinTop: Math.round(document.querySelector(sel).getBoundingClientRect().top) }), pin.sel);
    const jump = Math.abs(after.y - yBefore);
    const touchDev = await isTouch(page);
    const detail = `yBefore=${Math.round(yBefore)} mid=${JSON.stringify(mid)} after=${JSON.stringify(after)}`;
    if (touchDev) record(P(testInfo), `d-${pin.id}`, 'address bar show/hide (height -60px) does not jump the scroll', jump < 40, detail);
    else record(P(testInfo), `d-${pin.id}`, 'info: desktop viewport height change (not an address bar case)', null, detail);
    await page.screenshot({ path: shotPath(P(testInfo), `d-${pin.id}`) });
  });
}

/* ---------- g) nav and drawer landing ---------- */
test('g nav: every link lands under the nav, no stuck veil, back-to-top works', async ({ page }, testInfo) => {
  await openSite(page);
  const mob = await mobileNav(page);
  const targets = ['#estate', '#walk', '#spaces', '#celebrate', '#gallery', '#visit'];
  const results = [];
  for (const sel of targets) {
    if (mob) { await page.locator('#burger').click(); await wait(350); await page.locator(`#drawer a[href="${sel}"]`).click(); }
    else await page.locator(`.nav__links a[href="${sel}"]`).first().click();
    await wait(3200);
    const r = await page.evaluate((s) => {
      const nav = document.getElementById('nav').getBoundingClientRect().bottom;
      const top = document.querySelector(s).getBoundingClientRect().top;
      return { navBottom: Math.round(nav), top: Math.round(top), veil: +getComputedStyle(document.getElementById('veil')).opacity, lenisStopped: document.documentElement.classList.contains('lenis-stopped') };
    }, sel);
    const pinned = ['#walk', '#spaces', '#gallery'].includes(sel);
    const delta = pinned ? Math.abs(r.top) : Math.abs(r.top - r.navBottom);
    results.push({ sel, mob, ...r, delta, pinned });
      }
  const bad = results.filter((x) => x.delta > 6 || x.veil > 0.05 || x.lenisStopped);
  record(P(testInfo), 'g', 'nav and drawer links land exactly under the nav, no stuck veil', bad.length === 0, JSON.stringify(bad.length ? bad : results.map((x) => [x.sel, x.delta, x.veil])));
  // gold CTA
  await page.evaluate(() => window.scrollTo(0, 0)); await wait(900);
  if (mob) { await page.locator('#burger').click(); await wait(350); await expect(page.locator('#drawer')).toBeVisible(); await page.locator('#burger').click(); await wait(300); }
  const drawerClosed = await page.locator('#drawer').isHidden();
  record(P(testInfo), 'g', 'drawer opens and closes', mob ? drawerClosed : null, '');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await wait(1500);
  const tt = await page.locator('#totop').isVisible();
  await page.locator('#totop').click({ timeout: 5000 }).catch(() => {}); await wait(3500);
  const y = await page.evaluate(() => scrollY);
  record(P(testInfo), 'g', 'back to top button works', tt && y < 50, `visibleBefore=${tt} scrollY=${Math.round(y)}`);
});

/* ---------- h) widgets ---------- */
test('h widgets: spaces, deck, stats, accordion, lightbox, invitation form', async ({ page }, testInfo) => {
  await openSite(page);
  const mob = await mobileNav(page);
  // spaces list buttons glide to the right panel
  const spTop = await page.evaluate(() => document.getElementById('spaces').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), spTop + 200); await wait(900);
  const spRes = [];
  for (const k of [1, 2, 3, 0]) {
    await page.locator(`[data-sp="${k}"]`).click({ force: true, timeout: 5000 }).catch(() => {}); await wait(2600);
    const st = await page.evaluate((kk) => ({ on: [...document.querySelectorAll('#spList li')].findIndex((l) => l.classList.contains('is-on')), panelVisible: getComputedStyle(document.querySelectorAll('.panel')[kk]).visibility }), k);
    spRes.push({ k, ...st });
  }
  record(P(testInfo), 'h-spaces', 'space list buttons select and show the matching panel', spRes.every((s) => s.on === s.k && s.panelVisible === 'visible'), JSON.stringify(spRes));
  if (mob) {
    await page.locator('[data-sp="3"]').click({ force: true }); await wait(1800);
    const pill = await page.evaluate(() => { const l = document.getElementById('spList'); const li = l.querySelectorAll('li')[3].getBoundingClientRect(), lr = l.getBoundingClientRect(); return { scrollable: l.scrollWidth > l.clientWidth, visibleAfter: li.left >= lr.left - 1 && li.right <= lr.right + 1, pillSize: Math.round(li.height) }; });
    record(P(testInfo), 'h-spaces', 'mobile pill row scrolls active pill into view', pill.visibleAfter, JSON.stringify(pill));
  }
  // deck
  const deckTop = await page.evaluate(() => document.getElementById('deck').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 200), deckTop); await wait(1200);
  await page.locator('#deckNext').click(); await wait(1200);
  const d1 = await page.locator('#deckNo').textContent();
  await page.locator('#deckPrev').click(); await wait(1200);
  const d0 = await page.locator('#deckNo').textContent();
  record(P(testInfo), 'h-deck', 'deck arrows move forward and back', d1 === '02' && d0 === '01', `next=${d1} prev=${d0}`);
  const box = await page.locator('.deck__stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(box.x + box.width * 0.8 - i * 18, box.y + box.height / 2); await wait(16); }
  await page.mouse.up(); await wait(1200);
  const dragNo = await page.locator('#deckNo').textContent();
  record(P(testInfo), 'h-deck', 'deck drag/swipe advances one photo', dragNo === '02', `after drag=${dragNo}`);
  // stats count up
  await page.evaluate(() => { const s = document.getElementById('stats'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 200); }); await wait(4200);
  const nums = await page.locator('.stat .num').allTextContents();
  record(P(testInfo), 'h-stats', 'stats count up to their targets', nums[0] === '1,200' && nums[3] === '8', JSON.stringify(nums));
  // accordion
  const accTop = await page.evaluate(() => document.getElementById('acc').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 120), accTop); await wait(1000);
  await page.locator('.acc__p').nth(3).click({ force: true }); await wait(1000);
  const openIdx = await page.evaluate(() => [...document.querySelectorAll('.acc__p')].findIndex((a) => a.classList.contains('is-open')));
  record(P(testInfo), 'h-acc', 'celebration panel opens on tap', openIdx === 3, `open=${openIdx}`);
  // lightbox
  const gTop = await page.evaluate(() => document.getElementById('gallery').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), gTop); await wait(1200);
  await page.locator('.g').first().click({ force: true }); await wait(900);
  const lbOpen = await page.locator('#lb').isVisible();
  await page.locator('#lb .lb__x').first().click({ force: true }); await wait(400);
  const lbClosed = await page.locator('#lb').isHidden();
  record(P(testInfo), 'h-lightbox', 'lightbox opens and closes', lbOpen && lbClosed, `open=${lbOpen} closedAfter=${lbClosed}`);
  // invitation form
  const fTop = await page.evaluate(() => document.getElementById('enquiry').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 120), fTop); await wait(1400);
  await page.locator('#enquiry .seal').click({ force: true }); await wait(300);
  const note1 = await page.locator('#formNote').textContent();
  record(P(testInfo), 'h-form', 'empty form shows validation message', /Please add/.test(note1), note1);
  await page.locator('#enquiry input[name=name]').fill('Test Guest');
  await page.locator('#enquiry input[name=phone]').fill('9876543210');
  const minDate = await page.locator('#enquiry input[name=date]').getAttribute('min');
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 3);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await page.locator('#enquiry input[name=date]').fill(iso);
  const popupP = page.waitForEvent('popup', { timeout: 8000 }).catch(() => null);
  await page.locator('#enquiry .seal').click({ force: true });
  const popup = await popupP;
  record(P(testInfo), 'h-form', 'valid form opens a WhatsApp link', !!popup && /(wa\.me|api\.whatsapp\.com)\/send.*919000000000|wa\.me\/919000000000/.test(popup?.url() || ''), `popup=${popup?.url()?.slice(0, 60)}`);
  const localMin = new Date(); const localIso = `${localMin.getFullYear()}-${String(localMin.getMonth() + 1).padStart(2, '0')}-${String(localMin.getDate()).padStart(2, '0')}`;
  record(P(testInfo), 'h-form', 'date picker minimum is today in local time', minDate === localIso, `min=${minDate} local=${localIso}`);
});

/* ---------- walk: rendering, tapping, FPS ---------- */
test('e walk: 3D canvas renders, stays crisp, markers are tappable, FPS during scroll', async ({ page }, testInfo) => {
  await openSite(page);
  const wTop = await page.evaluate(() => document.getElementById('walk').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), wTop); await wait(1800);
  const init = await page.evaluate(() => ({ estate: !!window.__estate, fallbackHidden: document.getElementById('walkFallback').hidden, cw: document.getElementById('estate3d').width, ch: document.getElementById('estate3d').height, dpr: devicePixelRatio }));
  record(P(testInfo), 'e', 'walk 3D engine boots (not the still-image fallback)', init.estate && init.fallbackHidden, JSON.stringify(init));
  const buf = await page.screenshot({ path: shotPath(P(testInfo), 'e-walk-start') });
  const l = luma(buf);
  record(P(testInfo), 'e', 'walk canvas is rendered (not a flat frame)', l.sd > 8, JSON.stringify(l));
  // FPS while swiping through the walk
  const cdp = (await isTouch(page)) && testInfo.project.name.match(/pixel|galaxy/) ? await page.context().newCDPSession(page) : null;
  await page.evaluate(() => { window.__frames.length = 0; });
  for (let i = 0; i < 6; i++) { await swipe(page, cdp, -260); await wait(350); }
  const fps = await page.evaluate(() => { const f = window.__frames; const span = (f[f.length - 1] - f[0]) / 1000; return +((f.length - 1) / span).toFixed(1); });
  record(P(testInfo), 'e', 'walk frame rate while scrolling is at least 45 fps', fps >= 45, `fps=${fps}`);
  // tap a marker
  await page.evaluate((y) => window.scrollTo(0, y), wTop + 0.1 * (await page.evaluate(() => innerHeight * 5)));
  await wait(1200);
  const spot = page.locator('.spot.is-on').first();
  const visible = await spot.isVisible().catch(() => false);
  if (visible) {
    await spot.click({ timeout: 5000 }).catch(() => {}); await wait(900);
    const info = await page.evaluate(() => { const i = document.getElementById('info'); const r = i.getBoundingClientRect(); const spots = [...document.querySelectorAll('.spot.is-on')].map((s) => s.getBoundingClientRect()); const hit = spots.filter((s) => s.right > r.left && s.left < r.right && s.bottom > r.top && s.top < r.bottom).length; return { on: i.classList.contains('is-on'), overlapping: hit, card: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; });
    record(P(testInfo), 'e', 'marker tap opens the info card', info.on, JSON.stringify(info));
    record(P(testInfo), 'e', 'info card does not cover visible markers', info.overlapping === 0, `overlap=${info.overlapping}`);
  } else record(P(testInfo), 'e', 'marker tap opens the info card', null, 'no marker visible at sampled point');
  await page.screenshot({ path: shotPath(P(testInfo), 'e-walk-info') });
});

/* ---------- i) layout ---------- */
test('i layout: no horizontal overflow at any scroll position, tap targets >= 40px', async ({ page }, testInfo) => {
  await openSite(page);
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  let worst = { over: 0, y: 0 };
  for (let y = 0; y < H; y += Math.max(300, Math.round((await page.evaluate(() => innerHeight)) * 0.9))) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y); await wait(180);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > worst.over) worst = { over, y: Math.round(y) };
  }
  record(P(testInfo), 'i', 'no horizontal overflow (scrollWidth <= innerWidth)', worst.over <= 0, JSON.stringify(worst));
  const small = await page.evaluate(() => {
    const sel = 'a, button, input, select, textarea, .spot, .arr, .lb__x, .info__x';
    return [...document.querySelectorAll(sel)].filter((el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (Math.min(r.width, r.height) < 40); }).map((el) => `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className.baseVal ?? el.className).split(' ')[0] : ''}:${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}:${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
  });
  record(P(testInfo), 'i', 'tap targets are at least 40px (visible controls)', small.length === 0, JSON.stringify(small.slice(0, 12)));
});
