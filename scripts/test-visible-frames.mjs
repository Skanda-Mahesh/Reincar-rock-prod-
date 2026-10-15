import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../dist/js/core.mjs', import.meta.url), 'utf8');

async function runtime({ observer = true } = {}) {
  const frames = [], observers = [], events = new Map();
  let now = 0;
  const document = {
    hidden: false,
    documentElement: { dataset: {}, addEventListener() {} },
    addEventListener(name, callback) { events.set(name, callback); }
  };
  const context = vm.createContext({
    document, location: { search: '' }, URLSearchParams,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1280, innerHeight: 900, scrollY: 0,
    addEventListener() {}, console,
    performance: { now: () => now },
    requestAnimationFrame(callback) { frames.push(callback); }
  });
  context.window = context;
  if (observer) context.IntersectionObserver = class {
    constructor(callback) { observers.push(callback); }
    observe() {}
  };
  const module = new vm.SourceTextModule(source, { context });
  await module.link(() => { throw new Error('Unexpected import'); });
  await module.evaluate();
  return {
    api: module.namespace, document,
    pending: () => frames.length,
    intersect(visible) { observers[0]([{ isIntersecting: visible }]); },
    frame() { now += 16; const batch = frames.splice(0); batch.forEach(callback => callback(now)); },
    hidden(value) { document.hidden = value; events.get('visibilitychange')(); }
  };
}

test('offscreen animation sleeps, resumes once, and unsubscribes cleanly', async () => {
  const r = await runtime();
  const seen = r.api.visibility({});
  let calls = 0;
  const stop = r.api.onVisibleFrame(seen, () => calls++);
  assert.equal(r.pending(), 0);
  r.intersect(true);
  r.intersect(true);
  assert.equal(r.pending(), 1);
  r.frame();
  assert.equal(calls, 1);
  r.intersect(false);
  r.frame();
  assert.equal(calls, 1);
  assert.equal(r.pending(), 0);
  r.intersect(true);
  r.frame();
  assert.equal(calls, 2);
  stop();
  r.frame();
  r.intersect(false);
  r.intersect(true);
  assert.equal(calls, 2);
  assert.equal(r.pending(), 0);
});

test('a hidden tab pauses the shared loop and resumes safely', async () => {
  const r = await runtime();
  let calls = 0;
  r.api.onVisibleFrame(r.api.visibility({}), () => calls++);
  r.intersect(true);
  r.frame();
  r.hidden(true);
  r.frame();
  assert.equal(calls, 1);
  assert.equal(r.pending(), 0);
  r.hidden(false);
  r.hidden(false);
  assert.equal(r.pending(), 1);
  r.frame();
  assert.equal(calls, 2);
});

test('without IntersectionObserver, animation retains its previous behavior', async () => {
  const r = await runtime({ observer: false });
  let calls = 0;
  const stop = r.api.onVisibleFrame(r.api.visibility({}), () => calls++);
  assert.equal(r.pending(), 1);
  r.frame();
  assert.equal(calls, 1);
  stop();
  r.frame();
  assert.equal(r.pending(), 0);
});
