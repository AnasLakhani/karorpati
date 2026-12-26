// check.js: whatever comes out of an online room may have been written by anyone. So it is rebuilt here, field by field, before the
// game sees it: numbers stay inside their limits, words come from known lists, and only questions that this copy knows are shown.
const Check = (() => {
  const KINDS = ['tiger', 'elephant', 'parrot', 'rabbit', 'panda', 'cat'],
    MAX = 4;
  const E = Engine,
    N = E.N,
    RICH = 9999999,
    GIFT = E.GIFTS.map(g => g.id),
    PHASES = ['roll', 'pick', 'job', 'shop', 'quiz', 'gift', 'done', 'nap', 'over'];
  const int = (x, a, b, other = a) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(a, Math.min(b, Math.trunc(x))) : other),
    whole = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
  const text = (x, n) => (typeof x === 'string' ? x.replace(/[<>"`\\\u0000-\u001f\u007f\u2028\u2029]/g, '').slice(0, n) : ''),
    word = x => (typeof x === 'string' && /^[a-z][a-z0-9]{0,11}$/i.test(x) ? x : ''),
    isId = x => (typeof x === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(x) ? x : '');
  const list = x => (Array.isArray(x) ? Array.from(x) : []),
    obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
  // new numbers and yes/no fields of the rules pass through by themselves; new texts, lists, events (FX) and notes (NOTES) must be added here by name
  const extra = (from, to) => {
    const more = Object.keys(from).filter(
      k => !(k in to) && /^[a-z]\w{0,15}$/i.test(k) && (typeof from[k] === 'boolean' || Number.isFinite(from[k]))
    );
    for (const k of more.slice(0, 9)) to[k] = from[k];
    return to;
  };

  const who = f => ({ p: f.p }),
    FX = {
      // events for the screen to play back; p is a player, to and at are stops
      dice: f => ({ d: [0, 1].map(i => int(list(f.d)[i], 1, 6)) }),
      step: f => ({ p: f.p, to: f.to, k: int(f.k, 1, 6), n: int(f.n, 1, 6) }),
      coin: f => ({
        p: f.p,
        n: int(f.n, -20, 20, 0),
        money: int(f.money, 0, RICH),
        why: word(f.why),
        ...(f.at == null ? {} : { at: f.at })
      }),
      heart: f => ({ p: f.p, n: int(f.n, -5, 5, 0), hearts: int(f.hearts, 0, E.HEARTS) }),
      home: f => ({ p: f.p, home: int(f.home, 1, 4) }),
      flag: f => ({ p: f.p, at: f.at }),
      open: f => ({ p: f.p, at: f.at, id: f.id }), // only a gift can be opened
      fly: f => ({ p: f.p, to: f.to, id: f.id }),
      answer: f => ({ k: int(f.k, 0, 3), ok: f.ok === true }),
      hint: f => ({
        gone: list(f.gone)
          .slice(0, 3)
          .map(k => int(k, 0, 3))
      }),
      turn: who,
      sleep: who,
      wake: who,
      win: who,
      leave: () => ({}),
      ask: () => ({})
    };
  function event(f, n) {
    // one event, or null when anything in it makes no sense
    if (!obj(f) || typeof f.t !== 'string' || !Object.hasOwn(FX, f.t)) return null;
    const o = { t: f.t, ...FX[f.t](f) };
    return ('p' in o && !whole(o.p, n)) ||
      ('to' in o && !whole(o.to, N)) ||
      ('at' in o && !whole(o.at, N)) ||
      (o.t === 'open' && E.KIND(E.STOPS[o.at]) !== 'gift') ||
      ('id' in o && !GIFT.includes(o.id))
      ? null
      : o;
  }
  const NOTES = {
    home: [],
    food: [],
    own: [],
    visit: ['p'],
    job: ['stars'],
    buy: [],
    help: [],
    quiz3: ['n'],
    wrong: [],
    stop: ['n'],
    gift: ['id']
  }; // what a finished move says, with the fields it cannot do without
  function note(o, n) {
    if (!obj(o) || typeof o.k !== 'string' || !Object.hasOwn(NOTES, o.k)) return null;
    const s = { k: o.k };
    if (whole(o.p, n)) s.p = o.p;
    if (o.stars !== undefined) s.stars = int(o.stars, 1, 3);
    if (o.n !== undefined) s.n = int(o.n, -20, 20, 0);
    if (GIFT.includes(o.id)) s.id = o.id;
    return NOTES[o.k].every(f => f in s) ? s : null;
  }
  // Nobody may put words or pictures of their own on a child's screen, so a question must be one that this copy of the game asks itself.
  // What that can be is learned from the question maker, so that new questions work without a change here: all pictures, and the words of
  // the questions that are made up with numbers, together with the largest numbers in them
  const PIC = new Set(Quiz.PICS.flatMap(q => [...q.y, ...q.n])),
    MADE = new Map(),
    TODO = Quiz.GEN.flatMap((L, level) => L.map(g => [g, level ? 4 : 16])), // the easy ones also change their words, the others only their numbers
    NUMBER = /0|[1-9]\d*(,\d{3})*/g;
  const words = t => t.replace(NUMBER, '#'),
    amount = v => (/^\$?(0|[1-9]\d*(,\d{3})*)$/.test(v) ? +v.replace(/\D/g, '') : NaN),
    pictures = q => [...(q.pics ? q.a : []), ...(q.row || []), ...(q.show ? [q.show[0]] : [])],
    sizes = q => [...(q.t.match(NUMBER) || []), q.pics ? '0' : q.a[q.k || 0]].map(amount); // the numbers in the question, and the right answer
  function learn() {
    const [g, n] = TODO.pop();
    for (let i = 0; i < n * n; i++) {
      let k = 0; // the first two choices go in even steps from the smallest to the largest, the others are mixed
      const q = g(() => (++k > 2 ? ((i + k) * 0.618) % 1 : ((k > 1 ? Math.floor(i / n) : i % n) / (n - 1)) * 0.9999)),
        w = words(q.t),
        top = MADE.get(w) || [];
      pictures(q).forEach(p => PIC.add(p));
      MADE.set(
        w,
        sizes(q).map((v, j) => Math.max(v, top[j] || 0))
      );
    }
  }
  /** Learns in small steps before the child enters a room, because all at once would stop a slow phone for a moment. */
  function prepare() {
    if (!TODO.length) return;
    learn();
    setTimeout(prepare, 50);
  }
  function ours(q) {
    while (TODO.length) learn();
    const right = q.a[q.k],
      wrong = q.a.filter(v => v !== right),
      top = MADE.get(words(q.t));
    if (new Set(q.a).size < q.a.length || !pictures(q).every(p => PIC.has(p))) return false;
    if (q.pics && Quiz.PICS.some(x => x.t === q.t && x.y.includes(right) && wrong.every(v => x.n.includes(v)))) return true;
    if ([...Quiz.MID, ...Quiz.HARD].some(x => x.t === q.t && x.a[0] === right && wrong.every(v => x.a.includes(v)))) return true;
    if (!top || !sizes(q).every((v, j) => v <= top[j])) return false;
    return !!q.pics || wrong.every(v => Math.abs(amount(v) - amount(right)) < 30); // so nobody can send a telephone number either
  }
  /** A newer copy may ask what this one does not know. Then a known question takes its place, with the right answer at the same letter. */
  function instead({ id, a, k }) {
    const four = a.length > 3,
      L = four ? Quiz.MID : Quiz.PICS,
      x = L[Array.from(id).reduce((n, c) => n + c.codePointAt(0), 0) % L.length],
      wrong = (four ? x.a.slice(1) : x.n).slice(0, a.length - 1);
    return { id, t: x.t, a: [...wrong.slice(0, k), four ? x.a[0] : x.y[0], ...wrong.slice(k)], k, ...(four ? {} : { pics: 1 }) };
  }
  function question(q) {
    if (!obj(q)) return null;
    const a = list(q.a)
        .slice(0, 4)
        .map(v => text(v, 60)),
      o = { id: text(q.id, 160), t: text(q.t, 200), a, k: int(q.k, 0, a.length - 1, -1) };
    if (a.length < 2 || o.k < 0) return null;
    if (q.pics) o.pics = 1;
    if (q.show) {
      const [p, x, y] = list(q.show);
      o.show = [p, int(x, 1, 12)];
      if (y !== undefined) o.show.push(int(y, 0, 12));
    }
    const row = list(q.row).slice(0, 8);
    if (row.length) o.row = row;
    return ours(o) ? o : instead(o);
  }
  function quiz(z) {
    if (!obj(z)) return null;
    const q = question(z.q),
      last = q && q.a.length - 1;
    if (!q) return null;
    const o = { n: int(z.n, 0, 3), won: int(z.won, 0, 99), hint: z.hint ? 1 : 0, st: z.st === 'right' ? 'right' : 'ask', q };
    if (z.gone !== undefined)
      o.gone = Array.isArray(z.gone)
        ? [...new Set(z.gone.slice(0, 9).map(k => int(k, 0, last)))].filter(k => k !== q.k).slice(0, last)
        : null;
    if (z.pick !== undefined) o.pick = int(z.pick, 0, last);
    if (z.ok !== undefined) o.ok = z.ok === true;
    return o;
  }
  function player(p) {
    const home = int(p.home, 0, 4),
      money = int(p.money, 0, RICH);
    return extra(p, {
      kind: p.kind,
      bot: p.bot ? 1 : 0,
      lvl: int(p.lvl, 0, 2),
      id: isId(p.id),
      pos: int(p.pos, 0, N - 1),
      money: home < 4 ? Math.min(money, E.UNIT[home] * E.FULL - 1) : money,
      home,
      hearts: int(p.hearts, 0, E.HEARTS),
      stars: int(p.stars, 0, 999),
      right: int(p.right, 0, 999)
    });
  }
  function clean(d) {
    // a legal engine state, or null
    try {
      if (!obj(d) || !PHASES.includes(d.phase)) return null;
      const P = list(d.players),
        n = P.length;
      if (!n || n > MAX || P.some((p, i) => !KINDS.includes(p.kind) || P.findIndex(q => q.kind === p.kind) !== i)) return null;
      const seq = int(d.seq, 0, 1e15),
        s = {
          v: 2,
          seq,
          round: int(d.round, 1, 999),
          turn: int(d.turn, 0, n - 1),
          phase: d.phase,
          dice: Array.isArray(d.dice) ? [0, 1].map(i => int(d.dice[i], 1, 6)) : null,
          ate: d.ate ? 1 : 0,
          quiz: quiz(d.quiz),
          note: note(d.note, n),
          shops: {},
          used: list(d.used)
            .slice(-40)
            .map(v => text(v, 160)),
          gifts: list(d.gifts)
            .filter(g => GIFT.includes(g))
            .slice(-7),
          win: int(d.win, -1, n - 1),
          log: [],
          first: int(d.first, 0, 1e9),
          players: P.map(player)
        };
      if (d.pick !== undefined) s.pick = d.pick ? 1 : 0;
      for (let i = 0; i < N; i++) {
        const w = obj(d.shops)?.[i];
        if (whole(w, n) && E.KIND(E.STOPS[i]) === 'shop') s.shops[i] = w;
      }
      for (const l of list(d.log).slice(-6))
        if (obj(l) && whole(l.q, seq + 1) && l.q > (s.log.at(-1)?.q ?? -1))
          s.log.push({
            q: l.q,
            fx: list(l.fx)
              .slice(0, 24) // a real move has 12 at most
              .map(f => event(f, n))
              .filter(Boolean)
          });
      extra(d, s);
      // no real game is that long; without its history there is room for the next moves again
      if (new TextEncoder().encode(JSON.stringify(s)).length > 6000) Object.assign(s, { log: [], used: [] });
      const here = E.KIND(E.STOPS[s.players[s.turn].pos]);
      return (s.phase === 'pick' && !s.dice) ||
        (s.phase === 'quiz' && (!s.quiz || s.quiz.n > 2)) ||
        (s.phase === 'done' && !s.note) ||
        (s.phase === 'over' && s.win < 0) ||
        (['job', 'shop', 'gift', 'quiz'].includes(s.phase) && here !== s.phase)
        ? null
        : s;
    } catch {
      return null;
    }
  }
  const seat = d =>
    obj(d) && isId(d.id) && KINDS.includes(d.kind)
      ? { id: d.id, kind: d.kind, lvl: int(d.lvl, 0, 2), at: int(d.at, 0, 1e15), seen: int(d.seen, 0, 1e15), gone: d.gone ? 1 : 0 }
      : null;
  return { KINDS, MAX, int, list, isId, seat, prepare, state: clean };
})();
