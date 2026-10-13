// Story sections: the split-flap countdown board (+ VU ladder), the kinetic festival poster
// (stamped words, a vibrating LOUD., a spring-tilted ticket stub), the scroll-velocity ticker tapes
// and a slow parallax in the venue hum band. Everything here is decoration: real text stays in the
// DOM, the decorative layers are aria-hidden, and reduced motion gets finished, static states.
import { reducedMotion, finePointer, clamp, damp, onFrame, pointer, scroll, sound, visibility } from './core.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const still = () => reducedMotion.matches;
const loadedAt = performance.now();

function make(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

// Layout box in document coordinates, ignoring transforms, so our own motion never skews the maths.
function docBox(node) {
  let x = 0, y = 0;
  for (let n = node; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

// Cached geometry, re-read in one batch when the layout can have changed (resize, fonts, images).
const measurers = new Set();
let measureFrame = 0;
function queueMeasure() {
  if (measureFrame) return;
  measureFrame = requestAnimationFrame(() => { measureFrame = 0; measurers.forEach(read => read()); });
}
function onMeasure(read) { measurers.add(read); queueMeasure(); }
addEventListener('resize', queueMeasure, { passive: true });
addEventListener('load', queueMeasure);
document.fonts?.ready.then(queueMeasure);
if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.body);

/* ------------------------------------------------------------------ */
/* 1. Countdown: split-flap board                                      */
/* ------------------------------------------------------------------ */
const CELL = '<i class="flap-half flap-top"><b></b></i>'
  + '<i class="flap-half flap-bottom"><b></b><i class="flap-shade"></i></i>'
  + '<i class="flap-leaf"><i class="flap-face flap-front"><b></b><i class="flap-shade"></i></i>'
  + '<i class="flap-face flap-back"><b></b><i class="flap-shade"></i></i></i>';

// One flap unit: a static top/bottom pair plus a leaf that falls around the seam.
function flapCell(initial) {
  const root = make('i', 'flap', CELL);
  const [top, bottom, front, back] = root.querySelectorAll('b');
  const [bottomShade, frontShade, backShade] = root.querySelectorAll('.flap-shade');
  const leaf = root.querySelector('.flap-leaf');
  const cell = {
    root, value: initial, seq: null, durs: null, k: 0, t: 0, drawn: -1, onLand: null,
    show(value) {
      top.textContent = bottom.textContent = front.textContent = back.textContent = value;
      leaf.style.transform = '';
      bottomShade.style.opacity = frontShade.style.opacity = backShade.style.opacity = '0';
      cell.value = value;
    },
    // seq: values to pass through; durs[k]: seconds for the flip seq[k] -> seq[k+1]; t0 < 0 delays the start.
    run(seq, durs, onLand, t0 = 0) {
      Object.assign(cell, { seq, durs, onLand, k: 0, t: t0, drawn: -1 });
    },
    tick(dt) {
      if (!cell.seq) return false;
      cell.t += dt;
      if (cell.t < 0) return true;
      while (cell.t >= cell.durs[cell.k]) {
        cell.t -= cell.durs[cell.k];
        if (++cell.k >= cell.durs.length) {
          const done = cell.onLand;
          const final = cell.seq[cell.seq.length - 1];
          cell.seq = null;
          cell.show(final);
          done?.();
          return false;
        }
      }
      const from = cell.seq[cell.k], to = cell.seq[cell.k + 1];
      if (cell.drawn !== cell.k) {
        cell.drawn = cell.k;
        front.textContent = bottom.textContent = from;
        top.textContent = back.textContent = to;
        cell.value = from;
      }
      const p = cell.t / cell.durs[cell.k];
      const fall = p * p * (1.6 - 0.6 * p); // gravity: slow off the top, fast onto the stop
      leaf.style.transform = `rotateX(${(-180 * fall).toFixed(1)}deg)`;
      frontShade.style.opacity = (Math.min(1, fall * 2) * 0.6).toFixed(2);
      backShade.style.opacity = (Math.min(1, (1 - fall) * 2) * 0.6).toFixed(2);
      bottomShade.style.opacity = (Math.sin(fall * Math.PI) * 0.45).toFixed(2);
      return true;
    }
  };
  cell.show(initial);
  return cell;
}

// VU ladder: idles like a drone, slams while the board rolls, follows the sound bus when sound is on.
function vuMeter(strip) {
  const meter = $('.vu-meter', strip), lit = $('.vu-lit', strip), peakMark = $('.vu-peak', strip);
  const inert = { kick() {}, update() {} };
  if (!meter || !lit || !peakMark || still()) return inert;
  const PITCH = 11, SEGMENT = 8;
  let width = 0, segments = 1, level = 0.2, peak = 0, hold = 0, boost = 0, drawnLevel = -1, drawnPeak = -1;
  peakMark.style.left = '0'; // the static CSS position is for no-JS / reduced motion; from here it's translateX
  onMeasure(() => {
    width = meter.offsetWidth;
    segments = Math.max(1, Math.floor((width + PITCH - SEGMENT) / PITCH));
    drawnLevel = drawnPeak = -1;
  });
  return {
    kick(amount) { boost = Math.max(boost, amount); },
    update(time, dt, rolling) {
      let target = 0.24 + 0.06 * Math.sin(time * 1.7) + 0.04 * Math.sin(time * 4.3 + 1.2) + (Math.random() - 0.5) * 0.05;
      if (sound.enabled) target = 0.08 + sound.level * 1.15 + sound.kick * 0.3;
      if (rolling) target = Math.max(target, 0.72 + Math.random() * 0.24);
      target = clamp(Math.max(target, boost));
      boost = damp(boost, 0, 2.6, dt);
      level = damp(level, target, target > level ? 28 : 5, dt);
      if (level >= peak) { peak = level; hold = 0.8; }
      else if ((hold -= dt) <= 0) peak = Math.max(level, peak - dt * 0.7);
      const lit_ = Math.round(level * segments);
      const top = Math.max(lit_, Math.round(peak * segments));
      if (lit_ !== drawnLevel) {
        drawnLevel = lit_;
        lit.style.clipPath = `inset(0 ${Math.max(0, width - (lit_ * PITCH - (PITCH - SEGMENT)))}px 0 0)`;
      }
      if (top !== drawnPeak) {
        drawnPeak = top;
        peakMark.style.transform = `translateX(${Math.max(0, (top - 1) * PITCH)}px)`;
        peakMark.style.opacity = top > 0 ? '1' : '0';
      }
    }
  };
}

function initCountdown() {
  const strip = $('.countdown-strip');
  const host = $('#countdown');
  if (!strip || !host) return;
  const vu = vuMeter(strip);
  const seen = visibility(strip, '80px');
  const last = [];          // value last shown per <strong>, so updates flip from it
  let groups = [];
  let rolled = false;       // has the entrance roll run (since the strip last left the screen)?
  let inView = false;
  let rollTimer = 0;
  let outSince = 0;

  function landed(cell, final) {
    if (still()) return;
    cell.root.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(.045em)', offset: 0.3 },
      { transform: 'translateY(-.012em)', offset: 0.65 },
      { transform: 'translateY(0)' }
    ], { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
    vu.kick(final ? 1 : 0.7);
    if (!final) return;
    for (const group of groups) {
      group.board.animate([
        { transform: 'none' },
        { transform: 'translate(0,.035em) rotate(-.5deg)' },
        { transform: 'translate(0,-.012em) rotate(.3deg)' },
        { transform: 'translate(0,.005em)' },
        { transform: 'none' }
      ], { duration: 420, easing: 'ease-out' });
      group.glow.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { opacity: 0 }], { duration: 1200, easing: 'ease-out' });
    }
  }

  function roll() {
    rollTimer = 0;
    if (!groups.length || rolled) return;
    rolled = true;
    let order = 0;
    let remaining = groups.reduce((sum, group) => sum + group.cells.length, 0);
    for (const group of groups) {
      group.cells.forEach((cell, index) => {
        const target = group.value[index];
        const seq = [' '];
        if (/\d/.test(target)) {
          const steps = 8 + Math.min(order, 3) * 5; // later digits roll longer, like an odometer
          for (let k = steps; k >= 0; k--) seq.push(String((Number(target) - k + 100) % 10));
        } else seq.push(target);
        const durs = seq.slice(1).map((_, k, all) => 0.05 + 0.21 * Math.pow(k / Math.max(1, all.length - 1), 3.2));
        cell.show(' ');
        cell.run(seq, durs, () => landed(cell, --remaining === 0), -order * 0.09);
        order++;
      });
    }
  }

  function scheduleRoll() {
    if (rolled || rollTimer || still()) return;
    // If the strip is on screen at load, let the hero's entrance finish first.
    const wait = Math.max(120, 1500 - (performance.now() - loadedAt));
    rollTimer = setTimeout(roll, wait);
  }

  function build() {
    const next = [];
    $$('strong', host).forEach((strong, index) => {
      const value = strong.textContent.trim();
      const previous = last[index];
      last[index] = value;
      const board = make('span', 'flap-board');
      board.setAttribute('aria-hidden', 'true');
      const glow = make('i', 'flap-glow');
      board.append(glow);
      const from = previous ? previous.padStart(value.length, ' ').slice(-value.length) : value;
      const cells = [...value].map((char, i) => {
        const start = still() ? char : rolled ? from[i] : ' ';
        const cell = flapCell(start);
        board.append(cell.root);
        return cell;
      });
      const label = make('span', 'sr-only');
      label.textContent = value;
      strong.replaceChildren(label, board);
      strong.classList.add('is-flapped');
      next.push({ value, cells, board, glow });
    });
    groups = next;
    if (still()) return;
    if (rolled) {
      // app.mjs re-rendered (a new day): flip only the digits that changed.
      for (const group of groups) {
        let pending = group.cells.filter((cell, i) => cell.value !== group.value[i]).length;
        group.cells.forEach((cell, i) => {
          if (cell.value !== group.value[i]) cell.run([cell.value, group.value[i]], [0.3], () => landed(cell, --pending === 0), -i * 0.08);
        });
      }
    } else if (inView) scheduleRoll();
  }

  new MutationObserver(build).observe(host, { childList: true });
  build();
  if (still()) return;

  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.5;
    if (inView) {
      // Gone for a while? Roll again on the way back.
      if (rolled && outSince && performance.now() - outSince > 2500) {
        rolled = false;
        for (const group of groups) group.cells.forEach(cell => { cell.seq = null; cell.show(' '); });
      }
      outSince = 0;
      scheduleRoll();
    } else if (!entry.isIntersecting) {
      outSince = performance.now();
      clearTimeout(rollTimer);
      rollTimer = 0;
      if (!rolled) for (const group of groups) group.cells.forEach(cell => { cell.seq = null; cell.show(' '); });
    }
  }, { threshold: [0, 0.5] }).observe(strip);

  onFrame((time, dt) => {
    if (still() || !seen.visible) return;
    let rolling = false;
    for (const group of groups) for (const cell of group.cells) if (cell.tick(dt)) rolling = true;
    vu.update(time, dt, rolling);
  });
}

/* ------------------------------------------------------------------ */
/* 2. Festival poster                                                  */
/* ------------------------------------------------------------------ */
function initTicket(section) {
  const ticket = $('.gig-ticket', section);
  if (!ticket || still() || !finePointer.matches) return;
  const glare = make('span', 'gig-glare', '<i></i>');
  glare.setAttribute('aria-hidden', 'true');
  ticket.append(glare);
  const shine = glare.firstChild;
  const seen = visibility(ticket, '80px');
  let box = { x: 0, y: 0, w: 1, h: 1 }, area = { y: 0, h: 1 };
  onMeasure(() => { box = docBox(ticket); area = docBox(section); });
  const spring = { x: 0, y: 0, vx: 0, vy: 0 };
  let resting = true;
  onFrame((time, dt) => {
    if (still() || !seen.visible) return;
    let tx = 0, ty = 0;
    const docY = pointer.y + scroll.y;
    if (pointer.active && docY > area.y && docY < area.y + area.h) {
      tx = clamp((pointer.x - (box.x + box.w / 2)) / (box.w * 1.1), -1, 1);
      ty = clamp((docY - (box.y + box.h / 2)) / (box.h * 1.1), -1, 1);
    }
    // damped spring toward the pointer: a little overshoot, then it settles
    const k = 150, c = 12;
    spring.vx += ((tx - spring.x) * k - spring.vx * c) * dt;
    spring.vy += ((ty - spring.y) * k - spring.vy * c) * dt;
    spring.x += spring.vx * dt;
    spring.y += spring.vy * dt;
    const settled = Math.abs(spring.x) + Math.abs(spring.y) + Math.abs(spring.vx) + Math.abs(spring.vy) < 0.002;
    if (settled && resting) return;
    resting = settled;
    ticket.style.transform = settled ? '' : `perspective(900px) rotateX(${(-spring.y * 11).toFixed(2)}deg) rotateY(${(spring.x * 15).toFixed(2)}deg)`;
    shine.style.transform = `translate3d(${(spring.x * 28).toFixed(1)}%,${(spring.y * 28).toFixed(1)}%,0)`;
    shine.style.opacity = clamp(Math.hypot(spring.x, spring.y) * 1.1).toFixed(3);
  });
}

function initFestival() {
  const section = $('#festival');
  const paper = section && $('.gig-paper', section);
  const title = section && $('.gig-title', section);
  if (!paper || !title) return;
  const [hindustani, rock, loud, hindi] = ['hindustani', 'rock', 'loud', 'hindi'].map(name => $(`.gig-${name}`, section));
  if (!hindustani || !rock || !loud || !hindi) return;
  const cone = $('.gig-cone', section);
  const rings = cone ? $$('i', cone).map(node => ({ node, age: 9 })) : [];
  initTicket(section);
  if (still()) return;

  section.classList.add('is-armed');
  const seen = visibility(section, '120px');
  let box = { y: 0, h: 1 }, vw = innerWidth, vh = innerHeight;
  onMeasure(() => { box = docBox(section); vw = innerWidth; vh = innerHeight; });

  let live = false, punch = 0, buzz = 0, nextThump = 0, lastKick = 0, ringIndex = 0;
  const drift = { h: 0, r: 0, l: 0, hi: 0 };

  function thump(strength) {
    punch = Math.max(punch, strength);
    const ring = rings[ringIndex++ % (rings.length || 1)];
    if (ring) ring.age = 0;
  }
  // each word lands with a thud that shakes the whole sheet; LOUD. hits hardest and starts the speaker
  function impact(strength, index) {
    const a = 5 * strength;
    paper.animate([
      { transform: 'none' },
      { transform: `translate3d(${(a * 0.5).toFixed(1)}px,${a.toFixed(1)}px,0) rotate(${(0.12 * strength).toFixed(2)}deg)` },
      { transform: `translate3d(${(-a * 0.6).toFixed(1)}px,${(-a * 0.35).toFixed(1)}px,0) rotate(${(-0.1 * strength).toFixed(2)}deg)` },
      { transform: `translate3d(${(a * 0.3).toFixed(1)}px,${(a * 0.2).toFixed(1)}px,0)` },
      { transform: 'none' }
    ], { duration: 260 + 120 * strength, easing: 'cubic-bezier(.2,.7,.3,1)' });
    if (index === 2) {
      live = true;
      thump(1);
      nextThump = performance.now() / 1000 + 2.4;
    }
  }

  const stamper = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    stamper.disconnect();
    section.classList.add('is-stamped');
    // [delay s, strength]; delays match the --d custom properties in the markup, impact lands ~0.29s in
    [[0, 0.7], [0.26, 0.8], [0.52, 1.35], [0.9, 0.55]].forEach(([delay, strength], index) => {
      setTimeout(() => impact(strength, index), (delay + 0.29) * 1000);
    });
  }, { threshold: 0.35 });
  stamper.observe(title);

  onFrame((time, dt) => {
    if (still() || !seen.visible) return;
    // scroll-driven drift: the poster's lines slide against each other as the sheet passes
    const progress = clamp((vh - (box.y - scroll.y)) / (vh + box.h));
    const c = progress - 0.45;
    const amp = vw * (vw < 700 ? 0.03 : 0.055);
    // biased so the words never slide off the narrow mobile margins
    drift.h = damp(drift.h, (0.3 - c * 2) * amp, 5, dt);
    drift.r = damp(drift.r, (0.5 + c * 2.4) * amp, 5, dt);
    drift.l = damp(drift.l, -c * 1.2 * amp, 5, dt);
    drift.hi = damp(drift.hi, c, 5, dt);
    hindustani.style.transform = `translate3d(${drift.h.toFixed(1)}px,0,0)`;
    rock.style.transform = `translate3d(${drift.r.toFixed(1)}px,0,0)`;
    hindi.style.transform = `translate3d(0,${(-drift.hi * 90).toFixed(1)}px,0) rotate(${(drift.hi * 14).toFixed(2)}deg)`;

    // LOUD.: a speaker cone. Buzzes on its own; with sound on it follows level and punches on kicks.
    const on = sound.enabled;
    const kick = on ? sound.kick : 0;
    const level = on ? sound.level : 0;
    if (live) {
      if (on) { if (kick > 0.5 && lastKick <= 0.5) thump(0.5 + kick * 0.6); }
      else if (time > nextThump) { thump(0.7); nextThump = time + 2.4; }
    }
    lastKick = kick;
    buzz = damp(buzz, live ? 0.005 + level * 0.03 : 0, 6, dt);
    punch = damp(punch, 0, 6.5, dt);
    const vib = (Math.sin(time * 82) + Math.sin(time * 131 + 1.3) * 0.5) * buzz;
    const jx = (Math.random() - 0.5) * buzz * 70;
    const jy = (Math.random() - 0.5) * buzz * 70;
    loud.style.transform = `translate3d(${(drift.l + jx).toFixed(2)}px,${jy.toFixed(2)}px,0) scale(${(1 + vib + punch * 0.065).toFixed(4)})`;
    if (cone) cone.style.transform = `scale(${(1 + punch * 0.14 + vib * 3).toFixed(4)})`;
    for (const ring of rings) {
      if (ring.age > 1) continue;
      ring.age += dt / 0.95;
      const a = Math.min(ring.age, 1);
      ring.node.style.transform = `scale(${(0.35 + a * 1.25).toFixed(3)})`;
      ring.node.style.opacity = ((1 - a) * 0.55).toFixed(3);
    }
  });
}

/* ------------------------------------------------------------------ */
/* 3. Ticker tapes: base drift, speed + skew from scroll velocity,     */
/*    direction flips when the reader scrolls back up                  */
/* ------------------------------------------------------------------ */
function initTicker() {
  const wrap = $('.ticker-wrap');
  if (!wrap || still()) return;
  const rows = $$('.ticker', wrap).map((row, i) => ({
    row, track: $('.ticker-track', row), halves: $$('.ticker-half', row), sign: i % 2 ? -1 : 1, x: 0, w: 0, hover: false
  })).filter(r => r.track && r.halves.length === 2);
  if (!rows.length) return;
  wrap.classList.add('is-driven');
  const seen = visibility(wrap, '200px');
  for (const r of rows) {
    r.row.addEventListener('pointerenter', () => { r.hover = true; });
    r.row.addEventListener('pointerleave', () => { r.hover = false; });
  }
  onMeasure(() => {
    for (const r of rows) {
      const [first] = r.halves;
      // one half must always be wider than the viewport, or the loop would show a gap
      while (first.offsetWidth && first.offsetWidth < innerWidth * 1.15 && first.childElementCount < 300) {
        for (const half of r.halves) half.append(...[...half.children].map(node => node.cloneNode(true)));
      }
      const w = first.offsetWidth;
      if (!w) continue;
      r.x = r.w ? (r.x / r.w) * w : -w * (r.sign > 0 ? 0.08 : 0.41);
      r.w = w;
    }
  });
  let direction = 1, heading = 1, boost = 0, skew = 0, slow = 0;
  onFrame((time, dt) => {
    if (still() || !seen.visible) return;
    const v = scroll.velocity;
    if (v < -25) direction = -1;
    else if (v > 25) direction = 1;
    heading = damp(heading, direction, 4, dt);
    boost = damp(boost, Math.min(Math.abs(v) * 0.5, 2400), 5, dt);
    skew = damp(skew, clamp(v / 220, -10, 10), 6, dt);
    slow = damp(slow, rows.some(r => r.hover) ? 1 : 0, 5, dt);
    const speed = 64 * (1 - slow * 0.8) + boost;
    for (const r of rows) {
      if (!r.w) continue;
      r.x -= speed * heading * r.sign * dt;
      r.x = ((r.x % r.w) - r.w) % r.w;
      r.track.style.transform = `translate3d(${r.x.toFixed(2)}px,0,0) skewX(${(skew * r.sign).toFixed(2)}deg)`;
    }
  });
}

/* ------------------------------------------------------------------ */
/* 4. Venue: the ghost Devanagari drifts slowly behind the hum band    */
/* ------------------------------------------------------------------ */
function initVenue() {
  const ghost = $('#venue .venue-hum-ghost');
  if (!ghost || still()) return;
  const band = ghost.parentElement;
  const seen = visibility(band, '100px');
  let box = { y: 0, h: 1 }, vw = innerWidth, vh = innerHeight, x = 0;
  onMeasure(() => { box = docBox(band); vw = innerWidth; vh = innerHeight; });
  onFrame((time, dt) => {
    if (still() || !seen.visible) return;
    const progress = clamp((vh - (box.y - scroll.y)) / (vh + box.h));
    x = damp(x, (0.5 - progress) * vw * 0.16, 6, dt);
    ghost.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  });
}

for (const init of [initCountdown, initFestival, initTicker, initVenue]) {
  try { init(); } catch (error) { console.error('[story.mjs]', error); }
}
