// Le jeu sur son ordinateur : ce fichier fait ce que Vercel fait en ligne, avec les mêmes réglages (vercel.json).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { createApi } from './api.js';
import { memoryStore, redisStore } from './rangement.js';

const PUBLIC = new URL('../public/', import.meta.url);
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png' };
const HEAD = Object.fromEntries(JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers.map(h => [h.key.toLowerCase(), h.value]));

export function createServer({ store = memoryStore(), ...options } = {}) {
  const api = createApi(store, options);
  return http.createServer(async (q, s) => {
    const url = new URL(q.url, 'http://localhost'), path = url.pathname;
    if (path === '/api') {
      const post = q.method === 'POST', r = await api(new Request(url, { method: q.method, headers: q.headers, ...(post && { body: Readable.toWeb(q), duplex: 'half' }) }));
      s.writeHead(r.status, { ...HEAD, ...Object.fromEntries(r.headers) });
      const flow = r.body.getReader(); s.on('close', () => flow.cancel().catch(() => {})); // le téléphone est parti : on arrête l'écoute
      for (let d; !(d = await flow.read()).done;) s.write(d.value);
      return s.end();
    }
    const file = path === '/' || /^\/r\/\w+$/.test(path) ? 'index.html' : /^\/([\w-]+\.(?:css|js|svg|png))$/.exec(path)?.[1];
    const data = file && await readFile(new URL(file, PUBLIC)).catch(() => null);
    if (!data) return s.writeHead(404, HEAD).end();
    s.writeHead(200, { ...HEAD, 'content-type': TYPES[file.split('.').pop()] + '; charset=utf-8', 'cache-control': 'no-cache' }).end(data);
  });
}

if (import.meta.main) {
  const { PORT = 4180, HOST = 'localhost', KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
  createServer(url ? { store: redisStore(url, token) } : {}).listen(+PORT, HOST, () => console.log(`Le jeu tourne sur http://localhost:${PORT}`));
}
