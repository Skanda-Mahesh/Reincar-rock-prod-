import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const sources = await Promise.all(['core', 'ticket', 'lineup', 'story'].map(name => readFile(new URL(`../dist/js/${name}.mjs`, import.meta.url), 'utf8')));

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
    trigger(name, event = {}) { listeners.get(name)?.forEach(callback => callback(event)); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect: () => ({ ...rect, bottom: rect.top + rect.height }),
    setAttribute() {}, removeAttribute() {}, contains: () => false,
    animate() { const animation = { cancel() {}, onfinish: null }; animations.push(animation); return animation; }
  };
}

async function runtime(kind, { mobile = true } = {}) {
  const frames = new Map(), observers = [], queries = new Map(), timers = new Map();
  let now = 0, next = 0, mutation;
  const root = element(), section = element({ left: 0, top: 2000, width: 1280, height: 4000 });
  root.dataset = {};
  const ticket = element(), stage = element(), shadow = element(), cta = element(), stub = element(), foil = element();
  const images = Array.from({ length: 4 }, () => ({ loading: 'lazy', decodes: 0, decode() { this.decodes++; return Promise.resolve(); } }));
  const bands = Array.from({ length: 4 }, (_, i) => element({ left: 1280 * (i + 1), top: 0, width: 1200, height: 650 }));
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
  bands.forEach(band => band.classList.add('is-in')); intro.classList.add('is-in');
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
      queries.set(text, { matches: text.includes('prefers-reduced') ? false : text.includes('max-width') ? mobile : text.includes('min-width') || text.includes('pointer: fine') ? !mobile : false,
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
    addEventListener() {}, console, performance: { now: () => now },
    getComputedStyle: () => ({ flexDirection: mobile ? 'column' : 'row', top: '80px' }),
    requestAnimationFrame(callback) { frames.set(++next, callback); return next; },
    setTimeout(callback, delay) { timers.set(++next, { callback, at: now + delay }); return next; },
    clearTimeout(id) { timers.delete(id); },
    MutationObserver: class { constructor(callback) { mutation = callback; } observe() {} },
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; this.disconnected = false; observers.push(this); }
      observe() {} unobserve() {} disconnect() { this.disconnected = true; }
    }
  });
  context.window = context;
  const core = new vm.SourceTextModule(sources[0], { context });
  await core.link(() => { throw Error('Unexpected core import'); }); await core.evaluate();
  const module = new vm.SourceTextModule(sources[kind === 'ticket' ? 1 : kind === 'lineup' ? 2 : 3], { context });
  await module.link(() => core); await module.evaluate();
  return { ticket, cta, stub, foil, images, observers,
    pending: () => frames.size,
    intersect(index, visible) { observers[index].callback([{ isIntersecting: visible, intersectionRatio: visible ? 1 : 0 }]); },
    countdown(value) { strong.textContent = value; mutation(); },
    frame(count = 1) { for (let i = 0; i < count; i++) { now += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(callback => callback(now)); } },
    timers(ms) { now += ms; const due = [...timers].filter(([, timer]) => timer.at <= now); for (const [id, timer] of due) { timers.delete(id); timer.callback(); } },
    change(text, matches) { query(text).change(matches); }
  };
}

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
