// Browser QA for the SibolTrack pitch deck.
// Opens index.html over file:// in Microsoft Edge with every non-file request blocked (the venue may have no internet),
// steps through every slide in static mode (final states) and fails on: runtime errors, blocked or failed requests,
// broken images, elements outside the 1920 x 1080 frame, text under 20 px on main slides, unfilled numbers, wrong
// page numbers and broken stage tools. It also writes, per slide, the deck screenshot and a side-by-side with the
// approved Figma page (design/pitch/export/pages/) plus a pixel-difference score.
//
// Usage (from siboltrack-pitch/):
//   node tools/qa/qa.mjs                    full check
//   node tools/qa/qa.mjs --only=cover,hook  only these slide ids
//   node tools/qa/qa.mjs --viewports        also check 1280x800 and 1024x768 letterboxing
//   node tools/qa/qa.mjs --export           also write exports/png/*.png and exports/SibolTrack-Pitch.pdf
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..', '..');
const OUT = join(ROOT, 'tools', 'qa', 'out');
const FIGMA = resolve(ROOT, '..', 'design', 'pitch', 'export', 'pages');
const EXPORTS = join(ROOT, 'exports');
const DECK = pathToFileURL(join(ROOT, 'index.html')).href;
const argv = process.argv.slice(2);
const has = n => argv.includes(`--${n}`);
const only = argv.find(a => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const MIN_FONT = 20;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'compare'), { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
await ctx.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : (errors.push('blocked request: ' + r.request().url()), r.abort())));
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('page error: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('requestfailed', r => errors.push('failed: ' + r.url()));

await page.goto(DECK + '?static=1');
await page.waitForFunction(() => window.__deckReady === true, null, { timeout: 30000 });
const verify = await page.evaluate(() => window.DECK.verify());
if (verify.length) errors.push(...verify.map(v => 'DECK.verify: ' + v));

const slides = (await page.evaluate(() => [...document.querySelectorAll('.reveal .slides > section')].map((s, i) => ({ i, id: s.id, appx: s.hasAttribute('data-appendix'), numbered: s.dataset.chrome !== '0' })))).filter((s) => s.id !== 'intro'); // the intro ad has no Figma page
const main = slides.filter(s => !s.appx), appx = slides.filter(s => s.appx);
const numbered = main.filter(s => s.numbered);   // the end card (data-chrome="0") is a main slide without a page number
// The deck's file names (exports/png) follow the running order. The Figma exports were numbered before slide 05a was added:
// 05a-planted.png is its own file and every page after it keeps its old number (field is 06 in the deck, 05-field.png in Figma).
const FIGMA_EXTRA = new Set(['planted']);   // slides that have a Figma export with an "a" number, not part of the old 13
const figmaName = s => {
  if (s.appx) return `Q${String(appx.indexOf(s) + 1).padStart(2, '0')}-${s.id}.png`;
  if (s.id === 'planted') return '05a-planted.png';
  const before = main.slice(0, main.indexOf(s)).filter(m => FIGMA_EXTRA.has(m.id)).length;   // Figma page numbers skip the added slides
  return `${String(main.indexOf(s) + 1 - before).padStart(2, '0')}-${s.id}.png`;
};
const exportName = s => (s.appx ? figmaName(s) : `${String(main.indexOf(s) + 1).padStart(2, '0')}-${s.id}.png`);
// The other Figma pages still read "NN / 13" while the deck reads "NN / 14", so the page number is masked in the pixel diff
// (a solid patch drawn over both images) rather than loosening the threshold.
const MASK = [[1700, 984, 220, 52]];
const report = [];

for (const s of slides) {
  if (only && !only.includes(s.id)) continue;
  await page.evaluate(i => Reveal.slide(i), s.i);
  await page.waitForTimeout(350);
  const probs = await page.evaluate(({ id, appx, minFont, nMain, mainIdx, isNumbered }) => {
    const sec = document.getElementById(id), S = sec.getBoundingClientRect(), k = S.width / 1920, p = [];
    for (const img of sec.querySelectorAll('img')) if (!img.complete || !img.naturalWidth) p.push('broken image ' + img.getAttribute('src'));
    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('.bg-glow,.bg-contour,.bg-vignette,[data-bleed],aside.notes,svg')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const x = (r.left - S.left) / k, y = (r.top - S.top) / k, w = r.width / k, h = r.height / k;
      if (x < -1 || y < -1 || x + w > 1921 || y + h > 1081) p.push(`outside frame: <${el.tagName.toLowerCase()} class="${el.className.baseVal ?? el.className}"> ${Math.round(x)},${Math.round(y)} ${Math.round(w)}x${Math.round(h)}`);
      if (!appx && el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !el.closest('.ai-concept,.ailabel,.browser,.phone,[data-small]')) {
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < minFont) p.push(`text under ${minFont}px (${fs}px): "${el.textContent.trim().slice(0, 40)}"`);
      }
    }
    for (const el of sec.querySelectorAll('[data-k]')) if (!el.textContent.trim()) p.push('unfilled [data-k] ' + el.dataset.k);
    if (!appx && isNumbered) { const c = sec.querySelector('.chrome-num'); const want = `${String(mainIdx + 1).padStart(2, '0')} / ${nMain}`; if (!c || c.textContent !== want) p.push(`page number: want "${want}", got "${c && c.textContent}"`); }
    else if (sec.querySelector('.chrome-num')) p.push(appx ? 'Q&A page must not show a page number' : 'the end card must not show a page number');
    return p;
  }, { id: s.id, appx: s.appx, minFont: MIN_FONT, nMain: numbered.length, mainIdx: numbered.indexOf(s), isNumbered: s.numbered });
  const shot = join(OUT, `${s.id}.png`);
  await page.screenshot({ path: shot });
  // side-by-side with the approved Figma page + a pixel difference score
  let score = null;
  const fig = join(FIGMA, figmaName(s));
  if (existsSync(fig)) {
    const cmp = await ctx.newPage();
    await cmp.setViewportSize({ width: 1920, height: 580 });
    const a = 'data:image/png;base64,' + readFileSync(fig).toString('base64'), b = 'data:image/png;base64,' + readFileSync(shot).toString('base64');
    await cmp.setContent(`<body style="margin:0;background:#222;font:600 16px system-ui;color:#fff"><div style="display:flex;gap:0"><figure style="margin:0"><img src="${a}" width="960"><figcaption style="padding:6px">Figma · ${figmaName(s)}</figcaption></figure><figure style="margin:0"><img src="${b}" width="960"><figcaption style="padding:6px">Deck · ${s.id}</figcaption></figure></div></body>`);
    await cmp.waitForTimeout(150);
    score = await cmp.evaluate(async ([a, b, M]) => {
      const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
      const [A, B] = await Promise.all([load(a), load(b)]);
      const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
      const mask = () => { x.fillStyle = '#f0f'; for (const [mx, my, mw, mh] of M) x.fillRect(mx * W / 1920, my * H / 1080, mw * W / 1920, mh * H / 1080); };
      x.drawImage(A, 0, 0, W, H); mask(); const da = x.getImageData(0, 0, W, H).data; x.drawImage(B, 0, 0, W, H); mask(); const db = x.getImageData(0, 0, W, H).data;
      let off = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 90) off++;
      return Math.round((off / (W * H)) * 1000) / 10;
    }, [a, b, MASK]);
    await cmp.screenshot({ path: join(OUT, 'compare', `${s.id}.png`) });
    await cmp.close();
  } else probs.push('no Figma export to compare: ' + figmaName(s));
  report.push({ id: s.id, diff: score, probs });
}

// stage tools (only on a full run)
if (!only) {
  const tool = await page.evaluate(async () => {
    const p = [], idx = id => [...document.querySelectorAll('.reveal .slides > section')].findIndex(s => s.id === id);
    const key = (k, code) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, keyCode: code, which: code, bubbles: true }));
    Reveal.slide(idx('cta')); key('ArrowRight', 39); await new Promise(r => setTimeout(r, 100));
    if (Reveal.getCurrentSlide().id !== 'end') p.push('the clicker did not move from the last numbered slide to the end card');
    key('ArrowRight', 39); await new Promise(r => setTimeout(r, 100));
    if (Reveal.getCurrentSlide().id !== 'end') p.push('clicker walked past the end card');
    Reveal.slide(idx('why')); key('q', 81); await new Promise(r => setTimeout(r, 50));
    if (document.getElementById('qmenu').hidden) p.push('Q did not open the Q menu');
    const btn = document.querySelectorAll('#qgrid .qitem')[4]; if (btn) btn.click(); await new Promise(r => setTimeout(r, 100));
    if (!Reveal.getCurrentSlide().hasAttribute('data-appendix')) p.push('Q menu item did not open a Q&A page');
    key('Escape', 27); await new Promise(r => setTimeout(r, 100));
    if (Reveal.getCurrentSlide().id !== 'why') p.push('Esc did not return to the main slide');
    key('t', 84); await new Promise(r => setTimeout(r, 50)); if (document.getElementById('timer').hidden) p.push('T did not show the timer'); key('t', 84);
    key('d', 68); await new Promise(r => setTimeout(r, 100)); if (document.querySelector('#demo') && Reveal.getCurrentSlide().id !== 'demo') p.push('D did not jump to the demo slide');
    key('d', 68); await new Promise(r => setTimeout(r, 100)); if (document.querySelector('#demo') && Reveal.getCurrentSlide().id !== 'why') p.push('D did not jump back');
    return p;
  });
  report.push({ id: 'stage-tools', diff: null, probs: tool });
}

// motion pass (full run): play every main slide with animations on. Fails on runtime errors, and checks that each slide
// settles back to its static final state (the Figma page): animations may only play INTO the CSS state.
if (!only || has('motion')) {
  const mp = await ctx.newPage();
  const merr = [];
  mp.on('pageerror', e => merr.push('motion page error: ' + e.message));
  mp.on('console', m => { if (m.type() === 'error') merr.push('motion console: ' + m.text()); });
  await mp.goto(DECK);
  await mp.waitForFunction(() => window.__deckReady === true, null, { timeout: 30000 });
  const SETTLE = { cta: 6600 };
  const cmpPage = await ctx.newPage();
  for (const s of main) {
    if (only && !only.includes(s.id)) continue;
    await mp.bringToFront(); // a background tab gets no requestAnimationFrame, which would freeze GSAP mid-motion
    await mp.evaluate(i => Reveal.slide(i), s.i);
    await mp.waitForTimeout(SETTLE[s.id] || 3200);
    await mp.evaluate(() => document.querySelectorAll('.sibol.idle').forEach(i => { i.style.animation = 'none'; })); // freeze the idle sway for the comparison
    await mp.waitForTimeout(80);
    const moving = join(OUT, `motion-${s.id}.png`);
    await mp.screenshot({ path: moving });
    const a = 'data:image/png;base64,' + readFileSync(join(OUT, `${s.id}.png`)).toString('base64');
    const b = 'data:image/png;base64,' + readFileSync(moving).toString('base64');
    const d = await cmpPage.evaluate(async ([a, b]) => {
      const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
      const [A, B] = await Promise.all([load(a), load(b)]);
      const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(A, 0, 0, W, H); const da = x.getImageData(0, 0, W, H).data; x.drawImage(B, 0, 0, W, H); const db = x.getImageData(0, 0, W, H).data;
      let off = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 90) off++;
      return Math.round((off / (W * H)) * 1000) / 10;
    }, [a, b]);
    const r = report.find(x => x.id === s.id);
    if (r) { r.motion = d; if (d > 2) r.probs.push(`after its motion the slide does not settle on the static final state (diff ${d}%)`); }
  }
  // interactions: the scratch test and the fake-GPS card replay; clicking Sibol hops without changing slide
  await mp.bringToFront();
  const act = await mp.evaluate(async () => {
    const p = [], idx = id => [...document.querySelectorAll('.reveal .slides > section')].findIndex(s => s.id === id), wait = ms => new Promise(r => setTimeout(r, ms));
    Reveal.slide(idx('ledgers')); await wait(300); document.querySelector('#ledgers .scratch').click(); await wait(2900);
    if (getComputedStyle(document.querySelector('#ledgers .sib-stressed')).opacity !== '1') p.push('scratch test replay did not end on Sibol Nanghihina');
    Reveal.slide(idx('geoseal')); await wait(300); document.querySelector('#geoseal .fake-gps').click(); await wait(900);
    Reveal.slide(idx('cover')); await wait(2600); document.querySelector('#cover .sibol').click(); await wait(800);
    if (Reveal.getCurrentSlide().id !== 'cover') p.push('clicking Sibol changed the slide');
    return p;
  });
  report.push({ id: 'interactions', diff: null, probs: act });
  errors.push(...merr);
  // speaker notes fit each main slide's time budget (140 words a minute, +15%)
  const notes = await mp.evaluate(() => [...document.querySelectorAll('.reveal .slides > section:not([data-appendix])')].map(s => ({ id: s.id, t: Number(s.dataset.time), w: (s.querySelector('aside.notes')?.textContent || '').trim().split(/\s+/).filter(Boolean).length })));
  const over = notes.filter(n => !n.w || n.w > Math.ceil(n.t * 140 / 60 * 1.15) + (n.id === 'demo' ? 30 : 0)).map(n => `${n.id}: ${n.w} words for ${n.t} s`);
  report.push({ id: 'speaker-notes', diff: null, probs: over });
  await cmpPage.close(); await mp.close();
}

if (has('viewports')) for (const [w, h] of [[1280, 800], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, `vp-${w}x${h}.png`) });
}

if (has('export')) {
  mkdirSync(join(EXPORTS, 'png'), { recursive: true });
  for (const s of slides) await new Promise(r => r(writeFileSync(join(EXPORTS, 'png', exportName(s)), readFileSync(join(OUT, `${s.id}.png`)))));
  const pdf = await ctx.newPage();
  await pdf.goto(DECK + '?print-pdf');
  await pdf.waitForFunction(() => window.__deckReady === true, null, { timeout: 60000 });
  await pdf.waitForTimeout(1500);
  await pdf.pdf({ path: join(EXPORTS, 'SibolTrack-Pitch.pdf'), width: '1920px', height: '1080px', printBackground: true });
}

await browser.close();
let fail = errors.length > 0;
for (const r of report) {
  const tag = r.probs.length ? 'FAIL' : 'ok  ';
  if (r.probs.length) fail = true;
  console.log(`${tag} ${r.id.padEnd(18)} ${r.diff === null ? '' : `diff ${String(r.diff).padStart(5)}%`}${r.motion === undefined ? '' : `  settle ${String(r.motion).padStart(4)}%`}${r.probs.length ? '\n     ' + r.probs.slice(0, 8).join('\n     ') : ''}`);
}
if (errors.length) console.log('ERRORS\n  ' + [...new Set(errors)].join('\n  '));
console.log(fail ? 'QA: FAIL' : 'QA: PASS');
process.exit(fail ? 1 : 0);
