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

test('office survival on slide 08 is the dashboard D2 demo figure', () => {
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
