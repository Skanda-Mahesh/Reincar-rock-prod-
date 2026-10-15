import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../dist/js/core.mjs', import.meta.url), 'utf8');

async function runtime({ observer = true } = {}) {
  const frames = [], observers = [], events = new Map(), windowEvents = new Map();
  let now = 0, y = 0, scrollReads = 0;
  const document = {
    hidden: false,
    documentElement: { dataset: {}, addEventListener() {} },
    addEventListener(name, callback) { events.set(name, callback); }
  };
  const context = vm.createContext({
    document, location: { search: '' }, URLSearchParams,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1280, innerHeight: 900, scrollX: 0,
    get scrollY() { scrollReads++; return y; },
    addEventListener(name, callback) { windowEvents.set(name, callback); }, console,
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
    scrollReads: () => scrollReads,
    scroll(value) { y = value; windowEvents.get('scroll')(); },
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

test('120 active frames do not re-read scroll position; scroll events retain velocity updates', async () => {
  const r = await runtime();
  let calls = 0;
  r.api.onFrame(() => calls++);
  const before = r.scrollReads();
  for (let i = 0; i < 120; i++) r.frame();
  assert.equal(calls, 120);
  assert.equal(r.scrollReads() - before, 0);
  r.scroll(480);
  const afterEvent = r.scrollReads();
  r.frame();
  assert.equal(r.api.scroll.y, 480);
  assert.ok(r.api.scroll.velocity > 0);
  assert.equal(r.scrollReads(), afterEvent);
});

test('finite work sleeps after completion, wakes on input, and resumes once after offscreen work', async () => {
  const r = await runtime();
  const seen = r.api.visibility({});
  let remaining = 0, calls = 0, allowed = true;
  const work = r.api.onDemandFrame(seen, () => { calls++; return --remaining > 0; }, () => allowed && remaining > 0);
  r.intersect(true);
  assert.equal(r.pending(), 0);
  remaining = 3; work.wake(); work.wake();
  for (let i = 0; i < 5; i++) r.frame();
  assert.equal(calls, 3);
  assert.equal(r.pending(), 0);
  const reads = r.scrollReads();
  for (let i = 0; i < 120; i++) r.frame();
  assert.equal(calls, 3);
  assert.equal(r.scrollReads(), reads);
  remaining = 2; work.wake();
  r.intersect(false); r.frame();
  assert.equal(calls, 3);
  r.intersect(true); r.intersect(true); r.frame();
  assert.equal(calls, 4);
  allowed = false; work.wake(); r.frame();
  assert.equal(calls, 4);
  assert.equal(r.pending(), 0);
  allowed = true; work.wake(); r.frame(); r.frame();
  assert.equal(calls, 5);
  assert.equal(r.pending(), 0);
  work.dispose(); remaining = 1; work.wake();
  r.intersect(false); r.intersect(true);
  assert.equal(r.pending(), 0);
});
