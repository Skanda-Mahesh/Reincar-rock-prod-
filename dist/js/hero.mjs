// The hero sun (Artboard 2, assets/hero-sun.webp), revealed once on load through a ragged clip-path polygon: the rays
// draw in from the bottom-left and top-right corners and close on the centre, where the logo then lands (css/hero.css
// times the type's entrance to it). The reveal is split into angular lanes with their own delay and speed, so
// neighbouring rays move at different moments. Once it is complete the clip is dropped, so nothing runs afterwards.
// The CSS keeps the sun hidden until this takes over, and reveals it anyway if this never runs.
import { reducedMotion, smallScreen } from './core.mjs';

const ease = t => 1 - Math.pow(1 - t, 3);
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.min(1, Math.max(0, t));

// Lanes around an arc; each polygon vertex blends between its two nearest lanes so the edge stays seamless.
function makeLanes(count, steps, from, to, timing) {
  const lanes = Array.from({ length: count }, timing);
  const offset = Math.random();
  const vertices = Array.from({ length: steps + 1 }, (_, k) => {
    const angle = from + (to - from) * k / steps;
    const position = (k / steps) * count + offset;
    const index = Math.floor(position);
    const blend = smooth(clamp01((position - index - 0.3) / 0.4));
    return { x: Math.cos(angle), y: Math.sin(angle), a: lanes[index % count], b: lanes[(index + 1) % count], blend };
  });
  return { lanes, vertices, end: Math.max(...lanes.map(lane => lane.delay + lane.duration)) };
}

function run(art, end, frame, settle) {
  // The sun burns at full strength while it opens, then settles to its resting opacity (from the CSS).
  // Per-keyframe easing: an easing on the whole effect would bring the fade forward.
  const animation = art.animate([
    { ...settle, opacity: 1, easing: 'cubic-bezier(.22,1,.36,1)' },
    { opacity: 1, offset: 0.6, easing: 'ease-in-out' },
    { rotate: '0deg', scale: '1', opacity: getComputedStyle(art).opacity }
  ], { duration: (end + 0.3) * 1000 });
  let frameId = 0;
  const step = now => {
    const t = (now - start) / 1000;
    if (t >= end) { art.style.clipPath = ''; return; }
    art.style.clipPath = `polygon(${frame(t)})`;
    frameId = requestAnimationFrame(step);
  };
  const start = performance.now();
  step(start);
  return () => {
    cancelAnimationFrame(frameId);
    animation.cancel();
    art.style.clipPath = '';
  };
}

const pt = (x, y) => `${x.toFixed(2)}% ${y.toFixed(2)}%`;

// Corners inward: two fronts sweep in from the bottom-left and top-right corners and meet over the centre.
// One polygon traces both quarter-discs the same way round (joined by a zero-width bridge), so they union.
function raysIn(art) {
  const MAX = 112; // % of the box: far enough from each corner that the two fronts cover all of it
  const timing = () => ({ delay: Math.random() * 0.3, duration: 1.3 + Math.random() * 0.4 });
  const fronts = [
    { cx: 0, cy: 100, ...makeLanes(12, 48, -Math.PI / 2, 0, timing) },
    { cx: 100, cy: 0, ...makeLanes(12, 48, Math.PI / 2, Math.PI, timing) }
  ];
  const end = Math.max(...fronts.map(f => f.end));
  const reach = (lane, t) => MAX * smooth(clamp01((t - lane.delay) / lane.duration));
  return run(art, end, t => fronts.map(f => [pt(f.cx, f.cy), ...f.vertices.map(v => {
    const r = reach(v.a, t) + (reach(v.b, t) - reach(v.a, t)) * v.blend;
    return pt(Math.min(101, Math.max(-1, f.cx + r * v.x)), Math.min(101, Math.max(-1, f.cy + r * v.y)));
  }), pt(f.cx, f.cy)].join(',')).join(','), { rotate: '10deg', scale: '1.1' });
}

function arm(art) {
  art.classList.add('is-rays');
  art.style.clipPath = 'polygon(0 0,0 0,0 0)';
  // Start once the image can paint, so the first rays aren't spent on an empty box.
  return (art.decode ? art.decode() : Promise.resolve()).catch(() => {});
}

if (!reducedMotion.matches) {
  const hero = document.querySelector('.hero-art');
  if (hero) {
    const ready = arm(hero);
    if (smallScreen.matches && 'IntersectionObserver' in window) {
      // A phone can restore a lower scroll position on reload. Reveal only when the sun
      // is actually on screen, and replay the same rays when returning to the hero.
      let inView = false, cancel = null, generation = 0;
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting === inView) return;
        inView = entry.isIntersecting;
        const current = ++generation;
        cancel?.();
        cancel = null;
        if (!inView) return;
        hero.style.clipPath = 'polygon(0 0,0 0,0 0)';
        ready.then(() => requestAnimationFrame(() => {
          if (inView && current === generation && !reducedMotion.matches) cancel = raysIn(hero);
        }));
      }, { threshold: .01 }).observe(hero.parentElement);
    } else ready.then(() => requestAnimationFrame(() => raysIn(hero)));
  }
}
