import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const sources = await Promise.all(['core', 'ticket', 'lineup', 'story'].map(name => readFile(new URL(`../dist/js/${name}.mjs`, import.meta.url), 'utf8')));
const flush = () => new Promise(resolve => setImmediate(resolve));

function element(rect = { left: 0, top: 0, width: 400, height: 600 }) {
  const classes = new Set(), listeners = new Map(), properties = {}, animations = [];
  let writes = 0;
  const style = new Proxy({ setProperty(name, value) { properties[name] = value; writes++; } }, {
    set(target, key, value) { target[key] = value; writes++; return true; }
  });
  return {
    style, properties, animations, writes: () => writes,
    classList: { add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)), contains: name => classes.has(name), toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } },
    addEventListener(name, callback) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(callback); },
    removeEventListener(name, callback) { listeners.set(name, (listeners.get(name) || []).filter(listener => listener !== callback)); },
    trigger(name, event = {}) { listeners.get(name)?.forEach(callback => callback(event)); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect: () => ({ ...rect, bottom: rect.top + rect.height }),
    setAttribute() {}, removeAttribute() {}, contains: () => false,
    animate() { const animation = { cancel() {}, onfinish: null }; animations.push(animation); return animation; }
  };
}

async function runtime(kind, { mobile = true, unrevealed = false, deferredImages = false, decodeImages = true, reduced = false, intersection = true } = {}) {
  const frames = new Map(), observers = [], queries = new Map(), timers = new Map(), windowEvents = new Map();
  let now = 0, next = 0, mutation;
  const root = element(), section = element({ left: 0, top: 2000, width: 1280, height: 4000 });
  root.dataset = {};
  const ticket = element(), stage = element(), shadow = element(), cta = element(), stub = element(), foil = element();
  const images = Array.from({ length: 7 }, () => {
    let resolveDecode, rejectDecode;
    const decoded = deferredImages && decodeImages ? new Promise((resolve, reject) => { resolveDecode = resolve; rejectDecode = reject; }) : Promise.resolve();
    const img = Object.assign(element(), {
      loading: 'lazy', complete: !deferredImages, decodes: 0,
      finishLoad() { this.complete = true; this.trigger('load'); },
      finishDecode() { this.complete = true; resolveDecode?.(); },
      rejectDecode() { rejectDecode?.(new Error('Image decode failed')); },
      fail() { this.complete = true; this.trigger('error'); this.rejectDecode(); },
    });
    if (decodeImages) img.decode = function () { this.decodes++; return decoded; };
    return img;
  });
  const bands = Array.from({ length: 4 }, (_, i) => element({ left: 1280 * (i + 1), top: 0, width: 1200, height: 650 }));
  bands.forEach((band, i) => { band.querySelectorAll = selector => selector === 'img' ? images.slice(i * 2, i * 2 + 2) : []; });
  const intro = element(), film = element();
  const strip = element(), host = element(), strong = element();
  strong.textContent = '31';
  strong.replaceChildren = () => {};
  host.querySelectorAll = () => [strong];
  function makeElement() {
    const node = element();
    node.append = () => {};
    const chars = Array.from({ length: 4 }, () => element());
    const shades = Array.from({ length: 3 }, () => element());
    const leaf = element();
    node.querySelectorAll = selector => selector === 'b' ? chars : selector === '.flap-shade' ? shades : [];
    node.querySelector = selector => selector === '.flap-leaf' ? leaf : null;
    return node;
  }
  if (!unrevealed) { bands.forEach(band => band.classList.add('is-in')); intro.classList.add('is-in'); }
  Object.assign(stage, { clientWidth: 1280, clientHeight: 700 });
  Object.assign(film, { clientHeight: 650, scrollWidth: 6400 });
  section.querySelector = selector => ({ '.ticket-stage': stage, '.ticket-cta': cta, '.lineup-stage': stage, '.lineup-film': film, '.lineup-intro': intro })[selector] || null;
  section.querySelectorAll = selector => selector === 'img' ? images : selector === '.lineup-band' ? bands : [];
  stage.querySelector = selector => ({ '.ticket': ticket, '.ticket-shadow': shadow })[selector] || null;
  ticket.querySelector = selector => selector === '.ticket-stub' ? stub : null;
  ticket.querySelectorAll = () => [foil];
  const query = text => {
    if (!queries.has(text)) {
      const listeners = [];
      queries.set(text, { matches: text.includes('prefers-reduced') ? reduced : text.includes('max-width') ? mobile : text.includes('min-width') || text.includes('pointer: fine') ? !mobile : false,
        addEventListener(name, callback) { if (name === 'change') listeners.push(callback); },
        change(matches) { this.matches = matches; listeners.forEach(callback => callback({ matches })); } });
    }
    return queries.get(text);
  };
  const document = { hidden: false, documentElement: root, addEventListener() {},
    createElement: makeElement,
    querySelector: selector => selector === '#tickets' && kind === 'ticket' ? section : kind === 'story' ? ({ '.countdown-strip': strip, '#countdown': host })[selector] || null : null,
    getElementById: id => id === 'lineup' && kind === 'lineup' ? section : null };
  const context = vm.createContext({ document, location: { search: '' }, URLSearchParams, matchMedia: query,
    innerWidth: mobile ? 390 : 1280, innerHeight: 900, devicePixelRatio: 1, scrollX: 0, scrollY: 0,
    addEventListener(name, callback) { if (!windowEvents.has(name)) windowEvents.set(name, []); windowEvents.get(name).push(callback); }, console, performance: { now: () => now },
    getComputedStyle: () => ({ flexDirection: mobile ? 'column' : 'row', top: '80px' }),
    requestAnimationFrame(callback) { frames.set(++next, callback); return next; },
    setTimeout(callback, delay) { timers.set(++next, { callback, at: now + delay }); return next; },
    clearTimeout(id) { timers.delete(id); },
    MutationObserver: class { constructor(callback) { mutation = callback; } observe() {} },
    IntersectionObserver: class {
      constructor(callback, options) { this.callback = callback; this.options = options; this.disconnected = false; this.targets = new Set(); observers.push(this); }
      observe(target) { this.disconnected = false; this.targets.add(target); }
      unobserve(target) { this.targets.delete(target); }
      disconnect() { this.disconnected = true; this.targets.clear(); }
    }
  });
  if (!intersection) delete context.IntersectionObserver;
  context.window = context;
  const core = new vm.SourceTextModule(sources[0], { context });
  await core.link(() => { throw Error('Unexpected core import'); }); await core.evaluate();
  const module = new vm.SourceTextModule(sources[kind === 'ticket' ? 1 : kind === 'lineup' ? 2 : 3], { context });
  await module.link(() => core); await module.evaluate();
  return { ticket, cta, stub, foil, images, observers, bands, intro, film,
    pending: () => frames.size,
    intersect(index, visible, target = section) { observers[index].callback([{ target, isIntersecting: visible, intersectionRatio: visible ? 1 : 0 }]); },
    scroll(value) { context.scrollY = value; windowEvents.get('scroll')?.forEach(callback => callback()); },
    countdown(value) { strong.textContent = value; mutation(); },
    frame(count = 1) { for (let i = 0; i < count; i++) { now += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(callback => callback(now)); } },
    timers(ms) { now += ms; const due = [...timers].filter(([, timer]) => timer.at <= now); for (const [id, timer] of due) { timers.delete(id); timer.callback(); } },
    change(text, matches) { query(text).change(matches); }
  };
}

test('desktop lineup sleeps at rest, wakes once for scrolling and stops when offscreen', async () => {
  const r = await runtime('lineup', { mobile: false });
  r.intersect(1, true);
  r.frame(600);
  assert.equal(r.pending(), 0, 'settled film must not keep a requestAnimationFrame callback alive');
  const idleWrites = r.film.writes();
  r.frame(120);
  assert.equal(r.film.writes(), idleWrites);
  r.scroll(4000); r.scroll(4050);
  assert.equal(r.pending(), 1, 'scroll bursts share one animation loop');
  r.frame();
  assert.ok(r.film.writes() > idleWrites);
  r.frame(600);
  assert.equal(r.pending(), 0);
  r.intersect(1, false);
  r.scroll(5000); r.frame(2);
  assert.equal(r.pending(), 0, 'scrolling outside the lineup must not wake it');
  assert.ok(r.bands.every(band => !band.classList.contains('is-near')));
  r.intersect(1, true); r.frame(2);
  assert.ok(r.bands.some(band => band.classList.contains('is-near')), 'returning at the same pan must restore nearby layers');
  assert.equal(r.pending(), 0);
});

test('desktop pan reaches within five percent of its destination in about 200ms', async () => {
  const r = await runtime('lineup', { mobile: false });
  r.intersect(1, true); r.frame(600);
  r.scroll(4000); r.frame(12);
  const position = Math.abs(parseFloat(r.film.style.transform.match(/translate3d\(([-\d.]+)px/)[1]));
  r.frame(600);
  const settled = Math.abs(parseFloat(r.film.style.transform.match(/translate3d\(([-\d.]+)px/)[1]));
  assert.ok(settled > 0);
  assert.ok((settled - position) / settled < .05, 'the film must not visibly trail a stopped scroll');
});

test('only nearby band frames keep their decorative effects active on desktop and mobile', async () => {
  const film = await runtime('lineup', { mobile: false });
  film.intersect(1, true); film.frame(2);
  assert.equal(film.bands[0].classList.contains('is-near'), true);
  assert.ok(film.bands.slice(1).every(band => !band.classList.contains('is-near')));
  film.scroll(4000); film.frame(600);
  assert.equal(film.bands[1].classList.contains('is-near'), true);
  assert.ok(film.bands.slice(2).every(band => !band.classList.contains('is-near')));

  const stack = await runtime('lineup');
  stack.intersect(1, true);
  assert.ok(stack.bands.every(band => !band.classList.contains('is-near')));
  stack.intersect(4, true, stack.bands[3]);
  assert.equal(stack.bands[3].classList.contains('is-near'), true);
  stack.intersect(4, false, stack.bands[3]);
  assert.equal(stack.bands[3].classList.contains('is-near'), false);
  assert.equal(stack.pending(), 0, 'card visibility must not create a mobile animation loop');
});

test('mobile ticket stops all frame work after entrance and wakes for CTA, tap and returning stub', async () => {
  const r = await runtime('ticket');
  assert.equal(r.pending(), 0);
  r.intersect(0, true); r.intersect(1, true);
  r.frame(600);
  assert.equal(r.pending(), 0);
  const idleWrites = r.ticket.writes();
  r.frame(120);
  assert.equal(r.ticket.writes(), idleWrites);
  r.cta.trigger('focus');
  assert.equal(r.pending(), 1);
  r.frame(1);
  assert.ok(r.ticket.writes() > idleWrites);
  r.frame(600);
  assert.equal(r.pending(), 0);
  r.ticket.trigger('click');
  assert.equal(r.pending(), 1);
  assert.equal(r.stub.animations.length, 1);
  r.frame(600);
  assert.equal(r.pending(), 0);
  r.stub.animations[0].onfinish(); r.timers(5000); r.timers(500);
  assert.equal(r.stub.animations.length, 2);
  assert.equal(r.pending(), 1);
  r.frame(600);
  assert.equal(r.pending(), 0);
});

test('ticket device and motion changes resume safely, with live custom properties confined to foil leaves', async () => {
  const r = await runtime('ticket');
  r.intersect(0, true); r.intersect(1, true); r.frame(600);
  r.change('(max-width: 700px)', false);
  r.change('(hover: hover) and (pointer: fine)', true);
  r.frame(120);
  assert.equal(r.pending(), 1);
  assert.deepEqual(Object.keys(r.ticket.properties), []);
  assert.deepEqual(Object.keys(r.foil.properties).sort(), ['--fx', '--fy']);
  r.change('(prefers-reduced-motion: reduce)', true); r.frame(1);
  assert.equal(r.pending(), 0);
  assert.equal(r.ticket.style.transform, '');
  r.change('(prefers-reduced-motion: reduce)', false); r.frame(1);
  assert.equal(r.pending(), 1);
  assert.notEqual(r.ticket.style.transform, '');
  r.change('(hover: hover) and (pointer: fine)', false); r.frame(600);
  assert.equal(r.pending(), 0);
});

test('stack lineup retains lazy images; entering nearby desktop film warms them exactly once', async () => {
  const r = await runtime('lineup');
  r.intersect(2, true);
  assert.ok(r.images.every(image => image.loading === 'lazy' && image.decodes === 0));
  r.change('(min-width: 1024px) and (min-height: 560px)', true);
  r.change('(hover: hover) and (pointer: fine)', true);
  r.frame();
  assert.ok(r.images.every(image => image.loading === 'eager' && image.decodes === 1));
  assert.equal(r.observers[2].disconnected, true);
  r.intersect(2, true); r.frame();
  assert.ok(r.images.every(image => image.decodes === 1));
});

test('mobile warms only approaching cards and waits for both the logo and photo to decode before revealing', async () => {
  const r = await runtime('lineup', { unrevealed: true, deferredImages: true });
  const band = r.bands[0];
  r.intersect(0, true, r.intro);
  assert.equal(r.intro.classList.contains('is-in'), true);
  r.intersect(3, true, band);
  assert.ok(r.images.slice(0, 2).every(img => img.loading === 'eager' && img.decodes === 1));
  assert.ok(r.images.slice(2).every(img => img.loading === 'lazy' && img.decodes === 0));
  r.intersect(0, true, band);
  r.images[0].finishDecode();
  r.images[1].finishLoad();
  await flush();
  assert.equal(band.classList.contains('is-in'), false, 'load alone must not beat a pending decode');
  r.images[1].finishDecode();
  await flush();
  assert.equal(band.classList.contains('is-in'), true);
  assert.equal(r.observers[0].targets.has(band), false);
  assert.ok(r.images.slice(0, 2).every(img => img.decodes === 1));
  assert.equal(r.pending(), 0, 'image readiness must not add a frame loop');
});

test('scrolling past a loading band preserves its entrance for a return after decode', async () => {
  const r = await runtime('lineup', { unrevealed: true, deferredImages: true });
  const band = r.bands[0];
  r.intersect(0, true, band);
  r.intersect(0, false, band);
  r.images.slice(0, 2).forEach(img => img.finishDecode());
  await flush();
  assert.equal(band.classList.contains('is-in'), false);
  assert.equal(r.observers[0].targets.has(band), true);
  r.intersect(0, true, band);
  assert.equal(band.classList.contains('is-in'), true);
  assert.ok(r.images.slice(0, 2).every(img => img.decodes === 1));
});

test('a pending mobile reveal cannot run in desktop film and decoded images are reused when returning', async () => {
  const r = await runtime('lineup', { unrevealed: true, deferredImages: true });
  const band = r.bands[0];
  r.intersect(0, true, band);
  r.intersect(2, true);
  r.change('(min-width: 1024px) and (min-height: 560px)', true);
  r.change('(hover: hover) and (pointer: fine)', true);
  r.frame();
  r.images.forEach(img => img.finishDecode());
  await flush();
  assert.equal(band.classList.contains('is-in'), false);
  assert.equal(r.observers[0].targets.has(band), false);
  assert.equal(r.observers[3].targets.size, 0);
  assert.ok(r.images.every(img => img.decodes === 1));
  r.change('(hover: hover) and (pointer: fine)', false);
  r.frame();
  assert.equal(band.classList.contains('is-in'), false);
  assert.equal(r.observers[0].targets.has(band), true);
  r.intersect(0, true, band);
  assert.equal(band.classList.contains('is-in'), true);
  assert.ok(r.images.every(img => img.decodes === 1));
});

test('without image decode support, load and error settle the card without leaving it hidden', async () => {
  const r = await runtime('lineup', { unrevealed: true, deferredImages: true, decodeImages: false });
  const band = r.bands[0];
  r.intersect(0, true, band);
  r.images[0].finishLoad();
  await flush();
  assert.equal(band.classList.contains('is-in'), false);
  r.images[1].fail();
  await flush();
  assert.equal(band.classList.contains('is-in'), true);
});

test('a rejected decode waits for an outstanding request, and a failed image does not block the card', async () => {
  const r = await runtime('lineup', { unrevealed: true, deferredImages: true });
  const band = r.bands[0];
  r.intersect(0, true, band);
  r.images[0].finishDecode();
  r.images[1].rejectDecode();
  await flush();
  assert.equal(band.classList.contains('is-in'), false);
  r.images[1].fail();
  await flush();
  assert.equal(band.classList.contains('is-in'), true);
});

test('cached images reveal normally; reduced motion and missing observers keep content accessible', async () => {
  const cached = await runtime('lineup', { unrevealed: true });
  cached.intersect(3, true, cached.bands[0]);
  await flush();
  assert.equal(cached.bands[0].classList.contains('is-in'), false);
  cached.intersect(0, true, cached.bands[0]);
  assert.equal(cached.bands[0].classList.contains('is-in'), true);

  const reduced = await runtime('lineup', { unrevealed: true, deferredImages: true });
  reduced.intersect(0, true, reduced.bands[0]);
  reduced.change('(prefers-reduced-motion: reduce)', true);
  reduced.frame();
  assert.ok(reduced.bands.every(band => band.classList.contains('is-in')));
  assert.ok(reduced.images.slice(2).every(img => img.loading === 'lazy'));
  reduced.images.slice(0, 2).forEach(img => img.finishDecode());
  await flush();
  assert.equal(reduced.pending(), 0);

  const fallback = await runtime('lineup', { unrevealed: true, intersection: false });
  assert.ok(fallback.bands.every(band => band.classList.contains('is-in')));
  assert.ok(fallback.images.every(img => img.loading === 'lazy'));
});

test('countdown sleeps after its roll, then wakes for a changed day and viewport replay', async () => {
  const r = await runtime('story');
  r.intersect(0, true); r.intersect(1, true);
  assert.equal(r.pending(), 0);
  r.timers(1500);
  assert.equal(r.pending(), 1);
  r.frame(600);
  assert.equal(r.pending(), 0);
  r.frame(120);
  assert.equal(r.pending(), 0);
  r.countdown('30');
  assert.equal(r.pending(), 1);
  r.frame(120);
  assert.equal(r.pending(), 0);
  r.intersect(0, false); r.intersect(1, false); r.timers(3000);
  r.intersect(0, true); r.intersect(1, true); r.timers(120);
  assert.equal(r.pending(), 1);
  r.frame(600);
  assert.equal(r.pending(), 0);
});
