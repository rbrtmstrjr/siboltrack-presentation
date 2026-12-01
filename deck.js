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
    ha2: v => nf(v, 2) + ' ha',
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
        const c = document.createElement('img'); c.className = 'bg-contour'; c.alt = ''; c.src = s.dataset.contourSrc || 'assets/brand/contour.svg';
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
      // non-scaling: the width is in screen px, as the Figma kit draws it (2.2/k in island units, then rescaled by k)
      line.setAttribute('stroke-width', o.sw ?? 2.2); line.setAttribute('stroke-opacity', o.op ?? 0.85); line.setAttribute('vector-effect', 'non-scaling-stroke'); line.classList.add('coast');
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

  /* ---------- page furniture on main slides: progress line + "NN / 14". data-chrome="0" (the end card) has none and
     is not counted ---------- */
  function buildChrome() {
    const main = mainSlides().filter(s => s.dataset.chrome !== '0'), total = main.length;
    main.forEach((s, i) => {
      const n = i + 1;
      s.insertAdjacentHTML('beforeend', `<div class="chrome-track"></div><div class="chrome-bar" style="width:${Math.round(1920 * n / total)}px"></div><div class="chrome-num">${pad(n)} / ${total}</div>`);
    });
  }

  /* ---------- registries filled by the slide code below ---------- */
  const RENDER = [];    // functions that build data-driven markup once, before icons and bindings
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

  /* Device frames carry their size as an inline transform: scale(). Motion would clear it, so each phone/browser gets a
     positioned wrapper (.dev) that takes its place, its data-rise and every animation; the frame itself is never animated. */
  RENDER.push(() => {
    $$('.phone, .browser').forEach(el => {
      const w = document.createElement('div');
      w.className = 'dev a';
      w.style.left = el.style.left; w.style.top = el.style.top;
      el.style.left = '0px'; el.style.top = '0px';
      for (const k of ['rise', 'at']) if (k in el.dataset) { w.dataset[k] = el.dataset[k]; delete el.dataset[k]; }
      el.replaceWith(w); w.appendChild(el);
    });
  });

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

  /* 02 hook: 100 seedlings built from DECK.coa (52 alive, 33 lost after certification, 15 the 85% rule allows).
     Motion: all 85 certified seedlings light green, then 33 turn into dashed red rings while 85.0 counts down to 52.2. */
  RENDER.push(() => {
    const g = $('#dotgrid'); if (!g) return;
    const c = DECK.coa;
    for (let i = 0; i < 100; i++) {
      const d = document.createElement('i');
      d.className = 'seed ' + (i < c.alive ? 'alive' : i < c.alive + c.lost ? 'lost' : 'allowed');
      d.style.left = (i % 10) * 56 + 'px'; d.style.top = Math.floor(i / 10) * 56 + 'px';
      g.appendChild(d);
    }
  });
  ANIM.hook = (s, tl) => {
    const certified = $$('.seed.alive, .seed.lost', s), lost = $$('.seed.lost', s);
    tl.fromTo(certified, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(2)', stagger: { each: 0.008 }, clearProps: 'transform,opacity' }, 0.15);
    tl.call(() => lost.forEach(d => d.classList.add('was-alive')), null, 0.14);
    lost.forEach((d, i) => tl.call(() => d.classList.remove('was-alive'), null, 1.25 + i * 0.025));
    tl.fromTo($$('.seed.allowed', s), { opacity: 0 }, { opacity: 1, duration: 0.4, clearProps: 'opacity' }, 1.1);
    const sib = $('.sib', s);
    tl.fromTo($('.sibol', sib), { y: 90 }, { y: 0, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'transform' }, 2.0);
    tl.fromTo($('.bubble', sib), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 2.4);
  };

  /* 03 why: the planting grid drawn to scale (24 px = 1 m): 6 x 4 seedlings, 4 m apart (96 px), from (110, 130) in the panel */
  RENDER.push(() => {
    const box = $('#why .sprouts'); if (!box) return;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) box.insertAdjacentHTML('beforeend', `<i class="sprout" data-icon="sprout" data-sw="2.2" style="left:${110 + c * 96 - 17}px;top:${130 + r * 96 - 17}px"></i>`);
  });
  /* 03 why: the planting grid draws row by row, the GPS error circle grows over four seedlings, the four causes rise. */
  ANIM.why = (s, tl) => {
    tl.fromTo($$('.sprout', s), { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(2)', stagger: 0.025, clearProps: 'transform,opacity' }, 0.3);
    tl.fromTo($('.gps-circle', s), { scale: 0.05, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.95);
    tl.fromTo($$('.why-tile', s), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: 0.09, clearProps: 'transform,opacity' }, 1.5);
  };

  /* 04 meet: the route draws from the Boac office to the plot pin (a mask over the dotted line), then the three parts light in turn. */
  ANIM.meet = (s, tl) => {
    const m = $('.route-mask', s);
    if (m) { const L = m.getTotalLength(); tl.fromTo(m, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, 0.4); }
    tl.fromTo($('.plot-pin', s), { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'bounce.out', clearProps: 'transform,opacity' }, 1.5);
    tl.fromTo($$('.part', s), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: 0.18, clearProps: 'transform,opacity' }, 1.2);
  };

  /* 05 planted: the two cards rise (generic data-rise), the phone slides up, the callouts pop in reading order. */
  ANIM.planted = (s, tl) => {
    tl.fromTo($$('.dev', s), { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.45);
    tl.fromTo($$('.callout', s), { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.2)', stagger: 0.35, clearProps: 'transform,opacity' }, 1.1);
  };

  /* 06 field: airplane mode flips on, the phones slide up, the callouts pop in reading order. */
  ANIM.field = (s, tl) => {
    tl.fromTo($('.switch', s), { backgroundColor: '#6E8F79' }, { backgroundColor: '#45BF6E', duration: 0.25, clearProps: 'backgroundColor' }, 0.5);
    tl.fromTo($('.switch .knob', s), { x: -22 }, { x: 0, duration: 0.25, ease: 'power3.out', clearProps: 'transform' }, 0.5);
    tl.fromTo($$('.dev', s), { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', stagger: 0.12, clearProps: 'transform,opacity' }, 0.4);
    tl.fromTo($$('.callout', s), { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.2)', stagger: 0.35, clearProps: 'transform,opacity' }, 1.2);
  };

  /* 06 geoseal: the fingerprint types out, the four server checks tick, then the fake-GPS capture is flagged (click it to replay). */
  function flagFake(s) {
    const f = $('.fake-gps', s); if (!f || still) return;
    gsap.timeline().fromTo(f, { x: 0 }, { x: -10, duration: 0.06, yoyo: true, repeat: 5, ease: 'power1.inOut', clearProps: 'transform' })
      .fromTo(f, { boxShadow: '0 0 0 0 rgba(229,72,77,.0)' }, { boxShadow: '0 0 0 12px rgba(229,72,77,.35)', duration: 0.25, yoyo: true, repeat: 1, clearProps: 'boxShadow' }, 0);
  }
  ANIM.geoseal = (s, tl) => {
    const h = $('.hash-val', s), full = h.textContent, o = { n: 0 };
    tl.fromTo(o, { n: 0 }, { n: full.length, duration: 0.7, ease: 'none', onUpdate: () => { h.textContent = full.slice(0, Math.round(o.n)); }, onComplete: () => { h.textContent = full; } }, 0.4);
    tl.fromTo($$('.check-row', s), { x: -20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, ease: 'power3.out', stagger: 0.12, clearProps: 'transform,opacity' }, 0.7);
    tl.fromTo($('.fake-gps', s), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }, 1.3);
    tl.call(() => flagFake(s), null, 1.7);
  };
  RENDER.push(() => { const f = $('#geoseal .fake-gps'); if (f) f.addEventListener('click', () => flagFake($('#geoseal'))); });

  /* 07 ledgers: the decision moment. AI record first; the scratch test shows green under the bark; Sibol wakes from dormant
     to Nanghihina (the true status) in the official record. Click the scratch test to replay. */
  function ledgers(s, tl) {
    tl.fromTo($('.rec-ai', s), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.15);
    tl.fromTo($$('.rec-arrow', s)[0], { x: -20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, clearProps: 'transform,opacity' }, 0.55);
    tl.fromTo($('.rec-off', s), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.7);
    tl.fromTo($('.cambium', s), { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: 'power3.out', transformOrigin: '50% 100%', clearProps: 'transform' }, 1.15);
    tl.fromTo($$('.rec-arrow', s)[1], { x: -20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, clearProps: 'transform,opacity' }, 1.55);
    tl.fromTo($('.rec-official', s), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }, 1.65);
    tl.fromTo($('.sib-dormant', s), { opacity: 1 }, { opacity: 0, duration: 0.35, clearProps: 'opacity' }, 2.05);
    tl.fromTo($('.sib-stressed', s), { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 2.05);
    tl.fromTo($('#ledgers .bubble', s), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 2.35);
  }
  ANIM.ledgers = ledgers;
  RENDER.push(() => { const b = $('#ledgers .scratch'); if (b) b.addEventListener('click', () => { if (still) return; const s = $('#ledgers'); ledgers(s, gsap.timeline()); }); });

  /* 08 dashboard: the five steps light 1 -> 5 while the office survival counts up (confirmed records only). */
  ANIM.dashboard = (s, tl) => {
    tl.fromTo($$('.step', s), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: 0.22, clearProps: 'transform,opacity' }, 0.55);
    tl.fromTo($$('.chev', s), { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25, stagger: 0.22, clearProps: 'transform,opacity' }, 0.75);
  };

  /* 09 scale: the tier bars grow to length on one time scale while the average counts up. */
  ANIM.scale = (s, tl) => {
    tl.fromTo($$('.tier-t', s), { opacity: 0 }, { opacity: 1, duration: 0.3, stagger: 0.1, clearProps: 'opacity' }, 1.2);
  };

  /* 10 demo: six demo steps on a route; the route draws node by node. */
  RENDER.push(() => {
    const box = $('#demo .demo-steps'); if (!box) return;
    const steps = [['plane', 'Airplane mode', 'navigate offline'], ['camera', 'Capture', 'guided photos'], ['shield-check', 'Geo-Seal', 'hash + signature'],
      ['refresh-cw', 'Sync', 'signal returns'], ['badge-check', 'Validate', 'a person decides'], ['mountain', '3D map', 'status updates']];
    steps.forEach(([icon, title, sub], i) => box.insertAdjacentHTML('beforeend',
      `<div class="demo-node" style="left:${640 + i * 220}px"><span class="n">${pad(i + 1)}</span><span class="ring glass" style="position:relative"><i data-icon="${icon}" data-sw="2.2"></i></span><p class="t-card c-white">${title}</p><p class="sub">${sub}</p></div>`));
  });
  ANIM.demo = (s, tl) => {
    tl.fromTo($('.demo-route', s), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'power1.inOut', clearProps: 'clipPath' }, 0.5);
    tl.fromTo($$('.demo-node', s), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out', stagger: 0.27, clearProps: 'transform,opacity' }, 0.45);
  };

  /* 11 impact: the NGP spend counts up, then the four groups rise. */
  ANIM.impact = (s, tl) => {
    const h = $('.t-hero', s), end = DECK.ngp.spendB, o = { v: 0 };
    tl.fromTo(o, { v: 0 }, { v: end, duration: 1.1, ease: 'power2.out', onUpdate: () => { h.textContent = FORMAT.pesoB(o.v); }, onComplete: () => { h.textContent = FORMAT.pesoB(end); } }, 0.3);
    tl.fromTo($$('.group', s), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', stagger: 0.15, clearProps: 'transform,opacity' }, 0.8);
  };

  /* 12 vision: the life cycle draws; the last leg stays dashed (the year-3 target); Sibol grows into an established tree. */
  ANIM.close = (s, tl) => {
    tl.fromTo($('.tl-line', s), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.3, ease: 'power1.inOut', clearProps: 'clipPath' }, 0.4);
    tl.fromTo($$('.tl-node', s), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out', stagger: 0.32, clearProps: 'transform,opacity' }, 0.4);
    const was = $('.sib-was', s), now = $('.sibol', s);
    tl.fromTo(was, { opacity: 1 }, { opacity: 0, duration: 0.4, clearProps: 'opacity' }, 1.55);
    tl.fromTo(now, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }, 1.55);
    tl.fromTo($('.bubble', s), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 1.95);
  };

  /* 13 call to action: the photo of the girl with her seedling slowly settles (6 s); Sibol rises, waving, and says his line. */
  ANIM.cta = (s, tl) => {
    tl.fromTo($('.cta-photo img', s), { scale: 1.06 }, { scale: 1, duration: 6, ease: 'power1.out', clearProps: 'transform' }, 0);
    const sib = $('.sib', s);
    tl.fromTo($('.sibol', sib), { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 0.8);
    tl.fromTo($('.bubble', sib), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 1.25);
  };

  /* 14 end card: the two marks pop in, the challenge card rises, then Sibol peeks up from the corner to say thank you. */
  ANIM.end = (s, tl) => {
    const sib = $('.sib', s);
    tl.fromTo($('.sibol', sib), { y: 180 }, { y: 0, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'transform' }, 1.2);
    tl.fromTo($('.bubble', sib), { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 1.7);
  };

  /* Q&A pages: the shared frame (SP.qslide in the Figma kit): "Q&A · topic" kicker, title, paper contour, footer with Q number */
  RENDER.push(() => {
    appendix().forEach((s, i) => {
      s.insertAdjacentHTML('afterbegin', `<p class="a t-kicker q-kick nw">Q&amp;A · ${s.dataset.topic}</p><h2 class="a q-title">${s.dataset.title}</h2>`);
      s.insertAdjacentHTML('beforeend', `<div class="q-foot"><img src="assets/brand/logo-mark-primary.svg" alt=""><span class="wm">Sibol<b>Track</b></span><span class="n">· Q&amp;A ${pad(i + 1)}</span></div>`);
    });
  });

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

  /* ---------- intro: the 30 s ad before the cover. Browsers only allow sound after a key press, so the first
     → / Space / clicker press PLAYS it instead of advancing; when it ends the deck moves to the cover on its own.
     → while it plays skips to the cover; coming back to it rewinds it, ready to play again. ---------- */
  const intro = $('#intro'), introVideo = $('#introVideo');
  const introPlaying = () => intro && intro.classList.contains('playing');
  function playIntro() {
    if (!introVideo) return;
    intro.classList.add('playing');
    introVideo.currentTime = 0;
    const p = introVideo.play();
    if (p && p.catch) p.catch(() => intro.classList.remove('playing'));
  }
  function resetIntro() {
    if (!introVideo) return;
    introVideo.pause();
    introVideo.currentTime = 0;
    intro.classList.remove('playing');
  }
  if (introVideo) {
    introVideo.addEventListener('ended', () => { if (Reveal.getCurrentSlide() === intro) Reveal.next(); });
    intro.addEventListener('click', () => { if (!still && !introPlaying()) playIntro(); });
  }

  /* ---------- start ---------- */
  function onSlide(slide) {
    if (!slide) return;
    if (!slide.hasAttribute('data-appendix')) lastMain = sections().indexOf(slide);
    resetIntro();
    document.documentElement.style.setProperty('--letterbox', slide.hasAttribute('data-appendix') ? '#F4F8F2' : '#001F10'); // main: the vignetted edge colour, so the seam disappears
    enter(slide);
  }
  buildBackgrounds();
  buildIslands();
  buildChrome();
  RENDER.forEach(fn => fn());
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
      if (cur && cur.id === 'intro' && NEXT_KEYS.has(e.keyCode) && !still && !introPlaying()) { playIntro(); return false; }
      return !(cur && cur.id === 'end' && NEXT_KEYS.has(e.keyCode)); // the clicker stops on the end card, never walks into the Q&A pages
    },
    keyboard: { 27: goBack, 72: toggleHelp, 81: toggleQ, 82: resetTimer, 84: toggleTimer, 68: demoJump, 35: () => {} },
  }).then(ready).then(() => {
    Reveal.on('slidechanged', e => onSlide(e.currentSlide));
    onSlide(Reveal.getCurrentSlide());
    window.__deckReady = true;
  });
  window.DECK_DEBUG = { enter, sibolHop, mainSlides, appendix };
})();
