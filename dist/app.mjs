import { countdownState, countdownMarkup } from './countdown.mjs';
import { reducedMotion as reduceMotion } from './js/core.mjs';
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#navigation');
const mobile = window.matchMedia('(max-width: 900px)');
toggle.hidden = false;
function closeMenu(restoreFocus = false) {
  toggle.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('menu-open');
  if (restoreFocus) toggle.focus();
}
toggle.addEventListener('click', () => {
  const opening = toggle.getAttribute('aria-expanded') !== 'true';
  if (!opening) return closeMenu(true);
  toggle.setAttribute('aria-expanded', 'true');
  document.body.classList.add('menu-open');
  nav.querySelector('a')?.focus();
});
nav.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!link) return;
  closeMenu();
  if (link.hash && link.origin === location.origin) {
    const destination = document.querySelector(link.hash);
    if (destination) { destination.tabIndex = -1; destination.focus({ preventScroll: true }); }
  } else if (mobile.matches) toggle.focus();
});
document.addEventListener('keydown', e => {
  if (toggle.getAttribute('aria-expanded') !== 'true') return;
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
  if (e.key === 'Tab') {
    const controls = [toggle, ...nav.querySelectorAll('a')];
    const first = controls[0], last = controls.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
mobile.addEventListener('change', () => closeMenu(mobile.matches && nav.contains(document.activeElement)));
// Countdown: only touch the DOM when the markup changes, so the strip's entrance isn't replayed every tick.
const countdown = document.querySelector('#countdown');
let rendered = countdown.innerHTML.trim();
fetch('event.json').then(response => { if (!response.ok) throw Error(); return response.json(); }).then(config => {
  const update = () => {
    const markup = countdownMarkup(countdownState(config));
    if (markup !== rendered) { rendered = markup; countdown.innerHTML = markup; }
  };
  update();
  setInterval(update, config.startAt ? 1000 : 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
}).catch(() => {});
// Scroll-linked state: header shadow, reading-progress bar and hero parallax (styles.css reads the custom properties).
const header = document.querySelector('.site-header');
const root = document.documentElement;
let frame = 0;
function onScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const y = window.scrollY;
    const range = root.scrollHeight - window.innerHeight;
    root.style.setProperty('--scroll-progress', range > 0 ? Math.min(1, y / range).toFixed(4) : '0');
    root.style.setProperty('--scroll-y', String(Math.min(y, 1200)));
    header.classList.toggle('is-scrolled', y > 24);
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();
// Scroll reveals: [data-reveal] elements get .is-in (after their data-delay) once they enter the viewport.
const revealTargets = [...document.querySelectorAll('[data-reveal]')];
const show = el => el.classList.add('is-in');
if (reduceMotion.matches || !('IntersectionObserver' in window)) revealTargets.forEach(show);
else {
  // Chrome never reports an element fully hidden by its own clip-path as intersecting,
  // so "wipe" reveals watch their parent and are revealed through it.
  const watched = new Map();
  const reveal = (entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      for (const el of watched.get(entry.target)) setTimeout(show, Number(el.dataset.delay) || 0, el);
    }
  };
  const revealer = new IntersectionObserver(reveal, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  const proxyRevealer = new IntersectionObserver(reveal, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
  for (const el of revealTargets) {
    const proxy = el.dataset.reveal === 'wipe' ? el.parentElement : null;
    const target = proxy || el;
    if (!watched.has(target)) {
      watched.set(target, []);
      (proxy ? proxyRevealer : revealer).observe(target);
    }
    watched.get(target).push(el);
  }
}
// Scroll spy: underline the nav link whose section crosses the middle of the viewport.
const sectionLinks = [...nav.querySelectorAll('a[href^="#"]')].filter(link => document.querySelector(link.hash));
if ('IntersectionObserver' in window && sectionLinks.length) {
  const spy = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = sectionLinks.find(l => l.hash === '#' + entry.target.id);
      if (entry.isIntersecting) { sectionLinks.forEach(l => l.removeAttribute('aria-current')); link.setAttribute('aria-current', 'location'); }
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionLinks.forEach(link => spy.observe(document.querySelector(link.hash)));
}
// FAQ: animate <details> height on open/close; native toggling (instant) is kept for reduced motion.
if (!reduceMotion.matches) document.querySelectorAll('.faq-list details').forEach(details => {
  const summary = details.querySelector('summary');
  let motion = null;
  details.classList.add('js-faq');
  details.classList.toggle('is-open', details.open);
  summary.addEventListener('click', event => {
    event.preventDefault();
    const opening = !details.classList.contains('is-open');
    details.classList.toggle('is-open', opening);
    const from = details.offsetHeight;
    motion?.cancel();
    details.open = true;
    details.style.overflow = 'hidden';
    const borders = details.offsetHeight - details.clientHeight;
    const to = (opening ? details.scrollHeight : summary.offsetHeight) + borders;
    motion = details.animate({ height: [`${from}px`, `${to}px`] }, { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    motion.onfinish = () => { details.open = opening; details.style.overflow = ''; motion = null; };
  });
});
// Effect modules (js/*.mjs) load independently, so one failing effect can't take down the others.
for (const name of ['fx', 'hero', 'sound', 'story', 'lineup', 'ticket']) {
  import(`./js/${name}.mjs`).catch(error => console.error(`[${name}.mjs]`, error));
}
