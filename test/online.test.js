// node --test test/online.test.js : several browsers play together through the real room server.
// Instead of the 3D town each page runs test/mini.js, which plays by itself and writes down what it saw.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PATIENCE, connection, launch, serve, sleep } from './browser.js';

const HTML =
  '<!doctype html><title>net</title>' +
  ['js/site.js', 'js/quiz.js', 'js/engine.js', 'js/check.js', 'js/net.js', 'test/mini.js']
    .map(f => `<script src="${f}"></script>`)
    .join('');
// what a browser does when it must not keep anything
const CLOSED = `<script>
  const closed = () => new DOMException('closed', 'SecurityError');
  for (const box of ['localStorage', 'sessionStorage']) Object.defineProperty(window, box, { get() { throw closed(); } });
  Object.defineProperty(navigator, 'locks', { value: { request: () => Promise.reject(closed()) } });
</script>`;
const pages = { 'net.html': HTML, 'strict.html': HTML.replace('<script', CLOSED + '<script') };
let browser;

const same = (a, b, label) => assert.deepEqual(a, b, label);
const ok = (c, label, more) => assert.ok(c, more === undefined ? label : `${label}: ${JSON.stringify(more).slice(0, 700)}`);
const run = (p, fn, arg) => p.evaluate(fn, arg);
const seat = (p, kind, lvl = 1) => run(p, o => tryIt(Net.sit(o)), { kind, lvl });
const join = (p, code) => run(p, c => tryIt(Net.join(c)), code);
const hostRoom = (p, kind = 'tiger', lvl = 0) => run(p, o => Net.host(o), { kind, lvl });
async function until(p, fn, arg, label, ms = 6000) {
  try {
    await p.waitForFunction(fn, arg, { timeout: ms * PATIENCE, polling: 15 });
  } catch {
    const at = await run(p, () => ({
      room: Net.room() && { ...Net.room(), state: Net.room().state?.seq },
      S: T.S?.seq,
      turn: T.S?.turn,
      phase: T.S?.phase,
      errs: T.errs
    })).catch(e => e.message);
    assert.fail(`waited in vain: ${label} ${JSON.stringify(at)}`);
  }
}
const quietPages = async (...P) => {
  for (const p of P) same(await run(p, () => T.errs), [], 'no errors in the page');
};
const play = (...P) => Promise.all(P.map(p => run(p, () => go())));
const pause = (...P) => Promise.all(P.map(p => run(p, () => void (T.auto = false))));

/** A room server of its own, and as many devices as wanted. */
async function setting(t, n, o = {}) {
  const w = await serve({ pages, idle: 1500, ...o }),
    contexts = [];
  w.device = async (net = {}, context, page = 'net.html') => {
    if (!context) contexts.push((context = await browser.newContext()));
    const line = await connection(context, { latency: [1, 6], ...net });
    const p = await context.newPage();
    p.line = line;
    await p.goto(w.url + page);
    return p;
  };
  t.after(async () => {
    await Promise.all(contexts.map(c => c.close()));
    await w.close();
  });
  w.D = await Promise.all(Array.from({ length: n }, () => w.device(o.net)));
  return w;
}
/** All devices show the same state, as soon as everything that is on its way has arrived. */
async function everywhere(w, code, label, ...P) {
  let s;
  for (let i = 0; i < 100; i++) {
    s = await Promise.all(P.map(p => run(p, () => JSON.stringify(Net.clean(Net.room()?.state)))));
    if (s.every(x => x === s[0] && x !== 'null')) break;
    await sleep(30);
  }
  ok(
    s.every(x => x === s[0]) && s[0] !== 'null',
    'the same on all devices, ' + label,
    s.map(x => x?.slice(0, 120))
  );
  same(JSON.parse(s[0]), await run(P[0], c => Net.clean(c), w.room(code).s), 'and in the room, ' + label);
  return JSON.parse(s[0]);
}
const START = () => tryIt(Net.start(first(Net.room())));

before(async () => {
  browser = await launch();
});
after(() => browser?.close());

describe('playing together', { concurrency: 3, timeout: 90_000 * PATIENCE }, () => {
  test('coming together in a room', async t => {
    const w = await setting(t, 5),
      [A, B, C, D, X] = w.D;
    same(await Promise.all([A, B, C].map(p => run(p, () => Net.ready()))), [true, true, true], 'ready');
    const r = await hostRoom(A, 'tiger', 2),
      { code } = r;
    assert.match(code, /^\d{4}$/);
    ok(r.host && r.phase === 'lobby' && r.friends === 0 && r.state === null && r.maxSeats === 4 && r.trouble === '', 'new room', r);
    same(
      r.seats.map(s => [s.kind, s.lvl, s.me, s.away]),
      [['tiger', 2, true, false]],
      'the host sits in it'
    );
    const short = await join(B, '12'),
      wrong = await join(B, code === '9999' ? '1000' : String(+code + 1));
    ok(short.code === 'digits' && /four digits/.test(short.say), 'short number', short);
    ok(wrong.code === 'none' && /no room/.test(wrong.say), 'unknown room', wrong);
    const j = await join(B, ` ${code.slice(0, 2)} ${code.slice(2)} `);
    ok(j.ok && !j.v.host && !j.v.seated && j.v.seats.length === 1 && !j.v.seats[0].me, 'looks at the room', j);
    const no = await seat(B, 'tiger');
    ok(no.code === 'taken' && /already has the tiger/.test(no.say), 'a taken animal is refused', no);
    const s = await seat(B, 'rabbit');
    ok(s.ok && s.v.seated && s.v.seats.length === 2, 'sits down', s);
    await until(A, () => T.room.seats.map(s => s.kind).join() === 'tiger,rabbit', 0, 'the host sees the rabbit');
    ok((await seat(B, 'cat', 0)).ok, 'changes animal');
    await until(A, () => T.room.seats.map(s => s.kind + s.lvl).join() === 'tiger2,cat0', 0, 'the host sees the change');
    const fast = await run(B, async () =>
      (await Promise.all(['rabbit', 'panda', 'elephant'].map(kind => tryIt(Net.sit({ kind, lvl: 0 }))))).map(r => r.ok)
    );
    same(fast, [true, true, true], 'fast taps on three animals');
    same(await run(B, () => Net.room().seats.find(s => s.me).kind), 'elephant', 'the last tap counts');
    await until(A, () => T.room.seats[1].kind === 'elephant', 0, 'also for the host');
    ok((await join(C, code)).ok && (await join(D, code)).ok, 'two more look');
    const two = await Promise.all([seat(C, 'panda'), seat(D, 'panda')]);
    same(two.map(r => r.ok).sort(), [false, true], 'two choose the panda together, one gets it');
    ok(two.find(r => !r.ok).code === 'taken', 'the other one is told', two);
    const L = two[0].ok ? D : C;
    ok((await seat(L, 'parrot')).ok, 'and takes the parrot');
    await until(A, () => T.room.seats.length === 4, 0, 'four seats');
    await run(A, () => Net.friends(3));
    same(await run(A, () => Net.room().friends), 0, 'no place for computer friends');
    const f = await join(X, code);
    ok(f.code === 'full' && /full/.test(f.say), 'a fifth device', f);
    same((await run(B, () => tryIt(Net.friends(1)))).code, 'host', 'only the host changes the friends');
    same((await run(B, START)).code, 'host', 'only the host starts');
    await run(L, () => Net.leave());
    same(await run(L, () => Net.room()), null, 'left');
    await until(A, () => T.room.seats.length === 3, 0, 'the seat is free again');
    await run(A, () => Promise.all([Net.friends(1), Net.friends(3), Net.friends(0), Net.friends(3)]));
    await until(B, () => T.room.friends === 1, 0, 'one friend fits');
    same((await seat(X, 'cat')).code, 'closed', 'sitting down without a room');
    ok((await join(X, code)).ok && (await seat(X, 'cat')).ok, 'a new friend takes the free seat');
    await until(A, () => T.room.friends === 0 && T.room.seats.length === 4, 0, 'and the computer friend makes place');
    await run(A, () => Net.leave());
    await until(B, () => T.room.host && T.room.seats.length === 3, 0, 'the next one is host now');
    await run(B, () => Net.friends(1));
    await until(X, () => T.room.friends === 1, 0, 'the new host can do it');
    for (const p of [C, D, X, B]) await run(p, () => Net.leave());
    same(w.store.rooms.size, 0, 'the last one closes the room');
    same((await join(A, code)).code, 'none', 'a closed room is gone');
    const seatNow = () => run(A, () => [Net.me(), JSON.parse(localStorage['karo2.net']).key]);
    await hostRoom(A);
    const one = await seatNow();
    await hostRoom(A);
    const next = await seatNow();
    ok(one[0] !== next[0] && one[1] !== next[1], 'a new room, a new seat: nothing follows a device', [one[0], next[0]]);
    await quietPages(...w.D);
  });

  async function wholeGame(t, o, kids = 3) {
    const flaky = !!o.net?.lost,
      w = await setting(t, kids, o),
      { D } = w,
      kinds = ['tiger', 'panda', 'cat'],
      stubborn = async fn => {
        for (let i = 0; i < 9; i++) if ((await fn()).ok) return;
        assert.fail('nine tries');
      };
    let code;
    await stubborn(async () => {
      const r = await run(D[0], () => tryIt(Net.host({ kind: 'tiger', lvl: 0 })));
      code = r.v?.code;
      return r;
    });
    for (let i = 1; i < kids; i++) {
      await stubborn(() => join(D[i], code));
      await stubborn(() => seat(D[i], kinds[i], i % 3));
    }
    await until(D[0], k => T.room.seats.length === k, kids, 'all sit');
    // here nobody plays for a friend who is silent, however slow this computer is; that has a test of its own
    await Promise.all(D.map(p => run(p, () => void (Net.times.away = Net.times.empty = 1e6))));
    await stubborn(() => run(D[0], () => tryIt(Net.friends(1))));
    await Promise.all(D.map(p => run(p, () => void (T.delay = 45))));
    await play(...D);
    const from = w.seen.length,
      began = Date.now();
    ok((await run(D[0], START)).ok, 'started');
    await until(D[1], () => T.S?.seq > 10, 0, 'ten moves');
    for (let i = 0; i < 30 && !(await run(D[1], () => T.missed.some(q => q > 10))); i++) {
      // this device stands still for a moment and the others play on, until it was left behind once
      await run(D[1], () => {
        for (const end = performance.now() + 400; performance.now() < end;);
      });
      await sleep(100);
    }
    await Promise.all(D.map((p, i) => until(p, () => T.S?.phase === 'over', 0, 'game over on device ' + i, 60000)));
    const took = Date.now() - began,
      s = await everywhere(w, code, 'at the end', ...D);
    ok(s.win >= 0 && s.players[s.win].home === 4 && s.players[s.win].money >= 1e6, 'somebody reached a million', s.players);
    const ids = await Promise.all(D.map(p => run(p, () => Net.me()))),
      pushes = await Promise.all(D.map(p => run(p, () => T.pushes))),
      by = {};
    pushes.forEach((L, dev) => L.forEach(q => !q.lost && (by[q.seq] ||= []).push({ ...q, dev })));
    same(
      Object.values(by).filter(L => L.length > 1),
      [],
      'every move by exactly one device'
    );
    const wrong = Object.values(by)
      .flat()
      .filter(q => (q.bot ? q.dev !== 0 || q.role !== 'drive' : ids[q.dev] !== q.who || q.role !== 'play'));
    same(wrong, [], 'by the right one, and computer friends only by the host');
    same(Object.keys(by).length, s.seq, 'all moves');
    const logs = await Promise.all(D.map(p => run(p, () => T.log))),
      missed = await Promise.all(D.map(p => run(p, () => T.missed)));
    ok(
      missed[1].some(q => q > 10),
      'the slow device was left behind once'
    );
    logs.forEach((l, i) => {
      same(
        Array.from({ length: s.seq }, (_, q) => q + 1).filter(q => !(q in l)),
        missed[i],
        `device ${i} saw every event, except when it was left behind`
      );
      same(
        Object.keys(l).filter(q => logs[0][q] && l[q] !== logs[0][q]),
        [],
        `device ${i} saw the same events`
      );
    });
    const R = w.seen.slice(from),
      moves = R.filter(r => r.do === 'move'),
      sizes = moves.map(r => r.sent).sort((a, b) => a - b);
    console.log(
      `  ${s.seq} moves in ${(took / 1000).toFixed(1)} s; requests: ${moves.length} moves, ${R.filter(r => r.do === 'beat').length} signs of life, ${R.filter(r => r.do === 'look').length} looks; a move has ${sizes[sizes.length >> 1]} characters, the largest ${sizes.at(-1)}`
    );
    if (!flaky) {
      ok(moves.length <= s.seq + 2, 'no more writes than moves', [moves.length, s.seq]);
      ok((await run(D[0], () => tryIt(Net.again()))).ok, 'again');
      await until(
        D[1],
        () => T.room.phase === 'lobby' && T.room.state === null && T.room.seats.length === 3,
        0,
        'everybody is back in the lobby'
      );
      ok((await seat(D[1], 'rabbit')).ok, 'can change animal');
      await until(D[0], () => T.room.seats.some(s => s.kind === 'rabbit'), 0, 'seen');
      ok((await run(D[0], START)).ok, 'a second game');
      await until(D[2], () => T.S?.seq > 20, 0, 'the second game runs', 9000);
    }
    await pause(...D);
    await quietPages(...D);
  }
  test('a whole game on three devices with a computer friend', t => wholeGame(t, {}));
  test('a whole game on a bad line: every eighth request or its answer gets lost', t =>
    wholeGame(t, { net: { latency: [1, 30], lost: 0.125 } }));

  test('opening the page again', async t => {
    const w = await setting(t, 2),
      [A, B] = w.D,
      { code } = await hostRoom(A);
    await join(B, code);
    await seat(B, 'cat');
    await until(A, () => T.room.seats.length === 2, 0, 'two sit');
    await A.reload();
    same(await run(A, () => Net.known.then(() => Net.last())), code, 'remembers the room after a reload in the lobby');
    const h = await join(A, code);
    ok(h.ok && h.v.host && h.v.seated && h.v.seats.find(s => s.me).kind === 'tiger', 'the host is host again', h);
    await run(A, () => Net.friends(1));
    await play(A, B);
    await run(A, START);
    await until(B, () => T.S?.seq > 25, 0, 'playing');
    const id = await run(B, () => Net.me());
    await B.reload();
    same(await run(B, () => Net.known), id, 'the same seat after the reload');
    const j = await join(B, await run(B, () => Net.last()));
    ok(j.ok && j.v.phase === 'play' && j.v.state && j.v.player === 1 && !j.v.host, 'the guest is back in the game', j);
    await play(B);
    const s1 = await run(B, () => T.S.seq);
    await until(A, q => T.S.seq > q + 25, s1, 'goes on after the guest opened the page again');
    await A.reload();
    await sleep(300);
    const s2 = w.room(code).s.seq;
    ok((await join(A, await run(A, () => Net.last()))).v?.host, 'the host is back');
    await play(A);
    await until(B, q => T.S.seq > q + 15 || T.S.phase === 'over', s2, 'goes on after the host opened the page again');
    const N = await w.device(),
      late = await join(N, code);
    ok(late.code === 'started' && /already started/.test(late.say), 'somebody new cannot come in', late);
    await run(B, () => Net.leave());
    await until(A, () => T.room.seats.some(s => s.left), 0, 'the guest left');
    const s3 = await run(A, () => T.S.seq);
    await until(A, q => T.S.seq > q + 25 || T.S.phase === 'over', s3, 'the host plays on for them');
    ok(await run(A, () => T.pushes.some(p => p.role === 'drive' && !p.bot)), 'like for a computer friend');
    ok((await join(B, code)).ok, 'and they may come back by typing the number');
    await play(B);
    await until(A, () => T.S.phase === 'over', 0, 'until the end', 30000);
    await everywhere(w, code, 'at the end', A, B);
    await quietPages(A, B, N);
  });

  test('at the same moment', async t => {
    const w = await setting(t, 3),
      [A, B, C] = w.D,
      { code } = await hostRoom(A);
    for (const [p, k] of [
      [B, 'cat'],
      [C, 'panda']
    ]) {
      await join(p, code);
      await seat(p, k);
    }
    await until(A, () => T.room.seats.length === 3, 0, 'three sit');
    await run(A, START);
    await Promise.all(w.D.map(p => until(p, () => T.S, 0, 'started')));
    for (let i = 0; i < 8; i++) {
      // two devices move at the same time, with different results
      const kept = await Promise.all(
        [A, B].map((p, k) =>
          run(
            p,
            k => {
              const n = Engine.act(T.S, Engine.bot(T.S));
              n.round += 1 + k;
              T.S = n;
              return Net.push(n);
            },
            k
          )
        )
      );
      same(kept.filter(Boolean).length, 1, 'one of the two moves stands');
      await everywhere(w, code, 'two moves at once, ' + i, ...w.D);
    }
    // somebody else was already further
    B.line.latency = [250, 250];
    const kept = run(B, () => {
      const n = Engine.act(T.S, Engine.bot(T.S));
      n.round += 7;
      T.S = n;
      return Net.push(n);
    });
    const far = await run(A, async () => {
      let s = T.S;
      for (let i = 0; i < 3; i++) s = Engine.act(s, Engine.bot(s));
      T.S = s;
      await Net.push(s);
      return s.seq;
    });
    same(await kept, false, 'a move that comes too late is dropped');
    same(await run(B, () => Net.room().state.seq), far, 'and the newer state is shown');
    B.line.latency = [1, 6];
    await everywhere(w, code, 'after the jump', ...w.D);
    same(await run(A, () => Net.push(T.S)), false, 'the same state twice is no move');
    const burst = await run(A, async () => {
      let s = T.S;
      const P = [];
      for (let i = 0; i < 12 && s.phase !== 'over'; i++) {
        s = Engine.act(s, Engine.bot(s));
        P.push(Net.push(s));
      }
      T.S = s;
      await Promise.all(P);
      return s.seq;
    });
    await until(C, q => T.S.seq === q, burst, 'a burst of moves arrives');
    await everywhere(w, code, 'after the burst', ...w.D);
    // starting twice, a move from the last game, two hosts who start together
    same(
      await run(A, () => {
        window.OLD = Engine.act({ ...T.S, phase: 'roll', win: -1, seq: 900 }, { t: 'roll' });
        return Net.again().then(() => Net.room().phase);
      }),
      'lobby',
      'back in the lobby'
    );
    await Promise.all([B, C].map(p => until(p, () => T.room.phase === 'lobby', 0, 'lobby')));
    const g = w.room(code).game;
    await run(A, () => Promise.all([Net.start(first(Net.room())), Net.start(first(Net.room()))]));
    same(w.room(code).game, g + 1, 'a double tap starts one game');
    same(await run(A, () => Net.push(OLD)), false, 'a move from the last game does not count');
    await everywhere(w, code, 'new game', ...w.D);
    await run(A, () => {
      T.S = { ...T.S, phase: 'over', win: 0, seq: 5 };
      return Net.push(T.S);
    });
    await run(A, () => Net.again());
    await Promise.all([B, C].map(p => until(p, () => T.room.phase === 'lobby', 0, 'lobby')));
    await run(B, () => void (Net.times.away = -1)); // for B everybody else is away
    await until(B, () => Net.room().host, 0, 'two hosts for a moment');
    await Promise.all([A, B].map(p => run(p, START)));
    await run(B, () => void (Net.times.away = 1300));
    const e = await everywhere(w, code, 'two hosts who start together', ...w.D);
    same(w.room(code).game, g + 3, 'only one game');
    same(e.seq, 0, 'at its beginning');
    // who leaves a game keeps the place until the next lobby, then the animal is free
    await run(C, () => Net.leave());
    await until(
      A,
      () => T.room.seats.length === 3 && T.room.seats.some(s => s.left && s.kind === 'panda'),
      0,
      'left, but still in the game'
    );
    await run(A, () => {
      T.S = { ...T.S, phase: 'over', win: 0, seq: 9 };
      return Net.push(T.S);
    });
    await run(A, () => Net.again());
    await until(B, () => T.room.phase === 'lobby' && T.room.seats.length === 2, 0, 'the lobby shows only who is there');
    ok((await seat(B, 'panda')).ok, 'the animal is free');
    const back = await join(C, code);
    ok(back.ok && !back.v.seated, 'who left chooses anew', back);
    same((await seat(C, 'panda')).code, 'taken', 'the panda is somebody else now');
    await quietPages(...w.D);
  });

  test('hostile data from a room', async t => {
    const w = await setting(t, 2),
      [A, B] = w.D;
    const r = await run(A, () => {
      // real states pass unchanged, broken ones never throw and never carry markup
      const out = { states: 0, changed: 0, quiz: 0, thrown: 0, nulls: 0, passed: 0, stuck: 0, markup: 0, illegal: 0, sample: [] },
        J = JSON.stringify,
        E = Engine,
        flat = o =>
          J(o, (k, v) =>
            v && typeof v === 'object' && !Array.isArray(v)
              ? Object.fromEntries(Object.entries(v).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
              : v
          );
      for (let g = 0; g < 60; g++) {
        let s = E.create(
          Net.KINDS.slice(0, 2 + (g % 3)).map((kind, i) => ({ kind, bot: i ? 1 : 0, lvl: (g + i) % 3, id: i ? '' : 'abc123' }))
        );
        while (s.phase !== 'over') {
          s = E.act(s, E.bot(s));
          out.states++;
          if (s.phase === 'quiz') out.quiz++;
          const c = Net.clean(JSON.parse(J(s)));
          if (flat(c) !== flat(s)) {
            out.changed++;
            out.first ||= [flat(s), flat(c)].map(x => x.slice(0, 600));
          }
          if (out.states % 40 === 0) out.sample.push(J(s));
        }
      }
      const nm = (s, i) => s.players[i].kind.length,
        NOTE = {
          home: () => 1,
          food: () => 1,
          own: (i, n, s) => nm(s, i),
          visit: (i, n, s) => nm(s, n.p) + E.STOPS[s.players[i].pos].length,
          job: (i, n) => E.JOB[n.stars].toFixed(),
          buy: (i, n, s) => nm(s, i),
          help: () => 1,
          quiz3: (i, n) => n.n.toFixed(),
          stop: (i, n) => n.n.toFixed(),
          wrong: () => 1,
          gift: (i, n) => n.id.length
        }; // the way app.js uses them
      const EVIL = [
        null,
        undefined,
        NaN,
        Infinity,
        -1,
        1e99,
        3.7,
        '',
        'x',
        '<img src=x onerror=alert(1)>',
        '" onfocus="alert(1)',
        "'><script>1</script>",
        '__proto__',
        'constructor',
        'toString',
        [],
        {},
        [[]],
        [null],
        { length: 5 },
        true,
        false,
        { t: 'step' },
        'b.purple',
        '\u0000\u2028',
        'a'.repeat(9999),
        Array(9999).fill(1),
        { __proto__: null, x: { y: 1 } },
        0,
        1,
        2,
        24,
        99
      ];
      const paths = o => {
          const L = [];
          (function walk(v, p) {
            for (const k in v) {
              L.push([...p, k]);
              if (v[k] && typeof v[k] === 'object') walk(v[k], [...p, k]);
            }
          })(o, []);
          return L;
        },
        any = a => a[Math.floor(Math.random() * a.length)];
      const strings = (v, L = []) => {
        if (typeof v === 'string') L.push(v);
        else if (v && typeof v === 'object')
          for (const k in v) {
            L.push(k);
            strings(v[k], L);
          }
        return L;
      };
      const legal = s =>
        s.players.every(
          p =>
            Net.KINDS.includes(p.kind) &&
            Number.isInteger(p.pos) &&
            p.pos >= 0 &&
            p.pos < 24 &&
            p.home >= 0 &&
            p.home <= 4 &&
            p.hearts >= 0 &&
            p.hearts <= 5 &&
            Number.isInteger(p.money) &&
            p.money >= 0
        ) &&
        s.turn >= 0 &&
        s.turn < s.players.length &&
        s.log.length <= 6 &&
        s.log.every(l =>
          l.fx.every(f => (!('p' in f) || f.p < s.players.length) && (!('to' in f) || f.to < 24) && (!('at' in f) || f.at < 24))
        );
      for (let i = 0; i < 30000; i++) {
        const d = JSON.parse(any(out.sample)),
          P = paths(d);
        for (let k = 0; k < 1 + (i % 4); k++) {
          const p = any(P);
          let o = d;
          for (const q of p.slice(0, -1)) o = o && o[q];
          if (o && typeof o === 'object') {
            if (Math.random() < 0.15) delete o[p.at(-1)];
            else o[p.at(-1)] = any(EVIL);
          }
        }
        if (i % 7 === 0) d[any(['evil', '__proto__', 'constructor', 'x y', 'onclick'])] = any(EVIL);
        let c;
        try {
          c = Net.clean(d);
        } catch {
          out.thrown++;
          continue;
        }
        if (!c) {
          out.nulls++;
          continue;
        }
        out.passed++;
        if (strings(c).some(x => /[<>"`\\]/.test(x))) out.markup++;
        if (!legal(c)) out.illegal++;
        try {
          if (c.note) NOTE[c.note.k](c.turn, c.note, c);
          if (c.phase === 'done' && !c.note) throw new Error('no note');
          let s = c;
          for (let k = 0; k < 6 && s && s.phase !== 'over'; k++) {
            s = E.act(s, E.bot(s));
            if (!s) out.stuck++;
          }
        } catch (e) {
          out.stuck++;
          out.why ||= e.stack.slice(0, 300) + J(c).slice(0, 900);
        }
      }
      for (const v of EVIL)
        try {
          if (Net.clean(v)) out.thrown++;
        } catch {
          out.thrown++;
        }
      out.sample = out.sample.length;
      return out;
    });
    ok(r.states > 3000 && r.quiz > 300 && !r.changed, 'real states pass unchanged', r);
    ok(!r.thrown && !r.markup && !r.illegal, 'broken states: no crash, no markup, always legal', r);
    ok(!r.stuck, 'the game can go on with whatever passes', r);
    console.log(`  ${r.states} real states unchanged; 30000 broken ones: ${r.nulls} refused, ${r.passed} repaired`);
    // through the room itself: the database holds what somebody with bad ideas has written
    const { code } = await hostRoom(A),
      evil = '<img src=x onerror=alert(1)>',
      put = change => {
        const kept = w.store.rooms.get(code),
          room = JSON.parse(kept.text);
        change(room);
        room.n += 5;
        Object.assign(kept, { tag: `${room.rid}.${room.n}`, text: JSON.stringify(room) });
      };
    await join(B, code);
    await seat(B, 'cat');
    await until(A, () => T.room.seats.length === 2, 0, 'two sit');
    const good = structuredClone(w.room(code));
    const seats = {
      evil0: { kind: evil, lvl: 9, at: 1 },
      evil1: { kind: 'panda', lvl: 1e9, at: 'x', seen: {}, gone: [] },
      evil2: null,
      evil3: {},
      evil4: { kind: ['tiger'], at: -1 },
      [evil]: { kind: 'rabbit' }
    };
    put(room => Object.assign(room.seats, seats));
    await sleep(150);
    const v = await run(A, () => Net.room());
    same(
      v?.seats.filter(s => !['tiger', 'cat', 'panda'].includes(s.kind) || !(s.lvl >= 0 && s.lvl <= 2)),
      [],
      'evil seats do not come through'
    );
    ok(
      v.seats.some(s => s.me),
      'still seated',
      v.seats
    );
    put(room => (room.seats = good.seats));
    for (const bad of [
      { host: evil },
      { phase: 'play', game: 3, s: evil },
      { phase: 'play', game: 3, s: { players: [{ kind: evil }] } },
      { phase: 'play', game: 3, s: null },
      { friends: evil, by: evil },
      { game: evil, phase: evil },
      { seats: null },
      { seats: [[[[]]]] }
    ]) {
      put(room => Object.assign(room, good, bad, { n: room.n }));
      await sleep(90);
      const v = await run(B, () => ({ r: Net.room(), t: JSON.stringify(Net.room()) }));
      ok(v.r && !/[<>]/.test(v.t), 'an evil room', [bad, v]);
    }
    put(room => Object.assign(room, structuredClone(good), { n: room.n, game: 9 }));
    await until(B, () => Net.room()?.trouble === '' && Net.room().phase === 'lobby', 0, 'fine again when the room is fine again');
    put(room => Object.assign(room, { phase: 'play', game: 12, s: { evil } }));
    const N = await w.device();
    same((await join(N, code)).code, 'started', 'a broken game');
    w.store.rooms.set(code, { tag: 'other.1', text: JSON.stringify({ ...good, rid: 'other', n: 1 }), until: Date.now() + 1e6 });
    await until(B, () => T.closed === 1, 0, 'the number belongs to other children now: closed');
    same(await run(B, () => [Net.room(), T.room.trouble]), [null, 'This room is closed now. You can make a new one.'], 'and told so');
    same(await run(B, () => T.errs), [], 'no errors');
    same(await run(A, () => T.errs), [], 'no errors');
  });

  test('nobody can put words of their own on the screen', async t => {
    const w = await setting(t, 1);
    const r = await run(w.D[0], () => {
      const J = JSON.stringify,
        stops = kind => Engine.STOPS.flatMap((s, i) => (Engine.KIND(s) === kind ? [i] : [])),
        game = Engine.create(['cat', 'tiger'].map(kind => ({ kind, lvl: 1, id: 'abc123', bot: 0 }))),
        say = 'Call me: 555 0100',
        [real, sum] = [Quiz.MID[3], 'What is 5 + 3?'],
        out = { changed: [], foreign: [] };
      Object.assign(game, { turn: 0, seq: 1 });
      game.players[0].pos = stops('quiz')[0];
      const shown = q => Net.clean({ ...game, phase: 'quiz', quiz: { n: 0, won: 0, hint: 1, st: 'ask', q } }).quiz.q,
        events = fx => Net.clean({ ...game, log: [{ q: 1, fx }] }).log[0].fx;
      for (let i = 0; i < 9000; i++) {
        const q = Quiz.draw(i % 3, [], Math.random),
          c = shown(q);
        if (Object.keys(q).some(k => J(q[k]) !== J(c[k]))) out.changed.push(q);
      }
      for (const q of [
        { id: 'x', t: say, a: ['Yes', 'No'], k: 1 },
        { id: '1q3', t: real.t, a: [...real.a.slice(0, 3), say], k: 0 },
        { id: '1g' + sum, t: `${sum} ${say}`, a: ['7', '8', '9', '6'], k: 1 },
        { id: '1g' + sum, t: 'What is 5550 + 100?', a: ['5550', '5551', '5552', '5553'], k: 3 },
        { id: '1g' + sum, t: sum, a: ['5550100', '5550101', '5550102', '5550103'], k: 0 },
        { id: '1g' + sum, t: sum, a: ['555', '0100', '8', '7'], k: 2 },
        { id: '0gWhat comes next?', t: 'What comes next?', pics: 1, a: ['cat', 'car', say], k: 2 },
        { id: '0gWhat comes next?', t: 'What comes next?', pics: 1, row: ['cat', say], a: ['cat', 'car', 'fish'], k: 2 }
      ]) {
        const c = shown(q),
          known = [...Quiz.MID, ...Quiz.PICS].some(x => x.t === c.t);
        if (!known || /555|Call/.test(J({ ...c, id: '' })) || c.a.length !== q.a.length || c.k !== q.k) out.foreign.push([q, c]);
      }
      const id = Engine.GIFTS[0].id;
      out.opens = events(Engine.STOPS.map((_, at) => ({ t: 'open', p: 0, at, id }))).map(f => f.at);
      out.gifts = stops('gift');
      out.many = events(Array(90).fill({ t: 'home', p: 1, home: 1 })).length;
      return out;
    });
    same(r.changed, [], 'every question of the game itself passes unchanged');
    same(r.foreign, [], 'a foreign one becomes a known one, with the right answer at the same letter');
    same(r.opens, r.gifts, 'only gifts can be opened');
    ok(r.many <= 24, 'nobody has to watch for an hour', r.many);
    await quietPages(...w.D);
  });

  test('when somebody has filled up a room, there is still place for the next moves', async t => {
    const w = await setting(t, 1),
      [A] = w.D,
      { code } = await hostRoom(A);
    const send = async o => {
      const body = JSON.stringify({ room: code, id: 'stranger', key: 'k'.repeat(26), ...o });
      return (await fetch(w.url + 'api/room', { method: 'POST', body })).json();
    };
    await send({ do: 'sit', kind: 'cat' });
    await until(A, () => T.room.seats.length === 2, 0, 'two sit');
    const s = await run(A, () => ({ ...first(Net.room()), turn: 0, seq: 1 })),
      fill = n => ({ ...s, used: Array(40).fill('中'.repeat(125) + 'x'.repeat(n)) });
    let n = 0;
    while (Buffer.byteLength(JSON.stringify(fill(n + 1))) <= 16_000) n++;
    ok((await send({ do: 'move', game: 1, s: fill(n) })).ok, 'a game that is as large as possible');
    same((await send({ do: 'move', game: 1, s: { ...fill(n + 1), seq: 2 } })).error, 'big', 'and one that is too large');
    await play(A);
    await until(A, () => T.pushes.length > 3, 0, 'the others play on');
    await pause(A);
    const seq = await run(A, () => T.S.seq);
    for (let i = 0; i < 100 * PATIENCE && w.room(code).s.seq !== seq; i++) await sleep(20);
    same(w.room(code).s.seq, seq, 'everything has arrived in the room');
    same(await run(A, () => [T.pushes.filter(p => p.lost), T.troubles]), [[], []], 'and no move is refused');
    await quietPages(A);
  });
  test('a forgotten page stops asking until somebody touches it', async t => {
    const w = await setting(t, 1),
      [A] = w.D,
      { code } = await hostRoom(A);
    await run(A, () => void (Net.times.rest = 300));
    await sleep(700);
    const n = w.seen.length;
    await sleep(600);
    same(w.seen.length, n, 'no more questions');
    await run(A, () => void (Net.times.rest = 60000));
    await A.mouse.click(9, 9);
    await sleep(300);
    ok(w.seen.length > n, 'asks again after a touch');
    same(await run(A, () => [Net.room().seated, Net.room().trouble]), [true, ''], 'and everything is as before');
    await run(A, () => void (Net.times.rest = 300));
    await sleep(700);
    w.store.rooms.delete(code); // after three hours
    await A.mouse.click(9, 9);
    await until(A, () => T.closed === 1, 0, 'a room that is gone is closed');
    same(await run(A, () => [Net.room(), T.room.trouble]), [null, 'This room is closed now. You can make a new one.'], 'and told so');
    const end = w.seen.length;
    await A.mouse.click(9, 9);
    await sleep(400);
    same(w.seen.length, end, 'and nobody asks for it again');
    await quietPages(A);
  });

  test('without a room server, without a database, or when it is full', async t => {
    const w = await setting(t, 2, { rooms: null }),
      [A, B] = w.D,
      say = p => run(p, async () => [await Net.ready(), Net.why()]);
    ok(/not switched on/.test((await say(A))[1]), 'no database');
    const h = await run(A, () => tryIt(Net.host({ kind: 'cat' })));
    ok(h.code === 'off' && /not switched on/.test(h.say), 'hosting without a database', h);
    same(await run(A, () => [Net.room(), Net.mine(null), Net.last()]), [null, false, null], 'no half-made room');
    B.line.refuse = { status: 404, body: '<h1>Not found</h1>' };
    ok(/not switched on/.test((await say(B))[1]), 'a copy of the game without a room server');
    B.line.refuse = { status: 200, body: '<h1>Hotel login</h1>' };
    ok(/does not answer/.test((await say(B))[1]), 'a strange answer');
    B.line.refuse = { status: 503, body: '{"error":"quota"}' };
    ok(/all rooms are full/.test((await run(B, () => tryIt(Net.host({ kind: 'cat' })))).say), 'too much for the database');
    B.line.refuse = { status: 429, body: '{"error":"slow"}' };
    ok(/wait five minutes/.test((await join(B, '1234')).say), 'too many tries');
    B.line.refuse = null;
    B.line.cut = true;
    const began = Date.now();
    ok(/does not answer/.test((await say(B))[1]), 'no internet');
    ok(/does not answer/.test((await join(B, '1234')).say), 'joining without internet');
    ok(Date.now() - began < 5000, 'and does not wait for ever', Date.now() - began);
    await run(B, () => Net.leave());
    await quietPages(A, B);
  });

  test('cut off for a while', async t => {
    const w = await setting(t, 2),
      [A, B] = w.D,
      { code } = await hostRoom(A);
    await join(B, code);
    await seat(B, 'cat');
    await run(A, () => Net.friends(2));
    await until(A, () => T.room.seats.length === 2, 0, 'two sit');
    await play(A, B);
    await run(A, START);
    await until(B, () => T.S?.seq > 15, 0, 'playing');
    B.line.cut = true;
    await until(B, () => /slow to answer/.test(Net.room().trouble), 0, 'told that the room is slow', 9000);
    await until(
      A,
      () => T.S.players[T.S.turn].id && T.S.players[T.S.turn].id !== Net.me() && !T.S.players[T.S.turn].bot,
      0,
      'the turn of the one who is cut off',
      9000
    );
    await until(A, () => T.room.nudge, 0, 'the others may help after a while', 5000);
    const helped = await run(A, () => {
      const t = Engine.act(T.S, Engine.bot(T.S));
      T.S = t;
      return Net.push(t);
    });
    ok(helped, 'helped');
    await sleep(200);
    B.line.cut = false;
    await until(B, () => Net.room().trouble === '', 0, 'back again');
    const m = await run(A, () => T.S.seq);
    await until(A, q => T.S.seq > q + 20 || T.S.phase === 'over', m, 'the game goes on', 15000);
    await pause(A, B);
    await sleep(150);
    await everywhere(w, code, 'after being cut off', A, B);
    // the database is full for a while, and the friend is told
    B.line.refuse = { status: 503, body: '{"error":"quota"}' };
    await until(B, () => /all rooms are full/.test(Net.room().trouble), 0, 'told why nothing moves');
    B.line.refuse = null;
    await until(B, () => Net.room().trouble === '', 0, 'fine again');
    await quietPages(A, B);
  });

  test('a host with a slow line does not think for longer than the others that it is up to him', async t => {
    const w = await setting(t, 2),
      [A, B] = w.D,
      { code } = await hostRoom(A),
      leads = p => run(p, () => Net.role({ ...T.S, turn: 2, seq: 1e5 }) === 'drive'); // the third player is a computer friend
    await join(B, code);
    await seat(B, 'cat');
    await until(A, () => T.room.seats.length === 2, 0, 'two sit');
    await run(A, () => Net.friends(1));
    await run(A, START);
    await until(B, () => T.S, 0, 'started');
    same([await leads(A), await leads(B)], [true, false], 'the host moves the computer friend');
    // the server hears the host once more, but the answer takes long, and then the line is dead
    const heard = new Promise(ok => {
      A.line.hold = async r => {
        if (r.method() !== 'POST') return;
        A.line.cut = true;
        await sleep(900);
        ok();
      };
    });
    await until(B, () => T.room.host, 0, 'the next one takes over');
    same([await leads(A), await leads(B)], [false, true], 'and only that one moves the computer friend');
    await heard;
  });

  test('phones that sleep, and friends who take over', async t => {
    const w = await setting(t, 3),
      { D } = w,
      [A, B, C] = D,
      { code } = await hostRoom(A);
    for (const [p, k] of [
      [B, 'cat'],
      [C, 'panda']
    ]) {
      await join(p, code);
      await seat(p, k);
    }
    await until(A, () => T.room.seats.length === 3, 0, 'three sit');
    await run(A, () => Net.friends(1));
    const hide = (p, on) =>
      run(
        p,
        on => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
          T.auto = !on;
          document.dispatchEvent(new Event('visibilitychange'));
        },
        on
      );
    const n = w.seen.length,
      since = Date.now();
    await sleep(1600);
    const beats = w.seen.slice(n).filter(r => r.method === 'POST');
    ok(
      beats.every(r => r.do === 'beat' && r.sent < 100),
      'signs of life are tiny',
      beats
    );
    ok(beats.length >= 3 && beats.length <= 3 * (1 + (Date.now() - since) / 400), 'and rare', beats.length); // see mini.js
    same(await run(A, () => Net.room().seats.map(s => s.away)), [false, false, false], 'nobody is away');
    await play(...D);
    await run(A, START);
    await until(C, () => T.S?.seq > 10, 0, 'playing');
    await hide(A, true);
    const quiet = w.seen.length;
    await until(B, () => T.room.seats[0].away && T.room.host, 0, 'the host is away, the next one takes over', 6000);
    ok(w.seen.length > quiet, 'the others go on');
    await until(C, () => !T.room.host && T.room.seats.map(s => s.away).join() === 'true,false,false', 0, 'and only that one');
    const helper = run(
      B,
      () =>
        new Promise(ok => {
          const t = setInterval(() => {
            if (T.stopHelp) {
              clearInterval(t);
              ok();
            }
            if (T.room.nudge && T.S.phase !== 'over') {
              const n = Engine.act(T.S, Engine.bot(T.S));
              T.S = n;
              T.pushes.push({ help: 1, seq: n.seq });
              Net.push(n);
              present(); // it may be this device's own turn now
            }
          }, 40);
        })
    );
    await until(B, () => T.pushes.some(p => p.role === 'drive' && p.bot), 0, 'the next one moves the computer friend', 9000);
    same(await run(C, () => T.pushes.filter(p => p.role === 'drive').length), 0, 'nobody else does');
    await until(B, () => T.pushes.some(p => p.help), 0, 'and may move for the one who is away', 9000);
    same(await run(A, () => Net.role({ ...T.S, turn: 3, seq: 1e5 })), 'wait', 'a page that sleeps does not move anybody');
    await run(B, () => void (T.stopHelp = 1));
    await helper;
    await hide(A, false);
    await until(B, () => !T.room.seats[0].away && !T.room.host, 0, 'the host is back');
    const d = await run(B, () => T.pushes.filter(p => p.role === 'drive').length);
    await until(A, () => T.S.seq > 0 && Net.room().host, 0, 'and host again');
    const q = await run(A, () => T.S.seq);
    await until(A, q => T.S.seq > q + 30 || T.S.phase === 'over', q, 'plays on', 15000);
    ok((await run(B, () => T.pushes.filter(p => p.role === 'drive').length)) - d <= 1, 'the helper stops');
    await hide(C, true);
    const from = await run(A, () => T.S.seq);
    await until(
      A,
      () => T.S.phase === 'over' || T.pushes.some(p => p.role === 'drive' && !p.bot),
      0,
      'who closed the page is moved by the computer after a while',
      12000
    );
    same(await run(B, () => T.pushes.filter(p => p.role === 'drive' && !p.bot).length), 0, 'by one device only');
    await until(A, q => T.S.phase === 'over' || T.S.seq > q + 60, from, 'and the game does not stop', 15000);
    const own = await run(C, () => T.pushes.length);
    await hide(C, false);
    await until(C, n => T.S.phase === 'over' || T.pushes.length > n + 3, own, 'back again, and plays its own moves', 9000);
    await until(C, () => T.S.phase === 'over', 0, 'to the end', 30000);
    await everywhere(w, code, 'at the end', ...D);
    await run(A, () => Net.again());
    await until(B, () => T.room.phase === 'lobby', 0, 'lobby');
    await pause(...D);
    await hide(C, true);
    await until(A, () => T.room.seats.length === 2, 0, 'who closed the page while waiting makes place', 8000);
    ok((await seat(B, 'panda')).ok, 'somebody takes that animal');
    await hide(C, false);
    await until(
      C,
      () => Net.room().seated && Net.room().seats.find(s => s.me)?.kind !== 'panda',
      0,
      'comes back and sits down as another animal',
      6000
    );
    await until(A, () => T.room.seats.length === 3 && new Set(T.room.seats.map(s => s.kind)).size === 3, 0, 'three different animals');
    await quietPages(...D);
  });

  test('two pages on one device, and a device that keeps nothing', async t => {
    const w = await setting(t, 0),
      c = await browser.newContext(),
      A = await w.device({}, c),
      B = await w.device({}, c),
      ids = await Promise.all([A, B].map(p => run(p, () => Net.known)));
    ok(ids[0] !== ids[1] && ids.every(x => /^[a-z0-9]{10}$/.test(x)), 'two pages are two players', ids);
    const { code } = await hostRoom(A);
    await join(B, code);
    ok((await seat(B, 'cat')).ok, 'both sit in one room');
    await until(A, () => T.room.seats.length === 2, 0, 'seen');
    await A.reload();
    await B.reload();
    same(await Promise.all([A, B].map(p => run(p, () => Net.known))), ids, 'both keep their seat through a reload');
    same(await Promise.all([A, B].map(p => run(p, () => Net.last()))), [code, code], 'and their room');
    ok((await join(A, code)).v?.host, 'the host is back');
    ok((await join(B, code)).v?.seats.find(s => s.me).kind === 'cat', 'the guest is back');
    await B.close();
    await sleep(100);
    const N = await c.newPage();
    await N.goto(w.url + 'net.html');
    same(await run(N, () => Net.known), ids[1], 'a closed page opens again with the last seat of the device');
    same(await run(N, () => Net.last()), code, 'and room');
    ok((await join(N, code)).v?.seats.find(s => s.me)?.kind === 'cat', 'and sits there again');
    const secret = await run(N, () => JSON.parse(localStorage['karo2.net']).key),
      thief = await w.device();
    same(
      await run(
        thief,
        async o =>
          (await fetch('/api/room', { method: 'POST', body: JSON.stringify({ do: 'leave', room: o.code, id: o.id, key: 'x'.repeat(26) }) }))
            .status,
        { code, id: ids[1] }
      ),
      403,
      'nobody else can use a seat'
    );
    ok(
      !JSON.stringify(await run(thief, async c => (await fetch('/api/room?room=' + c)).json(), code)).includes(secret),
      'and the key stays secret'
    );
    const strict = await w.device({}, undefined, 'strict.html');
    const shut = () => {
      try {
        return localStorage.length + ' open';
      } catch {
        return 'closed';
      }
    };
    same(await run(strict, shut), 'closed', 'a page without any storage');
    ok((await join(strict, code)).ok && (await seat(strict, 'panda')).ok, 'can still play online');
    await quietPages(A, N, strict);
    await c.close();
  });
});
