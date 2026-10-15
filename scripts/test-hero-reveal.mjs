import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../dist/js/hero.mjs', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

async function runtime({ mobile = true, reduced = false, deferred = false } = {}) {
  const frames = new Map(), classes = new Set();
  let id = 0, time = 0, observer, observed, resolveDecode;
  const decode = deferred ? new Promise(resolve => { resolveDecode = resolve; }) : Promise.resolve();
  const art = {
    parentElement: {}, style: {}, reveals: 0, cancelled: 0,
    classList: { add: name => classes.add(name) },
    decode: () => decode,
    animate() { art.reveals++; return { cancel() { art.cancelled++; } }; }
  };
  const context = vm.createContext({
    document: { querySelector: () => art }, window: { IntersectionObserver: true },
    getComputedStyle: () => ({ opacity: '.38' }),
    performance: { now: () => time },
    requestAnimationFrame(callback) { frames.set(++id, callback); return id; },
    cancelAnimationFrame(frameId) { frames.delete(frameId); },
    IntersectionObserver: class {
      constructor(callback) { observer = callback; }
      observe(element) { observed = element; }
    }
  });
  const core = new vm.SyntheticModule(['reducedMotion', 'smallScreen'], function () {
    this.setExport('reducedMotion', { matches: reduced });
    this.setExport('smallScreen', { matches: mobile });
  }, { context });
  const module = new vm.SourceTextModule(source, { context });
  await module.link(() => core);
  await module.evaluate();
  return {
    art, classes, observed: () => observed,
    pending: () => frames.size,
    resolveDecode: () => resolveDecode(),
    intersect(visible) { observer([{ isIntersecting: visible }]); },
    frame() { time += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(callback => callback(time)); }
  };
}

test('mobile observes the unclipped parent, reveals on screen and replays on return', async () => {
  const r = await runtime();
  await flush();
  assert.equal(r.observed(), r.art.parentElement);
  assert.equal(r.pending(), 0);
  r.intersect(true);
  await flush();
  r.frame();
  assert.equal(r.art.reveals, 1);
  assert.match(r.art.style.clipPath, /^polygon\(/);
  r.intersect(false);
  assert.equal(r.art.cancelled, 1);
  assert.equal(r.pending(), 0);
  r.intersect(true);
  await flush();
  r.frame();
  assert.equal(r.art.reveals, 2);
});

test('leaving before image decode finishes does not start an offscreen reveal', async () => {
  const r = await runtime({ deferred: true });
  r.intersect(true);
  r.intersect(false);
  r.resolveDecode();
  await flush();
  r.frame();
  assert.equal(r.art.reveals, 0);
  assert.equal(r.pending(), 0);
});

test('desktop keeps its load entrance and reduced motion remains static', async () => {
  const desktop = await runtime({ mobile: false });
  await flush();
  desktop.frame();
  assert.equal(desktop.art.reveals, 1);
  assert.equal(desktop.observed(), undefined);
  const reduced = await runtime({ reduced: true });
  await flush();
  assert.equal(reduced.pending(), 0);
  assert.equal(reduced.art.reveals, 0);
  assert.equal(reduced.classes.size, 0);
});
