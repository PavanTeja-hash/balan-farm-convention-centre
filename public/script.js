(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGsap = !!window.gsap;
  if (hasGsap && window.ScrollTrigger) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
  const IMG = window.IMG || {};

  /* ---------- photographs ---------- */
  function loadImg(el) {
    const url = IMG[el.dataset.img];
    if (!url) return;
    el.referrerPolicy = "no-referrer";
    el.decoding = "async";
    el.addEventListener("load", () => el.classList.add("is-in"), { once: true });
    el.addEventListener("error", () => { el.classList.add("is-in"); el.style.visibility = "hidden"; }, { once: true });
    el.src = url;
  }
  // Venue photos load as they approach the screen (not all at once, not after a fixed delay).
  const lazyImgs = $$("img[data-img]");
  const loadOne = (el) => { if (el.dataset.loading) return; el.dataset.loading = "1"; loadImg(el); };
  const near = "IntersectionObserver" in window
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { loadOne(e.target); near.unobserve(e.target); } }), { rootMargin: "120% 120%" })
    : null;
  let restLoaded = false;
  const loadRest = () => {
    if (restLoaded) return; restLoaded = true;
    lazyImgs.forEach((el) => (near ? near.observe(el) : loadOne(el)));
    setTimeout(() => lazyImgs.forEach(loadOne), 5000); // safety net for anything the observer missed
  };
  // HD hero photographs; the first slide loads at once, the rest after the opening.
  const heroFallback = ["wm-dining-gold", "wm-night-lights", "ww-tree-lights", "wm-arch"];
  const heroEls = $$("[data-hd]");
  const loadHero = (el, i) => {
    const set = (u) => { el.style.backgroundImage = `url("${u}")`; el.classList.add("is-in"); };
    const im = new Image(); im.referrerPolicy = "no-referrer";
    im.onload = () => set(im.src);
    im.onerror = () => { const f = IMG[heroFallback[i]]; if (f) set(f); };
    im.src = IMG[el.dataset.hd];
  };
  let heroRest = false;
  const loadHeroRest = () => { if (heroRest) return; heroRest = true; heroEls.forEach((el, i) => i && loadHero(el, i)); };
  if (heroEls[0]) loadHero(heroEls[0], 0);

  /* ---------- image reveal: curtain + shine, and pointer tilt ---------- */
  $$(".m").forEach((f) => { f.classList.add("rv"); const s = document.createElement("i"); s.className = "shine"; f.appendChild(s); });
  function tilt(el, amt = 7) {
    if (!finePointer || reduce || !window.gsap) return;
    gsap.set(el, { transformPerspective: 1000 });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(el, { rotationY: x * amt, rotationX: -y * amt, duration: 0.6, ease: "power2.out", overwrite: "auto" });
    });
    el.addEventListener("pointerleave", () => gsap.to(el, { rotationY: 0, rotationX: 0, duration: 0.8, ease: "power3.out", overwrite: "auto" }));
  }
  $$(".m").forEach((m) => tilt(m, 6));

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true, touchMultiplier: 1.4 });
    if (hasGsap) { lenis.on("scroll", ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  const navH = () => (innerWidth <= 600 ? 68 : 70); // matches the solid nav height at each width
  // Pinned scenes move while pinned, so their live rect is wrong once the pin engages; ask ScrollTrigger for the pin start instead.
  const yOf = (sel) => {
    if (sel === "#top") return 0;
    const el = $(sel); if (!el) return null;
    const pinned = hasGsap && window.ScrollTrigger && ScrollTrigger.getAll().find((st) => st.pin && st.trigger === el);
    if (pinned) return pinned.start;
    return el.getBoundingClientRect().top + window.scrollY - (["#walk", "#spaces", "#care", "#gallery"].includes(sel) ? 0 : navH());
  };

  // Travel: nearby targets glide; far ones dissolve through a soft royal fade so the pinned
  // scenes in between never flash past, then the page eases the last stretch into place.
  const veil = $("#veil");
  let travelling = false;
  function goTo(sel) {
    const y = yOf(sel); if (y === null || travelling) return;
    const dist = Math.abs(y - window.scrollY);
    if (!lenis) { window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" }); return; }
    if (dist < window.innerHeight * 1.2 || !hasGsap) {
      lenis.scrollTo(y, { duration: Math.min(1.6, 0.8 + dist / 3000), easing: (t) => 1 - Math.pow(1 - t, 4), force: true });
      return;
    }
    travelling = true;
    const dir = y > window.scrollY ? 1 : -1;
    gsap.timeline({ onComplete: () => { travelling = false; } })
      .to(veil, { opacity: 1, duration: 0.38, ease: "sine.inOut" })
      .add(() => { lenis.scrollTo(y - dir * Math.min(220, window.innerHeight * 0.25), { immediate: true, force: true }); ScrollTrigger.update(); })
      .add(() => lenis.scrollTo(y, { duration: 1.0, easing: (t) => 1 - Math.pow(1 - t, 3), force: true }), "+=0.04")
      .to(veil, { opacity: 0, duration: 0.7, ease: "sine.out" }, "<");
  }
  $$("[data-go]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    closeDrawer();
    if (a.dataset.occ) { const s = $("#occasion"); if (s) s.value = a.dataset.occ; }
    goTo(a.dataset.go);
  }));

  /* ---------- nav ---------- */
  const nav = $("#nav"), totop = $("#totop");
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle("is-solid", y > 40);
    totop.classList.toggle("is-on", y > window.innerHeight * 0.9);
    const vis = $("#visit"), mb = $("#mbar"); if (mb) { const vr = vis.getBoundingClientRect(); mb.classList.toggle("is-on", y > window.innerHeight * 0.9 && vr.top > window.innerHeight * 0.6); }
  }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  totop.addEventListener("click", () => goTo("#top"));
  const links = $$(".nav__links a");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    links.map((a) => $(a.getAttribute("href"))).filter(Boolean).forEach((s) => io.observe(s));
  }

  /* ---------- drawer ---------- */
  const burger = $("#burger"), drawer = $("#drawer");
  function closeDrawer() { if (drawer.hidden) return; drawer.hidden = true; burger.setAttribute("aria-expanded", "false"); lenis && lenis.start(); }
  burger.addEventListener("click", () => {
    const open = drawer.hidden; drawer.hidden = !open; burger.setAttribute("aria-expanded", String(open));
    if (open) { lenis && lenis.stop(); hasGsap && gsap.from(drawer.children, { y: 30, opacity: 0, duration: 0.6, stagger: 0.05, ease: "power3.out", clearProps: "all" }); }
    else lenis && lenis.start();
  });

  /* ---------- opening gateway ---------- */
  let started = false;
  function startPage() {
    if (started) return; started = true;
    document.body.classList.remove("is-loading");
    const intro = $("#intro"); intro.classList.add("is-out");
    setTimeout(() => intro.remove(), 1000);
    lenis && lenis.start();
    heroIntro();
    loadHeroRest();
    setTimeout(loadRest, 300);
    setTimeout(() => hasGsap && ScrollTrigger.refresh(), 1100); // page height is final once the gate is gone
  }
  window.addEventListener("intro:done", startPage);
  $("#introSkip").addEventListener("click", () => { window.dispatchEvent(new Event("intro:skip")); startPage(); });
  lenis && lenis.stop();
  setTimeout(startPage, 7000); // safety net

  /* ---------- hero slideshow ---------- */
  const slides = $$(".hero__slide");
  let cur = 0;
  function show(i) {
    // the outgoing slide keeps its zoom while it fades, so it does not snap
    const prev = slides[cur]; prev.classList.remove("is-on"); prev.classList.add("is-out");
    setTimeout(() => prev.classList.remove("is-out"), 1700);
    cur = (i + slides.length) % slides.length;
    const s = slides[cur]; s.classList.remove("is-out"); void s.offsetWidth; s.classList.add("is-on");
  }

  function heroIntro() {
    if (!hasGsap) return;
    if (!reduce) setInterval(() => { if (!document.hidden) show(cur + 1); }, 6000);
    const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
    tl.from(".hero__h .mask>span", { yPercent: 115, duration: 1.3, stagger: 0.12 }, 0.1)
      .from(".hero .eyebrow", { opacity: 0, y: 16, duration: 0.9 }, 0.25)
      .from(".hero__p", { opacity: 0, y: 24, duration: 1 }, 0.5)
      .from(".hero__cta>*", { opacity: 0, y: 20, duration: 0.9, stagger: 0.1 }, 0.65)
      .from(".nav>*", { opacity: 0, y: -14, duration: 0.8, stagger: 0.06 }, 0.2);
    tl.eventCallback("onComplete", () => gsap.set(".nav>*,.hero__cta>*,.hero__p,.hero .eyebrow,.hero__h .mask>span", { clearProps: "transform,opacity" }));
  }

  if (!hasGsap) { loadRest(); $$(".reveal, .reels, .day__t").forEach((e) => { e.style.opacity = 1; e.style.transform = "none"; }); return; }

  /* ---------- split headings ---------- */
  function split(el) {
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "w";
          const i = document.createElement("span"); i.textContent = part; w.appendChild(i); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el); return $$(".w>span", el);
  }
  gsap.to(".hero__in", { yPercent: -16, opacity: 0.25, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  $$(".split").forEach((h) => gsap.from(split(h), { yPercent: 115, duration: 1.1, ease: "power4.out", stagger: 0.04, scrollTrigger: { trigger: h, start: "top 88%", once: true } }));
  $$(".eyebrow .line").forEach((l) => gsap.from(l, { scaleX: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: l, start: "top 92%", once: true } }));
  $$(".reveal").forEach((el) => gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } }));

  /* ---------- estate: 3D photo deck ---------- */
  const deck = $("#deck"), cards = $$(".deck__card"), capEl = $("#deckCap"), capNo = $("#deckNo");
  let di = 0;
  function layDeck(animate = true) {
    const n = cards.length;
    cards.forEach((c, k) => {
      const o = (k - di + n) % n; // 0 = front
      const z = n - o;
      const props = o === 0
        ? { x: 0, y: 0, z: 0, rotationZ: 0, rotationY: 0, scale: 1, opacity: 1 }
        : { x: o * 26, y: -o * 16, z: -o * 70, rotationZ: o * 2.2, rotationY: -6, scale: 1 - o * 0.03, opacity: o > 3 ? 0 : 1 - o * 0.12 };
      c.style.zIndex = z;
      animate ? gsap.to(c, { ...props, duration: 0.9, ease: "power3.out" }) : gsap.set(c, props);
      const im = $("img", c); if (o === 0) gsap.fromTo(im, { scale: 1.14 }, { scale: 1, duration: 1.4, ease: "power3.out" });
    });
    capNo.textContent = String(di + 1).padStart(2, "0");
    gsap.fromTo(capEl, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: "power3.out", onStart: () => (capEl.textContent = cards[di].dataset.cap) });
  }
  function deckGo(d) {
    const front = cards[di];
    if (d > 0) gsap.fromTo(front, { x: 0 }, { x: -window.innerWidth * 0.12, rotationZ: -10, rotationY: 25, opacity: 0, duration: 0.45, ease: "power2.in", onComplete: () => layDeck() });
    di = (di + d + cards.length) % cards.length;
    if (d < 0) layDeck();
  }
  layDeck(false);
  $("#deckNext").addEventListener("click", () => deckGo(1));
  $("#deckPrev").addEventListener("click", () => deckGo(-1));
  let deckInView = false;
  new IntersectionObserver((es) => (deckInView = es[0].isIntersecting), { threshold: 0.4 }).observe(deck);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeDrawer(); closeLb(); }
    if (!deckInView || /input|select|textarea/i.test(document.activeElement.tagName)) return;
    if (e.key === "ArrowRight") deckGo(1); else if (e.key === "ArrowLeft") deckGo(-1);
  });
  (() => { // drag / swipe
    const st = $(".deck__stage"); let sx = 0, dx = 0, down = false;
    st.addEventListener("pointerdown", (e) => { down = true; sx = e.clientX; dx = 0; st.setPointerCapture(e.pointerId); });
    st.addEventListener("pointermove", (e) => { if (!down) return; dx = e.clientX - sx; gsap.set(cards[di], { x: dx * 0.6, rotationZ: dx * 0.02 }); });
    const up = () => { if (!down) return; down = false; if (Math.abs(dx) > 60) deckGo(dx < 0 ? 1 : -1); else layDeck(); };
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
  })();
  tilt($(".deck__stage"), 5);

  /* ---------- stats load from zero ---------- */
  ScrollTrigger.create({ trigger: "#stats", start: "top 82%", once: true, onEnter: () => {
    $$(".stat").forEach((s, i) => {
      const n = $(".num", s), to = +n.dataset.to, o = { v: 0 };
      gsap.to(o, { v: to, duration: 2.4, delay: i * 0.18, ease: "power2.out", onUpdate: () => (n.textContent = Math.round(o.v).toLocaleString("en-IN")) });
      gsap.to($(".stat__bar", s), { scaleX: 1, duration: 2.4, delay: i * 0.18, ease: "power2.out" });
    });
  } });

  /* ---------- 3D walk through ---------- */
  const CARDS = [
    { n: "01 · Arrival", h: "Under the <em>flower arch.</em>", p: "Guests arrive through a dressed entrance onto garden paths, with parking for 120 cars and 100 two-wheelers on the estate.", img: "wm-arch" },
    { n: "02 · The twin halls", h: "Two open halls, <em>one celebration.</em>", p: "Tiled roofs on pillars, open on every side to the breeze. Seat 1,000 in one, or dine in one and celebrate in the other.", img: "wm-hall-drapes" },
    { n: "03 · Centre stage", h: "A stage set <em>on the water.</em>", p: "The stage sits between the halls, landscaped with water and fountains, so the view is clear from every seat.", img: "wm-fountain" },
    { n: "04 · The lawn at dusk", h: "When the lights <em>come on.</em>", p: "As evening falls, strings of light wake up in the trees and over the halls. This is the hour everyone remembers.", img: "wm-night-lights" },
    { n: "05 · The cottage", h: "Stay close to <em>the celebration.</em>", p: "An 8-room cottage on the estate sleeps up to 50 guests, with dressing rooms for the bride and the groom.", img: "wm-frames" }
  ];
  const spots = $$(".spot"), info = $("#info"), infoImg = $("#infoImg");
  infoImg.referrerPolicy = "no-referrer";
  let openI = -1, hideT = 0;
  function openInfo(i) {
    clearTimeout(hideT);
    if (openI === i && info.classList.contains("is-on")) return;
    openI = i; const c = CARDS[i];
    $("#infoN").textContent = c.n; $("#infoH").innerHTML = c.h; $("#infoP").textContent = c.p;
    infoImg.src = IMG[c.img]; infoImg.alt = c.n;
    info.classList.remove("is-on"); void info.offsetWidth; info.classList.add("is-on");
  }
  function closeInfo(delay = 0) { clearTimeout(hideT); hideT = setTimeout(() => { info.classList.remove("is-on"); openI = -1; }, delay); }
  spots.forEach((s) => {
    const i = +s.dataset.i;
    s.addEventListener("mouseenter", () => finePointer && openInfo(i));
    s.addEventListener("mouseleave", () => finePointer && closeInfo(350));
    // with a mouse, hover already opens the card, so a click opens it too; on touch a second tap closes it
    s.addEventListener("click", (e) => { e.stopPropagation(); if (!finePointer && openI === i && info.classList.contains("is-on")) closeInfo(); else openInfo(i); });
  });
  info.addEventListener("mouseenter", () => clearTimeout(hideT));
  info.addEventListener("mouseleave", () => finePointer && closeInfo(250));
  $("#infoX").addEventListener("click", () => closeInfo());
  window.__walkInfo = { open: openInfo, close: closeInfo, isOpen: () => info.classList.contains("is-on") };

  const wbar = $("#walkBar"), wtime = $("#walkTime");
  const fmt = (p) => { const mins = 600 + p * 630; let h = Math.floor(mins / 60), m = Math.round((mins % 60) / 15) * 15; if (m === 60) { h++; m = 0; } return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`; };
  let lastChap = -1;
  function walkProgress(p) {
    let chap = -1;
    spots.forEach((s) => { const on = p >= +s.dataset.from && p < +s.dataset.to; s.classList.toggle("is-on", on); if (on && chap < 0) chap = +s.dataset.i; });
    if (chap !== lastChap) { lastChap = chap; if (openI !== -1 && openI !== chap) closeInfo(); }
    wbar.style.transform = `scaleX(${p})`; wtime.textContent = fmt(p);
    window.__walkP = p; window.__walkChap = chap;
    window.__estate && window.__estate.progress(p);
  }
  walkProgress(0);
  ScrollTrigger.create({ trigger: ".walk", start: "top top", end: () => "+=" + window.innerHeight * 5, pin: ".walk__pin", scrub: true, anticipatePin: 1,
    onUpdate: (st) => walkProgress(st.progress), onToggle: (st) => { window.__estate && window.__estate.active(st.isActive); if (!st.isActive) closeInfo(); } });

  /* ---------- spaces: pinned story ---------- */
  const panels = $$(".panel"), spItems = $$("#spList li"), spBar = $("#spBar"), rooms = $$(".room"), planCount = $("#planCount");
  let sp = -1;
  const countUp = (root) => $$("b[data-n]", root).forEach((b) => { const o = { v: 0 }, to = +b.dataset.n; gsap.to(o, { v: to, duration: 1.6, ease: "power2.out", onUpdate: () => (b.textContent = Math.round(o.v).toLocaleString("en-IN")) }); });
  gsap.set(panels, { autoAlpha: 0 });
  let spTimers = [];
  // open the curtain only once the picture is decoded (waits at most 1.2s, then reveals anyway)
  function revealWhenReady(m) {
    const im = $("img", m);
    if (!im) { m.classList.add("is-shown"); return; }
    if (!im.dataset.loading) loadOne(im); // this picture is needed now, so start it
    const ready = im.complete && im.naturalWidth > 0 ? Promise.resolve() : new Promise((res) => { im.addEventListener("load", res, { once: true }); im.addEventListener("error", res, { once: true }); });
    Promise.race([ready, new Promise((res) => setTimeout(res, 1200))])
      .then(() => (im.complete && im.naturalWidth > 0 && im.decode ? im.decode().catch(() => {}) : null))
      .then(() => m.classList.add("is-shown"));
  }
  function spShow(k, jump) {
    if (k === sp) return;
    const prev = panels[sp], next = panels[k], dir = k > sp ? 1 : -1; sp = k;
    spItems.forEach((li, i) => li.classList.toggle("is-on", i === k));
    // on phones the pill row scrolls sideways: bring the active pill into view (no page scroll)
    const list = $("#spList"), pill = spItems[k];
    if (list && pill && list.scrollWidth > list.clientWidth + 1) {
      const lr = list.getBoundingClientRect(), pr = pill.getBoundingClientRect();
      list.scrollTo({ left: list.scrollLeft + (pr.left - lr.left) - (lr.width - pr.width) / 2, behavior: reduce ? "auto" : "smooth" });
    }
    // stop every running or delayed panel tween so two panels can never show at once
    spTimers.forEach(clearTimeout); spTimers = [];
    panels.forEach((p) => { gsap.killTweensOf(p); gsap.killTweensOf($$(".m, .panel__txt>*", p)); });
    panels.forEach((p) => {
      if (p === next) return;
      if (p === prev && !jump) gsap.to(p, { autoAlpha: 0, y: -30 * dir, duration: 0.35, ease: "power2.in" });
      else gsap.set(p, { autoAlpha: 0, y: 0 });
      $$(".rv", p).forEach((r) => r.classList.remove("is-shown"));
    });
    const d = prev && !jump ? 0.3 : 0;
    gsap.fromTo(next, { autoAlpha: 0, y: jump ? 0 : 40 * dir }, { autoAlpha: 1, y: 0, duration: jump ? 0.5 : 0.8, ease: "power3.out", delay: d });
    $$(".m", next).forEach((m, i) => {
      spTimers.push(setTimeout(() => revealWhenReady(m), d * 1000 + i * 140));
      gsap.fromTo(m, { rotation: i % 2 ? 3 : -3, scale: 0.94 }, { rotation: 0, scale: 1, duration: 1.1, delay: d + i * 0.14, ease: "power3.out" });
    });
    gsap.fromTo($$(".panel__txt>*", next), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.07, delay: d + 0.1, ease: "power3.out" });
    countUp(next);
  }
  const spST = ScrollTrigger.create({ trigger: ".spaces", start: "top top", end: () => "+=" + window.innerHeight * 3.2, pin: ".spaces__pin", scrub: true, anticipatePin: 1,
    onEnter: () => spShow(Math.max(0, sp)), onEnterBack: () => spShow(Math.max(0, sp)),
    onUpdate: (st) => {
      const p = st.progress, k = Math.min(3, Math.floor(p * 4));
      spShow(k); spBar.style.transform = `scaleX(${p})`;
      const local = p * 4 - k; // 0..1 within the space
      $$(".m", panels[k]).forEach((m, i) => { m.style.translate = `0 ${(0.5 - local) * (i ? 26 : 14)}px`; });
      if (k === 3) { const lit = Math.min(8, Math.floor(local * 10)); rooms.forEach((r, i) => r.classList.toggle("is-lit", i < lit)); planCount.textContent = lit; }
    } });
  spShow(0);
  // tap a space in the list to travel straight to it
  $$("[data-sp]").forEach((btn) => btn.addEventListener("click", () => {
    // direct jump: switch the panel in place, no passing through the others
    const k = +btn.dataset.sp, y = spST.start + (spST.end - spST.start) * ((k + 0.5) / 4);
    spShow(k, true);
    lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y);
  }));

  /* ---------- a day at Balan Farm: rail draws, moments rise ---------- */
  const dayList = $("#dayList");
  if (dayList) {
    gsap.to("#dayFill", { scaleY: 1, ease: "none", scrollTrigger: { trigger: dayList, start: "top 65%", end: "bottom 65%", scrub: 0.6 } });
    $$(".day__i", dayList).forEach((it) => ScrollTrigger.create({ trigger: it, start: "top 72%", once: true, onEnter: () => {
      it.classList.add("is-on");
      revealWhenReady($(".m", it));
      gsap.to($(".day__t", it), { opacity: 1, y: 0, duration: 1, delay: 0.25, ease: "power3.out" });
    } }));
  }

  /* ---------- film: reels play only while on screen ---------- */
  const reels = $$(".reel");
  if (reels.length) {
    gsap.to(".reels", { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: "#reels", start: "top 88%", once: true } });
    const play = (r, on) => {
      const v = $("video", r);
      if (on) { if (!v.src) v.src = v.dataset.src; v.play().then(() => r.classList.add("is-play")).catch(() => {}); }
      else { v.pause(); r.classList.remove("is-play"); }
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => play(e.target, e.isIntersecting && e.intersectionRatio > 0.55)), { threshold: [0, 0.55, 1] });
      reels.forEach((r) => io.observe(r));
    }
    // tap or Enter: full screen with sound-free playback
    reels.forEach((r) => {
      const open = () => { const v = $("video", r); if (!v.src) v.src = v.dataset.src; v.play().catch(() => {});
        (v.requestFullscreen || v.webkitEnterFullscreen || v.webkitRequestFullscreen || (() => {})).call(v); };
      r.addEventListener("click", open);
      r.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    });
  }

  /* ---------- celebrations: expanding panels ---------- */
  const acc = $$(".acc__p"); let accI = 0, accHover = false, accTimer = 0;
  function accOpen(i) { accI = i; acc.forEach((p, k) => p.classList.toggle("is-open", k === i)); }
  acc.forEach((p, i) => {
    p.addEventListener("mouseenter", () => { if (finePointer) { accHover = true; accOpen(i); } });
    p.addEventListener("click", () => accOpen(i));
  });
  $("#acc").addEventListener("mouseleave", () => (accHover = false));
  ScrollTrigger.create({ trigger: "#acc", start: "top 75%", end: "bottom 20%",
    onToggle: (st) => { clearInterval(accTimer); if (st.isActive && !reduce) accTimer = setInterval(() => { if (!accHover) accOpen((accI + 1) % acc.length); }, 4200); } });
  gsap.from(acc, { y: 60, opacity: 0, duration: 1, stagger: 0.08, ease: "power3.out", scrollTrigger: { trigger: "#acc", start: "top 85%", once: true }, clearProps: "transform,opacity" });

  /* ---------- care: 3D ring, one feature at a time ---------- */
  const ICONS = {
    decor: '<path d="M48 14c8 12 8 20 0 28-8-8-8-16 0-28Zm0 28c12-4 20-2 26 6-10 6-18 4-26-6Zm0 0c-12-4-20-2-26 6 10 6 18 4 26-6ZM48 42v40"/>',
    food: '<path d="M16 62h64M24 62c0-14 10-24 24-24s24 10 24 24M48 38v-8M20 74h56"/>',
    music: '<path d="M36 70V24l40-8v44"/><circle cx="28" cy="70" r="8"/><circle cx="68" cy="62" r="8"/>',
    car: '<path d="M16 60l8-20h48l8 20v12H16V60Z"/><circle cx="30" cy="72" r="6"/><circle cx="66" cy="72" r="6"/><path d="M16 60h64"/>',
    home: '<path d="M16 80V40l32-24 32 24v40H16Z"/><path d="M38 80V56h20v24"/>',
    elder: '<circle cx="48" cy="20" r="8"/><path d="M48 32v24h20l8 20M48 44H32"/><path d="M56 68a20 20 0 1 1-24-24"/>'
  };
  $$(".ico").forEach((el) => {
    const d = ICONS[el.dataset.ico]; let html = "";
    for (let i = 7; i >= 0; i--) {
      const front = i === 0, col = front ? "#f3d896" : `rgba(163,124,47,${0.9 - i * 0.08})`;
      html += `<svg viewBox="0 0 96 96" style="transform:translateZ(${-i * 2.2}px)" stroke="${col}" stroke-width="${front ? 3 : 3.4}">${d}</svg>`;
    }
    el.innerHTML = html;
  });
  const faces = $$(".face"), ringRot = $("#ringRot"), careNo = $("#careNo"), careName = $("#careName");
  function ringLayout() {
    const w = faces[0].offsetWidth, R = Math.round((w / 2) / Math.tan(Math.PI / faces.length)) + 24;
    faces.forEach((f, i) => (f.style.transform = `rotateY(${i * (360 / faces.length)}deg) translateZ(${R}px)`));
    ringRot.style.transformOrigin = `50% 50% ${-0}px`;
    ringRot.dataset.r = R;
  }
  ringLayout(); window.addEventListener("resize", ringLayout);
  let careI = -1;
  ScrollTrigger.create({ trigger: ".care", start: "top top", end: () => "+=" + window.innerHeight * 2.6, pin: ".care__pin", scrub: 0.6, anticipatePin: 1,
    snap: { snapTo: 1 / (faces.length - 1), duration: { min: 0.2, max: 0.6 }, ease: "power2.inOut" },
    onUpdate: (st) => {
      const a = st.progress * (faces.length - 1) * (360 / faces.length);
      ringRot.style.transform = `translateZ(-${ringRot.dataset.r}px) rotateX(-6deg) rotateY(${-a}deg)`;
      const i = Math.round(st.progress * (faces.length - 1));
      if (i !== careI) { careI = i; faces.forEach((f, k) => (f.style.filter = k === i ? "none" : "brightness(.6) saturate(.7)")); careNo.textContent = String(i + 1).padStart(2, "0"); gsap.fromTo(careName, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, onStart: () => (careName.textContent = $("b", faces[i]).textContent) }); }
    } });
  ringRot.style.transform = `translateZ(-${ringRot.dataset.r}px) rotateX(-6deg)`;

  /* ---------- gallery: horizontal travel ---------- */
  const track = $("#galTrack");
  const dist = () => Math.max(0, track.scrollWidth - window.innerWidth + Math.max(28, (window.innerWidth - 1240) / 2));
  gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".gallery", start: "top top", end: () => "+=" + dist(), pin: ".gallery__pin", scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 } });
  const lb = $("#lb"), lbImg = $("#lb img");
  const gImgs = $$(".g img"); let lbI = 0, lbSwiped = false, lbX = 0;
  function closeLb() { if (!lb.hidden) { lb.hidden = true; lenis && lenis.start(); } }
  function lbShow(i) {
    lbI = (i + gImgs.length) % gImgs.length; const im = gImgs[lbI];
    lbImg.referrerPolicy = "no-referrer"; lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
    gsap.fromTo(lbImg, { scale: 0.96, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "power3.out" });
  }
  $$(".g").forEach((g, gi) => g.addEventListener("click", () => {
    const im = gImgs[gi]; if (!im || !im.src) return;
    lb.hidden = false; lenis && lenis.stop(); lbShow(gi);
  }));
  lb.addEventListener("click", (e) => {
    if (lbSwiped) { lbSwiped = false; return; }
    if (e.target === lb || e.target.classList.contains("lb__x")) closeLb();
  });
  // swipe left or right to move through the gallery
  lb.addEventListener("pointerdown", (e) => { lbX = e.clientX; lbSwiped = false; });
  lb.addEventListener("pointerup", (e) => {
    const dx = e.clientX - lbX;
    if (!lb.hidden && Math.abs(dx) > 50) { lbSwiped = true; lbShow(lbI + (dx < 0 ? 1 : -1)); }
  });
  window.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "ArrowRight") lbShow(lbI + 1); else if (e.key === "ArrowLeft") lbShow(lbI - 1);
  });

  /* ---------- invitation enquiry ---------- */
  const form = $("#enquiry"), note = $("#formNote");
  // local calendar date (toISOString is UTC and would allow yesterday in India)
  const today = new Date(); const pad = (n) => String(n).padStart(2, "0");
  form.date.min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  gsap.from(".invite__corner", { scale: 0, opacity: 0, duration: 1, stagger: 0.1, ease: "back.out(2)", scrollTrigger: { trigger: ".invite", start: "top 80%", once: true }, clearProps: "opacity" });
  form.addEventListener("submit", (e) => {
    e.preventDefault(); let ok = true;
    ["name", "phone", "date"].forEach((k) => {
      const f = form[k], v = f.value.trim(), bad = !v || (k === "phone" && !/^[0-9+ ]{10,15}$/.test(v));
      f.closest(".ib").classList.toggle("is-bad", bad); if (bad) ok = false;
    });
    if (!ok) { note.textContent = "Please add your name, the date and a 10 digit phone number."; return; }
    const d = new Date(form.date.value).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const msg = `Hello Balan Farm, I would like to check availability.\nName: ${form.name.value.trim()}\nPhone: ${form.phone.value.trim()}\nOccasion: ${form.occasion.value}\nDate: ${d}\nGuests: ${form.guests.value}`;
    window.open("https://wa.me/919000000000?text=" + encodeURIComponent(msg), "_blank", "noopener");
    note.textContent = "WhatsApp opened with your details. We will call you back.";
  });

  gsap.from(".foot__word span", { yPercent: 100, opacity: 0, duration: 1.4, ease: "power4.out", stagger: 0.12, scrollTrigger: { trigger: ".foot", start: "top 90%", once: true }, clearProps: "transform,opacity" });
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
