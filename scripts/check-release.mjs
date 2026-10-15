// Release checks for the actual static assets deployed by Wrangler. No dependencies.
import assert from 'node:assert/strict';
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = path.join(project, 'dist');
const html = await readFile(path.join(publicRoot, 'index.html'), 'utf8');
const problems = [], ids = new Set(), tags = [], references = [];
const attributes = text => Object.fromEntries([...text.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)]
  .map(match => [match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? '']));

for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*?)>/gi)) {
  const attrs = attributes(match[2]);
  tags.push({ tag: match[1].toLowerCase(), attrs });
  if (attrs.id) {
    if (ids.has(attrs.id)) problems.push(`Duplicate HTML id: ${attrs.id}`);
    ids.add(attrs.id);
  }
  for (const key of ['src', 'href', 'poster']) if (attrs[key]) references.push({ owner: 'index.html', url: attrs[key] });
  if (attrs.srcset) for (const candidate of attrs.srcset.split(',')) references.push({ owner: 'index.html', url: candidate.trim().split(/\s+/)[0] });
  for (const id of (attrs['aria-controls'] ?? attrs['aria-labelledby'] ?? '').split(/\s+/).filter(Boolean)) {
    references.push({ owner: 'index.html', url: '#' + id });
  }
}

async function walk(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await walk(file));
    else result.push(file);
  }
  return result;
}

const files = await walk(publicRoot);
for (const file of files) {
  const owner = path.relative(publicRoot, file).replaceAll('\\', '/');
  if (file.endsWith('.css')) {
    const css = await readFile(file, 'utf8');
    for (const match of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/g)) {
      references.push({ owner, url: match[1] ?? match[2] ?? match[3] });
    }
  } else if (/\.(mjs|js)$/.test(file)) {
    const js = await readFile(file, 'utf8');
    for (const match of js.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"](\.[^'"]+)['"]/g)) references.push({ owner, url: match[1] });
  }
  if (/\.(psd|zip|gz|env)$/i.test(file) || /(?:^|\/)_(?:preview)(?:\/|$)/.test(owner)) problems.push(`Non-public file in dist: ${owner}`);
}

let checked = 0;
for (const { owner, url } of references) {
  if (!url || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) continue;
  if (url.startsWith('#')) {
    const id = url.slice(1);
    if (id && !ids.has(id)) problems.push(`Missing fragment ${url} referenced by ${owner}`);
    continue;
  }
  const pathname = decodeURIComponent(url.split(/[?#]/)[0]);
  const target = pathname.startsWith('/') ? path.join(publicRoot, pathname) : path.resolve(publicRoot, path.dirname(owner), pathname);
  if (target !== publicRoot && !target.startsWith(publicRoot + path.sep)) {
    problems.push(`Reference leaves dist: ${url} in ${owner}`);
    continue;
  }
  try { assert.ok((await stat(target)).isFile()); checked++; }
  catch { problems.push(`Missing asset ${url} referenced by ${owner}`); }
}

const actions = tags.filter(({ tag, attrs }) => tag === 'a' && attrs.class?.split(/\s+/).includes('ticket-link'));
if (actions.length !== 4) problems.push(`Expected four booking actions; found ${actions.length}`);
if (new Set(actions.map(({ attrs }) => attrs.href)).size !== 1) problems.push('Booking destinations differ');
for (const { attrs } of actions) {
  if (!/^https:\/\/www\.skillboxes\.com\/events\//.test(attrs.href ?? '')) problems.push('Invalid ticket destination');
  if (attrs.target !== '_blank' || !attrs.rel?.includes('noopener') || !attrs.rel?.includes('noreferrer')) problems.push('Booking link target/rel is incomplete');
}
const event = JSON.parse(await readFile(path.join(publicRoot, 'event.json'), 'utf8'));
for (const { attrs } of tags.filter(({ tag }) => tag === 'time')) {
  if (!attrs.datetime?.startsWith(event.date)) problems.push(`Date differs from event.json: ${attrs.datetime}`);
}

const sizes = await Promise.all(files.map(async file => (await stat(file)).size));
const report = {
  checkedAt: new Date().toISOString(),
  status: problems.length ? 'failed' : 'passed',
  publicFiles: files.length,
  publicBytes: sizes.reduce((a, b) => a + b, 0),
  localReferencesChecked: checked,
  bookingActions: actions.length,
  eventDate: event.date,
  pendingBrandInputs: [
    'Official Bigerside Expanded and Galano Grotesque webfont files; current display/support fallbacks are Anton and DM Sans.',
    'Official Surgeculture/SF identity assets and confirmed relationship wording; current bold producer credit follows the later user request.'
  ],
  problems
};
const output = path.join(project, 'tmp', 'brand-review', 'release-audit.json');
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (problems.length) process.exitCode = 1;
