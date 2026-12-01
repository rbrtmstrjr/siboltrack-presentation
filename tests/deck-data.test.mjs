// node --test tests/   (from siboltrack-pitch/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const ROOT = resolve(import.meta.dirname, '..');
function loadDeck() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'deck-data.js'), 'utf8'), ctx);
  return ctx.window.DECK;
}

test('DECK.verify() finds no contradictions', () => {
  assert.deepEqual([...loadDeck().verify()], []);
});

test('the 100 seedlings on slide 02 add up: 52 alive + 33 lost = 85 certified, + 15 allowed = 100', () => {
  const c = loadDeck().coa;
  assert.equal(c.alive + c.lost, c.certified);
  assert.equal(c.alive + c.lost + c.allowed, 100);
});

test('office survival on the dashboard slide is the dashboard D2 demo figure', () => {
  const o = loadDeck().office;
  assert.deepEqual([o.survival, o.pm, o.n], [80.3, 1.2, 3132]);
});

test('verify() catches a broken sum', () => {
  const D = loadDeck();
  D.coa.lost = 30;
  assert.ok(D.verify().some(e => e.startsWith('coa:')));
});

test('every [data-k] in index.html resolves to a value', () => {
  const D = loadDeck();
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const keys = [...html.matchAll(/data-k="([^"]+)"/g)].map(m => m[1]);
  for (const k of keys) assert.notEqual(D.get(k), undefined, `no data for ${k}`);
});

test('slide 05 planted: the demo numbers are registered as DEMO-BOA-D1 demo data, not field results', () => {
  const g = loadDeck().planting;
  assert.deepEqual([g.boxHa, g.recordedHa, g.seedlings, g.errLow, g.errHigh], [1.09, 1.05, 625, 2, 6]);
  assert.match(g.src, /DEMO DATA, not field results/);
  assert.match(g.src, /DEMO-BOA-D1/);
});

test('the deck has 14 numbered main slides plus the unnumbered end card, with planted right after meet', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const ids = [...html.matchAll(/<section id="([^"]+)" class="slide-main"/g)].map(m => m[1]);
  assert.equal(ids.length, 15);
  assert.equal(ids.filter(id => id !== 'end').length, loadDeck().meta.mainSlides);
  assert.equal(ids.indexOf('planted'), ids.indexOf('meet') + 1);
  assert.equal(ids.indexOf('field'), ids.indexOf('planted') + 1);
});
