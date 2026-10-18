import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const script = await readFile(new URL('../dist/js/meta-pixel.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');

function pixel(hostname = 'surgeculture.com') {
  const listeners = new Map(), scripts = [], window = {};
  vm.runInNewContext(script, {
    window, URL, location: { hostname, href: `https://${hostname}/` },
    document: {
      createElement: () => ({}), head: { appendChild: node => scripts.push(node) },
      addEventListener: (name, handler) => listeners.set(name, handler),
    },
  });
  return {
    scripts,
    commands: () => Array.from(window.fbq?.queue ?? [], args => Array.from(args)),
    checkoutEvents: () => Array.from(window.fbq?.queue ?? []).filter(args => args[1] === 'InitiateCheckout'),
    click(href, { type = 'click', button = 0, booking = true, instagram = false } = {}) {
      const classes = new Set([...(booking ? ['ticket-link'] : []), ...(instagram ? ['band-instagram'] : [])]);
      listeners.get(type)?.({ type, button, target: { closest: () => ({ href, classList: { contains: name => classes.has(name) } }) } });
    },
  };
}

test('automatic setup is disabled before initialization while explicit PageView remains enabled', () => {
  const commands = pixel().commands();
  assert.deepEqual(commands, [
    ['set', 'autoConfig', false, '946873358077898'],
    ['init', '946873358077898'],
    ['track', 'PageView'],
  ]);
});

test('all four booking actions fire exactly one checkout event per click', () => {
  const p = pixel();
  const links = [...html.matchAll(/<a\b[^>]*class="[^"]*\bticket-link\b[^"]*"[^>]*href="([^"]+)"/g)];
  assert.equal(links.length, 4);
  links.forEach(([tag, href]) => p.click(href));
  assert.equal(p.checkoutEvents().length, 4);
});

test('band Instagram image and landing-page text links never count as checkout, even if mislabelled as booking links', () => {
  const p = pixel();
  const links = [...html.matchAll(/<a\b[^>]*class="band-instagram[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(links.length, 11);
  assert.deepEqual([...new Set(links)].sort(), [
    'https://www.instagram.com/kutcheritheband/', 'https://www.instagram.com/tarana_theband/',
    'https://www.instagram.com/paramtheband/', 'https://www.instagram.com/eswara.project/',
  ].sort());
  links.forEach(href => {
    for (const input of [{ type: 'click' }, { type: 'auxclick', button: 1 }, { type: 'auxclick', button: 2 }]) {
      p.click(href, { ...input, booking: false, instagram: true });
      p.click(href, { ...input, booking: true, instagram: true });
      p.click(href, input);
    }
  });
  assert.equal(p.checkoutEvents().length, 0);
});

test('checkout rejects unrelated pages and lookalike domains; middle click counts but right click does not', () => {
  const p = pixel();
  [
    'https://skillboxes.com.example.org/events/reincarock',
    'https://www.instagram.com/kutcheritheband/?next=skillboxes.com',
    'https://www.skillboxes.com/about', 'http://www.skillboxes.com/events/reincarock-2026-sbtxnqgi',
    'https://www.skillboxes.com/events/another-event', 'http://[',
  ].forEach(href => p.click(href));
  assert.equal(p.checkoutEvents().length, 0);
  const ticket = 'https://www.skillboxes.com/events/reincarock-2026-sbtxnqgi';
  p.click(ticket, { type: 'auxclick', button: 2 });
  assert.equal(p.checkoutEvents().length, 0);
  p.click(ticket, { type: 'auxclick', button: 1 });
  assert.equal(p.checkoutEvents().length, 1);
});

test('only a booking link can trigger checkout, even when another link points to the ticket URL', () => {
  const p = pixel();
  const ticket = 'https://www.skillboxes.com/events/reincarock-2026-sbtxnqgi';
  p.click(ticket, { booking: false });
  p.click(ticket, { booking: true, instagram: true });
  assert.equal(p.checkoutEvents().length, 0);
  p.click(ticket, { booking: true });
  assert.equal(p.checkoutEvents().length, 1);
});

test('local previews do not send any Pixel events or load Meta scripts', () => {
  const p = pixel('localhost');
  p.click('https://www.skillboxes.com/events/reincarock');
  assert.equal(p.scripts.length, 0);
  assert.equal(p.checkoutEvents().length, 0);
});
