// node --test test/rooms.test.js : the room server without a browser. With REDIS=1 everything also runs against a real Redis.
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { server } from '../server/dev.js';
import { createHandler } from '../server/http.js';
import { Refused, createRooms } from '../server/rooms.js';
import { memoryStore, redisStore, storeFrom } from '../server/store.js';
import { redisOverHttp } from './redis-over-http.js';

const word = n => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
const child = () => ({ id: word(10), key: word(26) });
const refuses = (promise, code) =>
  assert.rejects(promise, e => e.code === code || assert.fail(`${e.code ?? e.message} instead of ${code}`));
const state = (seq, more) => ({ v: 2, seq, phase: 'roll', ...more });

function rules(name, makeStore) {
  describe(name, () => {
    let store, now, rooms;
    before(async () => {
      store = await makeStore(() => now);
      now = Date.now();
      rooms = createRooms({ store, clock: () => now, idle: 1000 });
    });
    after(() => store.close?.());
    const both = async () => {
      const a = child(),
        b = child();
      const { code } = await rooms.open(a, { kind: 'tiger', lvl: 0 });
      await rooms.act('sit', code, b, { kind: 'cat', lvl: 2 });
      return { a, b, code };
    };

    test('a new room has a number, a host and no secrets', async () => {
      const a = child(),
        made = await rooms.open(a, { kind: 'tiger', lvl: 9 });
      assert.match(made.code, /^\d{4}$/);
      assert.equal(made.room.host, a.id);
      assert.deepEqual(
        made.room.seats.map(s => [s.id, s.kind, s.lvl, s.gone]),
        [[a.id, 'tiger', 2, 0]]
      );
      assert.ok(!JSON.stringify(made).includes('print') && !JSON.stringify(made).includes(a.key));
      assert.deepEqual(await rooms.look(made.code, made.tag), { now, tag: made.tag }, 'nothing new: only the tag');
      assert.equal((await rooms.look(made.code)).room.rid, made.room.rid);
    });

    test('sitting down', async () => {
      const { a, b, code } = await both(),
        c = child(),
        d = child(),
        e = child();
      await refuses(rooms.act('sit', code, c, { kind: 'cat' }), 'taken');
      await refuses(rooms.act('sit', code, c, { kind: 'dragon' }), 'bad');
      await rooms.act('sit', code, c, { kind: 'panda' });
      await rooms.act('sit', code, d, { kind: 'rabbit' });
      await refuses(rooms.act('sit', code, e, { kind: 'parrot' }), 'full');
      const moved = await rooms.act('sit', code, b, { kind: 'parrot', lvl: 1 });
      assert.deepEqual(moved.room.seats.map(s => s.kind).sort(), ['panda', 'parrot', 'rabbit', 'tiger']);
      await refuses(rooms.act('sit', '0000', e, { kind: 'cat' }), 'none');
      await refuses(rooms.act('sit', code, { id: b.id, key: word(26) }, { kind: 'elephant' }), 'lost');
      await refuses(rooms.act('sit', code, { id: '<b>', key: 'x' }, { kind: 'elephant' }), 'bad');
      assert.equal((await rooms.act('friends', code, a, { n: 7 })).room.friends, 3);
    });

    test('two take the same animal at the same moment: one gets it', async () => {
      const { code } = await both();
      for (let i = 0; i < 6; i++) {
        const kind = ['panda', 'rabbit'][i % 2],
          P = [child(), child()];
        const got = await Promise.allSettled(P.map(p => rooms.act('sit', code, p, { kind })));
        assert.deepEqual(got.map(g => g.status).sort(), ['fulfilled', 'rejected']);
        assert.equal(got.find(g => g.reason).reason.code, 'taken');
        await rooms.act('leave', code, P[got.findIndex(g => g.value)]);
      }
    });

    test('moves: the first one counts', async () => {
      const { a, b, code } = await both();
      await refuses(rooms.act('move', code, child(), { game: 1, s: state(0) }), 'lost');
      assert.equal((await rooms.act('move', code, a, { game: 1, s: state(0) })).ok, true);
      await refuses(rooms.act('sit', code, child(), { kind: 'panda' }), 'started');
      const same = await Promise.all([a, b].map((p, i) => rooms.act('move', code, p, { game: 1, s: state(1, { from: i }) })));
      assert.deepEqual(same.map(m => m.ok).sort(), [false, true]);
      const first = same.findIndex(m => m.ok);
      assert.equal(same[1 - first].room.s.from, first, 'the one who was late sees the move that counts');
      assert.equal((await rooms.act('move', code, b, { game: 1, s: state(0) })).ok, false, 'an older move');
      assert.equal((await rooms.act('move', code, b, { game: 3, s: state(9) })).ok, false, 'a game that does not exist');
      assert.equal((await rooms.act('move', code, b, { game: 2, s: state(0) })).ok, false, 'a new game while this one still runs');
      await refuses(rooms.act('move', code, a, { game: 1, s: 'x' }), 'bad');
      await refuses(rooms.act('move', code, a, { game: 1, s: state(5, { fat: 'x'.repeat(30000) }) }), 'big');
      assert.equal((await rooms.act('again', code, a, { game: 5 })).ok, false);
      const lobby = await rooms.act('again', code, a, { game: 2 });
      assert.deepEqual([lobby.room.phase, lobby.room.s, lobby.room.game], ['lobby', null, 2]);
      assert.equal((await rooms.act('move', code, b, { game: 1, s: state(99) })).ok, false, 'a move from the last game');
      assert.equal((await rooms.act('move', code, b, { game: 3, s: state(0) })).ok, true, 'the next game');
    });

    test('a move with a huge number, a huge text or lists inside lists does not stop the game', async () => {
      const { a, b, code } = await both(),
        move = (who, s) => rooms.act('move', code, who, { game: 1, s });
      await refuses(move(b, state(1e9)), 'bad');
      await move(a, state(0));
      for (const seq of [1002, 1e15, Number.MAX_VALUE]) await refuses(move(b, state(seq)), 'bad');
      await refuses(move(b, state(1, { fat: '中'.repeat(6000) })), 'big'); // 6,000 characters, but 18,000 bytes
      for (const n of [12, 4000]) await refuses(move(b, state(1, { x: JSON.parse('['.repeat(n) + ']'.repeat(n)) })), 'bad');
      assert.equal((await move(a, state(1))).ok, true, 'the next move counts as always');
      assert.equal((await move(a, state(300))).ok, true, 'also the last one of many that were made without a connection');
    });

    test('whoever has no seat cannot tell a room from a number that is not in use', async () => {
      const { a, b, code } = await both(),
        hear = (c, what, who) => rooms.act(what, c, who, { game: 1, n: 1, s: state(0) }).catch(e => e.code);
      for (const id of [word(10), 'constructor'])
        for (const what of ['beat', 'friends', 'move', 'again', 'leave']) {
          const who = { id, key: word(26) };
          assert.deepEqual(await hear(code, what, who), await hear('0000', what, who), `${what} as ${id}`);
        }
      assert.deepEqual(
        (await rooms.look(code)).room.seats.map(s => s.id),
        [a.id, b.id],
        'and nobody lost a seat'
      );
    });

    test('twenty moves at once: none is lost', async () => {
      const { a, code } = await both();
      await rooms.act('move', code, a, { game: 1, s: state(0) });
      const all = await Promise.all(Array.from({ length: 8 }, (_, i) => rooms.act('move', code, a, { game: 1, s: state(i + 1) })));
      assert.equal((await rooms.look(code)).room.s.seq, 8);
      assert.ok(all.some(m => m.ok));
    });

    test('leaving: the seat is free, somebody else is host, the last one closes the room', async () => {
      const { a, b, code } = await both();
      assert.equal((await rooms.act('leave', code, a)).room.host, b.id);
      assert.equal((await rooms.look(code)).room.seats.length, 1);
      assert.deepEqual(await rooms.act('leave', code, b), { now, ok: true, tag: '', room: null });
      assert.deepEqual(await rooms.look(code), { now, tag: '', room: null });
      assert.equal((await rooms.act('leave', code, b)).ok, true, 'leaving twice does no harm');
    });

    test('leaving during a game keeps the seat until the next lobby', async () => {
      const { a, b, code } = await both();
      await rooms.act('move', code, a, { game: 1, s: state(0) });
      const left = await rooms.act('leave', code, a);
      assert.deepEqual(
        left.room.seats.map(s => s.gone),
        [1, 0]
      );
      assert.equal(left.room.host, b.id);
      assert.equal((await rooms.act('beat', code, a)).room.seats[0].gone, 0, 'and may come back');
      await rooms.act('leave', code, a);
      assert.deepEqual(
        (await rooms.act('again', code, b, { game: 2 })).room.seats.map(s => s.id),
        [b.id]
      );
      await refuses(rooms.act('beat', code, a), 'lost');
    });

    test('who falls silent in a waiting room makes place', async () => {
      const { a, b, code } = await both();
      now += 900;
      await rooms.act('beat', code, b);
      now += 900;
      const seen = await rooms.act('beat', code, b);
      assert.deepEqual([seen.room.seats.map(s => s.id), seen.room.host], [[b.id], b.id]);
      await refuses(rooms.act('beat', code, a), 'lost');
    });

    test('a bad database answer is no refusal', async () => {
      const broken = createRooms({
        store: {
          read: async () => {
            throw new Error('no line');
          }
        }
      });
      await assert.rejects(broken.look('1234'), /no line/);
    });
  });
}

rules('rules, rooms in memory', clock => memoryStore({ clock }));

test('rooms in memory disappear by themselves', async () => {
  let now = 0;
  const store = memoryStore({ clock: () => now }),
    rooms = createRooms({ store, clock: () => now }),
    a = child();
  const { code } = await rooms.open(a, { kind: 'cat' });
  now += 3 * 36e5 - 1;
  assert.ok((await rooms.look(code)).room);
  now += 1;
  assert.equal((await rooms.look(code)).room, null);
  assert.equal(store.rooms.size, 0);
});

test('when all numbers are taken, looking for a free one ends soon', async () => {
  let commands = 0;
  const rooms = createRooms({ store: { swap: async () => (commands++, false) } });
  await refuses(rooms.open(child(), { kind: 'cat' }), 'busy');
  assert.ok(commands <= 10, `${commands} commands`);
});

if (process.env.REDIS) {
  rules('rules, rooms in Redis', async () => {
    const line = await redisOverHttp();
    return { ...redisStore({ url: line.url, token: 'secret', prefix: `test:${word(6)}:` }), close: line.close };
  });
  test('rooms in Redis have a time to live', async () => {
    const line = await redisOverHttp(),
      prefix = `test:${word(6)}:`,
      store = redisStore({ url: line.url, token: 'secret', prefix }),
      rooms = createRooms({ store }),
      a = child();
    const { code } = await rooms.open(a, { kind: 'cat' });
    const waiting = await line.command('TTL', prefix + code);
    await rooms.act('move', code, a, { game: 1, s: state(0) });
    const playing = await line.command('TTL', prefix + code);
    assert.ok(waiting > 10000 && waiting <= 10800, String(waiting));
    assert.ok(playing > 86000 && playing <= 86400, String(playing));
    await rooms.act('leave', code, a);
    assert.equal(await line.command('EXISTS', prefix + code), 0);
    await assert.rejects(redisStore({ url: line.url, token: 'wrong', prefix }).read('1234'), /database: WRONGPASS/);
    await line.close();
  });
}

describe('over the web', () => {
  const call = (handle, path, body, headers = { 'x-real-ip': '1.1.1.1' }) =>
    handle(
      new Request('https://x.test/api/room' + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: typeof body === 'string' ? body : body && JSON.stringify(body)
      })
    );
  const make = o => createHandler({ rooms: createRooms({ store: memoryStore() }), ...o });

  test('open, look, move', async () => {
    const handle = make(),
      a = child();
    assert.deepEqual(await (await call(handle, '')).json(), { on: true });
    const r = await call(handle, '', { do: 'open', ...a, kind: 'tiger', lvl: 1 }),
      made = await r.json();
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('set-cookie'), null);
    const same = await (await call(handle, `?room=${made.code}&since=${made.tag}`)).json();
    assert.deepEqual([Object.keys(same).sort(), same.tag], [['now', 'tag'], made.tag]);
    assert.equal((await (await call(handle, '', { do: 'move', room: made.code, ...a, game: 1, s: state(0) })).json()).room.phase, 'play');
  });

  test('in a browser only the game itself and its two apps may ask', async () => {
    let commands = 0;
    const kept = memoryStore(),
      store = { read: (...a) => (commands++, kept.read(...a)), swap: (...a) => (commands++, kept.swap(...a)) },
      handle = createHandler({ rooms: createRooms({ store }) }),
      strangers = ['https://evil.test', 'null', undefined, 'https://localhost.evil.test', 'https://localhost:8443', 'http://localhost'];
    const ask = async (origin, site, method = 'POST') => {
      const body = method === 'POST' ? JSON.stringify({ do: 'open', ...child(), kind: 'cat' }) : undefined,
        headers = { ...(origin && { origin }), ...(site && { 'sec-fetch-site': site }) },
        r = await handle(new Request('https://x.test/api/room' + (method === 'GET' ? '?room=1234' : ''), { method, headers, body }));
      return [r.status, r.headers.get('access-control-allow-origin')];
    };
    for (const method of ['GET', 'POST', 'OPTIONS']) {
      const fine = method === 'OPTIONS' ? 204 : 200;
      for (const app of ['https://localhost', 'capacitor://localhost'])
        for (const site of ['cross-site', undefined]) assert.deepEqual(await ask(app, site, method), [fine, app]);
      for (const site of ['same-origin', 'none', undefined])
        assert.deepEqual(await ask('https://x.test', site, method), [fine, null], 'no other website could read this answer');
      commands = 0;
      for (const origin of strangers)
        for (const site of ['cross-site', 'same-site'])
          assert.deepEqual(await ask(origin, site, method), [403, null], `${method} from ${origin}`);
      for (const origin of strangers.filter(o => o?.includes(':')))
        assert.deepEqual(await ask(origin, undefined, method), [403, null], `${method} from ${origin} in an old browser`);
      assert.equal(commands, 0, 'and the database is not even asked');
    }
  });

  test('nonsense gets a short answer', async () => {
    const handle = make(),
      a = child();
    for (const [body, status] of [
      ['', 400],
      ['{', 400],
      ['null', 400],
      ['[]', 400],
      [{ do: 'dance', room: '1234', ...a }, 400],
      [{ do: '__proto__', room: '1234', ...a }, 400],
      [{ do: 'constructor', room: '1234', ...a }, 400],
      [{ do: 'sit', room: 'x', ...a }, 400],
      [{ do: 'sit', room: '1234', ...a, kind: 'cat' }, 404],
      ['x'.repeat(40000), 413]
    ]) {
      const r = await call(handle, '', body);
      assert.equal(r.status, status, JSON.stringify(body).slice(0, 60));
      assert.equal(typeof (await r.json()).error, 'string');
    }
    assert.equal((await handle(new Request('https://x.test/api/room', { method: 'DELETE' }))).status, 400);
    assert.equal((await handle(new Request('https://x.test/api/room', { method: 'OPTIONS' }))).status, 204);
    assert.equal((await call(handle, '?room=12')).status, 400);
  });

  test('without a database online play is off, and says so', async () => {
    const handle = createHandler({ rooms: null });
    assert.deepEqual(await (await call(handle, '')).json(), { on: false });
    assert.deepEqual(await (await call(handle, '?room=1234')).json(), { error: 'off' });
    assert.equal((await call(handle, '', { do: 'open', ...child(), kind: 'cat' })).status, 503);
    assert.equal(storeFrom({}), null);
    assert.ok(storeFrom({ KV_REST_API_URL: 'https://x', KV_REST_API_TOKEN: 'y' }));
    assert.ok(storeFrom({ UPSTASH_REDIS_REST_URL: 'https://x', UPSTASH_REDIS_REST_TOKEN: 'y' }));
    assert.ok(storeFrom({ TOWN_KV_REST_API_URL: 'https://x', TOWN_KV_REST_API_TOKEN: 'y' }), 'a prefix was chosen in Vercel');
    assert.equal(storeFrom({ TOWN_KV_REST_API_URL: 'https://x', KV_REST_API_TOKEN: 'y' }), null, 'the key of another database');
  });

  test('nobody can try out all numbers', async () => {
    let now = 0;
    const handle = make({ wrong: 5, opens: 2, clock: () => now });
    for (let i = 0; i < 5; i++) assert.equal((await call(handle, `?room=100${i}`)).status, 200);
    assert.equal((await call(handle, '?room=1006')).status, 429);
    assert.equal((await call(handle, '?room=1006', undefined, { 'x-real-ip': '2.2.2.2' })).status, 200, 'others are not slowed down');
    for (let i = 0; i < 3; i++) assert.equal((await call(handle, '', { do: 'open', ...child(), kind: 'cat' })).status, i < 2 ? 200 : 429);
    now += 5 * 60_000 + 1;
    assert.equal((await call(handle, '?room=1006')).status, 200, 'five minutes later');
  });

  test('nor by sitting down, but whoever knows a room goes on, also at the address of a guesser', async () => {
    const handle = make({ wrong: 5 }),
      a = child(),
      b = child(),
      made = await (await call(handle, '', { do: 'open', ...a, kind: 'tiger' })).json(),
      room = made.code;
    const sit = room => call(handle, '', { do: 'sit', room, ...b, kind: 'cat' });
    for (let i = 0; i < 5; i++) assert.equal((await sit('000' + i)).status, 404);
    for (const r of ['0009', room]) {
      assert.equal((await sit(r)).status, 429);
      assert.equal((await call(handle, '?room=' + r)).status, 429);
      assert.equal((await call(handle, `?room=${r}&since=guess.1`)).status, 429);
    }
    const news = await (await call(handle, `?room=${room}&since=${made.room.rid}.0`)).json();
    assert.equal(news.room.seats.length, 1);
    assert.equal((await call(handle, '', { do: 'beat', room, ...a })).status, 200);
  });

  test('a broken database is not explained to the outside', async () => {
    const said = [],
      handle = createHandler({
        rooms: createRooms({
          store: {
            read: async () => {
              throw new Error('secret address');
            }
          }
        }),
        log: (...x) => said.push(x.join(' '))
      });
    const r = await call(handle, '?room=1234'),
      text = await r.text();
    assert.equal(r.status, 503);
    assert.equal(text, '{"error":"busy"}');
    assert.match(said[0], /secret address/);
  });

  test('with a database that does not answer online play is off, until it answers again', async () => {
    let now = 0,
      reads = 0,
      trouble = null;
    const handle = createHandler({
      clock: () => now,
      log: () => {},
      rooms: createRooms({
        store: {
          read: async () => {
            reads++;
            if (trouble) throw trouble;
            return null;
          }
        }
      })
    });
    const check = async () => (await call(handle, '')).json();
    trouble = new Error('fetch failed');
    assert.deepEqual(await check(), { on: false });
    trouble = null;
    for (let i = 0; i < 5; i++) assert.deepEqual(await check(), { on: true }, 'it is asked again at once');
    assert.equal(reads, 2, 'a good answer is remembered');
    now += 10_000;
    trouble = new Refused('quota');
    assert.deepEqual(await check(), { error: 'quota' }, 'but not for long');
  });
});

describe('the server for npm start', () => {
  let port;
  before(() => new Promise(ok => server.listen(0, '127.0.0.1', () => ok((port = server.address().port)))));
  after(() => server.close());
  const web = path => fetch(`http://127.0.0.1:${port}${path}`);
  /** Says what no browser would say, and gives back the first line of the answer. */
  const raw = (text, hangUp) =>
    new Promise(ok => {
      let said = '';
      const s = connect(port, '127.0.0.1', () => {
        s.write(text);
        if (hangUp) setTimeout(() => s.destroy(), 50);
      });
      s.on('data', d => (said += d));
      s.on('error', () => {});
      s.on('close', () => ok(said.split('\r\n')[0]));
    });

  test('it shows the game and its pages, and no other file of the computer', async () => {
    for (const path of ['/', '/privacy', '/js/app.js']) assert.equal((await web(path)).status, 200, path);
    for (const path of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/%2e%2e/etc/passwd', '/js', '/%00', '/%'])
      assert.match(await raw(`GET ${path} HTTP/1.1\r\nhost: x\r\nconnection: close\r\n\r\n`), / 40[04] /, path);
  });

  test('it goes on when a phone loses its connection, sends nonsense or far too much', async () => {
    const post = 'POST /api/room HTTP/1.1\r\nhost: x\r\ncontent-length: ';
    await raw(`${post}500\r\n\r\n{"do":`, true);
    await raw(`${post}900000\r\n\r\n${'x'.repeat(900000)}`);
    assert.match(await raw('GET / HTTP/1.1\r\nhost: [[\r\nconnection: close\r\n\r\n'), / 400 /);
    assert.deepEqual(await (await web('/api/room')).json(), { on: true });
  });
});
