// Lineup: "The Four".
// Wide screens with a fine pointer and motion allowed: the section becomes a pinned horizontal film strip.
// Native vertical scroll drives a damped pan through the band frames (no wheel hijacking), with layered
// parallax, a burn-in on each print and a stamp/ignite as each frame lands.
// Everywhere else (narrow, touch, reduced motion) it stays a stack of band cards with one-shot reveals.
// Styles: css/lineup.css (#lineup.is-film / #lineup.is-stack).
import { reducedMotion, finePointer, clamp, damp, onFrame, scroll } from './core.mjs';

const section = document.getElementById('lineup');
const stage = section?.querySelector('.lineup-stage');
const film = section?.querySelector('.lineup-film');
if (section && stage && film) init();

function init() {
  const SCROLL_PER_PX = 1; // vertical scroll px per px of horizontal pan
  const wide = matchMedia('(min-width: 1024px) and (min-height: 560px)');
  const osReduced = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = section.querySelector('.lineup-intro');
  const introChar = section.querySelector('.lineup-char');
  const cue = section.querySelector('.lineup-cue');
  const progress = {
    el: section.querySelector('.lineup-progress'),
    now: section.querySelector('.lineup-progress-now b'),
    fill: section.querySelector('.lineup-progress-fill'),
    run: section.querySelector('.lineup-progress-run'),
    ember: section.querySelector('.lineup-progress-ember'),
  };
  const bands = [...section.querySelectorAll('.lineup-band')].map(el => ({
    el,
    num: el.querySelector('.band-number'),
    ring: el.querySelector('.band-layer--ring'),
    print: el.querySelector('.band-layer--print'),
    logo: el.querySelector('.band-layer--logo'),
    burn: el.querySelector('.print-burn'),
    heat: el.querySelector('.band-heat'),
    center: 0,
    lit: false,
    inView: false,
    ready: false,
    preparing: null,
    active: false,
  }));
  const bandByElement = new Map(bands.map(band => [band.el, band]));
  const imageWork = new WeakMap();

  // Share decode work between nearby stack cards and the desktop film. A failed image must not
  // hold its entire card hidden; load/error is also the fallback for browsers without decode().
  function loaded(img) {
    if (img.complete) return Promise.resolve();
    return new Promise(resolve => {
      const finish = () => {
        img.removeEventListener('load', finish);
        img.removeEventListener('error', finish);
        resolve();
      };
      img.addEventListener('load', finish);
      img.addEventListener('error', finish);
      if (img.complete) finish();
    });
  }
  function prepareImage(img) {
    if (imageWork.has(img)) return imageWork.get(img);
    if (img.loading === 'lazy') img.loading = 'eager';
    const work = img.decode ? img.decode().catch(() => loaded(img)) : loaded(img);
    imageWork.set(img, work);
    return work;
  }
  function prepareBand(band) {
    band.preparing ||= Promise.all([...band.el.querySelectorAll('img')].map(prepareImage)).then(() => {
      band.ready = true;
      revealBand(band);
    });
  }

  let mode = '';
  let geo = null;      // cached film geometry, rebuilt by measure()
  let x = 0;           // damped pan position in px
  let renderedPan = NaN;
  let fresh = true;    // jump straight to the target on the next frame
  let visible = false;
  let unsubscribe = null;
  let current = -1;   // band shown in the progress readout
  let position = -1;  // continuous band index: -1 at the intro, 0..3 at each band
  let warmer = null, stackWarmer = null, cardVisibility = null, nearArt = false, artWarmed = false;
  function warmFilm() {
    if (mode !== 'film' || !nearArt || artWarmed) return;
    artWarmed = true;
    warmer?.disconnect();
    for (const img of section.querySelectorAll('img')) prepareImage(img);
  }

  // Inline styles this module wrote, so each frame only touches what changed and leaving film mode can undo it all.
  const written = new Map();
  function write(el, prop, value) {
    if (!el) return;
    let cache = written.get(el);
    if (!cache) written.set(el, cache = {});
    if (cache[prop] === value) return;
    cache[prop] = value;
    el.style[prop] = value;
  }

  const wantsFilm = () => wide.matches && finePointer.matches && !reducedMotion.matches;
  function activate(band, active) {
    if (band.active === active) return;
    band.active = active;
    band.el.classList.toggle('is-near', active);
  }

  // ---- Reveals (intro in both modes, band cards in stack mode) ----
  function revealBand(band) {
    // A decode may finish after scrolling away or switching to the desktop film. Save the
    // finished image, but keep the one-shot entrance for the next visible stack intersection.
    if (mode !== 'stack' || !band.inView || !band.ready) return;
    band.el.classList.add('is-in');
    revealer?.unobserve(band.el);
  }
  const revealer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const band = bandByElement.get(entry.target);
      if (band) {
        band.inView = entry.isIntersecting;
        if (mode === 'stack' && band.inView) {
          prepareBand(band);
          revealBand(band);
        }
        continue;
      }
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      revealer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }) : null;

  let observedMode = '', observedReduced = null;
  function observeReveals() {
    if (observedMode === mode && observedReduced === reducedMotion.matches) return;
    observedMode = mode;
    observedReduced = reducedMotion.matches;
    revealer?.disconnect();
    stackWarmer?.disconnect();
    cardVisibility?.disconnect();
    for (const band of bands) band.inView = false;
    const targets = mode === 'film' ? [intro] : [intro, ...bands.map(band => band.el)];
    for (const target of targets) {
      if (!target || target.classList.contains('is-in')) continue;
      if (reducedMotion.matches || !revealer) target.classList.add('is-in');
      else revealer.observe(target);
    }
    if (mode === 'stack' && !reducedMotion.matches) {
      for (const band of bands) if (!band.preparing) stackWarmer?.observe(band.el);
    }
    for (const band of bands) {
      activate(band, mode === 'stack' && !cardVisibility);
      if (mode === 'stack' && !reducedMotion.matches) cardVisibility?.observe(band.el);
    }
  }

  // ---- Visibility: run the frame loop only while the section is near the viewport ----
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      section.classList.toggle('is-visible', visible);
      if (visible) { fresh = true; renderedPan = NaN; }
      else if (mode === 'film') for (const band of bands) activate(band, false);
      syncLoop();
    }, { rootMargin: '30% 0px' }).observe(section);
    // Fetch and decode the art well before the pan needs it (horizontally clipped frames never trip lazy loading).
    warmer = new IntersectionObserver(([entry]) => {
      nearArt = entry.isIntersecting;
      warmFilm();
    }, { rootMargin: '150% 0px' });
    warmer.observe(section);
    // Warm only the approaching cards on mobile, rather than decoding the whole lineup at once.
    stackWarmer = new IntersectionObserver(entries => {
      if (mode !== 'stack') return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        prepareBand(bandByElement.get(entry.target));
        stackWarmer.unobserve(entry.target);
      }
    }, { rootMargin: '100% 0px' });
    // Keep monitoring cards after their one-shot entrance, so distant smoke/rings can sleep.
    cardVisibility = new IntersectionObserver(entries => {
      if (mode !== 'stack') return;
      for (const entry of entries) activate(bandByElement.get(entry.target), entry.isIntersecting);
    }, { rootMargin: '25% 0px' });
  } else {
    visible = true;
    nearArt = true;
    section.classList.add('is-visible');
  }

  function syncLoop() {
    const run = mode === 'film' && visible && geo;
    if (run && !unsubscribe) unsubscribe = onFrame(frame);
    else if (!run && unsubscribe) { unsubscribe(); unsubscribe = null; }
  }
  // A resting strip needs no frame callback. Native scroll wakes one shared loop.
  addEventListener('scroll', syncLoop, { passive: true });

  // ---- Mode switching ----
  function applyMode() {
    const next = wantsFilm() ? 'film' : 'stack';
    if (next !== mode) {
      // Crossing the breakpoint while reading the lineup: keep the same band on screen afterwards.
      const anchor = mode ? bandInView() : -1;
      mode = next;
      section.classList.toggle('is-film', mode === 'film');
      section.classList.toggle('is-stack', mode === 'stack');
      if (mode === 'film') enterFilm(); else leaveFilm();
      if (mode === 'film') measure();
      if (anchor >= 0) {
        if (mode === 'film' && geo) scrollTo({ top: stopScroll(anchor), behavior: 'instant' });
        else bands[anchor].el.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    } else if (mode === 'film') {
      // A window resize rescales the strip; land the reader back on the band they were looking at.
      const before = geo && { vw: geo.vw, sh: geo.sh };
      const anchor = before ? bandInView() : -1;
      measure();
      if (anchor >= 0 && geo && (geo.vw !== before.vw || geo.sh !== before.sh)) {
        scrollTo({ top: stopScroll(anchor), behavior: 'instant' });
        fresh = true;
      }
    }
    observeReveals();
    syncLoop();
  }

  // Index of the band the reader is looking at, or -1 when the section isn't under the viewport centre.
  function bandInView() {
    const box = section.getBoundingClientRect();
    if (box.top > innerHeight / 2 || box.bottom < innerHeight / 2) return -1;
    if (mode === 'film') return geo && position > -0.5 ? Math.round(clamp(position, 0, 3)) : -1;
    return bands.findIndex(band => {
      const r = band.el.getBoundingClientRect();
      return r.top <= innerHeight / 2 && r.bottom >= innerHeight / 2;
    });
  }

  // Scroll position at which band `index` sits centred in the strip.
  function stopScroll(index) {
    let top = geo.pinStart + geo.startHold;
    for (let i = 0; i <= index; i++) top += geo.lens[i];
    return Math.round(top);
  }

  function enterFilm() {
    for (const band of bands) { band.el.tabIndex = 0; band.lit = false; band.el.classList.remove('is-lit'); }
    current = -1;
    position = -1;
    fresh = true;
    warmFilm();
  }

  function leaveFilm() {
    geo = null;
    renderedPan = NaN;
    section.style.height = '';
    for (const [el, cache] of written) for (const prop in cache) el.style[prop] = '';
    written.clear();
    for (const band of bands) { band.el.removeAttribute('tabindex'); band.el.classList.remove('is-lit'); band.lit = false; }
  }

  // All layout reads happen here (on resize, font load or body size change), never inside the frame loop.
  function measure() {
    const vw = stage.clientWidth;
    const sh = film.clientHeight; // visible strip height (the stage's padding keeps it clear of the header)
    if (!vw || !sh) return;
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    const stageH = stage.clientHeight;
    const filmBox = film.getBoundingClientRect();
    const centerOf = el => { const box = el.getBoundingClientRect(); return box.left - filmBox.left + box.width / 2; };
    const centers = bands.map(band => centerOf(band.el));
    const introCenter = intro ? centerOf(intro) : vw / 2;
    const maxX = Math.max(0, film.scrollWidth - vw);
    const top = section.getBoundingClientRect().top + scrollY;

    // Stops: the intro at rest, then each band frame centred. Scroll is shared out by distance.
    const stops = [0];
    for (const center of centers) stops.push(clamp(center - vw / 2, stops.at(-1), maxX));
    const lens = stops.slice(1).map((stop, i) => (stop - stops[i]) * SCROLL_PER_PX);
    const travel = lens.reduce((sum, len) => sum + len, 0);
    const startHold = sh * 0.12;
    const endHold = sh * 0.5;
    geo = { vw, sh, pinStart: top - stickyTop, stops, lens, startHold, endHold, drift: Math.min(maxX - stops.at(-1), vw * 0.06), introCenter };
    bands.forEach((band, i) => { band.center = centers[i]; });

    // Section = the pinned stage plus the scroll distance that drives the pan.
    const height = `${Math.round(stageH + startHold + travel + endHold)}px`;
    if (section.style.height !== height) section.style.height = height;
    renderedPan = NaN;
    fresh = true;
  }

  // Each segment eases into its stop, so every band frame settles in the centre before the strip moves on.
  const settle = t => t + (t * t * (3 - 2 * t) - t) * 0.72;
  function targetX(y) {
    let s = y - geo.pinStart - geo.startHold;
    if (s <= 0) return 0;
    for (let i = 0; i < geo.lens.length; i++) {
      const len = geo.lens[i];
      if (s <= len) return geo.stops[i] + (geo.stops[i + 1] - geo.stops[i]) * settle(len ? s / len : 1);
      s -= len;
    }
    return geo.stops.at(-1) + geo.drift * clamp(s / geo.endHold);
  }

  function frame(time, dt) {
    if (!geo) return;
    const target = targetX(scroll.y);
    x = fresh ? target : damp(x, target, 18, dt);
    if (Math.abs(target - x) < 0.25 / (devicePixelRatio || 1)) x = target;
    fresh = false;
    render();
    if (x === target) { unsubscribe?.(); unsubscribe = null; }
  }

  function render() {
    const { vw, sh, stops } = geo;
    const dpr = devicePixelRatio || 1;
    const px = v => `${Math.round(v * dpr) / dpr}px`;
    const pan = Math.round(x * dpr) / dpr;
    if (pan === renderedPan) return;
    renderedPan = pan;

    write(film, 'transform', `translate3d(${-pan}px,0,0)`);

    // Intro: the big outlined 4 lags behind; the scroll cue fades once the strip starts moving.
    const introRel = (geo.introCenter - pan - vw / 2) / vw;
    write(introChar, 'transform', `translate3d(${px(-introRel * vw * 0.35)},0,0)`);
    write(cue, 'opacity', clamp(1 - pan / (vw * 0.1)).toFixed(3));

    // Continuous band index: -1 at the intro, 0..3 as each band frame centres.
    let index = 3;
    if (pan <= stops[1]) index = stops[1] > 0 ? pan / stops[1] - 1 : 0;
    else for (let k = 1; k < stops.length - 1; k++) {
      if (pan <= stops[k + 1]) { index = k - 1 + (pan - stops[k]) / Math.max(1, stops[k + 1] - stops[k]); break; }
    }
    position = index;
    const now = Math.round(clamp(index, 0, 3));
    if (now !== current) {
      current = now;
      if (progress.now) progress.now.textContent = `0${now + 1}`;
    }

    bands.forEach((band, i) => {
      const rel = (band.center - pan - vw / 2) / vw; // 0 = centred, +1 = a screen to the right
      const distance = Math.abs(rel);
      activate(band, distance <= 1.05);
      if (distance > 1.05) return; // outside the viewport plus a small prewarming margin
      const arrive = clamp((0.95 - rel) / 0.75);
      // Depth: the frame itself is the far plane; ring, numerals, print and logo ride progressively faster.
      // Leading layers only ever spill past the frame edge that is off-screen, so the clipping never shows.
      write(band.ring, 'transform', `translate3d(${px(rel * vw * 0.04)},0,0) rotate(${(rel * -30).toFixed(2)}deg)`);
      write(band.num, 'transform', `translate3d(${px(rel * vw * 0.08)},0,0)`);
      write(band.print, 'transform', `translate3d(${px(rel * vw * 0.13)},${px(distance * sh * 0.05)},0) rotate(${(rel * -4).toFixed(3)}deg)`);
      write(band.logo, 'transform', `translate3d(${px(rel * vw * 0.2)},0,0)`);
      // The char cover burns off the print, left to right, as the frame comes in.
      write(band.burn, 'transform', `translate3d(${(-9 + arrive * 109).toFixed(2)}%,0,0)`);
      write(band.heat, 'opacity', (clamp(1 - distance * 1.7) * 0.85).toFixed(3));
      if (!band.lit && arrive > 0.62) { band.lit = true; band.el.classList.add('is-lit'); }
      else if (band.lit && arrive < 0.08) { band.lit = false; band.el.classList.remove('is-lit'); }
    });

    const p = clamp(index / 3);
    write(progress.el, 'opacity', clamp((index + 1) * 2).toFixed(3));
    write(progress.fill, 'transform', `scaleX(${p.toFixed(4)})`);
    write(progress.run, 'transform', `translate3d(${(p * 100).toFixed(3)}%,0,0)`);
  }

  // Keyboard: tabbing onto a band frame scrolls the page to where that frame sits centred.
  section.addEventListener('focusin', event => {
    if (mode !== 'film' || !geo) return;
    const index = bands.findIndex(band => band.el.contains(event.target));
    if (index < 0) return;
    const top = stopScroll(index);
    if (Math.abs(scrollY - top) > 2) scrollTo({ top, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });

  // Re-measure on anything that can move the section or change the frame sizes.
  let pending = 0;
  const schedule = () => {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; applyMode(); });
  };
  addEventListener('resize', schedule, { passive: true });
  addEventListener('load', schedule);
  for (const query of [wide, finePointer, osReduced]) query.addEventListener?.('change', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  document.fonts?.ready.then(schedule);
  document.fonts?.addEventListener?.('loadingdone', schedule);

  applyMode();
}
