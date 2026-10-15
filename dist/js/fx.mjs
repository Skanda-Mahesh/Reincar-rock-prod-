// fx effects: the connective tissue. Header hide/reveal, magnetic buttons, label decode and drifting ash.
// The mouse pointer is the system's own. Styles live in css/fx.css; the shared runtime is js/core.mjs.
import { reducedMotion, finePointer, smallScreen, clamp, damp, mapRange, onFrame, pointer, scroll } from './core.mjs';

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
  let lastY = scrollY, eventY = lastY, travel = 0, queued = false;
  const setHidden = value => {
    if (value === headerState.hidden) return;
    headerState.hidden = value;
    header.classList.toggle('fx-hide', value);
  };
  const update = () => {
    queued = false;
    const y = eventY, dy = y - lastY;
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
  // scrollY is read in the event itself: inside the frame, after other effects have written styles, it forces a restyle.
  addEventListener('scroll', () => { eventY = scrollY; if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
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
   2. Magnetic buttons: every .button leans toward a nearby mouse pointer and springs back.
      Written to the `translate` property so it composes with any section transform.
      Rects are cached (page coordinates) and refreshed on resize, layout change and scroll end.
   --------------------------------------------------------------------------------------------- */
const magnet = { wake() {} };
function initMagnet() {
  if (!document.querySelector('.button:not(.ticket-link)')) return;
  const RADIUS = 70, MAX = 14, STIFFNESS = 210, DAMPING = 17;
  const items = new Map();
  let unsubscribe = null;

  function measure() {
    const seen = new Set();
    for (const el of document.querySelectorAll('.button:not(.ticket-link)')) {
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
    const live = pointer.active && motionAllowed();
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
    // Sleep once nothing is moving and the mouse has left the window.
    if (!busy && !pointer.active) { unsubscribe?.(); unsubscribe = null; }
  }

  magnet.wake = () => { measure(); unsubscribe ||= onFrame(frame); };
  // The first mouse move after a sleep wakes the springs (touch never does).
  addEventListener('pointermove', event => {
    if (!unsubscribe && event.pointerType === 'mouse' && motionAllowed()) magnet.wake();
  }, { passive: true });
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
   3. Label decode: .section-label and [data-decode] scramble through random letters and resolve into
      their text when they enter the viewport. The real text stays in an sr-only copy; the
      visual layer is aria-hidden and each final character always holds its own width.
   --------------------------------------------------------------------------------------------- */
const GLYPHS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/*'];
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
   4. Ash: a few dozen flecks and the odd ember on one fixed canvas. It fades in once the hero has
      scrolled away and drifts with scroll.
   --------------------------------------------------------------------------------------------- */
function initAsh() {
  // Phones skip the ash: redrawing a full-screen canvas every frame costs a full-screen GPU upload per frame.
  if (!motionAllowed() || smallScreen.matches || !finePointer.matches) return;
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
    for (const f of flecks) {
      f.phase += dt * f.sway;
      f.x += (f.vx + Math.sin(f.phase) * 9 * f.sway) * dt;
      f.y += f.vy * dt - drift * (f.ember ? 0.1 : 0.18);
      if (f.y > height + 12) { f.y = -12; f.x = rand(0, width); }
      else if (f.y < -12) { f.y = height + 12; f.x = rand(0, width); }
      if (f.x < -12) f.x = width + 12; else if (f.x > width + 12) f.x = -12;
      if (f.ember) {
        const flicker = 0.75 + 0.25 * Math.sin(time * 9 + f.phase * 3);
        ctx.globalAlpha = Math.min(1, f.alpha * flicker * fade);
        ctx.fillStyle = '#c18350';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * 2.6, 0, Math.PI * 2); ctx.globalAlpha *= 0.18; ctx.fill();
        ctx.globalAlpha = Math.min(1, f.alpha * flicker * fade);
        ctx.fillStyle = '#c18350';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * 0.7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = f.alpha * fade;
        ctx.fillStyle = '#ddbbb4';
        ctx.fillRect(f.x, f.y, f.size, f.size * 0.75);
      }
    }
    ctx.globalAlpha = 1;
  });
}

/* --------------------------------------------------------------------------------------------- */
// The magnet is mouse-only.
const initPointerFx = () => safely('magnet', initMagnet);
safely('header', initHeader);
safely('decode', initDecode);
if (motionAllowed()) {
  if (finePointer.matches) initPointerFx();
  else finePointer.addEventListener?.('change', function lateCursor() {
    if (!finePointer.matches || !motionAllowed()) return;
    finePointer.removeEventListener('change', lateCursor);
    initPointerFx();
  });
  // The brand-aligned layout keeps the atmosphere static.
}
