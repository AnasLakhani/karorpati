// http.js: the room server as one web address.
//   GET  /api/room                        is there a room server here, and does its database answer?
//   GET  /api/room?room=1234&since=<tag>  the room, or only its tag when nothing has changed
//   POST /api/room  { do, room, id, key, ... }   do: open, sit, beat, friends, move, again, leave
// In a browser only the website of the game itself and the two phone apps may ask, so that no other website can use the rooms
// through its visitors.
import { Refused, isCode } from './rooms.js';

const STATUS = {
  bad: 400,
  lost: 403,
  foreign: 403,
  none: 404,
  taken: 409,
  full: 409,
  started: 409,
  big: 413,
  slow: 429,
  busy: 503,
  quota: 503,
  off: 503
};
const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff'
};
const APPS = ['https://localhost', 'capacitor://localhost']; // where the game lives inside the Android and the iPhone app
const LONGEST = 32_000; // characters in one request
const NOBODY = '0000'; // no room ever gets this number

/** Is another website asking? The browser itself says who asks, and no website can change that. Other programs say nothing. */
function foreign(headers, url) {
  const origin = headers.get('origin'),
    site = headers.get('sec-fetch-site');
  if (APPS.includes(origin)) return false;
  if (site) return site === 'cross-site' || site === 'same-site';
  // browsers from before 2023 only tell the address of the website
  return !!origin?.includes('://') && ![url.host, headers.get('host'), headers.get('x-forwarded-host')].includes(origin.split('://')[1]);
}

/**
 * @param {object} o
 * @param {object|null} o.rooms  from createRooms(), or null when there is no database: then online play is switched off
 * @param {number} [o.wrong]     how many wrong numbers one address may try in five minutes
 * @param {number} [o.opens]     how many rooms one address may open in five minutes
 */
export function createHandler({ rooms, wrong = 60, opens = 40, clock = Date.now, log = console.error }) {
  const FIVE = 5 * 60_000;
  const tally = new Map(); // address -> { since, wrong, opens }. Only in memory, only for five minutes: nobody shall guess room numbers

  function counts(address) {
    const now = clock();
    if (tally.size > 5000) for (const [a, c] of tally) if (now - c.since > FIVE) tally.delete(a);
    const c = tally.get(address);
    if (c && now - c.since <= FIVE) return c;
    const fresh = { since: now, wrong: 0, opens: 0 };
    tally.set(address, fresh);
    return fresh;
  }

  let awake = -Infinity;
  /** A database that is connected but does not answer is as good as none: then the game says at once that it can only be played on one
   * device. A good answer is remembered for ten seconds, so that nobody can use up the free commands of the database with this. */
  async function on() {
    if (!rooms) return false;
    if (clock() - awake < 10_000) return true;
    try {
      await rooms.look(NOBODY);
      awake = clock();
      return true;
    } catch (e) {
      if (e instanceof Refused) throw e;
      log('room server:', e?.message ?? e);
      return false;
    }
  }

  async function look(url, address) {
    const code = url.searchParams.get('room'),
      since = url.searchParams.get('since') ?? '';
    if (code === null) return { on: await on() };
    const c = counts(address),
      over = c.wrong >= wrong;
    if (over && !since) throw new Refused('slow');
    const found = await rooms.look(code, since);
    // A tag begins with a secret word of the room. Who knows it is no guesser, even if somebody else at the same address is one
    if (over && (!found.tag || found.tag.split('.')[0] !== since.split('.')[0])) throw new Refused('slow');
    if (!found.tag) c.wrong++;
    return found;
  }

  async function change(request, address) {
    const text = await request.text();
    if (text.length > LONGEST) throw new Refused('big');
    let body;
    try {
      body = JSON.parse(text);
    } catch {}
    if (!body || typeof body !== 'object') throw new Refused('bad');
    const { do: what, room, id, key, ...data } = body;
    if (what === 'open') {
      const c = counts(address);
      if (c.opens >= opens) throw new Refused('slow');
      c.opens++;
      return rooms.open({ id, key }, data);
    }
    if (!isCode(room)) throw new Refused('bad');
    if (what !== 'sit') return rooms.act(what, room, { id, key }, data);
    const c = counts(address); // sitting down is the other way to find out whether there is such a room
    if (c.wrong >= wrong) throw new Refused('slow');
    try {
      return await rooms.act(what, room, { id, key }, data);
    } catch (e) {
      if (e.code === 'none') c.wrong++;
      throw e;
    }
  }

  return async function handle(request) {
    const url = new URL(request.url);
    const address = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    const origin = request.headers.get('origin');
    // without this header a browser keeps the answer from the website that asks
    const headers = APPS.includes(origin) ? { ...HEADERS, 'access-control-allow-origin': origin } : HEADERS;
    const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    try {
      if (foreign(request.headers, url)) throw new Refused('foreign');
      if (request.method === 'OPTIONS')
        return new Response(null, {
          status: 204,
          headers: {
            ...headers,
            'access-control-allow-methods': 'GET, POST',
            'access-control-allow-headers': 'content-type',
            'access-control-max-age': '86400'
          }
        });
      if (!['GET', 'POST'].includes(request.method)) throw new Refused('bad');
      if (!rooms && (request.method === 'POST' || url.searchParams.has('room'))) throw new Refused('off');
      return answer(request.method === 'GET' ? await look(url, address) : await change(request, address));
    } catch (e) {
      if (e instanceof Refused) return answer({ error: e.code }, STATUS[e.code] ?? 400);
      log('room server:', e?.message ?? e);
      return answer({ error: 'busy' }, 503);
    }
  };
}
