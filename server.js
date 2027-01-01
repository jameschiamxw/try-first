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
    // Short addresses: /fish is tasks/fish/. Every longer or older form goes there, and /index.html goes to the homepage.
    const go = to => { res.writeHead(302, { location: to + search, 'cache-control': 'no-cache' }); res.end(); };
    if (url === '/index.html') return go('/');
    const long = url.match(/^\/tasks\/([a-z0-9-]+)(?:\/|\/index\.html)?$/), short = url.match(/^\/([a-z0-9-]+)(\/|\/index\.html)?$/), id = (long || short)?.[1];
    const page = id && await readFile(path.join(root, 'tasks', id, 'index.html'), 'utf8').catch(() => null);
    if (page) {
      if (long || short[2]) return go('/' + id);
      res.writeHead(200, { 'x-robots-tag': 'noindex, nofollow', 'content-type': types['.html'], 'cache-control': 'no-cache' });
      return res.end(page.replace('<head>', `<head>\n<base href="/tasks/${id}/">`)); // the game's own files still sit in its folder
    }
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
