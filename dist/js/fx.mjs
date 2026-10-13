// fx effects: the connective tissue. Header hide/reveal, the ember cursor, magnetic buttons,
// Devanagari label decode and drifting ash. Styles live in css/fx.css; the shared runtime is js/core.mjs.
import { reducedMotion, finePointer, smallScreen, clamp, lerp, damp, mapRange, onFrame, pointer, scroll, sound } from './core.mjs';

const root = document.documentElement;
const body = document.body;
const header = document.querySelector('.site-header');
const menuOpen = () => body.classList.contains('menu-open');
const motionAllowed = () => !reducedMotion.matches;
const debounce = (fn, ms) => { let id = 0; return () => { clearTimeout(id); id = setTimeout(fn, ms); }; };
const safely = (name, fn) => { try { fn(); } catch (error) { console.error(`[fx:${name}]`, error); } };
const rand = (min, max) => min + Math.random() * (max - min);

/* ---------------------------------------------------------------------------------------------
   1. Header: tucks away on scroll down, returns on scroll up. Never hides near the top, while the
      mobile menu is open, while focus is inside it, or under reduced motion.
   --------------------------------------------------------------------------------------------- */
const headerState = { hidden: false };
function initHeader() {
  if (!header) return;
  let lastY = scrollY, travel = 0, queued = false;
  const setHidden = value => {
    if (value === headerState.hidden) return;
    headerState.hidden = value;
    header.classList.toggle('fx-hide', value);
  };
  const update = () => {
    queued = false;
    const y = scrollY, dy = y - lastY;
    lastY = y;
    if (!motionAllowed() || menuOpen() || header.contains(document.activeElement) || y < Math.max(160, innerHeight * 0.4)) {
      travel = 0;
      setHidden(false);
      return;
    }
    // Accumulate travel in one direction so tiny trackpad jitters don't flicker the bar.
    travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
    if (travel > 14) setHidden(true);
    else if (travel < -10) setHidden(false);
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  header.addEventListener('focusin', () => setHidden(false));
  // Reaching for the top edge with a mouse brings the bar back.
  addEventListener('pointermove', event => {
    if (headerState.hidden && event.pointerType === 'mouse' && event.clientY < 56) setHidden(false);
  }, { passive: true });
  // The mobile menu's closing transitions are "armed" only around real use, so the overlay never
  // animates on page load or when the viewport crosses the 900px breakpoint (see css/fx.css).
  let disarm = 0;
  header.querySelector('.menu-toggle')?.addEventListener('click', () => {
    clearTimeout(disarm);
    header.classList.add('fx-menu-armed');
  });
  new MutationObserver(() => {
    if (menuOpen()) { setHidden(false); clearTimeout(disarm); header.classList.add('fx-menu-armed'); }
    else if (header.classList.contains('fx-menu-armed')) {
      clearTimeout(disarm);
      disarm = setTimeout(() => header.classList.remove('fx-menu-armed'), 900);
    }
  }).observe(body, { attributes: true, attributeFilter: ['class'] });
}

/* ---------------------------------------------------------------------------------------------
   2. Ember cursor: a dot that tracks exactly, a lagging heat ring that stretches with speed,
      grows over targets and hangs a ticket-stub label off the side. Colour adapts to the surface.
   --------------------------------------------------------------------------------------------- */
const cursor = { on: false };
const INTERACTIVE = 'a[href], button:not([disabled]), summary, label[for], [role="button"], input:not([type="hidden"]), select, textarea, [data-cursor]';

function parseColor(value) {
  if (!/^(rgb|color\(srgb)/.test(value)) return null;
  const nums = value.match(/-?[\d.]+/g);
  if (!nums || nums.length < 3) return null;
  let [r, g, b, a = 1] = nums.map(Number);
  if (value.startsWith('color(')) { r *= 255; g *= 255; b *= 255; }
  return { r, g, b, a };
}
let toneCache = new WeakMap();
// Walk up to the first opaque background (skipping the controls themselves) and classify it.
function toneOf(element) {
  if (!element) return 'dark';
  if (toneCache.has(element)) return toneCache.get(element);
  let tone = 'dark';
  for (let node = element; node && node !== root; node = node.parentElement) {
    if (node.matches('a, button, summary, .button')) continue;
    const colour = parseColor(getComputedStyle(node).backgroundColor);
    if (!colour || colour.a < 0.5) continue;
    const luminance = (0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b) / 255;
    tone = luminance > 0.45 ? 'light' : colour.r > 110 && colour.r > colour.g * 1.8 ? 'red' : 'dark';
    break;
  }
  toneCache.set(element, tone);
  return tone;
}

function describe(target) {
  if (!target) return ['idle', ''];
  const custom = target.getAttribute('data-cursor');
  if (custom) return custom === 'none' ? ['hidden', ''] : ['label', custom];
  if (target.matches('a[href*="skillboxes.com"]')) return ['label', 'Tickets ↗'];
  if (target.matches('.faq-list summary')) {
    const details = target.parentElement;
    const open = details.classList.contains('js-faq') ? details.classList.contains('is-open') : details.open;
    return ['label', open ? 'Close' : 'Open'];
  }
  if (target.getAttribute('href') === '#' && !target.closest('.site-header')) return ['label', 'Top ↑'];
  return ['link', ''];
}

function initCursor() {
  const layer = document.createElement('div');
  layer.className = 'fx-cursor';
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.state = 'idle';
  layer.dataset.tone = 'dark';
  layer.innerHTML = '<div class="fx-cursor__ring"><span class="fx-cursor__ring-shape"></span></div>'
    + '<div class="fx-cursor__label"><span class="fx-cursor__chip"></span></div>'
    + '<div class="fx-cursor__dot"></div><div class="fx-cursor__sparks"></div>';
  body.append(layer);
  const ring = layer.querySelector('.fx-cursor__ring');
  const label = layer.querySelector('.fx-cursor__label');
  const chip = layer.querySelector('.fx-cursor__chip');
  const dot = layer.querySelector('.fx-cursor__dot');
  const sparks = layer.querySelector('.fx-cursor__sparks');

  let unsubscribe = null, rx = pointer.x, ry = pointer.y, target = null, state = 'idle', chipText = '';
  let stick = null, stickRect = null, seenY = scrollY, lastCheck = 0, lastX = NaN, lastY = NaN, settled = false;

  function setTarget(next) {
    target = next;
    const [nextState, text] = describe(next);
    if (nextState !== state) { state = nextState; layer.dataset.state = nextState; }
    if (text && text !== chipText) { chipText = text; chip.textContent = text; }
    stick = next && next.classList.contains('button') ? next : null;
    stickRect = stick ? stick.getBoundingClientRect() : null;
  }
  function inspect(node) {
    const element = node instanceof Element ? node : node?.parentElement ?? null;
    const next = element ? element.closest(INTERACTIVE) : null;
    if (next !== target) setTarget(next);
    const tone = toneOf(element);
    if (layer.dataset.tone !== tone) layer.dataset.tone = tone;
  }
  function enable(x, y) {
    if (cursor.on || !motionAllowed() || !finePointer.matches) return;
    cursor.on = true;
    rx = x; ry = y;
    settled = false;
    root.classList.add('fx-cursor-on');
    inspect(document.elementFromPoint(x, y));
    unsubscribe ||= onFrame(frame);
    magnet.wake();
  }
  function disable() {
    if (!cursor.on) return;
    cursor.on = false;
    root.classList.remove('fx-cursor-on');
    layer.classList.remove('is-down');
    setTarget(null);
    unsubscribe?.();
    unsubscribe = null;
  }

  function frame(time, dt) {
    if (!motionAllowed()) { disable(); return; }
    const x = pointer.x, y = pointer.y;
    // Scrolling (or the header sliding) under a still pointer changes what is beneath it:
    // re-check a few times a second while scrolling, and twice a second otherwise.
    const scrolled = scrollY !== seenY;
    if ((scrolled && time - lastCheck > 0.12) || time - lastCheck > 0.5) {
      seenY = scrollY; lastCheck = time;
      if (scrolled) toneCache = new WeakMap();
      inspect(document.elementFromPoint(x, y));
      if (stick) stickRect = stick.getBoundingClientRect();
    }
    let tx = x, ty = y;
    if (stickRect) { // the ring leans toward the centre of a hovered button
      tx = lerp(x, stickRect.left + stickRect.width / 2, 0.2);
      ty = lerp(y, stickRect.top + stickRect.height / 2, 0.2);
    }
    rx = damp(rx, tx, 15, dt);
    ry = damp(ry, ty, 15, dt);
    const lagX = tx - rx, lagY = ty - ry;
    const kick = sound.enabled ? sound.kick * 0.22 : 0;
    // At rest (pointer still, ring settled, no kick) there is nothing to write.
    if (x === lastX && y === lastY && Math.abs(lagX) + Math.abs(lagY) < 0.02 && kick < 0.001 && settled) return;
    settled = Math.abs(lagX) + Math.abs(lagY) < 0.02 && kick < 0.001;
    lastX = x; lastY = y;
    const stretch = Math.min(Math.hypot(lagX, lagY) / 110, state === 'idle' ? 0.34 : 0.1);
    const angle = Math.atan2(lagY, lagX);
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx.toFixed(2)}px,${ry.toFixed(2)}px,0) rotate(${angle.toFixed(3)}rad) scale(${(1 + stretch + kick).toFixed(3)},${(1 - stretch * 0.45 + kick).toFixed(3)})`;
    label.style.transform = `translate3d(${rx.toFixed(2)}px,${ry.toFixed(2)}px,0)`;
  }

  // Click: a burst of sparks and a shock ring, all transform/opacity via WAAPI.
  function burst(x, y) {
    const count = 9;
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('i');
      spark.className = 'fx-spark';
      sparks.append(spark);
      const angle = (i / count) * 360 + rand(-14, 14);
      const reach = rand(26, 54);
      const fall = rand(4, 14);
      spark.animate([
        { transform: `translate(${x}px,${y}px) rotate(${angle}deg) translateX(6px) scaleX(1)`, opacity: 1 },
        { transform: `translate(${x}px,${y + fall}px) rotate(${angle}deg) translateX(${reach}px) scaleX(.15)`, opacity: 0 }
      ], { duration: rand(420, 680), easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => spark.remove();
    }
    const shock = document.createElement('i');
    shock.className = 'fx-shock';
    sparks.append(shock);
    shock.animate([
      { transform: `translate(${x}px,${y}px) scale(.25)`, opacity: 0.9 },
      { transform: `translate(${x}px,${y}px) scale(1.5)`, opacity: 0 }
    ], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => shock.remove();
  }

  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') { disable(); return; }
    if (!cursor.on) enable(event.clientX, event.clientY);
  }, { passive: true });
  document.addEventListener('pointerover', event => {
    if (cursor.on && event.pointerType === 'mouse') inspect(event.target);
  }, { passive: true });
  addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') { disable(); return; }
    if (!cursor.on) return;
    layer.classList.add('is-down');
    burst(event.clientX, event.clientY);
  }, { passive: true });
  addEventListener('pointerup', () => layer.classList.remove('is-down'), { passive: true });
  // Leaving the window (no related target) or losing focus hands the cursor back to the OS.
  addEventListener('pointerout', event => { if (!event.relatedTarget && event.pointerType === 'mouse') disable(); }, { passive: true });
  addEventListener('blur', disable);
  document.addEventListener('visibilitychange', () => { if (document.hidden) disable(); });
  // FAQ open/close flips the label: re-read it after app.mjs has handled the click.
  document.addEventListener('click', () => { if (target) setTimeout(() => target && setTarget(target)); });
  finePointer.addEventListener?.('change', () => { if (!finePointer.matches) disable(); });
}

/* ---------------------------------------------------------------------------------------------
   3. Magnetic buttons: every .button leans toward a nearby pointer and springs back.
      Written to the `translate` property so it composes with any section transform.
      Rects are cached (page coordinates) and refreshed on resize, layout change and scroll end.
   --------------------------------------------------------------------------------------------- */
const magnet = { wake() {} };
function initMagnet() {
  const RADIUS = 70, MAX = 14, STIFFNESS = 210, DAMPING = 17;
  const items = new Map();
  let unsubscribe = null;

  function measure() {
    const seen = new Set();
    for (const el of document.querySelectorAll('.button')) {
      seen.add(el);
      let item = items.get(el);
      if (!item) {
        item = { el, x: 0, y: 0, vx: 0, vy: 0, cx: 0, cy: 0, w: 0, h: 0, moving: false, fixed: !!el.closest('.site-header') };
        items.set(el, item);
        el.classList.add('fx-magnetic');
      }
      // The header button moves with the header; only measure it while the bar is parked.
      if (item.fixed && (headerState.hidden || menuOpen())) continue;
      const rect = el.getBoundingClientRect();
      item.w = rect.width;
      item.h = rect.height;
      item.cx = rect.left + rect.width / 2 - item.x;
      item.cy = rect.top + rect.height / 2 - item.y + (item.fixed ? 0 : scrollY);
    }
    for (const [el, item] of items) if (!seen.has(el)) { el.style.translate = ''; items.delete(el); }
  }

  function frame(time, dt) {
    const live = cursor.on && pointer.active && motionAllowed();
    let busy = false;
    for (const item of items.values()) {
      let tx = 0, ty = 0;
      if (live && item.w && !(item.fixed && (headerState.hidden || menuOpen()))) {
        const cy = item.fixed ? item.cy : item.cy - scroll.y;
        const dx = pointer.x - item.cx, dy = pointer.y - cy;
        const outX = Math.abs(dx) - item.w / 2, outY = Math.abs(dy) - item.h / 2;
        if (outX < RADIUS && outY < RADIUS) {
          // Full pull over the button, easing to nothing at the edge of the field.
          const falloff = (1 - clamp(outX / RADIUS)) * (1 - clamp(outY / RADIUS));
          tx = dx * 0.3 * falloff;
          ty = dy * 0.36 * falloff;
          const length = Math.hypot(tx, ty);
          if (length > MAX) { tx *= MAX / length; ty *= MAX / length; }
        }
      }
      // Under-damped spring: a little overshoot on release reads as physical.
      item.vx += ((tx - item.x) * STIFFNESS - item.vx * DAMPING) * dt;
      item.vy += ((ty - item.y) * STIFFNESS - item.vy * DAMPING) * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      if (!tx && !ty && Math.abs(item.x) < 0.05 && Math.abs(item.y) < 0.05 && Math.abs(item.vx) < 0.5 && Math.abs(item.vy) < 0.5) {
        if (item.moving) { item.moving = false; item.x = item.y = item.vx = item.vy = 0; item.el.style.translate = ''; }
        continue;
      }
      busy = true;
      item.moving = true;
      item.el.style.translate = `${item.x.toFixed(2)}px ${item.y.toFixed(2)}px`;
    }
    // Sleep when nothing is moving and the custom cursor is off.
    if (!busy && !cursor.on) { unsubscribe?.(); unsubscribe = null; }
  }

  magnet.wake = () => { measure(); unsubscribe ||= onFrame(frame); };
  // Only re-measure while awake; waking always measures fresh.
  const measureIfAwake = () => { if (unsubscribe) measure(); };
  const remeasure = debounce(measureIfAwake, 180);
  addEventListener('resize', remeasure);
  addEventListener('scroll', remeasure, { passive: true });
  addEventListener('load', measureIfAwake);
  document.fonts?.ready.then(measureIfAwake);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(body);
  header?.addEventListener('transitionend', event => { if (event.target === header) measureIfAwake(); });
}

/* ---------------------------------------------------------------------------------------------
   4. Label decode: .section-label and [data-decode] scramble through Devanagari and resolve into
      their Latin text when they enter the viewport. The real text stays in an sr-only copy; the
      visual layer is aria-hidden and each final character always holds its own width.
   --------------------------------------------------------------------------------------------- */
// Letters only: the bundled Rozha One subset draws Devanagari digits as Latin numerals.
const GLYPHS = [...'अआइईउऊएऐओऔकखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह'];
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
const decodeCells = new WeakMap();
const segmenter = 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = text => segmenter ? Array.from(segmenter.segment(text), s => s.segment) : [...text];

function prepareDecode(el) {
  if (el.dataset.fxDecode || el.querySelector('a, button, input, select, textarea, summary')) return false;
  if (!el.textContent.trim()) return false;
  const insideHidden = !!el.closest('[aria-hidden="true"]');
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const cells = [];
  const make = (className, text) => {
    const span = document.createElement('span');
    span.className = className;
    if (text != null) span.textContent = text;
    return span;
  };
  for (const node of nodes) {
    if (!node.nodeValue.trim() || node.parentElement.closest('.sr-only')) continue;
    // Devanagari already in the label stays as written: splitting it would break conjuncts and matras.
    if (/[ऀ-ॿ]/.test(node.nodeValue)) continue;
    const fragment = document.createDocumentFragment();
    if (!insideHidden) fragment.append(make('sr-only', node.nodeValue));
    const visual = make('fx-decode');
    visual.setAttribute('aria-hidden', 'true');
    for (const part of node.nodeValue.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { visual.append(part); continue; }
      const word = make('fx-dw');
      for (const character of graphemes(part)) {
        const cell = make('fx-dc');
        cell.append(make('fx-dc__f', character));
        if (/[\p{L}\p{N}]/u.test(character)) {
          const g = make('fx-dc__g', glyph());
          cell.append(g);
          cells.push({ cell, g, at: Infinity, next: 0, done: false });
        } else cell.classList.add('is-static');
        word.append(cell);
      }
      visual.append(word);
    }
    fragment.append(visual);
    node.replaceWith(fragment);
  }
  if (!cells.length) return false;
  el.dataset.fxDecode = 'ready';
  decodeCells.set(el, cells);
  return true;
}

function runDecode(el) {
  const cells = decodeCells.get(el);
  if (!cells || el.dataset.fxDecode !== 'ready') return;
  el.dataset.fxDecode = 'running';
  const start = performance.now() + (Number(el.dataset.delay) || 0) + 160;
  const step = clamp(620 / cells.length, 22, 60);
  cells.forEach((cell, i) => { cell.at = start + i * step + rand(0, 200); });
  const stop = onFrame(() => {
    const now = performance.now();
    let pending = 0;
    for (const cell of cells) {
      if (cell.done) continue;
      if (now >= cell.at) { cell.done = true; cell.cell.classList.add('is-set'); continue; }
      pending++;
      if (now >= cell.next) { cell.g.textContent = glyph(); cell.next = now + rand(45, 90); }
    }
    if (!pending) { stop(); el.dataset.fxDecode = 'done'; }
  });
}

function initDecode() {
  if (!motionAllowed() || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      runDecode(entry.target);
    }
  }, { threshold: 0.6, rootMargin: '0px 0px -8% 0px' });
  for (const el of document.querySelectorAll('.section-label, [data-decode]')) {
    if (prepareDecode(el)) observer.observe(el);
  }
}

/* ---------------------------------------------------------------------------------------------
   5. Ash: a few dozen flecks and the odd ember on one fixed canvas. It fades in once the hero has
      scrolled away (the hero has its own fire), drifts with scroll, and flares on the kick drum.
   --------------------------------------------------------------------------------------------- */
function initAsh() {
  if (!motionAllowed()) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-ash';
  canvas.setAttribute('aria-hidden', 'true');
  body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width = 0, height = 0, fade = 0, drawn = false;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth; height = innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = false;
  };
  resize();
  addEventListener('resize', debounce(resize, 150));
  const spawn = anywhere => {
    const ember = Math.random() < 0.14;
    return {
      ember,
      x: rand(0, width),
      y: anywhere ? rand(0, height) : ember ? height + 10 : -10,
      size: ember ? rand(1, 2.3) : rand(0.7, 2.1),
      vy: ember ? -rand(16, 40) : rand(7, 20),
      vx: rand(-4, 4),
      sway: rand(0.4, 1.3),
      phase: rand(0, Math.PI * 2),
      alpha: ember ? rand(0.45, 0.85) : rand(0.12, 0.34)
    };
  };
  let flecks = Array.from({ length: smallScreen.matches ? 16 : 34 }, () => spawn(true));
  smallScreen.addEventListener?.('change', () => { flecks = Array.from({ length: smallScreen.matches ? 16 : 34 }, () => spawn(true)); });

  onFrame((time, dt) => {
    if (!motionAllowed()) { if (drawn) { ctx.clearRect(0, 0, width, height); drawn = false; } return; }
    const want = menuOpen() ? 0 : mapRange(scroll.y, innerHeight * 0.45, innerHeight * 1.1, 0, 1);
    fade = damp(fade, want, 3.5, dt);
    if (fade < 0.01) { if (drawn) { ctx.clearRect(0, 0, width, height); drawn = false; } return; }
    ctx.clearRect(0, 0, width, height);
    drawn = true;
    const drift = clamp(scroll.velocity, -2500, 2500) * dt;
    const heat = sound.enabled ? sound.level * 0.6 + sound.kick : 0;
    for (const f of flecks) {
      f.phase += dt * f.sway;
      f.x += (f.vx + Math.sin(f.phase) * 9 * f.sway) * dt;
      f.y += f.vy * dt * (f.ember ? 1 + heat : 1) - drift * (f.ember ? 0.1 : 0.18);
      if (f.y > height + 12) { f.y = -12; f.x = rand(0, width); }
      else if (f.y < -12) { f.y = height + 12; f.x = rand(0, width); }
      if (f.x < -12) f.x = width + 12; else if (f.x > width + 12) f.x = -12;
      if (f.ember) {
        const flicker = 0.75 + 0.25 * Math.sin(time * 9 + f.phase * 3);
        ctx.globalAlpha = Math.min(1, f.alpha * flicker * fade * (1 + heat));
        ctx.fillStyle = '#ff6a1f';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * 2.6, 0, Math.PI * 2); ctx.globalAlpha *= 0.18; ctx.fill();
        ctx.globalAlpha = Math.min(1, f.alpha * flicker * fade * (1 + heat));
        ctx.fillStyle = '#ffc48a';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * 0.7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = f.alpha * fade;
        ctx.fillStyle = '#c9b597';
        ctx.fillRect(f.x, f.y, f.size, f.size * 0.75);
      }
    }
    ctx.globalAlpha = 1;
  });
}

/* --------------------------------------------------------------------------------------------- */
// Cursor and magnet are mouse-only; the magnet must exist before the cursor can wake it.
const initPointerFx = () => { safely('magnet', initMagnet); safely('cursor', initCursor); };
safely('header', initHeader);
safely('decode', initDecode);
if (motionAllowed()) {
  if (finePointer.matches) initPointerFx();
  else finePointer.addEventListener?.('change', function lateCursor() {
    if (!finePointer.matches || !motionAllowed()) return;
    finePointer.removeEventListener('change', lateCursor);
    initPointerFx();
  });
  safely('ash', initAsh);
}
