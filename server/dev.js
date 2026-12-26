// dev.js: the whole game on your own computer, with online rooms and the same headers as on Vercel: npm start
// Other phones and tablets in the same house can open the second address and play along.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler } from './http.js';
import { createRooms } from './rooms.js';
import { memoryStore, storeFrom } from './store.js';

const ROOT = fileURLToPath(new URL('../game', import.meta.url));
const HEADERS = Object.fromEntries(
  JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers.map(h => [h.key, h.value])
);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

const handle = createHandler({ rooms: createRooms({ store: storeFrom(process.env) ?? memoryStore() }) });

async function file(path) {
  const name = normalize(decodeURIComponent(path)).replace(/^[/\\]+/, '') || 'index.html';
  const full = join(ROOT, name);
  if (!full.startsWith(ROOT + sep)) return null;
  for (const f of extname(full) ? [full] : [full + '.html']) {
    try {
      return { type: TYPES[extname(f)] ?? 'application/octet-stream', body: await readFile(f) };
    } catch {}
  }
  return null;
}

async function serve(req, res) {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  if (url.pathname === '/api/room') {
    const chunks = [],
      headers = { 'x-real-ip': req.socket.remoteAddress ?? '' };
    for (const h of ['origin', 'sec-fetch-site']) if (req.headers[h]) headers[h] = req.headers[h];
    let size = 0;
    for await (const c of req) {
      if ((size += c.length) > 200_000) return res.writeHead(413, { connection: 'close' }).end();
      chunks.push(c);
    }
    const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
    const answer = await handle(new Request(url, { method: req.method, headers, body }));
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    return res.end(await answer.text());
  }
  const found = await file(url.pathname).catch(() => null);
  res.writeHead(found ? 200 : 404, { ...HEADERS, 'content-type': found?.type ?? 'text/plain', 'cache-control': 'no-cache' });
  res.end(found?.body ?? 'Not found');
}

export const server = createServer((req, res) =>
  serve(req, res).catch(() => {
    // the other device hung up in the middle, or sent nonsense: everybody else plays on
    if (!res.headersSent) res.writeHead(400);
    res.end();
  })
);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.env.PORT || 3000;
  server.listen(port, () => {
    console.log(`Karorpati on this computer:  http://localhost:${port}`);
    for (const list of Object.values(networkInterfaces()))
      for (const a of list)
        if (a.family === 'IPv4' && !a.internal) console.log(`On devices in the same house: http://${a.address}:${port}`);
  });
}
