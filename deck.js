/* SibolTrack pitch deck: presentation engine.
   Scripts load in this order: reveal.js, notes plugin, gsap, assets/icons.js, assets/brand/island.js, deck-data.js, deck.js.
   On load: backgrounds, islands, page furniture and icons are built, every [data-k] element is filled from DECK, Reveal
   starts, and each slide's entrance and signature motion (ANIM) run when it is shown.
   CSS always holds a slide's FINAL state (the approved Figma page). Animations only play into it, so static (?static=1),
   print (?print-pdf) and reduced-motion modes need no special cases. */
(function () {
  'use strict';

  /* ---------- modes ---------- */
  const query = new URLSearchParams(location.search);
  const isPrint = /print-pdf/i.test(location.search);
  const isStatic = query.get('static') === '1';
  const still = isPrint || isStatic || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) document.documentElement.classList.add('still');

  if (isPrint) { // headless print can starve requestAnimationFrame; race each frame against a short timeout
    const nativeRAF = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { let done = false; const run = ts => { if (!done) { done = true; cb(ts); } }; const t = setTimeout(() => run(performance.now()), 32); nativeRAF(run); return t; };
  }

  /* ---------- helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad = n => String(n).padStart(2, '0');
  const sections = () => $$('.reveal .slides > section');
  const mainSlides = () => sections().filter(s => !s.hasAttribute('data-appendix'));
  const appendix = () => sections().filter(s => s.hasAttribute('data-appendix'));
  const nf = (v, dp = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- number formats for [data-f] ---------- */
  const FORMAT = {
    text: v => String(v),
    int: v => nf(v),
    dec1: v => nf(v, 1),
    pct: v => nf(v) + '%',
    pct1: v => nf(v, 1) + '%',
    pm1: v => '±' + nf(v, 1),
    pesoB: v => '₱' + nf(v, 2) + 'B',
    approx: v => '~' + nf(v),
  };
  const WHOLE = new Set(['int', 'pct', 'approx']);
  const format = (el, v) => (FORMAT[el.dataset.f] || FORMAT.text)(v);
  function bind(root) {
    $$('[data-k]', root).forEach(el => {
      const v = DECK.get(el.dataset.k);
      if (v === undefined || v === null || v === '') { console.error(`deck: no data for "${el.dataset.k}"`); return; }
      el.textContent = format(el, v);
      if (typeof v === 'number') el.dataset.v = String(v);
    });
  }
  function inlineIcons(root) {
    $$('[data-icon]', root).forEach(el => {
      const svg = window.ICONS && window.ICONS[el.dataset.icon];
      if (!svg) { console.error(`deck: missing icon "${el.dataset.icon}"`); return; }
      el.innerHTML = svg;
      const s = el.firstElementChild;
      if (el.dataset.sw) s.setAttribute('stroke-width', el.dataset.sw);
    });
  }

  /* ---------- backgrounds: data-bg="gx,gy,size[,hex,alpha]" data-contour="scale,x,y,opacity" (SP.bg in the Figma kit) ---------- */
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
  function buildBackgrounds() {
    sections().forEach(s => {
      const frag = document.createDocumentFragment();
      if (s.dataset.bg) {
        const [gx, gy, size, hex = '#22A04F', a = '0.34'] = s.dataset.bg.split(',');
        const g = document.createElement('div'); g.className = 'bg-glow';
        Object.assign(g.style, { left: (gx - size / 2) + 'px', top: (gy - size / 2) + 'px', width: size + 'px', height: size + 'px',
          background: `radial-gradient(farthest-side, ${hexA(hex, a)}, ${hexA(hex, 0)})` });
        frag.appendChild(g);
      }
      if (s.dataset.contour) {
        const [sc, x, y, op] = s.dataset.contour.split(',').map(Number);
        const c = document.createElement('img'); c.className = 'bg-contour'; c.alt = ''; c.src = 'assets/brand/contour.svg';
        Object.assign(c.style, { left: x + 'px', top: y + 'px', width: 680 * sc + 'px', height: 680 * sc + 'px', opacity: op });
        if (s.dataset.contourTint) c.style.filter = s.dataset.contourTint;
        frag.appendChild(c);
      }
      if (s.classList.contains('slide-main') && s.dataset.vignette !== '0') { const v = document.createElement('div'); v.className = 'bg-vignette'; frag.appendChild(v); }
      s.insertBefore(frag, s.firstChild);
    });
  }

  /* ---------- Marinduque outline: data-island='{"w":600,"x":1190,"y":112,"fill":0.06,"stroke":"#7DD89B","sw":2.2,"op":0.85,"dots":true}' ---------- */
  function buildIslands() {
    $$('[data-island]').forEach(el => {
      const o = JSON.parse(el.dataset.island), I = window.ISLAND, k = o.w / I.W;
      const svg = document.createElementNS(SVGNS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${I.W} ${I.H}`); svg.setAttribute('width', o.w); svg.setAttribute('height', I.H * k);
      svg.classList.add('island');
      const fill = document.createElementNS(SVGNS, 'path'); fill.setAttribute('d', I.path); fill.setAttribute('fill', '#fff'); fill.setAttribute('fill-opacity', o.fill ?? 0.06);
      const line = document.createElementNS(SVGNS, 'path'); line.setAttribute('d', I.path); line.setAttribute('fill', 'none'); line.setAttribute('stroke', o.stroke || '#7DD89B');
      line.setAttribute('stroke-width', (o.sw ?? 2.2) / k); line.setAttribute('stroke-opacity', o.op ?? 0.85); line.setAttribute('vector-effect', 'non-scaling-stroke'); line.classList.add('coast');
      svg.append(fill, line);
      Object.assign(el.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: I.H * k + 'px' });
      el.classList.add('a');
      el.appendChild(svg);
      if (o.dots) for (const [name, [px, py]] of Object.entries(I.pins)) {
        if (o.skip && o.skip.includes(name)) continue;
        const d = document.createElement('i'); d.className = 'dot town';
        Object.assign(d.style, { position: 'absolute', left: (px * k - 4.5) + 'px', top: (py * k - 4.5) + 'px', width: '9px', height: '9px', background: 'var(--g300)', opacity: 0.7 });
        el.appendChild(d);
      }
    });
  }

  /* ---------- page furniture on main slides: progress line + "NN / 13" ---------- */
  function buildChrome() {
    const main = mainSlides(), total = main.length;
    main.forEach((s, i) => {
      if (s.dataset.chrome === '0') return;
      const n = i + 1;
      s.insertAdjacentHTML('beforeend', `<div class="chrome-track"></div><div class="chrome-bar" style="width:${Math.round(1920 * n / total)}px"></div><div class="chrome-num">${pad(n)} / ${total}</div>`);
    });
  }

  /* ---------- registries filled by the slide code below ---------- */
  const ANIM = {};      // slide id -> (slide, timeline) => signature motion
  const timers = [];
  const later = (ms, fn) => { timers.push(setTimeout(fn, ms)); };
  const stopTimers = () => { timers.forEach(id => clearTimeout(id)); timers.length = 0; };

  /* ---------- entrances ---------- */
  function countUp(el, tl) {
    const end = Number(el.dataset.v);
    if (!Number.isFinite(end)) return;
    const from = el.dataset.from !== undefined ? Number(el.dataset.from) : 0;
    const whole = WHOLE.has(el.dataset.f);
    const o = { v: from };
    const at = Number(el.dataset.countAt || 0.15);
    tl.fromTo(o, { v: from }, { v: end, duration: Number(el.dataset.countDur || 0.9), ease: 'power2.out',
      onStart: () => { el.textContent = format(el, whole ? Math.round(from) : from); },
      onUpdate: () => { el.textContent = format(el, whole ? Math.round(o.v) : o.v); },
      onComplete: () => { el.textContent = format(el, end); } }, at);
  }
  let tl = null;
  function enter(slide) {
    if (tl) tl.kill();
    tl = null;
    stopTimers();
    if (still) return;
    tl = gsap.timeline();
    const rise = $$('[data-rise]', slide).filter(el => !el.dataset.at);
    if (rise.length) tl.fromTo(rise, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power3.out', stagger: { each: 0.04, amount: Math.min(0.04 * (rise.length - 1), 0.45) }, clearProps: 'transform,opacity' }, 0.05);
    $$('[data-rise][data-at]', slide).forEach(el => tl.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' }, Number(el.dataset.at)));
    $$('[data-pop]', slide).forEach(el => tl.fromTo(el, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.2)', clearProps: 'transform,opacity' }, Number(el.dataset.at || 0.3)));
    $$('[data-fade]', slide).forEach(el => tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.out', clearProps: 'opacity' }, Number(el.dataset.at || 0.2)));
    $$('[data-count]', slide).forEach(el => countUp(el, tl));
    $$('[data-grow]', slide).forEach((el, i) => tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power3.out', transformOrigin: 'left center', clearProps: 'transform' }, Number(el.dataset.at || 0.25) + i * 0.08));
    if (ANIM[slide.id]) ANIM[slide.id](slide, tl);
  }

  /* ---------- Sibol: idle sway; click = hop + his line again ---------- */
  function sibolHop(sib) {
    if (still) return;
    const b = $('.bubble', sib);
    gsap.timeline().to(sib, { y: -22, duration: 0.18, ease: 'power2.out' }).to(sib, { y: 0, duration: 0.5, ease: 'bounce.out', clearProps: 'transform' });
    if (b) gsap.fromTo(b, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.38, ease: 'back.out(2.4)', delay: 0.12, clearProps: 'transform,opacity' });
  }
  function wireSibol() {
    $$('.sib').forEach(sib => {
      const img = $('.sibol', sib);
      if (!img) return;
      if (!still && sib.dataset.idle !== '0') img.classList.add('idle');
      img.addEventListener('click', e => { e.stopPropagation(); sibolHop(sib); });
    });
  }

  /* ===== slide code: signature motions (ANIM) and interactions, one block per slide ===== */

  /* 01 cover: the coastline draws, the plot pin rings open, Sibol rises out of his soil, the orbit spins in. */
  ANIM.cover = (s, tl) => {
    const coast = $('.coast', s);
    if (coast) { const L = coast.getTotalLength(); tl.fromTo(coast, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, 0.1); }
    tl.fromTo($$('.town', s), { scale: 0, opacity: 0 }, { scale: 1, opacity: 0.7, duration: 0.3, stagger: 0.06, ease: 'back.out(2)', clearProps: 'transform' }, 0.9);
    tl.fromTo($$('.ring', s), { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: 0.12, ease: 'power3.out', clearProps: 'transform,opacity' }, 1.1);
    const sib = $('.sib', s);
    tl.fromTo($('.sibol', sib), { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 1.3);
    tl.fromTo($('.bubble', sib), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.38, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 1.85);
    tl.fromTo($('.orbit', s), { rotation: -120, opacity: 0 }, { rotation: 0, opacity: 1, duration: 0.9, ease: 'power3.out', svgOrigin: '140 140', clearProps: 'transform,opacity' }, 0.15);
  };

  /* ===== end of slide code ===== */

  /* ---------- Q menu (Q&A pages), help, timer, demo jump ---------- */
  const qmenu = $('#qmenu'), help = $('#help'), timerEl = $('#timer');
  const isOpen = el => el && !el.hidden;
  let lastMain = 0;
  function buildQMenu() {
    const grid = $('#qgrid');
    appendix().forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'qitem';
      b.innerHTML = `<span class="qn">Q${pad(i + 1)}</span><span class="qt">${s.dataset.title || s.id}</span>`;
      b.addEventListener('click', () => { closeOverlays(); Reveal.slide(sections().indexOf(s)); });
      grid.appendChild(b);
    });
  }
  function closeOverlays() { if (qmenu) qmenu.hidden = true; if (help) help.hidden = true; }
  function toggleQ() { const open = isOpen(qmenu); closeOverlays(); if (!open) qmenu.hidden = false; }
  function toggleHelp() { const open = isOpen(help); closeOverlays(); if (!open) help.hidden = false; }
  function goBack() {
    if (isOpen(qmenu) || isOpen(help)) { closeOverlays(); return; }
    const cur = Reveal.getCurrentSlide();
    if (cur && cur.hasAttribute('data-appendix')) Reveal.slide(lastMain);
  }
  let demoReturn = null;
  function demoJump() {
    const demo = sections().findIndex(s => s.id === 'demo'), idx = Reveal.getIndices().h;
    if (idx === demo && demoReturn !== null) { Reveal.slide(demoReturn); demoReturn = null; }
    else { demoReturn = idx; Reveal.slide(demo); }
  }
  let t0 = null, tick = null;
  function renderTimer() {
    const s = t0 ? (Date.now() - t0) / 1000 : 0;
    $('#timerLabel').textContent = Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
    $('#timerFill').style.transform = `scaleX(${Math.min(s / DECK.meta.slotSeconds, 1)})`;
    timerEl.dataset.zone = s >= DECK.meta.timerRed ? 'red' : s >= DECK.meta.timerAmber ? 'amber' : 'ok';
  }
  function toggleTimer() { timerEl.hidden = !timerEl.hidden; if (!timerEl.hidden && !t0) resetTimer(); }
  function resetTimer() { t0 = Date.now(); if (!tick) tick = setInterval(renderTimer, 250); renderTimer(); }

  /* ---------- start ---------- */
  function onSlide(slide) {
    if (!slide) return;
    if (!slide.hasAttribute('data-appendix')) lastMain = sections().indexOf(slide);
    enter(slide);
  }
  buildBackgrounds();
  buildIslands();
  buildChrome();
  inlineIcons(document);
  bind(document);
  wireSibol();
  buildQMenu();
  const NEXT_KEYS = new Set([32, 34, 39, 40, 78]); // space, page down, right, down, n
  const ready = () => document.fonts.ready.then(() => Promise.all($$('img').map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
  Reveal.initialize({
    width: 1920, height: 1080, margin: 0, minScale: 0.05, maxScale: 4,
    center: false, hash: true, controls: false, progress: false, slideNumber: false,
    overview: false, help: false, jumpToSlide: false,
    transition: 'fade', transitionSpeed: 'fast', backgroundTransition: 'none',
    pdfMaxPagesPerSlide: 1, pdfSeparateFragments: false,
    plugins: window.RevealNotes ? [RevealNotes] : [],
    keyboardCondition: e => {
      if (isOpen(qmenu) || isOpen(help)) return [27, 72, 81].includes(e.keyCode);
      const cur = Reveal.getCurrentSlide();
      return !(cur && cur.id === 'cta' && NEXT_KEYS.has(e.keyCode)); // the clicker never walks into the Q&A pages
    },
    keyboard: { 27: goBack, 72: toggleHelp, 81: toggleQ, 82: resetTimer, 84: toggleTimer, 68: demoJump, 35: () => {} },
  }).then(ready).then(() => {
    Reveal.on('slidechanged', e => onSlide(e.currentSlide));
    onSlide(Reveal.getCurrentSlide());
    window.__deckReady = true;
  });
  window.DECK_DEBUG = { enter, sibolHop, mainSlides, appendix };
})();
