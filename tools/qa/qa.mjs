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

const slides = await page.evaluate(() => [...document.querySelectorAll('.reveal .slides > section')].map((s, i) => ({ i, id: s.id, appx: s.hasAttribute('data-appendix') })));
const main = slides.filter(s => !s.appx), appx = slides.filter(s => s.appx);
const figmaName = s => (s.appx ? `Q${String(appx.indexOf(s) + 1).padStart(2, '0')}-${s.id}.png` : `${String(main.indexOf(s) + 1).padStart(2, '0')}-${s.id}.png`);
const report = [];

for (const s of slides) {
  if (only && !only.includes(s.id)) continue;
  await page.evaluate(i => Reveal.slide(i), s.i);
  await page.waitForTimeout(350);
  const probs = await page.evaluate(({ id, appx, minFont, nMain, mainIdx }) => {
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
    if (!appx) { const c = sec.querySelector('.chrome-num'); const want = `${String(mainIdx + 1).padStart(2, '0')} / ${nMain}`; if (!c || c.textContent !== want) p.push(`page number: want "${want}", got "${c && c.textContent}"`); }
    else if (sec.querySelector('.chrome-num')) p.push('Q&A page must not show a page number');
    return p;
  }, { id: s.id, appx: s.appx, minFont: MIN_FONT, nMain: main.length, mainIdx: main.indexOf(s) });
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
    score = await cmp.evaluate(async ([a, b]) => {
      const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
      const [A, B] = await Promise.all([load(a), load(b)]);
      const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(A, 0, 0, W, H); const da = x.getImageData(0, 0, W, H).data; x.drawImage(B, 0, 0, W, H); const db = x.getImageData(0, 0, W, H).data;
      let off = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 90) off++;
      return Math.round((off / (W * H)) * 1000) / 10;
    }, [a, b]);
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
    if (Reveal.getCurrentSlide().id !== 'cta') p.push('clicker walked past the last main slide');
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

if (has('viewports')) for (const [w, h] of [[1280, 800], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, `vp-${w}x${h}.png`) });
}

if (has('export')) {
  mkdirSync(join(EXPORTS, 'png'), { recursive: true });
  for (const s of slides) await new Promise(r => r(writeFileSync(join(EXPORTS, 'png', figmaName(s)), readFileSync(join(OUT, `${s.id}.png`)))));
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
  console.log(`${tag} ${r.id.padEnd(18)} ${r.diff === null ? '' : `diff ${String(r.diff).padStart(5)}%`}${r.probs.length ? '\n     ' + r.probs.slice(0, 8).join('\n     ') : ''}`);
}
if (errors.length) console.log('ERRORS\n  ' + [...new Set(errors)].join('\n  '));
console.log(fail ? 'QA: FAIL' : 'QA: PASS');
process.exit(fail ? 1 : 0);
