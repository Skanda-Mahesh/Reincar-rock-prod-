import { countdownState, countdownMarkup } from './countdown.mjs';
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
fetch('event.json').then(response => { if (!response.ok) throw Error(); return response.json(); }).then(config => {
  const update = () => { document.querySelector('#countdown').innerHTML = countdownMarkup(countdownState(config)); };
  update();
  setInterval(update, config.startAt ? 1000 : 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
}).catch(() => {});

