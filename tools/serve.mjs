// Zero-dependency dev server with live reload.  node tools/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = +(process.argv[2] || process.env.PORT || 5173);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wgsl': 'text/plain', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const clients = new Set();
let timer = null;
const ping = () => { clearTimeout(timer); timer = setTimeout(() => { for (const c of clients) c.write('data: reload\n\n'); }, 250); };
for (const d of ['src', 'index.html', 'style.css']) {
  const p = path.join(root, d);
  if (fs.existsSync(p)) fs.watch(p, { recursive: fs.statSync(p).isDirectory() }, ping);
}
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/__live') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    res.write('retry: 500\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  // Dev only: the page can save a frame of itself to .shots/ for comparing with the reference.
  if (url.pathname === '/__shot' && req.method === 'POST') {
    const origin = req.headers.origin;
    if (origin && origin !== `http://localhost:${port}`) { res.writeHead(403).end(); return; }
    const name = (url.searchParams.get('name') || 'shot').replace(/[^\w-]/g, '');
    const chunks = []; req.on('data', c => chunks.push(c));
    req.on('end', () => { fs.mkdirSync(path.join(root, '.shots'), { recursive: true }); fs.writeFileSync(path.join(root, '.shots', name + '.jpg'), Buffer.concat(chunks)); res.end('ok'); });
    return;
  }
  const file = path.normalize(path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (e, buf) => {
    if (e) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' });
    res.end(buf);
  });
}).listen(port, '127.0.0.1', () => console.log(`Bloom Valley → http://localhost:${port}`));
