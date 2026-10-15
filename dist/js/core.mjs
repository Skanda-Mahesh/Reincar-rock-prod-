// Shared runtime for the effect modules in js/: motion preference, one requestAnimationFrame loop,
// and pointer and scroll state.
const root = document.documentElement;
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
// ?reduced-motion in the URL forces the reduced branch, for testing without OS settings.
const forceReduced = new URLSearchParams(location.search).has('reduced-motion');

export const reducedMotion = { get matches() { return forceReduced || motionQuery.matches; } };
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
export const smallScreen = matchMedia('(max-width: 700px)');

// CSS can key off :root[data-motion="reduce"] as well as the media query.
function syncMotionAttribute() { root.dataset.motion = reducedMotion.matches ? 'reduce' : 'full'; }
syncMotionAttribute();
motionQuery.addEventListener?.('change', syncMotionAttribute);

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, t) => from + (to - from) * t;
// Frame-rate independent easing toward a target; higher lambda is snappier.
export const damp = (from, to, lambda, dt) => lerp(from, to, 1 - Math.exp(-lambda * dt));
export const mapRange = (value, inMin, inMax, outMin, outMax) => lerp(outMin, outMax, clamp((value - inMin) / (inMax - inMin)));

// Viewport pixels; nx/ny are -1..1; vx/vy/speed are smoothed px per second.
export const pointer = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, vx: 0, vy: 0, speed: 0, active: false };
// y in px, velocity in px per second (smoothed).
export const scroll = { y: scrollY, velocity: 0 };

addEventListener('pointermove', event => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.nx = event.clientX / innerWidth * 2 - 1;
  pointer.ny = event.clientY / innerHeight * 2 - 1;
  pointer.active = true;
}, { passive: true });
root.addEventListener('pointerleave', () => { pointer.active = false; });

const callbacks = new Set();
let running = false, last = 0, lastX = pointer.x, lastY = pointer.y;
function tick(now) {
  if (document.hidden || !callbacks.size) { running = false; return; }
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const y = scrollY;
  scroll.velocity = damp(scroll.velocity, (y - scroll.y) / dt, 12, dt);
  scroll.y = y;
  pointer.vx = damp(pointer.vx, (pointer.x - lastX) / dt, 14, dt);
  pointer.vy = damp(pointer.vy, (pointer.y - lastY) / dt, 14, dt);
  pointer.speed = Math.hypot(pointer.vx, pointer.vy);
  lastX = pointer.x;
  lastY = pointer.y;
  for (const callback of callbacks) {
    try { callback(now / 1000, dt); } catch (error) { callbacks.delete(callback); console.error(error); }
  }
  requestAnimationFrame(tick);
}
function start() {
  if (running || document.hidden || !callbacks.size) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', start);

// Runs callback(timeSeconds, dtSeconds) every frame on the shared loop; returns an unsubscribe function.
export function onFrame(callback) {
  callbacks.add(callback);
  start();
  return () => callbacks.delete(callback);
}

// Keep the same visible animation, but remove its callback entirely while off-screen.
// Reuses visibility()'s observer so an idle page doesn't need an extra frame loop.
export function onVisibleFrame(state, callback) {
  let stop = null;
  const sync = () => {
    if (state.visible) stop ||= onFrame(callback);
    else { stop?.(); stop = null; }
  };
  const unwatch = state.subscribe(sync);
  sync();
  return () => { unwatch(); stop?.(); stop = null; };
}

// Live { visible } flag for pausing work while an element is off-screen.
export function visibility(element, rootMargin = '150px') {
  const listeners = new Set();
  const state = {
    visible: true,
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); }
  };
  if (!element || !('IntersectionObserver' in window)) return state;
  state.visible = false;
  new IntersectionObserver(([entry]) => {
    if (state.visible === entry.isIntersecting) return;
    state.visible = entry.isIntersecting;
    for (const listener of listeners) listener();
  }, { rootMargin }).observe(element);
  return state;
}
