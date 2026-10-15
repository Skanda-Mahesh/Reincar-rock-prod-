// Local staging server for a built dist/ folder. No dependencies.
// Usage: node .claude/serve-dist.mjs [distDir] [port]
// Applies the dist's Netlify-style _headers file so local responses match production.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? process.env.PORT ?? 4173);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Parse _headers: an unindented path pattern, then indented "Name: value" lines.
function loadHeaderRules(file) {
  if (!existsSync(file)) return [];
  const rules = [];
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const pattern = new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
      rules.push({ pattern, headers: {} });
    } else if (rules.length) {
      const i = line.indexOf(':');
      if (i > 0) rules.at(-1).headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

const headerRules = loadHeaderRules(path.join(root, '_headers'));

createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  const urlPath = decodeURIComponent(requestUrl.pathname);
  let file = path.join(root, urlPath);
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    // Local review tools stay outside dist/ and are never published by Wrangler.
    if (urlPath === '/_preview/mobile') {
      const body = await readFile(new URL('./preview-mobile.html', import.meta.url));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        .end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const body = await readFile(file);
    const headers = {
      'Content-Type': types[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    };
    for (const rule of headerRules) if (rule.pattern.test(urlPath)) Object.assign(headers, rule.headers);
    // Permit only the same-origin local phone frame; production keeps dist/_headers unchanged.
    if (path.extname(file) === '.html' && requestUrl.searchParams.get('_preview') === 'mobile') {
      headers['X-Frame-Options'] = 'SAMEORIGIN';
    }
    res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body);
    console.log(`200 ${req.method} ${urlPath}`);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    console.log(`404 ${req.method} ${urlPath}`);
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}/ (${headerRules.length} _headers rule(s))`);
});
