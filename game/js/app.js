// app.js: puts the game on the screen: title, setup, turns, mini-games, homes, saving and the ending.
// The rules live in engine.js. Every action gives a new state; pump() plays back what happened, then present() shows what can be done next.
{
  const $ = UI.$,
    { el, esc } = UI,
    E = Engine,
    C = Toys.C,
    A = Toys.ANIMALS,
    KINDS = Object.keys(A),
    P = Places,
    still = UI.still;
  const NAME = {
    gate: 'Home',
    quiz: 'Quiz show',
    gift: 'Surprise',
    picnic: 'Picnic',
    lemonade: 'Lemonade stand',
    icecream: 'Ice cream cart',
    toys: 'Toy shop',
    cake: 'Cake shop',
    wheel: 'Ferris wheel',
    rocket: 'Rocket pad',
    mango: 'Mango tree',
    burger: 'Burger house',
    magic: 'Magic tent',
    balloon: 'Balloon cart',
    carwash: 'Car wash',
    post: 'Post office'
  };
  const HOME = ['cardboard box', 'tent', 'house', 'mansion', 'castle'];
  const GIFT = {
    birthday: ['Happy birthday!', 'You get 3 coins.'],
    pocket: ['What is in the pocket?', '2 coins!'],
    whale: ['A baby whale says thank you', 'It brings 3 coins.'],
    race: ['First in the race!', 'The prize is 4 coins.'],
    grandma: ['A letter from Grandma', '3 coins for being kind.'],
    treasure: ['A treasure chest!', '5 coins are inside.'],
    garden: ['Carrots from the garden', 'They sell for 2 coins.'],
    party: ['Party time!', 'Everyone gets 1 coin.'],
    lunch: ['A yummy lunch', 'All hearts are full again.'],
    balloon: ['Hold on tight!', 'The balloons fly to the quiz show.'],
    boat: ['All aboard!', 'The boat goes home.'],
    ride: ['Three, two, one, lift-off!', 'A ride to the rocket pad.'],
    rolled: ['Oops!', '1 coin rolls into the sea.'],
    dropped: ['Oh no, the ice cream fell', 'A new one costs 1 coin.'],
    rain: ['Splish, splash, rain!', 'It costs 1 heart.'],
    tyre: ['A flat tire', 'Fixing it costs 2 coins.']
  };
  const low = i => {
    const n = NAME[E.STOPS[i]];
    return n === 'Ferris wheel' ? n : n === 'Home' ? 'home gate' : n.toLowerCase();
  }; // name of a stop inside a sentence
  const cash = n => '$' + n.toLocaleString('en-US'),
    coins_ = n => n + (n === 1 ? ' coin' : ' coins');
  const store = {
    get(k) {
      try {
        return JSON.parse(localStorage.getItem('karo2.' + k));
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        v == null ? localStorage.removeItem('karo2.' + k) : localStorage.setItem('karo2.' + k, JSON.stringify(v));
      } catch {}
    }
  };
  const wait = World.wait,
    play = (n, k) => Sound.play(n, k),
    say = t => Sound.say(t),
    pic = World.pic,
    T = World.tileAt,
    stop = i => E.STOPS[i];

  let G = null,
    seen = 0,
    busy = false,
    token = 0,
    net = false,
    shown = null,
    actors = [],
    crowd = [],
    trips = 0, // counts how often the town was left, for changes of scene that are still running
    showOn = false,
    opening = null, // the quiz show while its scene is just opening
    mini = null,
    naps = null,
    clicks = null,
    unhear = null,
    rev = 0;
  const scr = s => {
    document.body.dataset.s = s;
    $('menu').hidden = s === 'load';
    UI.padding();
  };
  const colour = p => A[p.kind].c,
    css = c => '#' + c.toString(16).padStart(6, '0'),
    nameOf = i => A[G.players[i].kind].name;
  const kids = () => G.players.filter(p => !p.bot).length,
    isMe = i => (net ? G.players[i].id === Net.me() : !G.players[i].bot && kids() === 1);
  const N = i => (isMe(i) ? 'You' : nameOf(i)),
    v = (i, a, b) => (isMe(i) ? a : b),
    mine = () => (net ? Net.mine(G) : true),
    here = i => (net ? Net.role(G) === 'play' : !G.players[i].bot); // here: this child is playing on this device

  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------- title ---------- */
  const lying = () => innerWidth > innerHeight && innerHeight <= 540; // a phone on its side: the dock is on the right
  function gather(kinds = KINDS) {
    // the animals stand in front of the town
    const front = document.body.dataset.s === 'title',
      r = (innerWidth - (lying() && !front ? 344 : 0)) / innerHeight,
      tall = r < 0.92;
    crowd = crowd.filter(a => kinds.includes(a.kind) || a.remove());
    const added = kinds
      .filter(k => !crowd.some(a => a.kind === k))
      .map(k => {
        const a = new World.Actor(k);
        World.scene.add(a.g);
        crowd.push(a);
        return a;
      });
    crowd.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
    const few = [
        [],
        [[0, 7.2]],
        [
          [-1, 7.2],
          [1, 7.2]
        ],
        [
          [-1.7, 6.9],
          [0, 7.4],
          [1.7, 6.9]
        ],
        [
          [-1.75, 6.4],
          [1.75, 6.4],
          [-0.95, 7.5],
          [0.95, 7.5]
        ]
      ][crowd.length],
      at =
        few ||
        (tall
          ? [
              [-1.7, 6.35],
              [0, 6.1],
              [1.7, 6.35],
              [-1.0, 7.35],
              [1.0, 7.35],
              [0, 8.0]
            ]
          : [
              [-4.5, 6.9],
              [-2.7, 7.25],
              [-0.9, 7.4],
              [0.9, 7.4],
              [2.7, 7.25],
              [4.5, 6.9]
            ]);
    crowd.forEach((a, i) => a.at(at[i][0], World.ISLE, at[i][1], -at[i][0] * 0.05));
    if (kinds !== KINDS) added.forEach(a => a.cheer(2));
    const low = front ? 1 : 0; // on the title they stand lower, below the sign
    World.look(
      tall
        ? { x: 0, z: 6.2, y: 2.25 + low * 0.95, w: 5.6, h: 8.6, p: 0.2 }
        : { x: 0, z: 5.6, y: 1.9 + low * (lying() ? 0.4 : 0.75), w: 11.4, h: 6.6 - low * (lying() ? 1.7 : 0.5), p: 0.17 },
      true
    );
  }
  let fun = 0;
  World.every(dt => {
    if (!crowd.length) return;
    if ((fun -= dt) < 0) {
      fun = 2.2 + Math.random() * 2;
      const a = crowd[Math.floor(Math.random() * crowd.length)];
      if (a.mood === 'idle') Math.random() < 0.5 ? a.wave() : a.cheer(1);
    }
  });
  function clearDock() {
    [...$('dock').children].forEach(e => e.remove());
  }
  function title() {
    token++;
    offline();
    leaveTown();
    scr('title');
    clearDock();
    const old = store.get('save');
    gather();
    $('dock').append(
      el(
        `<div class="front"><button class="btn big" id="play">${old ? 'Keep playing' : 'Play'}</button><div class="row">${old ? '<button class="btn yellow" id="fresh">New game</button>' : ''}<button class="btn blue" id="online">Play online</button><button class="btn white pic" id="opts" aria-label="Sounds and speed"><img src="${pic('speaker')}" alt=""></button></div></div>`
      )
    );
    World.sign(true);
    UI.padding();
    gather();
    const go = fn => () => {
      Sound.unlock();
      play('tap');
      Sound.music('town');
      fn();
    };
    $('play').onclick = go(() => (old ? enter(old) : setup()));
    if (old) $('fresh').onclick = go(setup);
    $('online').onclick = go(() => (store.get('online') ? online() : gate(allow))); // a grown-up has to switch it on once
    $('opts').onclick = menu;
  }

  /* ---------- setup: how many, who, how hard ---------- */
  // A panel that fits on the screen needs no scrolling, and then a finger may slide a little on its buttons
  const fit = new ResizeObserver(all => {
    for (const s of new Set(all.map(e => e.target.closest('.sheet')))) s?.classList.toggle('fits', s.scrollHeight <= s.clientHeight + 1);
  });
  function sheet(html, back) {
    clearDock();
    const s = el(`<section class="sheet say-in">${back ? '<button class="back" aria-label="Back">‹</button>' : ''}${html}</section>`);
    $('dock').append(s);
    for (const e of [s, ...s.children]) fit.observe(e);
    if (back)
      s.querySelector('.back').onclick = () => {
        play('tap');
        back();
      };
    UI.padding();
    return s;
  }
  const faces = list => `<span class="crowd">${list.map(k => `<img src="${World.face(k)}" alt="">`).join('')}</span>`;
  async function setup() {
    scr('setup');
    World.sign(false);
    gather();
    sheet(
      `<h2>How many children?</h2><div class="tiles">${[1, 2, 3, 4].map(n => `<button class="tile" id="n${n}" aria-label="${n}">${faces(KINDS.slice(0, n))}<b>${n}</b></button>`).join('')}</div>`,
      title
    );
    say('How many children are playing?');
    const n = await new Promise(ok =>
      [1, 2, 3, 4].forEach(
        i =>
          ($('n' + i).onclick = () => {
            play('tap');
            ok(i);
          })
      )
    );
    const list = [];
    for (let i = 0; i < n; i++) {
      const p = await choose(
        n > 1 ? `Child ${i + 1}, who are you?` : 'Who are you?',
        list.map(q => q.kind),
        i,
        setup
      );
      list.push(p);
    }
    let f = 0;
    if (n < 4) {
      const rest = KINDS.filter(k => !list.some(p => p.kind === k)),
        min = n === 1 ? 1 : 0,
        opts = Array.from({ length: 5 - n - min }, (_, i) => i + min);
      sheet(
        `<h2>Computer friends?</h2><div class="tiles ${opts.length === 3 ? 'three' : ''}">${opts.map(k => `<button class="tile" id="f${k}" aria-label="${k} computer friends">${k ? faces(rest.slice(0, k)) : ''}<b>${k}</b></button>`).join('')}</div>`,
        setup
      );
      say('How many computer friends would you like?');
      f = await new Promise(ok =>
        opts.forEach(
          k =>
            ($('f' + k).onclick = () => {
              play('tap');
              ok(k);
            })
        )
      );
      shuffle(list);
      rest.slice(0, f).forEach(kind => list.push({ kind, bot: 1, lvl: 0 }));
    } else shuffle(list);
    store.set('save', null);
    const g = E.create(list);
    clearDock();
    if (!store.get('told')) await story();
    enter(g);
  }
  const LEVEL = [
    ['Easy', '4 to 6 years'],
    ['Medium', '7 to 9 years'],
    ['Tricky', '10 and up']
  ];
  function choose(head, taken, i, back) {
    // one child picks an animal and how hard the quiz questions are
    return new Promise(ok => {
      const last = store.get('kid' + i) || {};
      let kind = null,
        lvl = last.lvl ?? 0;
      const s = sheet(
        `<h2>${esc(head)}</h2><div class="tiles six">${KINDS.map(k => `<button class="tile" id="k-${k}" style="--c:${css(A[k].c)}" aria-pressed="false" ${taken.includes(k) ? 'disabled' : ''}><img src="${pic(k)}" alt="">${esc(A[k].name)}</button>`).join('')}</div><div class="tiles three lv" role="group" aria-label="Quiz questions">${LEVEL.map(([a, b], l) => `<button class="tile" id="l${l}" style="--c:var(--blue)" aria-pressed="${l === lvl}">${a}<small>${b}</small></button>`).join('')}</div><div class="row"><button class="btn big" id="ok" disabled>Next</button></div>`,
        back
      );
      say(head);
      KINDS.forEach(
        k =>
          ($('k-' + k).onclick = () => {
            kind = k;
            play('hop', 3);
            say(`${A[k].name} the ${A[k].says}`);
            s.querySelectorAll('.six .tile').forEach(b => b.setAttribute('aria-pressed', b.id === 'k-' + k));
            $('ok').disabled = false;
            const a = crowd.find(q => q.kind === k);
            a?.cheer(2);
          })
      );
      LEVEL.forEach(
        ([a], l) =>
          ($('l' + l).onclick = () => {
            lvl = l;
            play('tap');
            say(a + ' questions');
            s.querySelectorAll('.lv .tile').forEach((b, j) => b.setAttribute('aria-pressed', j === l));
          })
      );
      $('ok').onclick = () => {
        play('tap');
        store.set('kid' + i, { kind, lvl });
        ok({ kind, lvl, bot: 0 });
      };
    });
  }
  async function story() {
    // four pictures from the town that explain everything
    scr('setup');
    clearCrowd();
    const c = [C.orange, C.blue, C.leaf, C.rose];
    [0, 0, 0, 0].forEach((h, i) => World.setHome(i, h, c[i]));
    const next = [{ label: 'Next' }];
    World.look({ x: 0, z: -0.4, y: 0.9, w: 9, h: 6.2, p: 0.6, ease: 1.6 });
    await UI.card({
      pic: pic('home0', C.orange),
      title: 'Welcome to Toy Town!',
      text: 'You have no money yet. Your home is a cardboard box.',
      buttons: next
    });
    World.look({ x: 3, z: 3.6, y: 1, w: 9, h: 7, p: 0.72, ease: 1.6 });
    await UI.card({
      pic: pic('coin'),
      title: 'Walk around and earn coins',
      text: 'Do little jobs, play the quiz and buy shops.',
      buttons: next
    });
    World.look({ x: -1.5, z: -0.4, y: 1, w: 6.4, h: 5.4, p: 0.6, ease: 1.6 });
    wait(0.7).then(() => {
      play('level');
      [1, 2, 3].reduce((q, h) => q.then(() => World.setHome(1, h, c[1], true)).then(() => wait(0.5)), Promise.resolve());
    });
    await UI.card({
      pic: pic('home1', C.blue),
      title: 'Ten coins, a better home!',
      text: 'First a tent, then a house, then a mansion.',
      buttons: next
    });
    World.look({ x: -1.45, z: -0.75, y: 1.6, w: 5.4, h: 5.4, p: 0.45, ease: 1.6 });
    wait(0.4)
      .then(() => World.setHome(1, 4, c[1], true))
      .then(() => {
        World.confetti(60);
        play('cheer');
      });
    await UI.card({
      pic: pic('home4', C.blue),
      title: 'The castle is worth a million dollars',
      text: 'Move in first and you are the Karorpati!',
      buttons: [{ label: 'Let’s play' }]
    });
    store.set('told', 1);
    [0, 1, 2, 3].forEach(i => World.setHome(i, null));
  }

  /* ---------- into the town ---------- */
  const clearCrowd = () => {
    crowd.forEach(a => a.remove());
    crowd = [];
  };
  function leaveTown() {
    trips++;
    endParty();
    if (mini) {
      mini.close();
      mini = null;
    }
    if (showOn) {
      Show.close();
      showOn = false;
    }
    World.stage(null);
    World.clearMarks();
    World.diceAway();
    actors.forEach(a => a.remove());
    actors = [];
    doze(null);
    [0, 1, 2, 3].forEach(i => World.setHome(i, null));
    for (let i = 0; i < E.N; i++) World.flag(i, null);
    G = shown = null;
    $('chips').innerHTML = '';
    UI.card.close?.();
    $('veil')?.remove();
  }
  const list = () => actors.map((actor, i) => ({ actor, tile: shown.players[i].pos }));
  function enter(state) {
    clearCrowd();
    World.sign(false);
    leaveTown();
    G = state;
    seen = G.seq;
    token++;
    busy = false;
    sync();
    actors = G.players.map(p => {
      const a = new World.Actor(p.kind);
      World.scene.add(a.g);
      return a;
    });
    World.arrange(list(), actors[G.turn], true);
    G.players.forEach((p, i) => World.setHome(i, p.home, colour(p)));
    Object.entries(G.shops).forEach(([t, o]) => World.flag(+t, colour(G.players[o])));
    clearDock();
    $('dock').append(el('<section id="tray"></section>'));
    chips();
    scr('game');
    tray();
    focus();
    if (G.phase === 'nap') doze(G.turn);
    Sound.music('town');
    save();
    present();
  }
  const sync = () => {
    shown = { turn: G.turn, players: G.players.map(p => ({ money: p.money, home: p.home, hearts: p.hearts, pos: p.pos })) };
  };
  const save = () => {
    if (!net && G) store.set('save', G.phase === 'over' ? null : G);
  };

  /* ---------- tokens on top and the coin tray ---------- */
  function chips() {
    $('chips').innerHTML = G.players
      .map(
        (p, i) =>
          `<button class="chip" id="chip${i}" style="--c:${css(colour(p))}"><img class="face" src="${World.face(p.kind)}" alt=""><b></b><img class="hm" alt=""></button>`
      )
      .join('');
    G.players.forEach((p, i) => {
      $('chip' + i).onclick = () => visit(i);
      chip(i);
    });
  }
  function chip(i, bump) {
    const c = $('chip' + i),
      p = shown.players[i];
    if (!c) return;
    c.querySelector('b').textContent = cash(p.money);
    c.querySelector('.hm').src = pic('home' + p.home, colour(G.players[i]));
    c.classList.toggle('on', shown.turn === i);
    c.setAttribute('aria-label', `${nameOf(i)}: ${cash(p.money)}, lives in a ${HOME[p.home]}`);
    if (bump && !still) {
      c.classList.remove('bump');
      c.offsetWidth;
      c.classList.add('bump');
    }
  }
  async function visit(i) {
    if (busy || document.body.dataset.s !== 'game') return;
    play('tap');
    const [x, z] = World.PLOTS[i];
    World.look({ x, z: z + 0.2, y: 1.1, w: 5.6, h: 5.4, p: 0.6 });
    play('cheer');
    actors[i].cheer(1);
    await wait(2.6);
    if (!busy) focus();
  }
  function tray() {
    const i = shown.turn,
      p = shown.players[i],
      q = G.players[i],
      u = E.UNIT[p.home],
      n = Math.min(10, Math.floor(p.money / u)),
      t = $('tray');
    if (!t) return;
    t.style.setProperty('--c', css(colour(q)));
    t.style.setProperty('--heart', `url(${pic('heart')})`);
    t.innerHTML = `<img class="who" src="${World.face(q.kind)}" alt=""><div class="nm"><div>${esc(isMe(i) ? 'You' : nameOf(i))}<span id="money">${cash(p.money)}</span></div><div class="hearts" role="img" aria-label="${p.hearts} of 5 hearts">${Array.from({ length: 5 }, (_, k) => `<i class="${k < p.hearts ? '' : 'no'}"></i>`).join('')}</div></div><div class="ten" id="ten" role="img" aria-label="${n} of 10 coins">${Array.from({ length: 10 }, (_, k) => `<i>${k < n ? `<img src="${pic('coin')}" alt="" style="--i:${k}">` : ''}</i>`).join('')}</div><div class="next">${p.home < 4 ? `<img src="${pic('home' + (p.home + 1), colour(q))}" alt=""><span>${HOME[p.home + 1]}</span>` : `<img src="${pic('trophy')}" alt=""><span>1 million</span>`}</div><div class="act" id="act"></div>`;
    G.players.forEach((_, k) => chip(k));
    UI.padding();
  }
  function actions(html) {
    const a = $('act');
    if (a) {
      a.innerHTML = html;
      UI.padding();
    }
    return a;
  }
  const front = () => {
    // on a computer the keyboard starts with what the child can do now
    if (matchMedia('(hover:hover)').matches)
      (document.querySelector('#dock .say button') || $('roll') || document.querySelector('#act button'))?.focus({ preventScroll: true });
  };
  function buttons(html, map) {
    const my = token;
    actions(html);
    return new Promise(ok => {
      for (const id in map) {
        const b = $(id);
        if (b)
          b.onclick = () => {
            if (my !== token) return;
            Sound.unlock();
            play('tap');
            actions('');
            ok(map[id]);
          };
      }
      front();
    });
  }
  const status = text => actions(`<p>${esc(text)}</p>`);
  const next = (text, label = 'Next') => {
    $('live').textContent = text;
    return buttons(`<p>${esc(text)}</p><button class="btn" id="next">${esc(label)}</button>`, { next: 1 });
  };
  const lookAt = (x, z, o) => World.look({ x, z: z - 0.85, y: 0.9, w: 8.2, h: 7.2, p: 0.8, a: 0, ...o });
  function focus(o) {
    const a = actors[shown.turn];
    if (a) lookAt(a.g.position.x, a.g.position.z, o);
  }
  function pop(at, text, cls = '') {
    const s = World.toScreen(at),
      e = el(`<div class="num ${cls}" style="left:${s.x}px;top:${s.y}px">${esc(text)}</div>`);
    document.body.append(e);
    setTimeout(() => e.remove(), cls ? 1750 : 760);
  }
  const over = (i, h = 1.75) => {
    const g = actors[i].g;
    return Toys.V3(g.position.x, g.position.y + h * g.scale.x, g.position.z);
  };
  function doze(i) {
    naps?.();
    naps = null;
    if (i == null) return;
    const e = el('<div class="zz" aria-hidden="true"><b>z</b><b>z</b><b>z</b></div>');
    document.body.append(e);
    const a = actors[i];
    a.nap(colour(G.players[i]));
    const off = World.every(() => {
      const p = over(i, 1.35);
      p.x -= 0.8 * a.g.scale.x;
      const s = World.toScreen(p);
      e.style.transform = `translate(${s.x}px,${s.y - 26}px)`;
      e.hidden = document.body.dataset.s !== 'game';
    });
    naps = () => {
      off();
      e.remove();
      a.nap();
    };
  }

  /* ---------- playing back what happened ---------- */
  const mid = e => {
    const b = e.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  };
  function flyCoin(from, to, late) {
    const e = el(`<div class="fly"><img src="${pic('coin')}" alt=""></div>`),
      k = Math.max(0.05, World.pace);
    document.body.append(e);
    const m = { x: (from.x + to.x) / 2 + (Math.random() - 0.5) * 70, y: Math.min(from.y, to.y) - 70 - Math.random() * 40 },
      tr = (p, s) => `translate(${p.x}px,${p.y}px) scale(${s})`;
    return e
      .animate([{ transform: tr(from, 0.3) }, { transform: tr(m, 1.2), offset: 0.45 }, { transform: tr(to, 0.85) }], {
        duration: still ? 1 : 640 * k,
        delay: late * k,
        easing: 'ease-in-out',
        fill: 'both'
      })
      .finished.catch(() => 0)
      .then(() => e.remove());
  }
  function countTo(node, from, to) {
    if (!node) return;
    const s = performance.now(),
      d = 700 * World.pace,
      f = t => {
        const k = Math.min(1, (t - s) / d || 0);
        node.textContent = cash(Math.round((from + (to - from) * k) / 100) * 100);
        if (k < 1 && node.isConnected) requestAnimationFrame(f);
        else node.textContent = cash(to);
      };
    requestAnimationFrame(f);
  }
  const spot = f => (f.at != null ? World.toScreen(Toys.V3(World.seat[f.at].x, 1.5, World.seat[f.at].z)) : World.toScreen(over(f.p, 1)));
  async function coins(f) {
    // coins fly one by one into the holes of the tray, or to the token of the friend who earned them
    const p = shown.players[f.p],
      u = E.UNIT[p.home],
      had = Math.floor(p.money / u),
      was = p.money,
      main = f.p === shown.turn && $('ten');
    p.money = f.money;
    if (f.n > 0) {
      const from = spot(f);
      countTo(main && $('money'), was, f.money);
      await Promise.all(
        Array.from({ length: f.n }, (_, k) => {
          const h = main ? $('ten').children[Math.min(9, had + k)] : null;
          return flyCoin(from, mid(h || $('chip' + f.p)), k * 150).then(() => {
            play('coin', k + 1);
            if (h && !h.firstChild) h.innerHTML = `<img class="in" src="${pic('coin')}" alt="" style="--i:${had + k}">`;
            if (!main || k === f.n - 1) chip(f.p, 1);
          });
        })
      );
    } else {
      const to = f.why === 'gift' ? { x: innerWidth / 2, y: innerHeight * 0.3 } : spot(f),
        left = Math.max(0, Math.floor(f.money / u));
      play('lose');
      countTo(main && $('money'), was, f.money);
      await Promise.all(
        Array.from({ length: Math.min(-f.n, 6) }, (_, k) => {
          const h = main ? $('ten').children[Math.max(0, Math.min(9, had) - 1 - k)] : null,
            from = mid(h || $('chip' + f.p));
          if (h && had - 1 - k >= left) h.innerHTML = '';
          return flyCoin(from, to, k * 150);
        })
      );
      chip(f.p);
    }
  }
  // a card that waits for a tap here, or closes by itself when somebody on another device is playing
  async function tell(o, i) {
    if (!net || G.players[i]?.id === Net.me() || (G.players[i]?.bot && mine())) return UI.card(o);
    const c = UI.card({ ...o, buttons: [{ label: 'OK' }] });
    await Promise.race([c, wait(4.5)]);
    UI.card.close?.();
  }
  async function town(fn) {
    const now = trips;
    await UI.iris(async () => {
      await fn?.();
      if (now !== trips) return;
      World.stage(null);
      scr('game');
      tray();
      focus();
    });
  }
  const who = i => ({ kind: G.players[i].kind, lvl: G.players[i].lvl, name: nameOf(i) });
  async function openShow(i) {
    if (showOn) return opening;
    showOn = true;
    const now = trips,
      o = (opening = UI.iris(() => {
        if (now !== trips) return;
        scr('mini');
        actions('');
        Show.open(who(i));
      }));
    await o;
    if (opening === o) opening = null;
  }
  async function closeShow() {
    if (!showOn) return;
    showOn = false;
    await town(() => Show.close());
    Sound.music('town');
  }

  async function replay(f) {
    f = { p: shown.turn, ...f };
    const a = actors[f.p],
      p = shown.players[f.p];
    switch (f.t) {
      case 'turn':
        shown.turn = f.p;
        tray();
        World.arrange(list(), a);
        focus();
        await wait(0.9);
        break;
      case 'dice':
        status(`${N(f.p)} ${v(f.p, 'roll', 'rolls')} the dice`);
        play('dice');
        await World.roll(f.d);
        status(f.d[0] === f.d[1] ? `Two times ${f.d[0]}!` : `${f.d[0]} or ${f.d[1]}?`);
        await wait(0.75);
        await World.diceAway();
        break;
      case 'step': {
        if (f.k === 1) {
          World.clearMarks();
          status(`${f.n} ${f.n === 1 ? 'step' : 'steps'} to the ${low((f.to + f.n - 1) % E.N)}`);
        }
        p.pos = f.to;
        const t = T[f.to],
          others = list().filter(q => q.actor !== a && q.tile === f.to).length;
        if (f.k === 1) {
          World.arrange(
            list().filter(q => q.actor !== a),
            null
          );
          const s = a.g.scale.x;
          World.tween(0.3, k => a.g.scale.setScalar(World.mix(s, 1, k)));
        }
        lookAt(t.x, t.z);
        play('hop', f.k);
        await a.hop(t.x, World.ISLE + 0.22, t.z + (others ? 0.42 : 0.06), { sec: 0.56 });
        pop(over(f.p), f.k);
        await wait(0.1);
        if (f.k === f.n) {
          play('land');
          World.arrange(list(), a);
          await a.face(0, 0.3);
          await wait(0.35);
        }
        break;
      }
      case 'fly':
        await fly(f);
        break;
      case 'coin':
        if (f.why === 'pass' && f.p !== shown.turn) {
          coins(f);
          await wait(0.3);
        } else await coins(f);
        break;
      case 'heart': {
        p.hearts = f.hearts;
        if (f.p !== shown.turn) break;
        const h = document.querySelectorAll('#tray .hearts i');
        h.forEach((e, k) => {
          const on = k < f.hearts,
            was = !e.classList.contains('no');
          e.classList.toggle('no', !on);
          if (on && !was) e.classList.add('beat');
        });
        if (f.n > 0) {
          play('heart');
          a.cheer(1);
          await wait(0.6);
        }
        break;
      }
      case 'flag':
        play('flag');
        World.burst(Toys.V3(World.seat[f.at].x, 1.6, World.seat[f.at].z));
        a.cheer(2);
        await World.flag(f.at, colour(G.players[f.p]), true);
        break;
      case 'home':
        await moveIn(f);
        break;
      case 'open': {
        const s = World.seat[f.at],
          t = T[f.at];
        World.look({ x: (s.x + t.x) / 2, z: (s.z + t.z) / 2 - 0.3, y: 1.1, w: 5.6, h: 5.4, p: 0.66 });
        await wait(0.5);
        play('gift');
        await World.openGift(f.at, k => Things.pic(f.id)(k));
        const [h, x] = GIFT[f.id],
          bad = E.GIFTS.find(g => g.id === f.id)?.bad;
        bad ? a.sad() : a.cheer(2);
        await tell({ pic: pic(f.id), title: h, text: x, buttons: [{ label: bad ? 'Never mind' : 'Yay!' }] }, f.p);
        World.closeGift(f.at);
        focus();
        await wait(0.4);
        break;
      }
      case 'sleep':
        p.hearts = 3;
        doze(f.p);
        play('sleep');
        tray();
        break;
      case 'wake':
        doze(null);
        break;
      case 'answer':
        if (showOn) {
          await Show.reveal({ k: f.k, ok: f.ok });
        } else {
          pop(over(f.p, 2.1), f.ok ? 'Right!' : 'Not quite', 'txt');
          play(f.ok ? 'good' : 'wrong');
          await wait(1.3);
        }
        break;
      case 'hint':
        if (showOn) Show.gone(f.gone);
        break;
      case 'ask':
        if (showOn) Show.next();
        break;
      case 'leave':
        await closeShow();
        break;
      case 'win':
        break;
    }
  }
  async function moveIn(f) {
    // the tray is full: ten coins become one big coin, and the player gets a better home
    const p = shown.players[f.p],
      q = G.players[f.p],
      c = colour(q),
      [x, z] = World.PLOTS[f.p],
      main = f.p === shown.turn;
    if (main && $('ten')) {
      $('ten').classList.add('full');
      play('star', 3);
      await wait(1);
    }
    World.look({ x, z: z + 0.15, y: f.home === 4 ? 1.7 : 1.15, w: f.home === 4 ? 6 : 5.2, h: f.home === 4 ? 6 : 5, p: 0.56, ease: 2 });
    await wait(1.2);
    play('level');
    await World.setHome(f.p, f.home, c, true);
    World.confetti(f.home === 4 ? 150 : 70);
    play('cheer');
    p.home = f.home;
    main ? tray() : chip(f.p, 1);
    await wait(0.4);
    if (f.home < 4) {
      await tell(
        {
          pic: pic('home' + f.home, c),
          title: `${N(f.p)} ${v(f.p, 'move', 'moves')} into a ${HOME[f.home]}!`,
          text: `Ten coins make one big coin. Now every coin is worth ${cash(E.UNIT[f.home])}.`,
          buttons: [{ label: 'Hooray!' }]
        },
        f.p
      );
      focus();
      await wait(0.7);
    }
  }
  async function fly(f) {
    // carried through the air by balloons, a boat or a rocket
    const a = actors[f.p],
      g = a.g,
      to = T[f.to],
      from = g.position.clone(),
      c =
        f.id === 'balloon'
          ? P.live.balloon()
          : Toys.kit(
              f.id === 'boat'
                ? k => k.at({ y: -0.12, s: 1.25, ry: 0 }, q => P.boat(q))
                : k => k.at({ y: 0.1, x: -0.75, s: 0.62 }, P.rocket),
              { ao: 0 }
            );
    if (f.id === 'balloon') {
      c.position.set(0.3, 0.55, 0);
      c.scale.setScalar(1.15);
    }
    g.add(c);
    a.mood = 'happy';
    play('whoosh');
    const h = 4.2,
      s = g.scale.x;
    await World.tween(3, k => {
      g.position.set(
        World.mix(from.x, to.x, k),
        World.mix(from.y, World.ISLE + 0.22, k) + Math.sin(Math.PI * k) * h,
        World.mix(from.z, to.z, k)
      );
      g.scale.setScalar(World.mix(s, 1, Math.min(1, k * 3)));
      World.look({ x: g.position.x, z: g.position.z - 0.6, y: g.position.y * 0.8 + 0.6, w: 10, h: 8.6, p: 0.72, ease: 4 });
    });
    g.remove(c);
    a.mood = 'idle';
    shown.players[f.p].pos = f.to;
    play('land');
    await World.arrange(list(), a);
    focus();
    await wait(0.5);
  }
  async function pump() {
    // plays everything between what is on screen and the newest state
    if (busy) return;
    busy = true;
    const my = ++token;
    clicks = null;
    UI.card.close?.();
    try {
      await opening; // what happens in the show waits until it can be seen
      if (my !== token) return;
      if (mini) {
        const m = mini;
        mini = null;
        Sound.music('town');
        await town(() => m.close());
      } // somebody else moved for us
      while (G && seen < G.seq && my === token) {
        const L = G.log.filter(b => b.q > seen);
        if (!L.length || L[0].q !== seen + 1) {
          const s = G;
          if (showOn) await closeShow();
          if (my !== token) return;
          enter(s);
          return;
        }
        for (const b of L) {
          for (const f of b.fx) {
            await replay(f);
            if (my !== token) return;
          }
          seen = b.q;
        }
      }
      if (G && my === token) {
        const t = shown.turn;
        sync();
        if (t !== shown.turn) tray();
        shown.players.forEach((_, i) => chip(i));
        const h = Math.floor(shown.players[t].money / E.UNIT[shown.players[t].home]);
        if ($('ten') && [...$('ten').children].filter(e => e.firstChild).length !== Math.min(10, h) && G.phase !== 'over') {
          const keep = $('act');
          tray();
          if (keep) $('act').replaceWith(keep);
        }
        World.arrange(list(), actors[shown.turn]);
      }
    } finally {
      if (my === token) busy = false;
    }
    if (my === token) present();
  }
  function act(a) {
    const n = E.act(G, a);
    if (!n) return present();
    G = n;
    save();
    if (net) {
      helpButton(false);
      Net.push(n);
    }
    pump();
  }

  /* ---------- what can be done now ---------- */
  const NOTE = {
    // one line after a move
    home: () => `Home again! ${coins_(E.PASS_HOME)} and all hearts.`,
    food: () => 'Picnic time! All hearts are full.',
    own: i => `${v(i, 'Your', nameOf(i) + '’s')} own shop! ${coins_(E.OWN)}.`,
    visit: (i, n) => `${v(n.p, 'Your', nameOf(n.p) + '’s')} ${low(G.players[i].pos)}! ${N(i)} ${v(i, 'get', 'gets')} a treat.`,
    job: (i, n) => `Great work! ${N(i)} ${v(i, 'get', 'gets')} ${coins_(E.JOB[n.stars])}.`,
    buy: i => `${N(i)} ${v(i, 'own', 'owns')} the ${low(G.players[i].pos)} now!`,
    help: i => `${N(i)} ${v(i, 'help', 'helps')} out and ${v(i, 'get', 'gets')} 1 coin.`,
    quiz3: (i, n) => `All three right! ${coins_(n.n)}!`,
    stop: (i, n) => `${coins_(n.n)} from the quiz!`,
    wrong: () => 'Good try! 1 coin for being brave.',
    gift: (i, n) => GIFT[n.id]?.[1] || 'What a surprise!'
  };
  function frameTiles(ts) {
    const p = ts.map(t => T[t]),
      xs = p.map(q => q.x),
      zs = p.map(q => q.z),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs);
    World.look({
      x: (x0 + x1) / 2,
      z: (z0 + z1) / 2 - 0.7,
      y: 1,
      w: Math.max(7, x1 - x0 + 2.6),
      h: Math.max(6.6, (z1 - z0) * 0.78 + 5.4),
      p: 0.84
    });
  }
  async function present() {
    if (!G) return;
    const my = ++token,
      on = () => my === token && G,
      i = G.turn,
      p = G.players[i],
      ph = G.phase,
      at = stop(p.pos),
      me = mine(),
      human = here(i),
      c = E.coins(p),
      a = actors[i];
    if (ph === 'over') return finish();
    if (!me) {
      // somebody on another device
      if (ph === 'quiz' && !p.bot) {
        const fresh = !showOn;
        await openShow(i);
        if (on()) watchShow(i, fresh);
        return;
      }
      actions(
        `<p>${esc(nameOf(i))} ${{ roll: 'rolls the dice', pick: 'chooses a way', job: 'is at work', shop: 'looks at the shop', gift: 'opens a present', nap: 'takes a nap' }[ph] || 'is playing'}…</p>`
      );
      return;
    }
    if (ph === 'nap') {
      await tell(
        {
          pic: pic('moonsleep'),
          title: `${N(i)} ${v(i, 'need', 'needs')} a nap`,
          text: 'No hearts left. After this rest there are 3 new hearts.',
          buttons: [{ label: 'Sleep tight' }]
        },
        i
      );
      if (on()) act({ t: 'next' });
      return;
    }
    if (ph === 'done') {
      const t = NOTE[G.note.k](i, G.note);
      if (human || !net) {
        if (!human || G.note.k !== 'gift') say(t);
        await next(t);
      } else {
        actions(`<p>${esc(t)}</p>`);
        await wait(3);
      }
      if (on()) act({ t: 'next' });
      return;
    }
    if (!human) return friend(i, my);
    if (ph === 'roll') {
      const hungry = p.hearts <= 3 && c && !G.ate;
      if (!G.ate) {
        a.wave();
        say(
          `${kids() > 1 || net ? nameOf(i) + ', your' : 'Your'} turn! ${p.hearts <= 1 && c ? 'You are hungry. Buy a snack for one coin.' : 'Roll the dice.'}`
        );
      }
      const r = await buttons(
        `${hungry ? `<button class="btn white" id="snack" aria-label="Snack: 1 coin, 2 hearts"><img src="${pic('snack')}" alt=""><span>Snack</span></button>` : ''}<button class="btn big" id="roll"><img src="${pic('dice')}" alt=""><span>Roll</span></button>`,
        { roll: 'roll', snack: 'snack' }
      );
      if (on()) act({ t: r });
      return;
    }
    if (ph === 'pick') {
      const ds = [C.red, C.blue],
        ts = G.dice.map(n => (p.pos + n) % E.N);
      World.mark(ts.map((tile, k) => ({ tile, c: ds[k], n: G.dice[k], busy: shown.players.some(q => q.pos === tile) })));
      frameTiles(ts);
      say(`${NAME[stop(ts[0])]}, or ${NAME[stop(ts[1])]}?`);
      const r = await Promise.race([
        buttons(
          G.dice
            .map(
              (n, k) =>
                `<button class="btn go ${k ? 'blue' : 'red'}" id="go${k}" aria-label="${n} steps to ${NAME[stop(ts[k])]}"><span class="n">${n}</span><img src="${pic(stop(ts[k]))}" alt=""><span>${NAME[stop(ts[k])]}</span></button>`
            )
            .join(''),
          { go0: 0, go1: 1 }
        ),
        new Promise(ok => {
          clicks = (x, y) => {
            const k = World.markAt(x, y);
            if (k >= 0) {
              clicks = null;
              play('tap');
              ok(k);
            }
          };
        })
      ]);
      clicks = null;
      if (on()) act({ t: 'go', i: r });
      return;
    }
    if (ph === 'job') {
      const m = Minis.games[at];
      await UI.card({ pic: pic(at), title: m.title, text: m.text, buttons: [{ label: m.go }] });
      if (!on()) return;
      let g;
      await UI.iris(() => {
        if (!on()) return;
        scr('mini');
        g = mini = Minis.open(at, who(i));
      });
      if (!g) return;
      Sound.music('game');
      const stars = Math.max(1, Math.min(3, await g.play()));
      if (!on()) return;
      await starCard(stars);
      if (!on()) return;
      mini = null;
      Sound.music('town');
      await town(() => g.close());
      if (on()) act({ t: 'job', stars });
      return;
    }
    if (ph === 'shop') {
      const can = c >= E.PRICE,
        r = await UI.card({
          pic: pic(at),
          title: NAME[at],
          text: can
            ? 'It is for sale! If it is yours, you get coins when friends come by.'
            : `It costs ${coins_(E.PRICE)}. You can help out today.`,
          buttons: can
            ? [
                { label: 'Buy it', sub: `costs ${coins_(E.PRICE)}` },
                { label: 'Help out', sub: 'get 1 coin' }
              ]
            : [{ label: 'Help out', sub: 'get 1 coin' }]
        });
      if (on()) act({ t: can && !r ? 'buy' : 'help' });
      return;
    }
    if (ph === 'gift') {
      await UI.card({ pic: pic('gift'), title: 'A surprise!', text: 'What could be inside?', buttons: [{ label: 'Open it' }] });
      if (on()) act({ t: 'open' });
      return;
    }
    if (ph === 'quiz') {
      const z = G.quiz,
        fresh = !showOn;
      if (!showOn) {
        if (!z.n && z.st === 'ask')
          await UI.card({
            pic: pic('owl'),
            title: 'Quiz show!',
            text: `Three questions. Win up to ${coins_(E.QUIZ[2])}.`,
            buttons: [{ label: 'I am ready' }]
          });
        if (!on()) return;
        await openShow(i);
        if (!on()) return;
      }
      if (z.st === 'right') {
        if (fresh) Show.ask(z.q, { n: z.n - 1 });
        const r = await Show.offer({ won: z.won, next: E.QUIZ[z.n], n: z.n - 1, live: true });
        if (on()) act({ t: r });
        return;
      }
      const answer = Show.ask(z.q, { n: z.n, hint: !!z.hint, live: true });
      if (fresh && z.gone) Show.gone(z.gone);
      const r = await answer;
      if (on()) act(r);
    }
  }
  function watchShow(i, fresh) {
    // a friend on another device plays the quiz: the same picture without buttons
    const z = G.quiz;
    if (z.st === 'right') {
      if (fresh) Show.ask(z.q, { n: z.n - 1 });
      Show.offer({ won: z.won, next: E.QUIZ[z.n], n: z.n - 1, live: false });
    } else {
      Show.ask(z.q, { n: z.n });
      if (fresh && z.gone) Show.gone(z.gone);
    }
  }
  async function starCard(n) {
    play('star', 1);
    if (n > 1) wait(0.35).then(() => play('star', 2));
    if (n > 2) wait(0.7).then(() => play('star', 3));
    if (n > 2) World.confetti(90);
    const s = pic('star'),
      c = UI.card({
        title: ['', 'Well done!', 'Very good!', 'Wonderful!'][n],
        text: `${n} ${n === 1 ? 'star' : 'stars'}, that makes ${coins_(E.JOB[n])}!`,
        buttons: [{ label: 'Next' }]
      });
    const h = el(
      `<div class="stars" aria-hidden="true">${[1, 2, 3].map(k => `<img src="${s}" alt="" class="${k <= n ? 'on' : ''}" style="--i:${k}">`).join('')}</div>`
    );
    $('dock').querySelector('.say .txt').prepend(h);
    $('dock').querySelector('.say').classList.add('starry');
    UI.padding();
    await c;
  }
  async function friend(i, my) {
    // a computer friend plays: slowly, so that children can follow
    const a = actors[i],
      p = G.players[i],
      on = () => my === token && G,
      move = E.bot(G);
    actions(
      `<p>${esc(nameOf(i))} ${{ roll: 'rolls the dice', pick: 'chooses', job: 'is hard at work', shop: 'looks around', gift: 'gets a present', quiz: 'plays the quiz' }[G.phase]}…</p>`
    );
    if (G.phase === 'roll') await wait(0.7);
    else if (G.phase === 'pick') {
      status(`${nameOf(i)} looks around`);
      const ds = [C.red, C.blue],
        ts = G.dice.map(n => (p.pos + n) % E.N);
      World.mark(ts.map((tile, k) => ({ tile, c: ds[k], n: G.dice[k], busy: shown.players.some(q => q.pos === tile) })));
      frameTiles(ts);
      await wait(1.5);
    } else if (G.phase === 'job') {
      a.mood = 'happy';
      play('scrub');
      await wait(1.7);
      a.mood = 'idle';
    } else if (G.phase === 'quiz') {
      a.nod();
      await wait(0.9);
    } else await wait(1);
    if (on()) act(move);
  }

  /* ---------- the ending ---------- */
  let party = null; // the 3D stage of the ending
  function buildParty(w) {
    // the winner on a podium in front of the new castle, the others cheer
    const c = colour(G.players[w]),
      set = World.makeSet({ wall: 0xb4e2ea, floor: 0x86c95c, reach: 9 }),
      bunt = [C.red, C.yellow, C.sky, C.leaf, C.rose, C.orange];
    set.add(k =>
      [
        [2.35, C.red],
        [1.7, C.cream],
        [1.05, C.yellow]
      ].forEach(([r, col], i) =>
        k.at({ y: i * 0.34 }, q =>
          q.turn(
            [
              [0, 0],
              [r, 0, 0.05],
              [r, 0.34, 0.06],
              [0, 0.34]
            ],
            { seg: 52, by: (x, y) => (y > 0.31 ? col : 'wood') }
          )
        )
      )
    );
    set.add(k => P.home4(k, c), 0, 0, -3.7, 0, 2.35);
    set.add(k =>
      [
        [-4.3, -2.3, 0, 1.5],
        [4.4, -2.4, 1, 1.45],
        [-6.1, -4.6, 1, 1.9],
        [6.2, -4.4, 0, 1.8],
        [-7.9, -1.6, 3, 1.4],
        [8, -1.8, 2, 1.5],
        [-10.4, -4, 0, 1.9],
        [10.6, -3.8, 1, 1.9],
        [-12.6, -1.9, 2, 1.5],
        [12.9, -2.2, 3, 1.5]
      ].forEach(([x, z, q, s]) => k.at({ x, z, s }, n => P.tree(n, q)))
    );
    set.add(k => {
      [-1, 1].forEach(d => {
        k.peg(0.09, 5.3, { x: d * 3.15, z: -1.1, e: 0.03 });
        k.ball(0.19, { x: d * 3.15, y: 5.4, z: -1.1, c: C.gold, surf: Toys.GOLD });
      });
      const at = u => [u * 3.15, 5.15 - (1 - u * u) * 0.62, -1.1];
      k.tube(
        Array.from({ length: 13 }, (_, i) => at(i / 6 - 1)),
        0.025,
        { c: C.white, seg: 40, rad: 6 }
      );
      for (let i = 0; i < 11; i++) {
        const [x, y, z] = at((i - 5) / 5.6);
        k.cut(
          Toys.S.poly(
            [
              [-0.2, 0],
              [0.2, 0],
              [0, -0.44]
            ],
            0.02
          ),
          0.05,
          { x, y, z: z + 0.02, c: bunt[i % 6], bevel: 0.01 }
        );
      }
    });
    set.add(k =>
      [
        [-1, 2.75, 0.5],
        [1, 2.75, 0.5],
        [-1, 3.35, 1.35],
        [1, 3.3, 1.45]
      ].forEach(([d, x, z], j) => {
        for (let i = 0; i < 4 + (j < 2 ? 4 : 0); i++)
          k.at(
            { x: d * x + Math.sin(i * 2 + j) * 0.05, y: 0.06 + i * 0.115, z: z + Math.cos(i * 3 + j) * 0.05, rx: -Math.PI / 2, rz: i },
            q =>
              q.turn(
                [
                  [0, -0.055],
                  [0.36, -0.055, 0.02],
                  [0.36, 0.055, 0.02],
                  [0, 0.055]
                ],
                { rx: Math.PI / 2, c: C.gold, surf: Toys.GOLD, seg: 26 }
              )
          );
      })
    );
    [
      [-6.4, 6.3, -9, 2.1],
      [6.6, 6.9, -9.6, 2.3],
      [0.4, 8.6, -10, 1.9],
      [-13, 7.6, -10, 2.2],
      [13.4, 6.4, -9, 2]
    ].forEach(([x, y, z, s]) => {
      const m = set.add(P.cloud, x, y, z, 0, s);
      m.castShadow = false;
    });
    const hero = set.actor(G.players[w].kind, 0, 1.02, 0),
      cup = Toys.kit(Things.trophy, { ao: 0 });
    set.own(cup.geometry);
    cup.position.set(0, 1.62, 0.12);
    cup.scale.setScalar(0.78);
    hero.g.add(cup);
    hero.mood = 'carry';
    const rest = G.players.map((_, i) => i).filter(i => i !== w),
      spots_ = [
        [],
        [[2.35, 2]],
        [
          [-2.2, 1.95],
          [2.2, 1.95]
        ],
        [
          [-2.25, 1.75],
          [2.25, 1.75],
          [0, 3.05]
        ]
      ][rest.length],
      fans = rest.map((i, k) => set.actor(G.players[i].kind, spots_[k][0], 0, spots_[k][1], -spots_[k][0] * 0.16, 0.92));
    rest.forEach((i, k) =>
      set.add(
        q => P['home' + G.players[i].home](q, colour(G.players[i])),
        [-6.3, 6.3, 9.6][k],
        0,
        [-1.4, -1.5, -3.4][k],
        [0.3, -0.3, -0.3][k],
        1.35
      )
    );
    set.look({ x: 0, y: 2.45, z: 0, w: 6.1, h: 6.6, p: 0.2 }, true);
    return { set, hero, fans };
  }
  async function finish() {
    const w = G.win,
      my = token,
      on = () => my === token && G;
    if (showOn) {
      Show.close();
      showOn = false;
    }
    save();
    World.clearMarks();
    Sound.music(null);
    await UI.iris(() => {
      if (!on()) return;
      clearDock();
      scr('end');
      party = buildParty(w);
      World.stage(party.set);
    });
    if (!on()) return;
    const { hero, fans } = party;
    play('win');
    say(`${nameOf(w)} is a Karorpati! One million dollars!`);
    World.confetti(150);
    hero.cheer(3);
    fans.forEach((a, k) => wait(0.5 + k * 0.4).then(() => a.wave()));
    let t = 3.4;
    const off = World.every(dt => {
      if ((t -= dt) < 0) {
        t = 3.6;
        World.confetti(46);
        [hero, ...fans][Math.floor(Math.random() * (fans.length + 1))].cheer(2);
      }
    });
    partyOff = off;
    await wait(2.6);
    if (!on()) return;
    const shops = G.players.map((_, i) => Object.values(G.shops).filter(o => o === i).length),
      used = new Set([w]),
      medal = { [w]: 'The Karorpati' },
      best = f => {
        let b = -1,
          m = 0;
        G.players.forEach((q, i) => {
          if (!used.has(i) && f(q, i) > m) {
            m = f(q, i);
            b = i;
          }
        });
        return b;
      };
    for (const [name, f] of [
      ['Best shopkeeper', (q, i) => shops[i]],
      ['Quiz champion', q => q.right],
      ['Star worker', q => q.stars]
    ]) {
      const b = best(f);
      if (b >= 0) {
        medal[b] = name;
        used.add(b);
      }
    }
    const order = G.players.map((_, i) => i).sort((a, b) => (b === w) - (a === w) || G.players[b].money - G.players[a].money),
      boss = !net || Net.room()?.host;
    $('dock').append(
      el(
        `<section class="sheet"><h2>${esc(nameOf(w))} is a Karorpati!</h2><div class="podium">${order.map(i => `<div><img src="${World.face(G.players[i].kind)}" alt=""><span>${esc(nameOf(i))}<small>${medal[i] || 'Town explorer'}</small></span><b>${cash(G.players[i].money)}</b></div>`).join('')}</div><div class="row">${boss ? '<button class="btn big" id="again">Play again</button>' : '<button class="btn" id="again">Leave the room</button>'}</div></section>`
      )
    );
    UI.padding();
    $('again').onclick = () => {
      play('tap');
      if (net && boss) Net.again().catch(() => title());
      else title();
    };
  }
  let partyOff = null;
  const endParty = () => {
    partyOff?.();
    partyOff = null;
    if (party) {
      World.stage(null);
      party.set.free();
      party = null;
    }
  };

  /* ---------- menu ---------- */
  function menu() {
    if ($('veil')) return;
    play('tap');
    const s = Sound.get(),
      slow = World.pace === 1,
      g = document.body.dataset.s === 'game' || document.body.dataset.s === 'mini',
      opt = (id, p, t, on) =>
        `<button class="opt" id="o-${id}" role="switch" aria-checked="${on}"><img src="${pic(p)}" alt=""><span>${t}</span><i></i></button>`;
    const v = el(
      `<div id="veil"><section class="sheet" role="dialog" aria-label="Menu"><h2>Menu</h2><div class="opts">${opt('voice', 'voice', 'Read to me', s.voice)}${opt('fx', 'speaker', 'Sounds', s.fx)}${opt('music', 'note', 'Music', s.music)}</div><div class="tiles" style="grid-template-columns:1fr 1fr;margin:16px 0 4px" role="group" aria-label="Speed"><button class="tile" id="o-slow" style="--c:var(--green)" aria-pressed="${slow}"><img src="${pic('turtle')}" alt="">Slow</button><button class="tile" id="o-quick" style="--c:var(--green)" aria-pressed="${!slow}"><img src="${pic('hare')}" alt="">Quick</button></div><div class="row"><button class="btn" id="o-back">${g ? 'Keep playing' : 'Done'}</button>${g ? '<button class="btn white" id="o-home">Stop for today</button>' : ''}</div><button class="link" id="o-grown">For grown-ups</button></section></div>`
    );
    document.body.append(v);
    ['voice', 'fx', 'music'].forEach(
      k =>
        ($('o-' + k).onclick = e => {
          const n = !Sound.get()[k];
          Sound.set({ ...Sound.get(), [k]: n });
          e.currentTarget.setAttribute('aria-checked', n);
          play('tap');
          if (k === 'voice') n ? say('I will read to you') : Sound.hush();
        })
    );
    const pace = q => {
      World.pace = q ? 0.6 : 1;
      store.set('quick', q ? 1 : null);
      $('o-slow').setAttribute('aria-pressed', !q);
      $('o-quick').setAttribute('aria-pressed', !!q);
      play('tap');
    };
    $('o-slow').onclick = () => pace(0);
    $('o-quick').onclick = () => pace(1);
    $('o-back').onclick = () => {
      play('tap');
      v.remove();
      front();
    };
    v.onclick = e => {
      if (e.target !== v) return;
      v.remove();
      front();
    };
    $('o-grown').onclick = () => {
      play('tap');
      gate(grown);
    };
    if (g)
      $('o-home').onclick = () => {
        play('tap');
        v.remove();
        save();
        title();
      };
    $('o-back').focus({ preventScroll: true });
  }
  $('menu').onclick = () => {
    Sound.unlock();
    menu();
  };
  addEventListener('keydown', e => {
    const v = $('veil');
    if (e.key === 'Escape') {
      v ? v.remove() : menu();
      if (v) front();
    } else if (e.key === 'Tab' && v) {
      // the keyboard stays on the sheet
      const all = [...v.querySelectorAll('a, button:not(:disabled)')],
        i = all.indexOf(document.activeElement),
        d = e.shiftKey ? -1 : 1;
      e.preventDefault();
      all[i < 0 ? (d < 0 ? all.length - 1 : 0) : (i + d + all.length) % all.length].focus();
    }
  });

  /* ---------- for grown-ups: behind a sum, so that children do not come here by accident ---------- */
  const digits =
      '<p class="code" aria-live="polite"></p><div class="keys">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button class="btn white" data-n="${n}">${n}</button>`).join('') +
      '</div>',
    enterKeys = '<div class="row"><button class="btn white" data-erase>Erase</button><button class="btn" data-done>Go</button></div>';
  function keypad(s, places, done) {
    // big keys for a number: the number of a room, or the answer that only grown-ups know
    let c = '';
    const code = s.querySelector('.code'),
      ready = s.querySelector('[data-done]');
    const draw = () => {
        code.innerHTML = Array.from({ length: places }, (_, i) => `<i>${c[i] || ''}</i>`).join('');
        ready.disabled = c.length < places;
      },
      put = n => {
        if (c.length === places) return;
        c += n;
        play('hop', c.length);
        draw();
      },
      erase = () => {
        c = c.slice(0, -1);
        play('tap');
        draw();
      },
      go = () => {
        play('tap');
        done(c);
      };
    draw();
    s.querySelectorAll('[data-n]').forEach(b => (b.onclick = () => put(b.dataset.n)));
    s.querySelector('[data-erase]').onclick = erase;
    ready.onclick = go;
    const key = e => {
      if (!s.isConnected) return removeEventListener('keydown', key);
      if (/^\d$/.test(e.key)) put(e.key);
      else if (e.key === 'Backspace') erase();
      else if (e.key === 'Enter' && c.length === places) {
        e.preventDefault();
        go();
      }
    };
    addEventListener('keydown', key);
  }
  function cover(label, html) {
    // a sheet on top of the game
    $('veil')?.remove();
    const v = el(`<div id="veil"><section class="sheet" role="dialog" aria-label="${label}">${html}</section></div>`);
    v.onclick = e => {
      if (e.target === v) v.remove();
    };
    document.body.append(v);
    v.querySelectorAll('[data-close]').forEach(
      b =>
        (b.onclick = () => {
          play('tap');
          v.remove();
          front();
        })
    );
    return v;
  }
  function gate(then) {
    const a = 12 + Math.floor(Math.random() * 8),
      b = 3 + Math.floor(Math.random() * 7),
      right = String(a * b);
    const v = cover(
      'Ask a grown-up',
      `<button class="back" data-close aria-label="Back">‹</button><h2>Ask a grown-up</h2><p class="sum">${a} × ${b} =</p>${digits}${enterKeys}`
    );
    say('Ask a grown-up');
    keypad(v, right.length, c => (c === right ? then() : gate(then)));
  }
  const SAFE =
    'Children in different places can play together with a room number. There is no chat, and nobody sees a name. Please give the number only to people you know.';
  function allow() {
    // the first time somebody wants to play online
    cover(
      'Playing online',
      `<h2>Playing online</h2><p class="fine">${SAFE}</p><p class="fine">You can switch it off again in the menu, under “For grown-ups”.</p><div class="row"><button class="btn" id="g-yes">Switch on</button><button class="btn white" data-close>Not now</button></div>`
    );
    $('g-yes').onclick = () => {
      play('tap');
      store.set('online', 1);
      $('veil').remove();
      online();
    };
  }
  function grown() {
    const v = cover(
      'For grown-ups',
      `<h2>For grown-ups</h2><div class="opts"><button class="opt" id="g-online" role="switch" aria-checked="${!!store.get('online')}"><img src="${pic('globe')}" alt=""><span>Playing online</span><i></i></button></div><p class="fine">${SAFE}</p><nav class="links"><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms of use</a><a href="support.html">Help and contact</a><a href="credits.html">Credits and licenses</a></nav><div class="row"><button class="btn" data-close>Done</button></div><button class="link" id="g-erase">Erase what is saved here</button>`
    );
    $('g-online').onclick = e => {
      const on = !store.get('online');
      store.set('online', on ? 1 : null);
      e.currentTarget.setAttribute('aria-checked', on);
      play('tap');
      if (!on && net) {
        v.remove();
        title();
      }
    };
    $('g-erase').onclick = async e => {
      play('tap');
      const b = e.currentTarget;
      if (!b.dataset.sure) {
        b.dataset.sure = 1;
        b.textContent = 'Really erase? Tap again';
        return;
      }
      offline();
      for (const s of [localStorage, sessionStorage])
        Object.keys(s)
          .filter(k => k.startsWith('karo2.'))
          .forEach(k => s.removeItem(k));
      location.reload();
    };
  }

  /* ---------- online: a room with a four-digit number ---------- */
  const offline = () => {
    if (net) {
      net = false;
      Net.leave();
    }
    unhear?.();
    unhear = null;
    banner('');
    helpButton(false);
  };
  function banner(text) {
    let b = $('news');
    if (!text) return b?.remove();
    if (!b) document.body.append((b = el('<p id="news" role="status"></p>')));
    b.textContent = text;
  }
  function helpButton(show) {
    const b = $('helper');
    if (!show) return b?.remove();
    if (b || busy || !G) return;
    const i = G.turn,
      h = el(`<div id="helper"><button class="btn yellow">Play for ${esc(nameOf(i))}</button></div>`);
    h.firstChild.onclick = () => {
      play('tap');
      h.remove();
      act(E.bot(G));
    };
    document.body.append(h);
  } // when a friend is gone for long
  const sorry = async (e, back) => {
    clearDock();
    await UI.card({ pic: pic('globe'), title: 'Online', text: e.message || String(e), buttons: [{ label: 'OK' }] });
    back();
  };
  async function online() {
    const my = ++token;
    scr('setup');
    World.sign(false);
    gather();
    sheet('<h2>Play online</h2><p>One moment</p>', title);
    const ok = await Net.ready();
    if (my !== token) return;
    if (!ok) return sorry(Net.why(), title);
    const last = Net.last();
    sheet(
      `<h2>Play online</h2><div class="tiles two"><button class="tile" id="make"><img src="${pic('friends')}" alt="">Make a room</button><button class="tile" id="enter"><img src="${pic('post')}" alt="">I have a number</button></div>${last ? `<div class="row"><button class="btn yellow" id="last">Back to room ${last}</button></div>` : ''}`,
      title
    );
    $('make').onclick = async () => {
      play('tap');
      const p = await choose('Who are you?', [], 0, online);
      try {
        sheet('<h2>Building your room</h2>');
        await Net.host(p);
        inRoom();
      } catch (e) {
        sorry(e, online);
      }
    };
    $('enter').onclick = () => {
      play('tap');
      number();
    };
    if (last)
      $('last').onclick = () => {
        play('tap');
        goTo(last);
      };
  }
  function number() {
    // the child types the number of the room
    keypad(sheet(`<h2>Room number</h2>${digits}${enterKeys}`, online), 4, goTo);
  }
  async function goTo(c) {
    const my = ++token;
    scr('setup');
    sheet(`<h2>Knock, knock, room ${esc(c)}</h2>`);
    try {
      const v = await Net.join(c);
      if (my !== token) return;
      if (v.seated) return inRoom();
      let taken = v.seats.map(s => s.kind);
      for (;;) {
        const p = await choose('Who are you?', taken, 0, () => {
          Net.leave();
          online();
        });
        try {
          await Net.sit(p);
          break;
        } catch (e) {
          if (e.code !== 'taken') throw e;
          taken = Net.room().seats.map(s => s.kind);
        }
      }
      inRoom();
    } catch (e) {
      sorry(e, online);
    }
  }
  function inRoom() {
    net = true;
    rev = 0;
    unhear?.();
    G = null;
    unhear = Net.on(onRoom);
  }
  function onRoom(v) {
    // something changed in the room
    if (!net) return;
    if (v.phase === 'closed') {
      net = false;
      offline();
      leaveTown();
      clearCrowd();
      scr('setup');
      gather();
      return sorry('This room is closed now. You can make a new one.', title);
    }
    banner(v.trouble);
    if (v.phase === 'lobby') {
      if (G || !$('lobby')) {
        token++;
        leaveTown();
        lobby(v);
      } else lobby(v);
      rev = v.rev;
      return;
    }
    if (!v.state) return;
    if (!G) enter(v.state);
    else if (v.state !== G) {
      if (v.state.seq > G.seq && v.state.seq - G.seq < 6) {
        G = v.state;
        pump();
      } else if (v.state.seq !== G.seq || v.rev !== rev) enter(v.state);
    }
    rev = v.rev;
    helpButton(v.nudge && !here(G.turn));
  }
  function lobby(v) {
    scr('setup');
    gather(v.seats.map(s => s.kind));
    const total = v.seats.length + v.friends,
      key = JSON.stringify([v.code, v.host, v.seats, v.friends]);
    if ($('lobby')?.dataset.key === key) return;
    const free = v.maxSeats - v.seats.length;
    const s = sheet(
      `<div id="lobby"><h2>Room number</h2><p class="code">${[...v.code].map(d => `<i>${esc(d)}</i>`).join('')}</p><div class="tiles seats">${v.seats.map(s => `<div class="tile" style="--c:${css(A[s.kind].c)}${s.away ? ';opacity:.5' : ''}"><img src="${World.face(s.kind)}" alt="">${s.me ? 'You' : esc(A[s.kind].name)}</div>`).join('')}${Array.from({ length: v.friends }, () => `<div class="tile"><img src="${pic('teddy')}" alt="">Friend</div>`).join('')}${Array.from({ length: Math.max(0, v.maxSeats - total) }, () => '<div class="tile empty"><b>?</b></div>').join('')}</div>${v.host ? `<div class="count"><span>Computer friends</span><button class="btn white" id="less" aria-label="One less" ${v.friends ? '' : 'disabled'}>−</button><b>${v.friends}</b><button class="btn white" id="more" aria-label="One more" ${v.friends < free ? '' : 'disabled'}>+</button></div><div class="row"><button class="btn big" id="begin" ${total < 2 ? 'disabled' : ''}>Start</button></div>` : `<p class="wait">Waiting for ${esc(A[v.seats.find(s => s.id)?.kind]?.name || 'the others')} to start</p>`}<p class="grown">Tell your friends this number. Give it only to people you know.</p></div>`,
      title
    );
    $('lobby').dataset.key = key;
    if (!v.host) return;
    const bad = e => banner(e.message);
    $('less').onclick = () => {
      play('tap');
      Net.friends(v.friends - 1).catch(bad);
    };
    $('more').onclick = () => {
      play('tap');
      Net.friends(v.friends + 1).catch(bad);
    };
    $('begin').onclick = () => {
      play('tap');
      $('begin').disabled = true;
      const rest = KINDS.filter(k => !v.seats.some(s => s.kind === k)),
        list = shuffle([
          ...v.seats.map(s => ({ kind: s.kind, lvl: s.lvl, bot: 0, id: s.id })),
          ...rest.slice(0, v.friends).map((kind, i) => ({ kind, bot: 1, lvl: 0, id: 'bot' + i }))
        ]);
      Net.start(E.create(list)).catch(e => {
        bad(e);
        if ($('begin')) $('begin').disabled = false;
      });
    };
  }

  /* ---------- start ---------- */
  const cv = $('c');
  cv.addEventListener('pointerdown', e => {
    if (clicks) return clicks(e.clientX, e.clientY);
    const all = [...crowd, ...actors];
    if (!['title', 'setup', 'game', 'end'].includes(document.body.dataset.s)) return;
    let b = null,
      d = 60;
    all.forEach(a => {
      const s = World.toScreen(Toys.V3(a.g.position.x, a.g.position.y + 0.8, a.g.position.z)),
        q = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (q < d) {
        d = q;
        b = a;
      }
    });
    if (b && b.mood === 'idle' && !busy) {
      Sound.unlock();
      play('boing');
      b.cheer(1);
    }
  }); // tap an animal and it jumps
  addEventListener('resize', () => {
    if (document.body.dataset.s === 'title' || document.body.dataset.s === 'setup') {
      if (crowd.length) gather();
    }
    UI.padding();
  });
  ['click', 'pointerup', 'keydown'].forEach(e => addEventListener(e, () => Sound.unlock(), true));
  // Little fingers stay on a button for long or slip a little, and thumbs rest on the screen meanwhile.
  // Phones then send no click, so it is made here
  const fingers = new Map(), // each finger on the screen, and the button below it
    soon = new Map(), // fingers that have left their button just now
    made = new Set(), // those whose click was made here
    feel = (type, fn) => addEventListener(type, fn, true);
  let last = 0; // the finger that left the screen last
  feel('pointerdown', e => {
    made.delete(e.pointerId);
    if (e.pointerType !== 'mouse') fingers.set(e.pointerId, e.target.closest?.('button'));
  });
  feel('pointercancel', e => fingers.delete((last = e.pointerId))); // for example because it scrolls
  feel('pointerup', e => {
    const id = (last = e.pointerId),
      b = fingers.get(id);
    fingers.delete(id);
    if (!b || [...fingers.values()].includes(b)) return; // another finger is still on this button
    const r = b.getBoundingClientRect(),
      x = Math.max(r.left + 2, Math.min(r.right - 2, e.clientX)),
      y = Math.max(r.top + 2, Math.min(r.bottom - 2, e.clientY));
    if (Math.hypot(x - e.clientX, y - e.clientY) > 14 || document.elementFromPoint(x, y)?.closest('button') !== b) return;
    const timer = setTimeout(() => {
      soon.delete(id);
      made.add(id);
      setTimeout(() => made.delete(id), 5000);
      if (b.isConnected) b.click();
    }, 100);
    soon.set(id, timer);
  });
  feel('click', e => {
    if (!e.isTrusted || !e.detail) return; // made here, or with a keyboard
    const id = soon.has(e.pointerId) || made.has(e.pointerId) ? e.pointerId : last; // not every browser says whose click it is
    clearTimeout(soon.get(id));
    soon.delete(id);
    if (!made.has(id)) return;
    e.stopImmediatePropagation(); // a slow phone sends its click after all, but too late
    e.preventDefault();
  });
  feel('contextmenu', e => e.pointerType === 'touch' && e.preventDefault());
  async function boot() {
    const bar = document.querySelector('#bar i'),
      show = k => {
        bar.style.width = 70 + k * 30 + '%';
        return new Promise(r => setTimeout(r, 0));
      };
    await show(0.05);
    try {
      World.init(cv);
    } catch (e) {
      $('msg').textContent = 'This device cannot show 3D pictures, so the toy town will not open here. Another browser or tablet may work.';
      console.error(e);
      return;
    }
    World.pace = store.get('quick') ? 0.6 : 1;
    const jobs = [
      ...KINDS.flatMap(k => [() => World.face(k), () => pic(k)]),
      ...['coin', 'heart', 'star', 'dice', 'snack', 'gift', 'owl', 'hand'].map(k => () => pic(k)),
      ...new Set(E.STOPS)
    ].map(j => (typeof j === 'string' ? () => pic(j) : j));
    for (let i = 0; i < jobs.length; i++) {
      jobs[i]();
      if (i % 4 === 0) await show(0.1 + (0.7 * i) / jobs.length);
    }
    await show(0.85);
    World.run();
    title();
    await (document.fonts?.ready ?? 0);
    $('load').style.opacity = 0;
    setTimeout(() => $('load')?.remove(), 550);
  }

  /* ---------- inside the Android and iPhone apps ---------- */
  const phone = window.Capacitor?.Plugins?.App;
  phone?.addListener('backButton', () => {
    const v = $('veil'),
      back = document.querySelector('#dock .back');
    if (v) v.remove();
    else if (back) back.click();
    else if (['game', 'mini', 'end'].includes(document.body.dataset.s)) menu();
    else phone.minimizeApp();
  });

  boot();
}
