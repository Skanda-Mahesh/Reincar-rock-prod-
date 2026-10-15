// Tickets centrepiece and footer finale. See js/core.mjs for the shared runtime.
// 1) #tickets: a foil-printed paper ticket that springs into place, tilts toward the pointer with a moving
//    specular glare (fine pointers), floats and rocks with scroll otherwise, and starts tearing its stub when
//    the Book tickets link is hovered or focused. On phones and touch screens a tap tears the stub off; it comes back 5 s later.
// 2) footer: embers rise on a canvas behind it and part around the pointer; Back to top throws sparks.
// Without JS, or under reduced motion, nothing here runs and the CSS shows the finished static states.
import { reducedMotion, finePointer, smallScreen, clamp, onVisibleFrame, onDemandFrame, pointer, scroll, visibility } from './core.mjs';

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
  const foils = [...ticket.querySelectorAll('.ticket-foil-sheet, .ticket-wordmark-foil')];
  const foilValues = new Map();

  // Entrance pose: tipped back, twisted and low; the springs carry it home once the stage is seen.
  const rx = body(54), ry = body(-28), rz = body(-9), ty = body(180), sc = body(.9);
  let live = false, liveAt = 0, jolted = false, parked = false, rested = false;
  let ticketLoop = null;
  const calm = () => smallScreen.matches || !finePointer.matches;
  const wake = () => { rested = false; ticketLoop?.wake(); };

  section.classList.add('is-armed');
  const write = () => {
    ticket.style.transform = `translate3d(0,${f2(ty.x)}px,0) rotateX(${f2(rx.x)}deg) rotateY(${f2(ry.x)}deg) rotateZ(${f2(rz.x)}deg) scale(${sc.x.toFixed(4)})`;
    const lift = Math.max(0, -ty.x);
    if (shadow) shadow.style.transform = `translate3d(${f2(-ry.x * 1.5)}px,${f2(rx.x * 1.3 + lift * .3 + 8)}px,0) scale(${(1 + lift * .003).toFixed(3)})`;
  };
  write();

  // Geometry in document coordinates; the stage itself is never transformed, so its box is stable.
  let box = { x: 0, y: 0, w: 1, h: 1 }, band = { y: 0, h: 1 }, vh = innerHeight;
  const measure = () => {
    vh = innerHeight;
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
      ticketLoop?.wake();
    }, { threshold: .3 });
    io.observe(stage);
  } else { live = true; section.classList.add('is-live'); }

  // The call to action tugs the stub; a click tears it most of the way off, then it settles back.
  if (cta) {
    let tornTimer = 0;
    const peel = on => {
      stage.classList.toggle('is-peel', on);
      if (on) { ry.v -= 45; rz.v += 12; wake(); }
    };
    cta.addEventListener('pointerenter', () => peel(true));
    cta.addEventListener('pointerleave', () => peel(false));
    cta.addEventListener('focus', () => peel(true));
    cta.addEventListener('blur', () => peel(false));
    cta.addEventListener('click', () => {
      stage.classList.add('is-torn');
      rz.v += 40; ty.v -= 180;
      wake();
      clearTimeout(tornTimer);
      tornTimer = setTimeout(() => stage.classList.remove('is-torn'), 1700);
    });
  }

  // Phones and touch screens: a tap tears the stub off along the perforation and it drops away; five seconds later it
  // flies back and snaps into place.
  const stub = ticket.querySelector('.ticket-stub');
  let tearing = false;
  ticket.addEventListener('click', () => {
    const touchy = smallScreen.matches || !finePointer.matches;
    if (!touchy || tearing || !live || reducedMotion.matches || performance.now() / 1000 - liveAt < 1.8) return;
    tearing = true;
    const portrait = getComputedStyle(ticket).flexDirection === 'column';
    // The perforation flares, the ticket jolts, the stub rips free and falls.
    stage.classList.add('is-tearing');
    setTimeout(() => stage.classList.remove('is-tearing'), 420);
    ty.v -= 160; rx.v -= 40; rz.v += portrait ? 10 : -14; wake();
    const fallen = portrait ? 'translate3d(9cqw,95cqw,0) rotate(26deg) rotateX(-40deg)' : 'translate3d(16cqw,48cqw,0) rotate(40deg) rotateY(-34deg)';
    const fall = stub.animate([
      { transform: 'none', easing: 'cubic-bezier(.2,.8,.3,1)' },
      { transform: portrait ? 'translate3d(1.5cqw,4cqw,0) rotate(7deg) rotateX(-16deg)' : 'translate3d(4.6cqw,-2.6cqw,0) rotate(11deg) rotateY(-16deg)', offset: .3, easing: 'cubic-bezier(.55,0,.9,.5)' },
      { transform: fallen, opacity: 0 }
    ], { duration: 1150, fill: 'forwards' });
    setTimeout(() => stage.classList.add('is-stubless'), 300);
    fall.onfinish = () => setTimeout(() => {
      // Back it comes: it rises into view, overshoots the seam a touch and snaps on; the ticket takes the knock.
      fall.cancel();
      stage.classList.remove('is-stubless');
      const back = stub.animate([
        { transform: portrait ? 'translate3d(0,26cqw,0) rotate(-8deg)' : 'translate3d(18cqw,0,0) rotate(9deg)', opacity: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: portrait ? 'translate3d(0,-1.2cqw,0) rotate(.8deg)' : 'translate3d(-1.2cqw,0,0) rotate(-.8deg)', opacity: 1, offset: .72, easing: 'cubic-bezier(.3,0,.5,1)' },
        { transform: 'none', opacity: 1 }
      ], { duration: 700 });
      setTimeout(() => { ty.v += portrait ? 70 : 0; rz.v += portrait ? -4 : 6; wake(); stage.classList.add('is-tearing'); setTimeout(() => stage.classList.remove('is-tearing'), 260); }, 500);
      back.onfinish = () => { tearing = false; };
    }, 5000);
  });

  const park = () => {
    if (reducedMotion.matches) {
      if (!parked) {
        parked = true;
        ticket.style.transform = '';
        if (shadow) shadow.style.transform = '';
        section.classList.remove('is-armed');
        stage.classList.remove('is-peel', 'is-torn');
      }
    }
  };
  ticketLoop = onDemandFrame(seen, (t, dt) => {
    // Phones and touch screens get the entrance, then a still ticket. The idle float rewrote the ticket's
    // transform and six inherited custom properties every frame, restyling its whole subtree, which made
    // scrolling stutter on phones. The stylesheet's defaults for those properties give the static glare.
    const quiet = calm();

    const left = box.x - scroll.x, top = box.y - scroll.y;
    const cx = left + box.w / 2, cy = top + box.h / 2;
    const bandTop = band.y - scroll.y;
    const small = smallScreen.matches;
    const tracking = finePointer.matches && !small && pointer.active && pointer.y > bandTop && pointer.y < bandTop + band.h;
    const drift = clamp((cy - vh / 2) / vh, -1, 1);

    let tx, tyR, tz, tLift;
    if (tracking) {
      const lx = clamp((pointer.x - cx) / (box.w * .6), -1, 1);
      const ly = clamp((pointer.y - cy) / (box.h * .85), -1, 1);
      tyR = lx * 17; tx = -ly * 12; tz = -lx * 1.2; tLift = -10;
    } else if (quiet) {
      tyR = 0; tx = 0; tz = 0; tLift = 0;
    } else {
      const a = small ? .45 : 1;
      tyR = Math.sin(t * .53) * 7 * a;
      tx = Math.sin(t * .71 + 1.3) * 4 * a + drift * (small ? 6 : 9);
      tz = Math.sin(t * .37) * 1.3 * a;
      tLift = Math.sin(t * .9) * 8 * a;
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

    const fx = clamp(ry.x / 17, -1.4, 1.4), fy = clamp(rx.x / 12, -1.4, 1.4);

    write();
    if (quiet) {
      const still = [rx, ry, rz, ty, sc].every(b => Math.abs(b.v) < .02);
      if (jolted && t - liveAt > 2.6 && still) rested = true;
      return !rested;
    }
    // The brand layout hides the holo/glare overlays. Only these foil leaves use live values;
    // writing inherited properties on the whole ticket invalidated every text/logo descendant.
    const values = [fx.toFixed(3), fy.toFixed(3)];
    foils.forEach(foil => {
      const previous = foilValues.get(foil);
      if (previous?.[0] !== values[0]) foil.style.setProperty('--fx', values[0]);
      if (previous?.[1] !== values[1]) foil.style.setProperty('--fy', values[1]);
      foilValues.set(foil, values);
    });
  }, () => !reducedMotion.matches && live && !(calm() && rested));
  for (const query of [finePointer, smallScreen, reducedMotion]) query.addEventListener?.('change', () => {
    park();
    if (!reducedMotion.matches && parked) { parked = false; section.classList.add('is-armed'); }
    wake();
  });
}

function initFooter() {
  const footer = document.querySelector('.footer');
  const back = footer?.querySelector('.footer-embers');
  const fore = footer?.querySelector('.footer-sparks');
  // Phones and touch screens skip the embers: redrawing a footer-sized canvas every frame is a GPU upload per frame.
  if (smallScreen.matches || !finePointer.matches) return;
  const ctx = back?.getContext('2d');
  const fctx = fore?.getContext('2d');
  if (!ctx || !fctx) return;
  const icon = footer.querySelector('.footer-toplink-icon');

  // Geometry: the footer in document coords, canvases sized to it.
  let W = 1, H = 1, dpr = 1, top = 0, left = 0;
  const measure = () => {
    const r = footer.getBoundingClientRect();
    top = r.top + scrollY; left = r.left + scrollX;
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const d = Math.min(devicePixelRatio || 1, smallScreen.matches ? 1 : 1.25);
    if (w !== W || h !== H || d !== dpr) {
      W = w; H = h; dpr = d;
      for (const c of [back, fore]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    }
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
  const hot = sprite([[0, 'rgba(203,198,168,1)'], [.1, 'rgba(193,131,80,.95)'], [.26, 'rgba(193,131,80,.5)'], [.55, 'rgba(193,131,80,.14)'], [1, 'rgba(126,32,32,0)']]);
  const warm = sprite([[0, 'rgba(193,131,80,1)'], [.12, 'rgba(193,131,80,.85)'], [.32, 'rgba(193,131,80,.3)'], [1, 'rgba(100,24,24,0)']]);

  // Particle pool (no allocation per frame). Embers drift behind the content; sparks fly in front of it.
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

  const seen = visibility(footer, '120px');
  let ambient = 0, wasVisible = false, parked = false;
  const clearAll = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, back.width, back.height);
    fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fore.width, fore.height);
  };

  onVisibleFrame(seen, (t, dt) => {
    if (reducedMotion.matches) {
      if (!parked) { parked = true; clearAll(); }
      return;
    }
    if (!seen.visible) {
      if (wasVisible) { clearAll(); wasVisible = false; }
      return;
    }
    wasVisible = true;

    // Ambient embers from the coals below.
    ambient += (smallScreen.matches ? 9 : 20) * dt;
    while (ambient >= 1) {
      ambient--;
      spawn(Math.random() * W, H + 6, rand(-12, 12), rand(-120, -40), rand(3, 7), rand(.8, 2.1), Math.random() < .35 ? 1 : 0);
    }

    // Pointer: a draft that pushes embers aside.
    const px = pointer.x - (left - scrollX), py = pointer.y - (top - scroll.y);
    const inside = pointer.active && px >= 0 && px <= W && py >= 0 && py <= H;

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
  // Production and partner credits stay still and readable.
}
