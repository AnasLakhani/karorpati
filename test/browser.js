// Shared by the tests that need a browser: finds Playwright, starts the room server and opens "devices".
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler } from '../server/http.js';
import { createRooms } from '../server/rooms.js';
import { memoryStore } from '../server/store.js';

export const playwright = createRequire(import.meta.url)('playwright');
const ENGINE = process.env.ENGINE || 'chromium';
/** The tests use Chrome's engine, unless ENGINE=webkit asks for the one of Safari and of every app on iPhone and iPad. */
export const CHROME = ENGINE === 'chromium';
export const launch = args => playwright[ENGINE].launch(CHROME ? { args } : {});
export const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** The headers that Vercel sends with every file, so that the tests notice what the content security policy forbids. */
export const HEADERS = Object.fromEntries(
  JSON.parse(await readFile(join(ROOT, 'vercel.json'), 'utf8')).headers[0].headers.map(h => [h.key, h.value])
);
export const sleep = ms => new Promise(ok => setTimeout(ok, ms));
/** How many times longer everything may take: GitHub's machines have only two processor cores and no graphics chip. */
export const PATIENCE = process.env.CI ? 6 : 1;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json'
};

/** The game folder and a room server of its own on a free port. `pages` adds pages that exist only for the test. */
export async function serve({ pages = {}, idle, handler = {}, rooms } = {}) {
  const store = memoryStore(),
    handle = createHandler({ rooms: rooms === null ? null : createRooms({ store, idle }), wrong: 1e9, opens: 1e9, ...handler });
  const seen = []; // every request to the rooms
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/api/room') {
      let body = '';
      for await (const c of req) body += c;
      const headers = { 'x-real-ip': '1.1.1.1' };
      for (const h of ['origin', 'sec-fetch-site']) if (req.headers[h]) headers[h] = req.headers[h]; // who asks
      const answer = await handle(new Request(url, { method: req.method, headers, body: req.method === 'POST' ? body : undefined }));
      const text = await answer.text();
      seen.push({
        method: req.method,
        query: url.search,
        do: req.method === 'POST' ? JSON.parse(body).do : 'look',
        status: answer.status,
        sent: body.length,
        got: text.length
      });
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      return res.end(text);
    }
    const name = url.pathname.slice(1) || 'index.html';
    try {
      const own = pages[name],
        body = own?.body ?? own ?? (await readFile(name.startsWith('test/') ? join(ROOT, name) : join(ROOT, 'game', name)));
      res.writeHead(200, { ...(!own && HEADERS), 'content-type': TYPES[extname(name)] ?? 'text/plain', ...own?.headers });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    store,
    seen,
    room: code => JSON.parse(store.rooms.get(code)?.text ?? 'null'),
    close: () => (server.closeAllConnections(), new Promise(ok => server.close(ok)))
  };
}

/** Bad connections: requests to the rooms take time, get lost on the way, or their answers do. */
export async function connection(context, o) {
  await context.route('**/api/room*', async route => {
    const { latency: [a, b] = [0, 0], lost = 0 } = o;
    if (a || b) await sleep(a + Math.random() * (b - a));
    if (o.cut) return route.abort('internetdisconnected').catch(() => {});
    if (o.refuse) return route.fulfill({ status: o.refuse.status ?? 503, body: o.refuse.body }).catch(() => {});
    const luck = Math.random();
    if (luck < lost / 2) return route.abort('connectionreset').catch(() => {});
    try {
      const answer = await route.fetch();
      if (o.hold) await o.hold(route.request());
      if (luck < lost) return await route.abort('connectionreset'); // the server has done it, but nobody hears about it
      await route.fulfill({ response: answer });
    } catch {
      await route.abort().catch(() => {});
    }
  });
  return o;
}
