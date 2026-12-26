// shots.js: plays the real game to its best moments and makes the pictures for the app stores: npm run shots [iphone android ipad tablet]
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sleep } from '../test/browser.js';
import { dice, Engine as E } from '../test/rules.js';
import { studio } from './studio.js';

const STORE = fileURLToPath(new URL('../store/', import.meta.url));

// screen: what the game thinks it has; out: the finished pictures; w and top: width of the photo and where it begins, for the first size
const FORMATS = {
  iphone: {
    screen: [440, 956],
    edges: { '--st': 24, '--sb': 14 },
    w: 1044,
    top: 520,
    type: 112,
    out: [
      ['apple/screenshots/en-US/iphone-6.9', 1320, 2868],
      ['apple/screenshots/en-US/iphone-6.3', 1206, 2622]
    ]
  },
  ipad: { screen: [810, 1080], w: 1690, top: 420, type: 120, side: 3, out: [['apple/screenshots/en-US/ipad-13', 2064, 2752]] },
  android: { screen: [420, 760], w: 838, top: 336, type: 84, side: 0.8, out: [['google/en-US/images/phoneScreenshots', 1080, 1920]] },
  tablet: {
    screen: [1280, 800],
    w: 1990,
    top: 276,
    type: 104,
    out: [
      ['google/en-US/images/sevenInchScreenshots', 2560, 1600],
      ['google/en-US/images/tenInchScreenshots', 2560, 1600]
    ]
  }
};
const SCENES = [
  { id: 'town', text: 'From a cardboard box to a million!', paint: '#2f7fd0', toy: 'home0' },
  { id: 'dice', text: 'Roll two dice, choose your way', paint: '#d93b2b', toy: 'dice', phase: 'pick' },
  { id: 'job', text: 'Six little jobs to help with', paint: '#7a52c0', toy: 'burger', phase: 'job', at: 'magic' },
  { id: 'quiz', text: 'Think along with the wise owl', paint: '#f5b92e', ink: true, toy: 'owl', phase: 'quiz' },
  { id: 'home', text: 'Ten coins, a better home', paint: '#2f8f4a', toy: 'coin', phase: 'shop', home: 3 },
  { id: 'shop', text: 'Open a stall of your own', paint: '#e4578f', toy: 'icecream', phase: 'shop' },
  { id: 'friends', text: 'Play together, near or far', paint: '#1f9aa0', toy: 'heart' },
  { id: 'castle', text: 'And at last, your own castle!', paint: '#ee8420', toy: 'star', phase: 'shop', home: 4 }
];

/** Plays many games in the head and returns the nicest moment of the wanted kind. */
function seek({ phase, at, home }) {
  const rnd = dice(11);
  let best = null,
    top = -1;
  for (let t = 0; t < 250; t++) {
    let g = E.create(
      [
        { kind: 'rabbit', lvl: 1 },
        { kind: 'tiger', lvl: 0 },
        { kind: 'parrot', bot: 1 },
        { kind: 'panda', bot: 1 }
      ],
      rnd
    );
    while (g.phase !== 'over') {
      const me = g.players[g.turn];
      if (home && !me.bot && g.phase === phase && me.home === home - 1) me.money = 9 * E.unit(me); // one coin is missing
      if (!me.bot && g.phase === phase && (!at || E.STOPS[me.pos] === at)) {
        const next = home && E.act(g, { t: 'help' }, rnd); // the coin for helping out fills the tray
        if (!home || next.log.at(-1).fx.some(f => f.t === 'home' && f.home === home && f.p === g.turn)) {
          let nice = new Set(g.players.map(p => p.home)).size * 2 + Math.min(4, Object.keys(g.shops).length) + rnd();
          if (phase === 'pick') nice += new Set(g.dice.map(n => E.KIND(E.STOPS[(me.pos + n) % E.N]))).size * 2 + (g.turn ? 0 : 1);
          if (phase === 'quiz') nice += (g.quiz.n === 1 && g.quiz.st === 'ask' ? 9 : 0) + (g.turn ? 0 : 2);
          if (phase === 'shop' && !home) nice += (me.home === 1 ? 2 : 0) + (E.coins(me) >= E.PRICE ? 6 : 0);
          if (nice > top) [best, top] = [g, nice];
        }
      }
      g = E.act(g, E.bot(g, rnd), rnd);
    }
  }
  if (!best) throw Error('no such moment: ' + phase);
  return JSON.stringify(best);
}
/** Moves the time on without drawing, until `is` is true. */
const until = async ([is, taps]) => {
  const done = eval(is),
    end = performance.now() + 40000;
  while (!done()) {
    if (performance.now() > end) return 'waited in vain: ' + document.body.innerText.slice(0, 200);
    for (let i = 0; i < 5; i++) World.frame(1 / 30, true);
    if (taps) document.querySelector(taps)?.click();
    await new Promise(ok => setTimeout(ok, 0));
  }
  return '';
};
const wait = async (p, is, taps) => {
  const wrong = await p.evaluate(until, [`(${is})`, taps]);
  if (wrong) throw Error(wrong);
};
const calm = (p, seconds) =>
  p.evaluate(n => {
    for (let i = 0; i < n * 30; i++) World.frame(1 / 30, true);
  }, seconds);

async function photo(s, f, scene) {
  const [width, height] = f.screen,
    dpr = f.dpr,
    p = await s.game({ width, height, dpr, edges: f.edges, save: scene.phase && seek(scene), quick: true });
  if (scene.phase) {
    await p.click('#play');
    if (scene.id === 'dice') await wait(p, () => document.querySelector('#go1'));
    if (scene.id === 'shop') await wait(p, () => document.querySelector('#dock .say button'));
    if (scene.id === 'quiz') await wait(p, () => document.querySelector('#show .ask, #show button'));
    if (scene.id === 'job') {
      await wait(p, () => document.querySelector('#dock .say button'));
      await p.click('#dock .say button');
      await wait(p, () => document.body.dataset.s === 'mini');
    }
    if (scene.id === 'home')
      await wait(p, () => /move.? into a/.test(document.querySelector('#dock').innerText), '#dock .say button:last-child');
    if (scene.id === 'castle') await wait(p, () => document.querySelector('.podium'), '#dock .say button:last-child');
  }
  if (scene.id === 'friends') {
    await p.evaluate(() => localStorage.setItem('karo2.online', '1'));
    await p.click('#online');
    await wait(p, () => document.querySelector('#make'));
    await p.click('#make');
    await p.click('#k-elephant');
    await p.click('#ok');
    await wait(p, () => document.querySelector('#lobby'));
    const room = await p.evaluate(() => Net.room().code);
    for (const kind of ['cat', 'panda', 'parrot'])
      await fetch(s.site.url + 'api/room', {
        method: 'POST',
        body: JSON.stringify({ do: 'sit', room, id: kind.padEnd(10, 'x'), key: kind.padEnd(26, 'x'), kind, lvl: 1 })
      }).then(async r => r.ok || console.log(await r.text()));
    await p.waitForFunction(() => document.querySelectorAll('#lobby .seats img').length === 4, null, { timeout: 9000 });
  }
  await wait(p, () => !document.querySelector('#iris')); // the round change between two scenes is over
  await calm(p, scene.id === 'town' ? 1 : scene.id === 'home' || scene.id === 'castle' ? 0.4 : 2.5);
  await sleep(300);
  await p.evaluate(async dpr => {
    // the picture stands still for the photo
    window.requestAnimationFrame = () => 0;
    await new Promise(ok => setTimeout(ok, 200));
    World.R.setPixelRatio(dpr);
    World.R.setSize(World.W, World.H, false);
    World.frame(0.001);
  }, dpr);
  await sleep(150);
  const shot = await p.screenshot({ type: 'png' });
  await p.context().close();
  return 'data:image/png;base64,' + shot.toString('base64');
}

const names = process.argv.slice(2).filter(a => FORMATS[a]),
  only = process.argv.slice(2).filter(a => SCENES.some(c => c.id === a)),
  s = await studio();
const stand = await s.game({ width: 640, height: 640, fine: true }),
  toys = await stand.evaluate(
    ids => {
      World.R.setPixelRatio(1);
      World.R.setSize(1024, 1024, false);
      const big = o => ({ ...o, size: 1024, pad: 0.02 });
      return Object.fromEntries(
        ids.map(id => {
          if (id === 'owl') return [id, World.thumb(Toys.animal('owl').g, big({ az: -0.25, el: 0.12 }))];
          if (id === 'home0') return [id, World.thumb(k => Places.home0(k, Toys.C.red), big({ az: 0.45, el: 0.3 }))];
          return [id, World.thumb(k => Things.pic(id)(k), big({ az: 0.35, el: 0.24, ...Things.VIEW?.[id] }))];
        })
      );
    },
    SCENES.map(c => c.toy)
  );
await stand.context().close();
for (const name of names.length ? names : Object.keys(FORMATS)) {
  const f = FORMATS[name],
    [, W, H] = f.out[0];
  f.dpr = f.w / f.screen[0];
  for (const [i, scene] of SCENES.entries()) {
    if (only.length && !only.includes(scene.id)) continue;
    const src = await photo(s, f, scene),
      h = (f.w * f.screen[1]) / f.screen[0],
      r = name === 'tablet' ? 44 : 64,
      t = f.type * 2.3,
      // the toy sits on the corner of the photo, where it hides no button
      corner = f.screen[0] > 600 ? { right: (W - f.w) / 2 - t * 0.72, up: 0.9 } : { right: -t * 0.12, up: 0.74 };
    const html = `<div style="position:absolute;width:${W}px;height:${H}px;transform-origin:0 0;transform:scale(var(--z));background:${scene.paint};overflow:hidden">
<h1 style="position:absolute;left:0;right:0;top:0;height:${f.top}px;padding:0 ${f.type * f.side}px;display:grid;place-content:center;text-align:center;text-wrap:balance;font-size:${f.type}px;font-weight:800;line-height:1.08;color:${scene.ink ? '#3a2117' : '#fffaf0'}">${scene.text}</h1>
<img src="${src}" style="position:absolute;left:${(W - f.w) / 2}px;top:${f.top}px;width:${f.w}px;height:${h}px;border-radius:${r}px;box-shadow:0 0 0 ${r * 0.28}px #f3d3a0,0 ${r * 0.34}px 0 ${r * 0.28}px #c98f52">
<img src="${toys[scene.toy]}" style="position:absolute;width:${t}px;right:${corner.right}px;top:${f.top - t * corner.up}px;transform:rotate(${i % 2 ? 9 : -7}deg);filter:drop-shadow(0 ${t * 0.04}px ${t * 0.05}px #0004)"></div>`;
    for (const [dir, w, hh] of f.out) {
      await mkdir(STORE + dir, { recursive: true });
      await s.print(`${STORE}${dir}/${i + 1}-${scene.id}.jpg`, w, hh, `<style>:root{--z:${Math.max(w / W, hh / H)}}</style>${html}`, {
        quality: 88
      });
    }
    console.log(name, scene.id);
  }
}
await s.close();
