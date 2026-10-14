// Hero sun (Artboard 2, assets/hero-sun.webp): on load its rays grow outward from the centre, once.
// The art is revealed through a clip-path polygon whose reach differs by angle: the sun is split into
// angular lanes, each with its own delay and speed, so neighbouring rays shoot out at different moments.
// Once every lane is out the clip is dropped, so nothing runs after the entrance.
// css/hero.css keeps the sun hidden until this takes over, and reveals it anyway if this never runs.
import { reducedMotion } from './core.mjs';

const art = document.querySelector('.hero-art');
if (art && !reducedMotion.matches) {
  art.classList.add('is-rays');
  art.style.clipPath = 'circle(0 at 50% 50%)';
  // Start once the image can paint, so the first rays aren't spent on an empty box.
  (art.decode ? art.decode() : Promise.resolve()).catch(() => {}).then(() => requestAnimationFrame(grow));
}

function grow(start) {
  const LANES = 30;
  const STEPS = 180;          // polygon vertices around the circle
  const FROM = 7, TO = 52;    // % of the box: the rays run from ~9% (the empty heart) to ~50% (their tips)
  const ease = t => 1 - Math.pow(1 - t, 3);
  const smooth = t => t * t * (3 - 2 * t);
  const lanes = Array.from({ length: LANES }, () => ({ delay: Math.random() * 0.4, duration: 0.9 + Math.random() * 0.3 }));
  const offset = Math.random();
  // Each vertex sits between two lane centres; a narrow smoothstep keeps lanes distinct but seamless.
  const vertices = Array.from({ length: STEPS }, (_, k) => {
    const angle = (k / STEPS) * Math.PI * 2;
    const position = (k / STEPS) * LANES + offset;
    const index = Math.floor(position);
    const blend = smooth(Math.min(1, Math.max(0, (position - index - 0.3) / 0.4)));
    return { x: Math.cos(angle), y: Math.sin(angle), a: lanes[index % LANES], b: lanes[(index + 1) % LANES], blend };
  });
  const end = Math.max(...lanes.map(lane => lane.delay + lane.duration));
  const reach = (lane, t) => FROM + (TO - FROM) * ease(Math.min(1, Math.max(0, (t - lane.delay) / lane.duration)));

  // The whole sun unfurls a little as it opens, and burns at full strength until the type lands on it,
  // then settles to its resting opacity (css/hero.css).
  // (Per-keyframe easing: an easing on the whole effect would bring the fade forward.)
  art.animate([
    { rotate: '-12deg', scale: '.9', opacity: 1, easing: 'cubic-bezier(.22,1,.36,1)' },
    { opacity: 1, offset: 0.6, easing: 'ease-in-out' },
    { rotate: '0deg', scale: '1', opacity: getComputedStyle(art).opacity }
  ], { duration: (end + 0.3) * 1000 });

  const frame = now => {
    const t = (now - start) / 1000;
    if (t >= end) { art.style.clipPath = ''; return; }
    let points = '';
    for (const v of vertices) {
      const r = reach(v.a, t) + (reach(v.b, t) - reach(v.a, t)) * v.blend;
      points += `${points ? ',' : ''}${(50 + r * v.x).toFixed(2)}% ${(50 + r * v.y).toFixed(2)}%`;
    }
    art.style.clipPath = `polygon(${points})`;
    requestAnimationFrame(frame);
  };
  frame(start);
}
