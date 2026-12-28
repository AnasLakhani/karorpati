// node --test test/game.test.js : the real game with its 3D town in a real browser, under the same security headers as on the web.
// Time runs as fast as the computer can, drawing is switched off unless a picture is wanted, and the taps are random.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { CHROME, PATIENCE, connection, launch, serve, sleep } from './browser.js';
import { Engine as E } from './rules.js';

const ok = (c, label, more) => assert.ok(c, more === undefined ? label : `${label}: ${JSON.stringify(more).slice(0, 900)}`);
let browser;

/** Opens the game and waits until the title is there. `init` runs in the page before anything else, and may be several functions. */
async function open(t, w, { size = [390, 844], context, init, path = '', wait = true, touch = true } = {}) {
  const own = !context;
  if (own) {
    context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch });
    t.after(() => context.close());
  }
  await context.addInitScript(() => {
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = WebGL2RenderingContext.prototype[n];
      WebGL2RenderingContext.prototype[n] = function (...a) {
        if (window.__draw) return draw.apply(this, a);
      };
    }
    window.__blocked = [];
    addEventListener('securitypolicyviolation', e => window.__blocked.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  for (const f of [init ?? []].flat()) await context.addInitScript(f);
  context.setDefaultTimeout(30000 * PATIENCE);
  const p = await context.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  p.on('request', r => !r.url().startsWith(w.url) && !/^(data|blob):/.test(r.url()) && p.errs.push('asks a stranger: ' + r.url()));
  await p.goto(w.url + path);
  if (wait)
    await p.waitForFunction(() => document.body.dataset.s === 'title' && !document.getElementById('load'), null, {
      timeout: 40000 * PATIENCE
    });
  return p;
}
const clean = async p => {
  assert.deepEqual(p.errs, [], 'no errors in the page');
  assert.deepEqual(await p.evaluate(() => window.__blocked), [], 'nothing against the security policy');
};
const told = () => localStorage.setItem('karo2.told', '1'); // the opening story has been seen
/** Takes away what browsers have learned since Safari 15.4, the oldest one for which the game is meant. */
const old = () => {
  const helpers = Object.getPrototypeOf(Object.getPrototypeOf([].values()));
  for (const [thing, ...names] of [
    [Array, 'fromAsync'],
    [Array.prototype, 'toSorted', 'toReversed', 'toSpliced', 'with'],
    [Object, 'groupBy'],
    [Map, 'groupBy'],
    [Promise, 'try', 'withResolvers'],
    [Set.prototype, 'union', 'intersection', 'difference', 'symmetricDifference', 'isSubsetOf', 'isSupersetOf', 'isDisjointFrom'],
    [helpers, 'map', 'filter', 'flatMap', 'forEach', 'some', 'every', 'find', 'reduce', 'take', 'drop', 'toArray', 'includes', 'join'],
    [AbortSignal, 'any', 'timeout'],
    [Response, 'json'],
    [URL, 'canParse', 'parse'],
    [CanvasRenderingContext2D.prototype, 'roundRect', 'reset'],
    [Path2D.prototype, 'roundRect'],
    [Element.prototype, 'checkVisibility'],
    [Navigator.prototype, 'userActivation', 'wakeLock'],
    [Screen.prototype, 'orientation'],
    [window, 'Iterator', 'requestIdleCallback', 'scheduler']
  ])
    for (const name of names) delete thing[name];
};

/** From now on time runs as fast as possible, and in the small job games fingers tap everywhere. */
const hurry = () => {
  for (const id in Minis.games) {
    const g = Minis.games[id],
      open = g.open;
    g.open = who => {
      const x = open.call(g, who),
        play = x.play.bind(x);
      window.__job = id;
      return {
        ...x,
        async play() {
          const stars = await play();
          (window.__jobs ||= []).push(id);
          window.__job = '';
          return stars;
        },
        close: () => x.close()
      };
    };
  }
  const c = new MessageChannel();
  let last = 0;
  c.port1.onmessage = () => {
    const t = performance.now();
    for (let i = 0; i < 6; i++) World.frame(1 / 30, true);
    if (document.body.dataset.s === 'mini' && window.__job && t - last > 25) {
      last = t;
      const x = Math.random() * innerWidth,
        o = {
          clientX: x,
          clientY: innerHeight * (0.3 + Math.random() * 0.6),
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true
        };
      for (const [type, more] of [['pointermove'], ['pointerdown'], ['pointermove', { clientX: x + 30 }], ['pointerup']])
        World.canvas.dispatchEvent(new PointerEvent(type, { ...o, ...more }));
    }
    setTimeout(() => c.port2.postMessage(0), 0);
  };
  c.port2.postMessage(0);
};
/** Taps one of the buttons that a child could tap now. */
const tap = () => {
  const end = document.querySelector('.podium');
  if (document.body.dataset.s === 'end' && end) return { end: end.innerText.replace(/\n+/g, ' | ') };
  const c = [...document.querySelectorAll('#dock button:not(:disabled), #show button:not(:disabled):not(.ear), #helper button')].filter(
    e => e.offsetParent && !e.closest('.chip')
  );
  c[Math.floor(Math.random() * c.length)]?.click();
  return {
    at: document.body.dataset.s,
    text: (document.querySelector('#show') || document.querySelector('#dock')).innerText.replace(/\n+/g, ' | ').slice(0, 200),
    taps: c.length ? 1 : 0
  };
};
const choose = async (p, kind, level) => {
  await p.click('#k-' + kind);
  await p.click('#l' + level);
  await p.click('#ok');
};
/** One child opens a room as the rabbit, and another one types its number and comes in as the tiger. */
const meet = async (a, b) => {
  await a.click('#online');
  await a.click('#make');
  await choose(a, 'rabbit', 0);
  await a.waitForSelector('#lobby');
  const code = await a.evaluate(() => Net.room().code);
  await b.click('#online');
  await b.click('#enter');
  for (const d of code) await b.click(`#dock [data-n="${d}"]`);
  await b.click('#dock [data-done]');
  await b.waitForSelector('#k-tiger');
  ok(await b.isDisabled('#k-rabbit'), 'the rabbit is taken');
  await choose(b, 'tiger', 1);
  await a.waitForFunction(() => document.querySelectorAll('#lobby .seats img').length === 2);
};
const allowed = () => ['told', 'online'].forEach(k => localStorage.setItem('karo2.' + k, '1')); // a grown-up has switched online play on
/** What the app puts into the page. */
const phone = () => {
  window.__app = { said: [], back: null, away: 0 };
  window.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      TextToSpeech: { speak: o => (window.__app.said.push(o), new Promise(ok => setTimeout(ok, 30))), stop: async () => {} },
      App: { addListener: (name, f) => name === 'backButton' && (window.__app.back = f), minimizeApp: async () => window.__app.away++ }
    }
  };
};
/** From now on https://localhost/ holds the game as in the app, which knows the address `home` of its website. */
const pack = (context, website, home) =>
  context.route('https://localhost/**', async route => {
    const name = new URL(route.request().url()).pathname,
      file = await route.fetch({ url: website + name }),
      { 'content-security-policy': _, ...headers } = file.headers();
    await route.fulfill({
      status: file.status(),
      headers,
      body: name === '/js/site.js' ? (await file.text()).replace(/HOME = '.*'/, `HOME = '${home}'`) : await file.body()
    });
  });
const solve = async p => {
  const [a, b] = (await p.textContent('#veil .sum')).match(/\d+/g).map(Number);
  for (const d of String(a * b)) await p.click(`#veil [data-n="${d}"]`);
  await p.click('#veil [data-done]');
};

before(async () => {
  browser = await launch(['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
});
after(() => browser?.close());

describe('the game', { concurrency: availableParallelism() > 2 ? 2 : 1, timeout: 170_000 * PATIENCE }, () => {
  test('a whole game with two children and a computer friend', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, { init: [told, old], size: [390, 700] });
    await p.evaluate(hurry);
    await p.click('#play');
    await p.click('#n2');
    await choose(p, 'tiger', 0);
    await choose(p, 'rabbit', 2);
    await p.click('#f1');
    let r,
      seq = -1,
      last = Date.now();
    const began = last;
    for (;;) {
      r = await p.evaluate(tap);
      if (r.end) break;
      const now = await p.evaluate(() => JSON.parse(localStorage['karo2.save'] || '{}').seq);
      if (now !== seq) [seq, last] = [now, Date.now()];
      ok(Date.now() - last < 30000, 'the game stands still', { seq, r });
      await sleep(12);
    }
    ok(Math.max(...r.end.match(/\$[\d,]+/g).map(x => +x.replace(/\D/g, ''))) >= 1e6, 'somebody has a million', r.end);
    assert.equal(await p.evaluate(() => localStorage['karo2.save'] ?? null), null, 'a finished game is not offered again');
    console.log(
      `  the end after ${((Date.now() - began) / 1000).toFixed(0)} s, ${await p.evaluate(() => window.__jobs?.length ?? 0)} jobs done: ${r.end}`
    );
    await p.evaluate(() => {
      for (const id in Minis.games) {
        if (window.__jobs?.includes(id)) continue; // the others open, too
        const g = Minis.open(id, { kind: 'tiger', lvl: 0, name: 'Tiger' });
        World.frame(1 / 30, true);
        g.close();
      }
    });
    await clean(p);
  });

  test('a whole game on two devices through the room server', async t => {
    const w = await serve();
    t.after(w.close);
    const A = await open(t, w, { init: allowed }),
      B = await open(t, w, { init: allowed, size: [844, 390] });
    for (const p of [A, B]) await connection(p.context(), { latency: [5, 40] });
    await meet(A, B);
    await A.click('#more');
    await B.waitForFunction(() => /Friend/.test(document.querySelector('#lobby').innerText));
    await A.click('#begin');
    await Promise.all([A, B].map(p => p.waitForFunction(() => document.body.dataset.s === 'game', null, { timeout: 15000 * PATIENCE })));
    await Promise.all([A, B].map(p => p.evaluate(hurry)));
    const began = Date.now(),
      ends = [];
    let seq = '',
      last = Date.now();
    while (!ends[0] || !ends[1]) {
      const r = await Promise.all([A, B].map(p => p.evaluate(tap)));
      r.forEach((x, i) => x.end && (ends[i] ||= x.end));
      const now = (await Promise.all([A, B].map(p => p.evaluate(() => Net.room()?.state?.seq)))).join();
      if (now !== seq) [seq, last] = [now, Date.now()];
      ok(Date.now() - last < 30000, 'the game stands still', { seq, r });
      await sleep(12);
    }
    const plain = s => s.replace(/\b(You|Bunny|Sheru|Appu|Mithu|Pandu|Mano|Friend)\b/g, '*');
    assert.equal(plain(ends[0]), plain(ends[1]), 'both see the same ending');
    const n = k => w.seen.filter(r => r.do === k).length;
    console.log(
      `  the end after ${((Date.now() - began) / 1000).toFixed(0)} s, move ${seq}; the server got ${n('move')} moves, ${n('beat')} signs of life, ${n('look')} looks: ${ends[0]}`
    );
    await clean(A);
    await clean(B);
  });

  test('a friend who answers faster than the pictures here', async t => {
    // the friend is played from here through the room server, so that several moves arrive at once
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, { init: () => ['told', 'online'].forEach(k => localStorage.setItem('karo2.' + k, '1')) }),
      me = { id: 'quickfriend', key: 'quickfriend'.repeat(2) };
    const ask = async o => {
      const r = await p.request.post(w.url + 'api/room', { data: JSON.stringify({ ...me, room: code, ...o }) });
      ok(r.ok(), 'the room server says yes to ' + o.do, await r.text());
      return r.json();
    };
    let code = '',
      game = 0;
    code = (await ask({ do: 'open', kind: 'rabbit', lvl: 0 })).code;
    await p.evaluate(hurry);
    await p.click('#online');
    await p.click('#enter');
    for (const d of code) await p.click(`#dock [data-n="${d}"]`);
    await p.click('#dock [data-done]');
    await choose(p, 'tiger', 0);
    await p.waitForSelector('#lobby');
    const id = await p.evaluate(() => Net.me());
    let s;
    do {
      s = E.create([
        { kind: 'rabbit', lvl: 0, id: me.id },
        { kind: 'tiger', lvl: 0, id }
      ]);
      while (s.phase !== 'over' && (s.phase !== 'quiz' || s.turn)) s = E.act(s, E.bot(s));
    } while (s.phase === 'over'); // some games end without a quiz for the friend
    const send = async (...moves) => {
      for (const m of moves)
        s = E.act(s, m === 'yes' ? { t: 'ans', k: s.quiz.q.k } : m === 'no' ? { t: 'ans', k: s.quiz.q.k ? 0 : 1 } : { t: m });
      await ask({ do: 'move', game: Math.max(1, game), s });
      game = 1;
    };
    const sees = (what, label) =>
      p.waitForFunction(what, null, { timeout: 15000 * PATIENCE }).catch(async () => assert.fail(`${label}: ${await p.innerText('body')}`));
    await p.evaluate(() => {
      const said = (window.__said = []); // everything that the show says, also what is there only for a moment
      new MutationObserver(() => {
        const now = document.querySelector('#show .says')?.textContent;
        if (now && now !== said.at(-1)) said.push(now);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await send();
    await sees(() => document.querySelector('#show .ans'), 'the first question');
    await send('yes');
    await sees(() => document.querySelector('#show .deal'), 'the friend may go on or stop');
    await send('more', 'yes');
    await sees(
      () => document.querySelector('#show .deal') && /10/.test(document.querySelector('#show h2').innerText),
      'six coins, or on for ten'
    );
    const said = await p.evaluate(() => window.__said);
    ok(said.filter(t => /right/i.test(t)).length === 2, 'both answers were shown', said);
    await send('more', 'no', 'next');
    await sees(() => document.querySelector('#roll') || document.querySelector('#dock .say button'), 'it is my turn');
    await clean(p);
  });

  test('going on from every kind of moment', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, { init: told });
    const mine = g => g.turn === 0,
      quiz = (g, st) => g.phase === 'quiz' && g.quiz.st === st;
    const moments = {
      pick: g => mine(g) && g.phase === 'pick',
      job: g => mine(g) && g.phase === 'job',
      shop: g => mine(g) && g.phase === 'shop',
      gift: g => mine(g) && g.phase === 'gift',
      nap: g => mine(g) && g.phase === 'nap',
      done: g => mine(g) && g.phase === 'done',
      'first question': g => mine(g) && quiz(g, 'ask') && g.quiz.n === 0,
      hint: g => mine(g) && g.phase === 'quiz' && g.quiz.gone?.length,
      'one right': g => mine(g) && quiz(g, 'right') && g.quiz.n === 1,
      'three right': g => mine(g) && quiz(g, 'right') && g.quiz.n === 2,
      'friend rolls': g => !mine(g) && g.phase === 'roll',
      'friend answers': g => !mine(g) && quiz(g, 'ask'),
      'friend was right': g => !mine(g) && quiz(g, 'right')
    };
    const find = m => {
      for (let t = 0; t < 900; t++) {
        let g = E.create([
          { kind: 'rabbit', lvl: 0 },
          { kind: 'tiger', bot: 1 }
        ]);
        for (let i = 0; i < 500 && g.phase !== 'over'; i++) {
          if (moments[m](g)) return g;
          g = E.act(g, m === 'hint' && mine(g) && g.phase === 'quiz' && g.quiz.hint ? { t: 'hint' } : E.bot(g)) || g;
        }
      }
      assert.fail('there is no such moment: ' + m);
    };
    for (const m in moments) {
      const g = find(m),
        from = g.seq;
      await p.goto(w.url + 'credits.html'); // away from the last game, which would go on and save itself
      await p.evaluate(g => localStorage.setItem('karo2.save', g), JSON.stringify(g));
      await p.goto(w.url);
      await p.waitForFunction(() => document.body.dataset.s === 'title' && !document.getElementById('load'), null, {
        timeout: 40000 * PATIENCE
      });
      await p.evaluate(hurry);
      await p.click('#play');
      const r = await p.evaluate(
        async ({ from, limit }) => {
          const end = performance.now() + limit;
          while (performance.now() < end) {
            if (
              JSON.parse(localStorage['karo2.save']).seq > from ||
              (document.body.dataset.s === 'mini' && !document.querySelector('#show'))
            )
              return '';
            const c = [
              ...document.querySelectorAll('#dock button:not(:disabled), #show button:not(:disabled):not(.ear):not(.help)')
            ].filter(e => e.offsetParent && !e.closest('.chip'));
            c.at(-1)?.click();
            await new Promise(ok => setTimeout(ok, 120));
          }
          return (document.querySelector('#show') || document.querySelector('#dock')).innerText;
        },
        { from, limit: 12000 * PATIENCE }
      );
      assert.equal(r, '', 'goes on: ' + m);
    }
    await clean(p);
  });

  test('the area for grown-ups, and the pages', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, { init: told, size: [360, 640] });
    await p.click('#online');
    for (const d of '999') await p.click(`#veil [data-n="${d}"]`).catch(() => {});
    if (!(await p.isDisabled('#veil [data-done]'))) await p.click('#veil [data-done]');
    ok(await p.isVisible('#veil .sum'), 'a wrong answer does not open the gate');
    await p.click('#veil .back');
    assert.equal(await p.$('#veil'), null, 'back');
    assert.equal(w.seen.length, 0, 'no contact with the server before a grown-up agrees');
    await p.click('#online');
    await solve(p);
    await p.click('#veil [data-close]');
    assert.equal(await p.evaluate(() => localStorage['karo2.online'] ?? null), null, 'not now');
    await p.click('#online');
    await solve(p);
    await p.click('#g-yes');
    await p.waitForSelector('#make');
    await p.click('#dock .back');
    await p.click('#online');
    await p.waitForSelector('#make', { timeout: 5000 * PATIENCE }); // asked only once
    await p.click('#make');
    await choose(p, 'cat', 1);
    await p.waitForSelector('#lobby');
    assert.equal(w.store.rooms.size, 1, 'a room');
    await p.click('#menu');
    await p.click('#o-grown');
    await solve(p);
    assert.equal(await p.getAttribute('#g-online', 'aria-checked'), 'true');
    await p.click('#g-online');
    await p.waitForFunction(() => document.body.dataset.s === 'title');
    await sleep(200);
    assert.equal(w.store.rooms.size, 0, 'switched off: the room is left at once');
    await p.click('#opts');
    await p.click('#o-grown');
    await solve(p);
    await p.click('#g-erase');
    ok(await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('karo2.'))), 'asks once more');
    await Promise.all([p.waitForNavigation(), p.click('#g-erase')]);
    await clean(p);
    for (const name of ['privacy', 'terms', 'support', 'credits']) {
      const q = await open(t, w, { path: name + '.html', wait: false, size: [360, 640] });
      ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' fits on a small phone');
      const links = await q.$$eval('a', L =>
        L.map(a => ({ href: a.getAttribute('href'), blank: a.target === '_blank' && /noopener/.test(a.rel) }))
      );
      for (const l of links) {
        if (/^https:/.test(l.href)) ok(l.blank, 'opens beside the game: ' + l.href);
        else if (!/^(#|mailto:[^\s@]+@[^\s@]+$)/.test(l.href))
          assert.equal((await q.request.get(new URL(l.href, w.url).href)).status(), 200, l.href);
      }
      await clean(q);
    }
  });

  test('when something is missing', async t => {
    const w = await serve();
    t.after(w.close);
    const said = async (route, init) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 700 } });
      t.after(() => c.close());
      if (route) await c.route(...route);
      const p = await open(t, w, { context: c, wait: false, init });
      await p.waitForFunction(() => !/Unpacking/.test(document.querySelector('#msg').textContent), null, { timeout: 20000 * PATIENCE });
      return p.textContent('#msg');
    };
    assert.match(await said(['**/three.min.js', r => r.abort()]), /did not arrive/);
    assert.match(
      await said(null, () => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...a) {
          return /webgl/.test(type) ? null : get.call(this, type, ...a);
        };
      }),
      /cannot show 3D/
    );
    assert.match(
      await said(null, () => {
        const can = CSS.supports.bind(CSS);
        CSS.supports = (...a) => !/has/.test(a[0]) && can(...a);
      }),
      /need a newer browser/
    );
  });

  test('slow devices get lighter pictures, and fast ones keep the sharp ones', async t => {
    const w = await serve();
    t.after(w.close);
    // a clock of our own, for which every picture takes as long as we say: at first, while the game is loading, and later. Then either
    // the whole device is that slow, or only its graphics chip, which works on its own
    const clock = ([first, later]) => {
      let now = 0,
        free = 0, // when the chip will have finished all pictures
        list = [];
      const gl = WebGL2RenderingContext.prototype,
        read = gl.readPixels;
      performance.now = () => now;
      gl.readPixels = function (...a) {
        now += first; // the game waits here for a picture
        return read.apply(this, a);
      };
      gl.fenceSync = () => {
        free = Math.max(now, free) + window.__chip;
        window.__wait.push(free - now);
        return { free };
      };
      gl.getSyncParameter = sign => (sign.free > now ? gl.UNSIGNALED : gl.SIGNALED);
      gl.deleteSync = () => {};
      window.__ms = later;
      window.__chip = 0;
      window.__wait = []; // for every picture: how long until it is finished
      window.__dots = []; // for each dot of the page, whenever a picture could be drawn
      window.requestAnimationFrame = f => {
        if (list.push(f) > 1) return;
        setTimeout(() => {
          const all = list;
          list = [];
          now += window.__ms;
          if (typeof World === 'object') window.__dots.push(+World.R.getPixelRatio().toFixed(2));
          all.forEach(f => f(now));
        }, 0);
      };
    };
    const device = async (...ms) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
      t.after(() => context.close());
      await context.addInitScript(clock, ms);
      return open(t, w, { context });
    };
    /** With pictures that take this long, on the page or [on the page, on the chip], the sharpness goes through exactly these steps,
     * and then stays. */
    const steps = async (p, ms, ...dots) => {
      await p.evaluate(([page, chip = 0]) => {
        window.__ms = page;
        window.__chip = chip;
        window.__dots.length = window.__wait.length = 0;
      }, [ms].flat());
      await p.waitForFunction(() => window.__dots.length > 250 && window.__wait.length > 30, null, { timeout: 20000 * PATIENCE });
      assert.deepEqual(await p.evaluate(() => window.__dots.filter((d, i, a) => d !== a[i - 1])), dots, `${ms} ms for each picture`);
    };
    const fast = await device(16, 16);
    await steps(fast, 16, 2);
    await steps(fast, 33, 2); // a phone that saves its battery draws 30 pictures in a second
    await steps(fast, 50, 2, 1.65, 1.3, 1); // a phone that gets warm
    await steps(fast, 300, 1, 0.7);
    await steps(fast, 16, 0.7); // does not go back and forth
    await clean(fast);
    const busy = await device(300, 16); // very slow, but only because it had a lot to do while the game was loading
    ok((await busy.evaluate(() => window.__dots)).includes(0.7), 'less sharp at first');
    await busy.waitForFunction(() => window.__dots.at(-1) === 2); // it takes a few pictures to find out
    await steps(busy, 16, 2);
    await steps(busy, 300, 2, 1, 0.7);
    await clean(busy);
    const weak = await device(300, 300);
    await steps(weak, 300, 0.7);
    await clean(weak);
    // the chip draws one picture after the other, and never lets others wait, or a finger would have to wait for all of them
    const chip = await device(16, 16);
    await steps(chip, [16, 300], 2, 1, 0.7);
    assert.deepEqual(await chip.evaluate(() => window.__wait.slice(-10)), Array(10).fill(300), 'one picture at a time');
    await clean(chip);
    // but a chip that is only a little slower than the page always has something to do
    const good = await device(16, 16);
    await good.evaluate(() => void World.tween(1000, () => {})); // something moves
    await steps(good, [16, 25], 2);
    const [pictures, times] = await good.evaluate(() => [window.__wait.length, window.__dots.length]);
    ok(pictures > times * 0.6, `${pictures} pictures in ${times} times`);
    await clean(good);
  });

  test('buttons react to small fingers: long, slipping or several at once, and only once', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, {
      init: () => {
        window.__came = []; // every click: sent by the browser (true) or made by the game (false)
        addEventListener('click', e => window.__came.push(e.isTrusted), true);
      }
    });
    await p.evaluate(() => {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<button id="try" style="position: fixed; left: 100px; top: 100px; width: 120px; height: 80px; z-index: 99">Try</button>`
      );
      document.getElementById('try').onclick = () => window.__hits++;
      window.finger = (type, id, x, y, on = 'try') =>
        document
          .getElementById(on)
          .dispatchEvent(
            new PointerEvent('pointer' + type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true })
          );
    });
    const count = async (clicks, act) => {
      await p.evaluate(() => (window.__hits = window.__came.length = 0));
      await act();
      await p.waitForFunction(n => window.__came.length >= n, clicks).catch(() => {});
      await sleep(400); // and no more
      return p.evaluate(() => [window.__hits, window.__came]);
    };
    // fingers for which the phone sends no click: [what, finger, x, y, where it is]
    for (const [label, clicks, ...steps] of [
      ['a long press', 1, ['down', 11, 150, 140], 900, ['up', 11, 150, 140]],
      ['a finger that slips a little', 1, ['down', 12, 150, 170], ['move', 12, 150, 178], ['up', 12, 150, 188]],
      ['a finger that slides away', 0, ['down', 13, 150, 170], ['up', 13, 150, 220]],
      ['a finger that scrolls', 0, ['down', 14, 150, 140], ['cancel', 14, 150, 140]],
      ['a thumb rests elsewhere', 1, ['down', 15, 20, 400, 'c'], ['down', 16, 150, 140], ['up', 16, 150, 140], ['up', 15, 20, 400, 'c']],
      ['two fingers on it', 1, ['down', 17, 130, 140], ['down', 18, 190, 140], ['up', 17, 130, 140], 200, ['up', 18, 190, 140]],
      ['two short taps', 2, ['down', 19, 150, 140], ['up', 19, 150, 140], 200, ['down', 20, 150, 140], ['up', 20, 150, 140]]
    ]) {
      const [hits, came] = await count(clicks, async () => {
        for (const s of steps) await (typeof s === 'number' ? sleep(s) : p.evaluate(a => void finger(...a), s));
      });
      ok(hits === clicks && came.length === clicks, `${label}: ${clicks} clicks`, [hits, came]);
    }
    // the browser sends its click, on a busy phone later than the game makes its own, and not every browser says whose click it is
    await p.evaluate(() => {
      const wait = setTimeout,
        { get } = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerId');
      window.setTimeout = (what, ms, ...more) => (window.__busy && ms === 100 ? queueMicrotask(what) : wait(what, ms, ...more));
      Object.defineProperty(PointerEvent.prototype, 'pointerId', {
        get() {
          return window.__nameless && this.type === 'click' ? -1 : get.call(this);
        }
      });
    });
    for (const nameless of [false, true])
      for (const busy of [false, true]) {
        await p.evaluate(a => void ([window.__nameless, window.__busy] = a), [nameless, busy]);
        const [hits, came] = await count(busy ? 2 : 1, () => p.touchscreen.tap(150, 140));
        ok(hits === 1 && (!busy || `${came}` === 'false,true'), 'a tap: one click', { nameless, busy, hits, came });
      }
    await p.evaluate(() => document.getElementById('try').remove());

    // and the real thing: little fingers stay on "Play"
    const at = await p.evaluate(() => {
      const r = document.getElementById('play').getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    await p.evaluate(at => finger('down', 21, ...at, 'play'), at);
    await sleep(900);
    await p.evaluate(at => finger('up', 21, ...at, 'play'), at);
    await p.waitForFunction(() => document.body.dataset.s === 'setup');

    // a panel that fits does not scroll, so that a finger may slide on its buttons
    if (CHROME) {
      const [x, y] = await p.evaluate(() => {
          const r = document.getElementById('n2').getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }),
        hand = await p.context().newCDPSession(p),
        touch = (type, ...touchPoints) => hand.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', { x, y });
      for (const way of [8, 16, 24]) await touch('touchMove', { x: x + 4, y: y + way });
      await touch('touchEnd');
    } else await p.click('#n2'); // no other engine lets a test move a finger
    await p.waitForSelector('#k-rabbit');
    await p.setViewportSize({ width: 390, height: 160 }); // but there it does not fit
    await p.waitForFunction(() => {
      const s = document.querySelector('.sheet');
      return s.scrollHeight > s.clientHeight + 1 && getComputedStyle(s).touchAction === 'auto';
    });
    await clean(p);
  });

  test('large letters, the pause button, and a phone that takes the 3D memory away', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, {
      init: () => {
        localStorage.setItem('karo2.told', '1');
        // the web view of Android makes all letters larger when the phone is set so: here twice as large
        const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
          get() {
            return d.get.call(this) * (this.style.fontSize === '100px' ? 2 : 1);
          }
        });
      }
    });
    const plain = await open(t, w, { init: told }),
      letters = q => q.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#play')).fontSize));
    assert.equal(((await letters(p)) * 2) / (await letters(plain)), 1.25, 'letters grow by a quarter, so that nothing is cut off');
    await clean(plain);
    await p.evaluate(() => {
      window.__t = 0;
      World.every(dt => (window.__t += dt));
    });
    const passed = async () => {
      await sleep(200);
      const t = await p.evaluate(() => window.__t);
      await sleep(400);
      return (await p.evaluate(() => window.__t)) - t;
    };
    ok((await passed()) > 0.1, 'time goes on');
    await p.click('#opts');
    ok((await passed()) < 0.01, 'time stands still while the menu is open');
    await p.click('#o-back');
    ok((await passed()) > 0.1, 'and goes on afterwards');
    const lose = () =>
      p.evaluate(() => {
        window.__memory = World.canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
        window.__memory.loseContext();
      });
    await lose();
    ok((await passed()) < 0.01, 'the game waits while there is no picture');
    await p.evaluate(() => (window.__memory.restoreContext(), (window.__t = 0)));
    await p.waitForFunction(() => window.__t > 0.1); // and goes on when it is back
    await lose();
    await p.waitForFunction(() => !window.__memory && document.body.dataset.s === 'title', null, { timeout: 60000 * PATIENCE }); // it does not come back: the page starts again
    await clean(p);
  });

  test('inside the phone app: the voice of the phone and the back button', async t => {
    const w = await serve();
    t.after(w.close);
    const p = await open(t, w, { size: [412, 915], init: phone });
    const back = () => p.evaluate(() => window.__app.back());
    await back();
    assert.equal(await p.evaluate(() => window.__app.away), 1, 'back on the title leaves the app');
    await p.click('#play');
    await p.waitForFunction(() => window.__app.said.length > 0);
    const s = await p.evaluate(() => window.__app.said[0]);
    ok(/How many children/.test(s.text) && /^en/.test(s.lang), 'reads with the voice of the phone', s);
    await back();
    assert.equal(await p.evaluate(() => document.body.dataset.s), 'title', 'back goes one step back');
    await p.click('#opts');
    await back();
    assert.equal(await p.$('#veil'), null, 'back closes the menu');
    await clean(p);
  });

  test('inside the phone app: in a room with a friend on the website', async t => {
    const w = await serve(),
      website = w.url.slice(0, -1);
    t.after(w.close);
    const context = await browser.newContext({
      viewport: { width: 412, height: 915 },
      hasTouch: true,
      permissions: CHROME ? ['local-network-access'] : [] // only here the website is on the same computer
    });
    t.after(() => context.close());
    await context.addInitScript(phone);
    // Safari's engine lets a page that came by https ask nothing that comes by plain http, so there the website has an https address, too
    const home = CHROME ? website : 'https://karorpati.test';
    if (!CHROME)
      await context.route(home + '/**', async route =>
        route.fulfill({ response: await route.fetch({ url: route.request().url().replace(home, website) }) })
      );
    await pack(context, website, home);
    const A = await open(t, { url: 'https://localhost/' }, { context, init: allowed }),
      B = await open(t, w, { init: allowed });
    await meet(A, B);
    await A.click('#begin');
    await Promise.all([A, B].map(p => p.waitForFunction(() => document.body.dataset.s === 'game', null, { timeout: 15000 * PATIENCE })));
    await Promise.all([A, B].map(p => p.evaluate(hurry)));
    const seq = p => p.evaluate(() => Net.room().state.seq);
    for (const end = Date.now() + 60000 * PATIENCE; Math.min(await seq(A), await seq(B)) < 12; await sleep(12)) {
      ok(Date.now() < end, 'both play', [await seq(A), await seq(B)]);
      await Promise.all([A, B].map(p => p.evaluate(tap)));
    }
    ok(A.errs.length && A.errs.every(e => e.startsWith(`asks a stranger: ${home}/api/room`)), 'the app asks only the website', A.errs);
    await A.evaluate(() => Net.leave()); // so that the old page does not ask again before the new one is there
    A.errs.length = 0;
    // an app without the address of a website has no rooms
    await pack(context, website, '');
    await A.reload();
    await A.waitForFunction(() => document.body.dataset.s === 'title' && !document.getElementById('load'), null, {
      timeout: 40000 * PATIENCE
    });
    await A.click('#online');
    await A.waitForSelector('#dock .say');
    assert.match(await A.textContent('#dock .say'), /not switched on here/);
    await clean(A);
    await clean(B);
  });
});
