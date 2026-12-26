// engine.js: the rules. act(state, action) returns the next state; what happened on the way is listed in state.log for the screen to play back.
const Engine = (() => {
  const STOPS = [
      'gate',
      'quiz',
      'wheel',
      'balloon',
      'picnic',
      'gift',
      'mango',
      'lemonade',
      'quiz',
      'carwash',
      'icecream',
      'gift',
      'picnic',
      'quiz',
      'magic',
      'rocket',
      'gift',
      'post',
      'quiz',
      'picnic',
      'toys',
      'gift',
      'burger',
      'cake'
    ],
    N = STOPS.length;
  const KIND = s =>
    ({
      gate: 'home',
      gift: 'gift',
      quiz: 'quiz',
      picnic: 'food',
      lemonade: 'shop',
      icecream: 'shop',
      toys: 'shop',
      cake: 'shop',
      wheel: 'shop',
      rocket: 'shop'
    })[s] || 'job';
  const UNIT = [100, 1e3, 1e4, 1e5, 1e6],
    FULL = 10,
    HEARTS = 5,
    PRICE = 2; // one coin is worth UNIT[home] dollars; ten coins make the next home
  const JOB = [0, 3, 5, 7],
    QUIZ = [3, 6, 10],
    PASS_HOME = 3,
    OWN = 3,
    VISIT = 2;
  const GIFTS = [
    // n coins, all: everybody gets coins, h hearts, to: carried to a place
    { id: 'birthday', n: 3 },
    { id: 'pocket', n: 2 },
    { id: 'whale', n: 3 },
    { id: 'race', n: 4 },
    { id: 'grandma', n: 3 },
    { id: 'treasure', n: 5 },
    { id: 'garden', n: 2 },
    { id: 'party', all: 1 },
    { id: 'lunch', h: 5 },
    { id: 'balloon', to: 'quiz' },
    { id: 'boat', to: 'gate' },
    { id: 'ride', to: 'rocket' },
    { id: 'rolled', n: -1, bad: 1 },
    { id: 'dropped', n: -1, bad: 1 },
    { id: 'rain', h: -1, bad: 1 },
    { id: 'tyre', n: -2, bad: 1 }
  ];
  const unit = p => UNIT[p.home],
    coins = p => Math.floor(p.money / unit(p));

  function create(list, rnd = Math.random) {
    // list: [{ kind, bot, lvl, id }]
    return {
      v: 2,
      seq: 0,
      round: 1,
      turn: 0,
      phase: 'roll',
      dice: null,
      ate: 0,
      quiz: null,
      note: null,
      shops: {},
      used: [],
      gifts: [],
      win: -1,
      log: [],
      first: Math.floor(rnd() * 1e6),
      players: list.map(p => ({
        kind: p.kind,
        bot: p.bot ? 1 : 0,
        lvl: p.lvl || 0,
        id: p.id || '',
        pos: 0,
        money: 0,
        home: 0,
        hearts: HEARTS,
        stars: 0,
        right: 0
      }))
    };
  }

  function act(old, a, rnd = Math.random) {
    if (!old || old.phase === 'over') return null;
    const s = JSON.parse(JSON.stringify(old)),
      i = s.turn,
      p = s.players[i],
      fx = [];
    const gain = (j, n, why, at) => {
      if (s.win >= 0 || !n) return;
      const q = s.players[j];
      if (n < 0) n = -Math.min(-n, coins(q));
      if (!n) return;
      q.money += n * unit(q);
      fx.push({ t: 'coin', p: j, n, money: q.money, why, at });
      if (q.money >= unit(q) * FULL) {
        q.home++;
        fx.push({ t: 'home', p: j, home: q.home });
        if (q.home === 4) s.win = j;
      }
    };
    const heart = n => {
      const h = Math.max(0, Math.min(HEARTS, p.hearts + n));
      if (h !== p.hearts) {
        fx.push({ t: 'heart', p: i, n: h - p.hearts, hearts: h });
        p.hearts = h;
      }
    };
    const ask = () => {
      const q = Quiz.draw(p.lvl, s.used, rnd);
      s.used = [...s.used, q.id].slice(-40);
      return q;
    };
    const done = note => {
      s.phase = 'done';
      s.note = note;
    };
    const land = () => {
      const at = p.pos,
        k = KIND(STOPS[at]),
        own = s.shops[at];
      if (k === 'home') {
        heart(HEARTS);
        done({ k: 'home' });
      } else if (k === 'food') {
        heart(HEARTS);
        done({ k: 'food' });
      } else if (k === 'shop' && own === i) {
        gain(i, OWN, 'own', at);
        done({ k: 'own' });
      } else if (k === 'shop' && own != null) {
        gain(own, VISIT, 'visit', at);
        heart(1);
        done({ k: 'visit', p: own });
      } else {
        s.phase = k;
        if (k === 'quiz') s.quiz = { n: 0, won: 0, hint: 1, st: 'ask', q: ask() };
      }
    };
    const pass = () => {
      s.turn = (i + 1) % s.players.length;
      if (!s.turn) s.round++;
      s.dice = s.note = s.quiz = null;
      s.ate = 0;
      const q = s.players[s.turn];
      fx.push({ t: 'turn', p: s.turn });
      if (q.hearts <= 0) {
        q.hearts = 3;
        s.phase = 'nap';
        fx.push({ t: 'sleep', p: s.turn });
      } else s.phase = 'roll';
    };
    switch (s.phase + ' ' + a.t) {
      case 'roll snack':
        if (s.ate || coins(p) < 1 || p.hearts >= HEARTS) return null;
        s.ate = 1;
        gain(i, -1, 'snack');
        heart(2);
        break;
      case 'roll roll': {
        const x = 1 + Math.floor(rnd() * 6),
          y = ((x + Math.floor(rnd() * 5)) % 6) + 1;
        s.dice = [x, y];
        fx.push({ t: 'dice', d: s.dice });
        s.phase = 'pick';
        break;
      }
      case 'pick go': {
        const n = s.dice[a.i];
        if (!n) return null;
        s.pick = a.i;
        for (let k = 1; k <= n; k++) {
          p.pos = (p.pos + 1) % N;
          fx.push({ t: 'step', p: i, to: p.pos, k, n });
          if (!p.pos) gain(i, PASS_HOME, 'home', 0);
          else if (k < n && s.shops[p.pos] != null) gain(s.shops[p.pos], 1, 'pass', p.pos);
        }
        land();
        break;
      }
      case 'job job': {
        const n = Math.max(1, Math.min(3, a.stars | 0));
        p.stars += n;
        gain(i, JOB[n], 'job', p.pos);
        done({ k: 'job', stars: n });
        break;
      }
      case 'shop buy':
        if (coins(p) < PRICE) return null;
        gain(i, -PRICE, 'buy', p.pos);
        s.shops[p.pos] = i;
        fx.push({ t: 'flag', p: i, at: p.pos });
        done({ k: 'buy' });
        break;
      case 'shop help':
        gain(i, 1, 'help', p.pos);
        done({ k: 'help' });
        break;
      case 'quiz hint': {
        const z = s.quiz;
        if (!z.hint || z.st !== 'ask') return null;
        z.hint = 0;
        z.gone = Quiz.mix(
          z.q.a.map((_, k) => k).filter(k => k !== z.q.k),
          rnd
        ).slice(0, z.q.a.length > 3 ? 2 : 1);
        fx.push({ t: 'hint', gone: z.gone });
        break;
      }
      case 'quiz ans': {
        const z = s.quiz;
        if (z.st !== 'ask' || !(a.k in z.q.a)) return null;
        const ok = a.k === z.q.k;
        z.pick = a.k;
        z.ok = ok;
        fx.push({ t: 'answer', k: a.k, ok });
        if (ok) {
          p.right++;
          z.won = QUIZ[z.n];
          z.n++;
          if (z.n < 3) z.st = 'right';
          else {
            fx.push({ t: 'leave' });
            gain(i, z.won, 'quiz', p.pos);
            done({ k: 'quiz3', n: z.won });
          }
        } else {
          fx.push({ t: 'leave' });
          gain(i, 1, 'try', p.pos);
          done({ k: 'wrong' });
        }
        break;
      }
      case 'quiz more': {
        const z = s.quiz;
        if (z.st !== 'right') return null;
        z.q = ask();
        z.st = 'ask';
        z.gone = null;
        delete z.pick;
        delete z.ok;
        fx.push({ t: 'ask' });
        break;
      }
      case 'quiz stop': {
        const z = s.quiz;
        if (z.st !== 'right') return null;
        fx.push({ t: 'leave' });
        gain(i, z.won, 'quiz', p.pos);
        done({ k: 'stop', n: z.won });
        break;
      }
      case 'gift open': {
        // the player who is furthest behind never gets a bad surprise
        const last = s.players.every((q, j) => j === i || q.money >= p.money),
          L = GIFTS.filter(g => !s.gifts.includes(g.id) && !(g.bad && (last || !coins(p))) && !(g.h === 5 && p.hearts === 5)),
          g = L[Math.floor(rnd() * L.length)] || GIFTS[1];
        s.gifts = [...s.gifts, g.id].slice(-7);
        fx.push({ t: 'open', p: i, at: p.pos, id: g.id });
        done({ k: 'gift', id: g.id });
        if (g.n) gain(i, g.n, 'gift', p.pos);
        if (g.all) s.players.forEach((_, j) => gain(j, g.all, 'party', p.pos));
        if (g.h) heart(g.h);
        if (g.to) {
          let to = p.pos;
          do to = (to + 1) % N;
          while (STOPS[to] !== g.to);
          p.pos = to;
          fx.push({ t: 'fly', p: i, to, id: g.id });
          if (!to) gain(i, PASS_HOME, 'home', 0);
          land();
        }
        break;
      }
      case 'done next':
        heart(-1);
        pass();
        break;
      case 'nap next':
        fx.push({ t: 'wake', p: i });
        pass();
        break;
      default:
        return null;
    }
    if (s.win >= 0) {
      s.phase = 'over';
      fx.push({ t: 'win', p: s.win });
    }
    s.seq++;
    s.log = [...s.log, { q: s.seq, fx }].slice(-5);
    return s;
  }

  // what a computer friend does next; child: play like a child who is getting the hang of it (used by sim.js)
  function bot(s, rnd = Math.random, child = false) {
    const i = s.turn,
      p = s.players[i],
      c = coins(p);
    switch (s.phase) {
      case 'roll':
        return { t: p.hearts <= 1 && c && !s.ate ? 'snack' : 'roll' };
      case 'pick': {
        const v = s.dice.map(n => {
          let w = rnd() * 1.2,
            q = p.pos;
          for (let k = 1; k <= n; k++) {
            q = (q + 1) % N;
            if (!q) w += PASS_HOME;
            else if (k < n && s.shops[q] === i) w++;
          }
          const k = KIND(STOPS[q]),
            o = s.shops[q];
          return (
            w +
            (k === 'job'
              ? 4
              : k === 'quiz'
                ? 3.4
                : k === 'gift'
                  ? 2.2
                  : k === 'home'
                    ? 1.5
                    : k === 'food'
                      ? (HEARTS - p.hearts) * 0.9
                      : o === i
                        ? 3
                        : o != null
                          ? 0.5
                          : c >= PRICE
                            ? 5 - s.round * 0.4
                            : 1)
          );
        });
        return { t: 'go', i: v[0] >= v[1] ? 0 : 1 };
      }
      case 'job': {
        const r = rnd();
        return { t: 'job', stars: child ? (r < 0.06 ? 1 : r < 0.35 ? 2 : 3) : r < 0.22 ? 1 : r < 0.72 ? 2 : 3 };
      }
      case 'shop':
        return { t: c >= PRICE && s.round < 9 ? 'buy' : 'help' };
      case 'quiz': {
        const z = s.quiz;
        if (z.st === 'right') return { t: rnd() < 0.6 ? 'more' : 'stop' };
        if (rnd() < (child ? [0.93, 0.87, 0.78] : [0.86, 0.72, 0.55])[z.n]) return { t: 'ans', k: z.q.k };
        const w = z.q.a.map((_, k) => k).filter(k => k !== z.q.k);
        return { t: 'ans', k: w[Math.floor(rnd() * w.length)] };
      }
      case 'gift':
        return { t: 'open' };
      default:
        return { t: 'next' };
    }
  }
  return { STOPS, KIND, N, UNIT, FULL, HEARTS, PRICE, JOB, QUIZ, PASS_HOME, OWN, VISIT, GIFTS, unit, coins, create, act, bot };
})();
