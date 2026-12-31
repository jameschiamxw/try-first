// Small static file server, no dependencies. Railway sets PORT.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webp': 'image/webp' };

http.createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://x'), url = decodeURIComponent(pathname);
    let file = path.join(root, url);
    if (file !== root && !file.startsWith(root + path.sep)) throw new Error('outside root');
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) { res.writeHead(301, { location: path.posix.normalize('/' + pathname) + '/' + search }); return res.end(); }
      file = path.join(file, 'index.html');
    }
    const data = await readFile(file), ext = path.extname(file);
    res.writeHead(200, { 'x-robots-tag': 'noindex, nofollow', 'content-type': types[ext] || 'application/octet-stream', 'cache-control': /jpg|webp|woff2/.test(ext) ? 'public, max-age=86400' : 'no-cache' });
    res.end(data);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
}).listen(process.env.PORT || 3000);
