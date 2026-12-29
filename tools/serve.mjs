// Opens the editor on this computer: node tools/serve.mjs  →  http://localhost:8770
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 8770;
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', woff2: 'font/woff2', bin: 'application/octet-stream' };
http.createServer((q, r) => {
  let f; try { f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); } catch { r.writeHead(400).end(); return; }
  if (!f.startsWith(path.normalize(root))) { r.writeHead(403).end(); return; } if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end('not found'); return; } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
