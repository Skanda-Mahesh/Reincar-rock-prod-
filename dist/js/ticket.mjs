// Tickets centrepiece and footer finale. See js/core.mjs for the shared runtime.
// 1) #tickets: a foil-printed paper ticket that springs into place, tilts toward the pointer with a moving
//    specular glare (fine pointers), floats and rocks with scroll otherwise, and starts tearing its stub when
//    the Book tickets link is hovered or focused. A faint glow pulses on sound.kick while sound is on.
// 2) footer: the giant REINCAROCK wordmark burns in (an ember front sweeps across, hot text cools to ash),
//    then smoulders; embers rise on a canvas behind it (sparks fly on a second one in front) and part around the pointer.
// Without JS, or under reduced motion, nothing here runs and the CSS shows the finished static states.
import { reducedMotion, finePointer, smallScreen, clamp, damp, onFrame, pointer, scroll, sound, visibility } from './core.mjs';

// Damped spring, semi-implicit Euler with substeps so long frames stay stable.
const spring = (s, target, k, c, dt) => {
  const steps = Math.ceil(dt / 0.012), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.v += ((target - s.x) * k - s.v * c) * h;
    s.x += s.v * h;
  }
};
const body = (x = 0) => ({ x, v: 0 });
const f2 = n => n.toFixed(2);

function initTicket() {
  const section = document.querySelector('#tickets');
  const stage = section?.querySelector('.ticket-stage');
  const ticket = stage?.querySelector('.ticket');
  if (!ticket) return;
  const shadow = stage.querySelector('.ticket-shadow');
  const cta = section.querySelector('.ticket-cta');

  // Entrance pose: tipped back, twisted and low; the springs carry it home once the stage is seen.
  const rx = body(54), ry = body(-28), rz = body(-9), ty = body(180), sc = body(.9);
  let gx = 66, gy = 10, glare = .42, kick = 0, live = false, liveAt = 0, jolted = false, parked = false;

  section.classList.add('is-armed');
  const write = () => {
    ticket.style.transform = `translate3d(0,${f2(ty.x - kick * 5)}px,0) rotateX(${f2(rx.x)}deg) rotateY(${f2(ry.x)}deg) rotateZ(${f2(rz.x)}deg) scale(${(sc.x + kick * .012).toFixed(4)})`;
    const lift = Math.max(0, -ty.x);
    if (shadow) shadow.style.transform = `translate3d(${f2(-ry.x * 1.5)}px,${f2(rx.x * 1.3 + lift * .3 + 8)}px,0) scale(${(1 + lift * .003).toFixed(3)})`;
  };
  write();

  // Geometry in document coordinates; the stage itself is never transformed, so its box is stable.
  let box = { x: 0, y: 0, w: 1, h: 1 }, band = { y: 0, h: 1 };
  const measure = () => {
    const r = stage.getBoundingClientRect(), s = section.getBoundingClientRect();
    box = { x: r.left + scrollX, y: r.top + scrollY, w: r.width || 1, h: r.height || 1 };
    band = { y: s.top + scrollY, h: s.height };
  };
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure, { passive: true });
  section.addEventListener('pointerenter', measure);

  const seen = visibility(section, '200px');
  const head = section.querySelector('.tickets-head');
  if (head && 'IntersectionObserver' in window) {
    const headIo = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      headIo.disconnect();
      section.classList.add('is-head');
    }, { rootMargin: '0px 0px -12% 0px', threshold: .2 });
    headIo.observe(head);
  } else section.classList.add('is-head');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      measure();
      live = true;
      liveAt = performance.now() / 1000;
      section.classList.add('is-live');
    }, { threshold: .3 });
    io.observe(stage);
  } else { live = true; section.classList.add('is-live'); }

  // The call to action tugs the stub; a click tears it most of the way off, then it settles back.
  if (cta) {
    let tornTimer = 0;
    const peel = on => {
      stage.classList.toggle('is-peel', on);
      if (on) { ry.v -= 45; rz.v += 12; }
    };
    cta.addEventListener('pointerenter', () => peel(true));
    cta.addEventListener('pointerleave', () => peel(false));
    cta.addEventListener('focus', () => peel(true));
    cta.addEventListener('blur', () => peel(false));
    cta.addEventListener('click', () => {
      stage.classList.add('is-torn');
      rz.v += 40; ty.v -= 180;
      clearTimeout(tornTimer);
      tornTimer = setTimeout(() => stage.classList.remove('is-torn'), 1700);
    });
  }

  onFrame((t, dt) => {
    if (reducedMotion.matches) {
      if (!parked) {
        parked = true;
        ticket.style.transform = '';
        if (shadow) shadow.style.transform = '';
        section.classList.remove('is-armed');
        stage.classList.remove('is-peel', 'is-torn');
      }
      return;
    }
    if (!seen.visible || !live) return;

    const vh = innerHeight;
    const left = box.x - scrollX, top = box.y - scroll.y;
    const cx = left + box.w / 2, cy = top + box.h / 2;
    const tallCq = box.h / box.w * 100; // ticket height in cqw units
    const bandTop = band.y - scroll.y;
    const small = smallScreen.matches;
    const tracking = finePointer.matches && !small && pointer.active && pointer.y > bandTop && pointer.y < bandTop + band.h;
    const drift = clamp((cy - vh / 2) / vh, -1, 1);

    let tx, tyR, tz, tLift, tGx, tGy, tGlare;
    if (tracking) {
      const lx = clamp((pointer.x - cx) / (box.w * .6), -1, 1);
      const ly = clamp((pointer.y - cy) / (box.h * .85), -1, 1);
      tyR = lx * 17; tx = -ly * 12; tz = -lx * 1.2; tLift = -10;
      tGx = clamp((pointer.x - left) / box.w * 100, -25, 125);
      tGy = clamp((pointer.y - top) / box.w * 100, -25, tallCq + 25);
      tGlare = Math.abs(lx) < .9 && Math.abs(ly) < .9 ? .74 : .52;
    } else {
      const a = small ? .45 : 1;
      tyR = Math.sin(t * .53) * 7 * a;
      tx = Math.sin(t * .71 + 1.3) * 4 * a + drift * (small ? 6 : 9);
      tz = Math.sin(t * .37) * 1.3 * a;
      tLift = Math.sin(t * .9) * 8 * a;
      tGx = 50 + tyR / 17 * 50;
      tGy = tallCq * (.32 - tx / 12 * .45);
      tGlare = .42;
    }

    // The stamp slams down ~1.4s after the entrance starts; the ticket takes the hit.
    if (!jolted && t - liveAt > 1.42) { jolted = true; rx.v += 75; ty.v += 150; sc.v -= .55; }

    // A softer spring while it swoops in, then the snappier tracking spring.
    const m = t - liveAt < 1.3 ? .42 : 1, d = Math.sqrt(m);
    spring(rx, tx, 120 * m, 12 * d, dt);
    spring(ry, tyR, 120 * m, 12 * d, dt);
    spring(rz, tz, 110 * m, 12 * d, dt);
    spring(ty, tLift, 90 * m, 11 * d, dt);
    spring(sc, 1, 150 * m, 14 * d, dt);

    const k = sound.enabled ? sound.kick : 0;
    kick = damp(kick, k, k > kick ? 28 : 5, dt);
    gx = damp(gx, tGx, 9, dt);
    gy = damp(gy, tGy, 9, dt);
    glare = damp(glare, tGlare, 6, dt);
    const fx = clamp(ry.x / 17, -1.4, 1.4), fy = clamp(rx.x / 12, -1.4, 1.4);
    const holo = .2 + Math.min(.5, Math.abs(fx) * .34 + Math.abs(fy) * .22) + kick * .25;

    write();
    const st = ticket.style;
    st.setProperty('--gx', f2(gx));
    st.setProperty('--gy', f2(gy));
    st.setProperty('--fx', fx.toFixed(3));
    st.setProperty('--fy', fy.toFixed(3));
    st.setProperty('--glare', f2(glare));
    st.setProperty('--holo', f2(holo));
    stage.style.setProperty('--kick', kick.toFixed(3));
  });
}

function initFooter() {
  const footer = document.querySelector('.footer');
  const mark = footer?.querySelector('.footer-wordmark');
  const back = footer?.querySelector('.footer-embers');
  const fore = footer?.querySelector('.footer-sparks');
  const ctx = back?.getContext('2d');
  const fctx = fore?.getContext('2d');
  if (!mark || !ctx || !fctx) return;
  const icon = footer.querySelector('.footer-toplink-icon');

  footer.classList.add('is-armed');
  const ms = mark.style;
  ms.setProperty('--burn', '0');
  ms.setProperty('--burn-hot', '0');
  ms.setProperty('--front', '0');

  // Geometry: footer in document coords, wordmark text box relative to the footer.
  let W = 1, H = 1, dpr = 1, top = 0, left = 0;
  const text = { x: 0, y: 0, w: 1, h: 1, em: 100 };
  const measure = () => {
    const r = footer.getBoundingClientRect(), m = mark.getBoundingClientRect();
    top = r.top + scrollY; left = r.left + scrollX;
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const d = Math.min(devicePixelRatio || 1, smallScreen.matches ? 1 : 1.25);
    if (w !== W || h !== H || d !== dpr) {
      W = w; H = h; dpr = d;
      for (const c of [back, fore]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    }
    const cs = getComputedStyle(mark);
    const pad = parseFloat(cs.paddingLeft) || 0;
    text.em = parseFloat(cs.fontSize) || 100;
    text.x = m.left - r.left + pad;
    text.w = m.width - pad * 2;
    text.y = m.top - r.top;
    text.h = m.height;
  };
  measure();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(measure);
    ro.observe(footer);
    ro.observe(document.body);
  }
  addEventListener('resize', measure, { passive: true });
  document.fonts?.ready.then(measure);

  // Two pre-rendered glow sprites: white-hot and cooling.
  const sprite = stops => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  const hot = sprite([[0, 'rgba(255,250,228,1)'], [.1, 'rgba(255,222,140,.95)'], [.26, 'rgba(255,132,44,.5)'], [.55, 'rgba(205,64,22,.14)'], [1, 'rgba(155,42,28,0)']]);
  const warm = sprite([[0, 'rgba(255,196,118,1)'], [.12, 'rgba(255,124,44,.85)'], [.32, 'rgba(205,64,26,.3)'], [1, 'rgba(120,30,20,0)']]);

  // Particle pool (no allocation per frame). Embers drift behind the wordmark; sparks fly in front of it.
  const MAX = smallScreen.matches ? 140 : 280;
  const pool = Array.from({ length: MAX }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, ph: 0, f: 1, heat: 0, fore: false }));
  let cursor = 0, alive = 0, foreDirty = false;
  const spawn = (x, y, vx, vy, life, size, heat, front = false) => {
    for (let i = 0; i < MAX; i++) {
      const p = pool[(cursor + i) % MAX];
      if (p.on) continue;
      cursor = (cursor + i + 1) % MAX;
      p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = p.max = life; p.size = size;
      p.ph = Math.random() * 6.283; p.f = .8 + Math.random() * 2.2; p.heat = heat; p.fore = front;
      alive++;
      return;
    }
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const burst = (x, y, n, power) => {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rand(-1.25, 1.25), v = rand(.35, 1) * power;
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(.6, 1.5), rand(.6, 1.4), 1, true);
    }
  };
  const local = el => {
    const r = el.getBoundingClientRect(), f = footer.getBoundingClientRect();
    return [r.left - f.left + r.width / 2, r.top - f.top + r.height / 2];
  };
  if (icon) footer.querySelector('.footer-toplink')?.addEventListener('click', () => { const [x, y] = local(icon); burst(x, y, 30, 280); });
  mark.addEventListener('click', () => {
    for (let i = 0; i < 46; i++) spawn(text.x + Math.random() * text.w, text.y + text.h * rand(.1, .85), rand(-50, 50), rand(-300, -90), rand(.6, 1.5), rand(.6, 1.4), 1, true);
  });

  // Burn timeline: the hot layer leads, the cooled ash follows; both eased.
  const HOT = 2.1, LAG = .4, COOL = 2.2;
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const SKEW = Math.tan(14 * Math.PI / 180);
  let burnAt = 0, burning = false, burnt = false, parked = false;
  const finish = () => {
    burning = false; burnt = true;
    ms.removeProperty('--burn'); ms.removeProperty('--burn-hot'); ms.removeProperty('--front');
    footer.classList.remove('is-burning');
    footer.classList.add('is-burnt');
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      measure();
      burning = true;
      burnAt = performance.now() / 1000;
      footer.classList.add('is-burning');
    }, { threshold: .5 });
    io.observe(mark);
  } else finish();

  const seen = visibility(footer, '120px');
  let ambient = 0, shed = 0, front = 0, lastKick = 0, wasVisible = false;
  const clearAll = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, back.width, back.height);
    fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fore.width, fore.height);
  };

  onFrame((t, dt) => {
    if (reducedMotion.matches) {
      if (!parked) { parked = true; if (!burnt) finish(); clearAll(); footer.classList.remove('is-armed'); }
      return;
    }
    const small = smallScreen.matches;
    if (burning) {
      const e = t - burnAt;
      const bh = ease(clamp(e / HOT)), bc = ease(clamp((e - LAG) / COOL));
      const fr = clamp(e / .25) * (1 - clamp((e - HOT * .8) / (HOT * .22)));
      ms.setProperty('--burn-hot', bh.toFixed(4));
      ms.setProperty('--burn', bc.toFixed(4));
      ms.setProperty('--front', fr.toFixed(3));
      // Sparks thrown off the burn front (the front leans with the skew).
      if (seen.visible && fr > .05) {
        const em = text.em;
        const fxc = text.x + text.w + .9 * em - (1 - bh) * (text.w + 1.8 * em);
        front += (small ? 90 : 190) * fr * dt;
        while (front >= 1) {
          front--;
          const y = text.y + text.h * rand(.04, .96);
          const x = fxc - (y - (text.y + text.h / 2)) * SKEW + rand(-6, 4);
          if (x < -20 || x > W + 20) continue;
          spawn(x, y, rand(30, 220), rand(-280, -40), rand(.35, 1.1), rand(.5, 1.35), 1, true);
        }
      }
      if (e > LAG + COOL) finish();
    }

    if (!seen.visible) {
      if (wasVisible) { clearAll(); wasVisible = false; }
      return;
    }
    wasVisible = true;

    // Ambient embers from the coals below, and embers shed by the smouldering letters.
    ambient += (small ? 9 : 20) * dt;
    while (ambient >= 1) {
      ambient--;
      spawn(Math.random() * W, H + 6, rand(-12, 12), rand(-120, -40), rand(3, 7), rand(.8, 2.1), Math.random() < .35 ? 1 : 0);
    }
    if (burnt) {
      shed += (small ? 2.5 : 6) * dt;
      while (shed >= 1) {
        shed--;
        spawn(text.x + Math.random() * text.w, text.y + text.h * rand(.06, .3), rand(-10, 10), rand(-70, -20), rand(1.4, 3.2), rand(.5, 1.1), 1, true);
      }
    }

    // Pointer: a draft that pushes embers aside, and stoking the wordmark throws sparks.
    const px = pointer.x - (left - scrollX), py = pointer.y - (top - scroll.y);
    const inside = pointer.active && px >= 0 && px <= W && py >= 0 && py <= H;
    if (inside && burnt && finePointer.matches && pointer.speed > 80 &&
        px > text.x && px < text.x + text.w && py > text.y && py < text.y + text.h) {
      const n = Math.min(3, pointer.speed / 500);
      for (let i = 0; i < n; i++) spawn(px, py, pointer.vx * .12 + rand(-30, 30), rand(-180, -60), rand(.5, 1.2), rand(.6, 1.3), 1, true);
    }

    // Kick drum: a puff of embers off the coals.
    const k = sound.enabled ? sound.kick : 0;
    if (k > .62 && lastKick <= .62) {
      for (let i = 0; i < (small ? 6 : 14); i++) spawn(Math.random() * W, H - rand(0, 30), rand(-30, 30), rand(-260, -140), rand(1.2, 2.6), rand(1, 2.2), 1);
    }
    lastKick = k;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (foreDirty) { fctx.clearRect(0, 0, W, H); foreDirty = false; }
    if (!alive) return;
    ctx.globalCompositeOperation = fctx.globalCompositeOperation = 'lighter';
    const R = 150, R2 = R * R, dragX = Math.exp(-1.1 * dt), dragY = Math.exp(-.35 * dt);
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0 || p.y < -30 || p.x < -40 || p.x > W + 40) { p.on = false; alive--; continue; }
      p.vy -= 16 * dt;
      p.vx += Math.sin(t * p.f + p.ph) * 34 * dt;
      if (inside) {
        const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R) * dt;
          p.vx += (dx / d * 260 + pointer.vx * .45) * f;
          p.vy += (dy / d * 260 + pointer.vy * .45) * f;
        }
      }
      p.vx *= dragX; p.vy *= dragY;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const life = p.life / p.max;
      const alpha = Math.min(1, (1 - life) * 9) * Math.min(1, life * 2.4) * (.7 + .3 * Math.sin(t * 21 + p.ph * 9));
      if (alpha <= .01) continue;
      const s = p.size * (3.4 + 2.6 * life);
      const c = p.fore ? fctx : ctx;
      if (p.fore) foreDirty = true;
      c.globalAlpha = alpha;
      c.drawImage(p.heat && life > .4 ? hot : warm, p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = fctx.globalAlpha = 1;
    ctx.globalCompositeOperation = fctx.globalCompositeOperation = 'source-over';
  });
}

if (!reducedMotion.matches) {
  initTicket();
  initFooter();
}
