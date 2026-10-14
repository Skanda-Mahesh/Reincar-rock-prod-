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
// Scroll-linked state: header shadow and the reading-progress line (css/fx.css reads --scroll-progress).
// The variable lives on the header, not :root: changing an inherited custom property on :root
// restyles every element on the page, which made scrolling stutter on phones.
const header = document.querySelector('.site-header');
const root = document.documentElement;
let frame = 0;
let range = 0;
let eventY = window.scrollY;
const measureRange = () => { range = root.scrollHeight - window.innerHeight; };
function onScroll() {
  eventY = window.scrollY;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const y = eventY;
    header.style.setProperty('--scroll-progress', range > 0 ? Math.min(1, y / range).toFixed(4) : '0');
    header.classList.toggle('is-scrolled', y > 24);
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { measureRange(); onScroll(); }, { passive: true });
if ('ResizeObserver' in window) new ResizeObserver(() => { measureRange(); onScroll(); }).observe(document.body);
measureRange();
onScroll();
// The header's small logo stays out of the way while the hero's big one is on screen (css/fx.css).
const heroLogo = document.querySelector('.hero-logo');
if (heroLogo && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => header.classList.toggle('hero-logo-in', entry.isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(heroLogo);
}
// The footer wordmark's misprint shake plays once as it comes into view (css/ticket.css; hover and focus replay it).
const footerMark = document.querySelector('.footer-wordmark');
if (footerMark && !reduceMotion.matches && 'IntersectionObserver' in window) {
  const shake = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    shake.disconnect();
    setTimeout(() => footerMark.classList.add('is-misprint'), 250);
  }, { threshold: 1 });
  shake.observe(footerMark);
  footerMark.addEventListener('animationend', () => footerMark.classList.remove('is-misprint'));
}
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
// Decorative CSS loops only run in sections near the viewport: a running animation restyles its element
// every frame, wherever it is on the page (styles.css pauses everything inside .is-offscreen).
if ('IntersectionObserver' in window) {
  const offscreen = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
  }, { rootMargin: '200px 0px' });
  document.querySelectorAll('main > section, main > .countdown-strip, footer').forEach(el => offscreen.observe(el));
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
// Effect modules (js/*.mjs) load independently, so one failing effect can't take down the others.
for (const name of ['hero', 'fx', 'story', 'lineup', 'ticket']) {
  import(`./js/${name}.mjs`).catch(error => console.error(`[${name}.mjs]`, error));
}
