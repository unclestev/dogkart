// A small local server for playing and testing: node tools/serve.mjs [port]. (Python's own one refuses connections when the game asks for many files at once.)
import http from 'node:http'; import { createReadStream, statSync } from 'node:fs'; import { resolve, extname, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('..', import.meta.url))), port = +(process.argv[2] || 8020), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
http.createServer((q, r) => {
  let f, s; try { f = resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname)); s = statSync(f); if (s.isDirectory()) { f = resolve(f, 'index.html'); s = statSync(f); } } catch { s = null; }
  if (!s || !(f + sep).startsWith(root + sep) || f.slice(root.length).includes(sep + '.')) { r.writeHead(404); return r.end('Not found'); }
  const h = { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Last-Modified': s.mtime.toUTCString(), 'Accept-Ranges': 'bytes' };
  if (q.headers['if-modified-since'] === h['Last-Modified']) { r.writeHead(304, h); return r.end(); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''), a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1; if (m && a > b) { r.writeHead(416); return r.end(); }
  r.writeHead(m ? 206 : 200, { ...h, 'Content-Length': Math.max(0, b - a + 1), ...(m ? { 'Content-Range': `bytes ${a}-${b}/${s.size}` } : {}) }); if (q.method === 'HEAD' || !s.size) return r.end(); createReadStream(f, { start: a, end: b }).on('error', () => r.destroy()).pipe(r);
}).listen(port, '127.0.0.1', 511, () => console.log(`http://localhost:${port}/`));
