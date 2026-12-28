// net.js: playing together on several devices, in a room with a four-digit number.
//
// There are no accounts. Every device makes up an id, which the others can see, and a secret key for it. The room lives on the
// room server (folder /server). This file looks at it again and again, and tells it what happens here. The server decides who was
// first: a move that comes too late is dropped, and this device shows what the others did instead.
const Net = (() => {
  const { KINDS, MAX, int, isId } = Check,
    KEY = 'karo2.net';
  const times = {
    // milliseconds; the tests make them shorter
    call: 8000, // the longest that one question to the server may take
    fast: 1500, // how often to look at the room while somebody on another device is playing
    lobby: 2000, // ... while friends come together
    slow: 5000, // ... while this device plays, so that nobody else can do anything
    calm: 90000, // after this long without any news, looking three times less often is enough
    rest: 1800000, // after this long without any news and without a touch, a forgotten page stops asking until somebody touches it
    beat: 20000, // a sign of life from this device
    away: 45000, // a friend without a sign of life is shown pale, and somebody else may play for them
    empty: 120000, // after this long the computer plays for them
    stuck: 180000, // the friend is there, but does nothing
    again: 700 // before trying once more
  };
  const SAY = {
    off: 'Online play is not switched on here. You can still play together on one device.',
    offline: 'The room does not answer. Check the internet and try again.',
    waiting: 'The room is slow to answer. We keep trying.',
    quota: 'So many friends are playing that all rooms are full. Please try again later.',
    slow: 'That was a lot of tries. Please wait five minutes and try again.',
    digits: 'A room number has four digits. Check it and try again.',
    none: c => `There is no room ${c}. Check the number and try again.`,
    full: 'That room is full. Four can play together.',
    started: 'That game has already started. Ask your friend to make a new room.',
    closed: 'This room is closed now. You can make a new one.',
    broken: 'Something is wrong with this room. Please make a new one.',
    busy: 'Lots of friends are choosing right now. Please try again.',
    host: 'Only the friend who made the room can do that.',
    taken: k => `Somebody else already has the ${k}. Pick another animal.`
  };

  /* ---------- small helpers ---------- */
  const now = () => performance.now(),
    sleep = ms => new Promise(ok => setTimeout(ok, ms)),
    shaky = () => 0.7 + Math.random() * 0.6; // so that not all devices ask in the same moment
  const fault = (code, about) => {
    const say = SAY[code] || SAY.broken;
    return Object.assign(new Error(typeof say === 'function' ? say(about) : say), { code });
  };
  const passing = e => e.code === 'offline' || e.code === 'busy'; // worth another try
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  const box = where => ({
    get() {
      try {
        return JSON.parse(window[where].getItem(KEY)) || {};
      } catch {
        return {};
      }
    },
    set(o) {
      try {
        window[where].setItem(KEY, JSON.stringify(o));
      } catch {}
    }
  });

  /* ---------- who am I: one seat for each open page, kept through a reload ---------- */
  let me = '',
    key = '',
    seatIn = ''; // the number of the room for which this seat was made
  const device = box('localStorage'),
    tab = box('sessionStorage'),
    remember = left => [tab, device].forEach(b => b.set({ me, key, code: seatIn, left }));
  const claim = id =>
    new Promise(ok => {
      // two pages on one device are two players, so each of them holds its id
      try {
        navigator.locks
          .request('karo2.seat.' + id, { ifAvailable: true }, lock => {
            ok(!!lock);
            return lock ? new Promise(() => {}) : null;
          })
          .catch(() => ok(true));
      } catch {
        ok(true);
      }
    });
  const known = (async () => {
    const a = tab.get(),
      b = device.get();
    for (const kept of a.me && a.me === b.me ? [a] : [a, b])
      if (isId(kept.me) && kept.key)
        for (let i = 0; i < (kept === a ? 8 : 3); i++) {
          if (await claim(kept.me)) {
            ({ me, key } = kept);
            seatIn = kept.code || '';
            if (kept === b) tab.set(b);
            return me;
          }
          await sleep(140); // a page that is just closing may still hold it
        }
    me = random(10);
    key = random(26);
    await claim(me);
    tab.set({ me, key });
    return me;
  })();
  const last = () => {
    // the room this device was in before the page was closed
    const kept = [tab.get(), device.get()].find(k => k.me && (!me || k.me === me));
    return !kept?.left && /^\d{4}$/.test(kept?.code) ? kept.code : null;
  };
  async function seatFor(code) {
    // every room gets a new seat, so that nothing follows a device from one room to the next
    await known;
    if (seatIn && seatIn !== code) {
      me = random(10);
      key = random(26);
      await claim(me);
    }
    seatIn = code;
  }

  /* ---------- asking the room server ---------- */
  async function call(query, body) {
    const home = Site.rooms();
    if (!home) throw fault('off');
    const stop = new AbortController(),
      timer = setTimeout(() => stop.abort(), times.call);
    let status = 0,
      answer = null;
    try {
      const r = await fetch(home + query, {
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: stop.signal,
        ...(body && { method: 'POST', body: JSON.stringify(body), keepalive: body.do === 'leave' })
      });
      status = r.status;
      answer = await r.json();
    } catch {
      throw fault([404, 405, 501].includes(status) ? 'off' : 'offline'); // a copy of the game without a room server
    } finally {
      clearTimeout(timer);
    }
    if (answer?.error) throw fault(answer.error, answer.error === 'taken' ? body?.kind : body?.room);
    if (!answer || status !== 200) throw fault('offline');
    return answer;
  }
  async function retry(fn, tries = 3) {
    for (let i = 1; ; i++)
      try {
        return await fn();
      } catch (e) {
        if (i >= tries || !passing(e)) throw e;
        await sleep(times.again * i * shaky());
      }
  }
  let line = Promise.resolve(); // what this device changes goes out one after the other
  const inLine = fn => {
    const mine = line.then(fn);
    line = mine.catch(() => {});
    return mine;
  };
  let signed = -Infinity; // the last sign of life from this device that the server took note of
  const send = async (what, code, data) => {
    // The others count from when the server heard this device. An answer can take long, so this device has to count from when it asked:
    // otherwise two devices think for a while that it is up to them to move the computer friends
    const asked = now(),
      answer = await call('', { do: what, room: code, id: me, key, ...data });
    if (answer.ok !== false) signed = Math.max(signed, asked);
    return answer;
  };
  const tell = (what, data, still = () => true) => {
    // the answer is the room as it is afterwards
    const r = R;
    return inLine(async () => {
      if (R !== r || !still()) return null;
      const answer = await retry(() => send(what, r.code, data));
      if (R === r) take(answer);
      return answer;
    });
  };

  /* ---------- the room this device is in ---------- */
  let R = null,
    timer = 0,
    due = false,
    why = '';
  const hear = new Set();
  const quiet = s => R.clock - s.seen, // how long there was no sign of life, by the clock of the server
    away = s => s.id !== me && (!!s.gone || quiet(s) > times.away),
    seated = () => R.seats.filter(s => R.phase !== 'lobby' || !s.gone), // who left during a game keeps the place until the next lobby
    seatOf = p => R.seats.find(s => s.id === p.id);
  // who starts the game and moves the computer friends: the host, or the next one while the host is away.
  // A device that was cut off for a while does not count itself either: by then somebody else has taken over
  const lead = (strict = true) => {
    const L = seated().filter(s => (s.id === me && strict ? now() - signed < times.away : !away(s)));
    return (L.find(s => s.id === R.host) || L[0])?.id || '';
  };
  const waiting = () => {
    // does the friend whose turn it is need help?
    const s = R.state;
    if (!s || s.phase === 'over') return false;
    const p = s.players[s.turn],
      q = seatOf(p);
    return !p.bot && p.id !== me && !!q && !q.gone && (away(q) || now() - R.moved > times.stuck);
  };
  const trouble = () => (R.broken ? SAY.broken : R.missed > 1 ? SAY.waiting : R.stuck || R.note);
  function view() {
    const L = seated(),
      s = R.state;
    return {
      code: R.code,
      host: lead(false) === me,
      phase: R.phase,
      seats: L.map(s => ({ id: s.id, kind: s.kind, lvl: s.lvl, me: s.id === me, away: away(s), left: !!s.gone })),
      friends: Math.min(R.asked ?? R.friends, MAX - L.length),
      state: s,
      maxSeats: MAX,
      seated: R.seated,
      player: s ? s.players.findIndex(p => !p.bot && p.id === me) : -1,
      nudge: waiting(),
      trouble: trouble(),
      rev: R.rev
    };
  }
  const say = v =>
    hear.forEach(f => {
      try {
        f(v);
      } catch (e) {
        console.error(e);
      }
    });
  function emit(always) {
    // tells the game, once for everything that changes together, and only when something did
    if (!R) return;
    if (R.state && R.waits === R.state.seq && role(R.state) === 'drive')
      Object.assign(R, { state: { ...R.state }, waits: -1, rev: R.rev + 1 }); // the game was told to wait, and now it is up to this device after all: hand the state out anew
    const shown = JSON.stringify([view(), lead(), R.game], (k, x) => (k === 'state' ? x && x.seq : x));
    if (!always && shown === R.shown) return;
    R.shown = shown;
    R.news = now();
    if (due) return;
    due = true;
    Promise.resolve().then(() => {
      due = false;
      if (R) say(view());
    });
  }

  function enter(code, answer) {
    close();
    const t = now();
    R = {
      code,
      rid: answer.room.rid,
      tag: '', // which picture of the room we have; the server counts them
      n: 0,
      clock: 0, // the clock of the server when it last answered
      host: '',
      phase: 'lobby',
      friends: 0,
      asked: null, // the number of computer friends that is on its way to the server
      seats: [],
      seated: false,
      choice: null, // the animal this device wants
      game: 0,
      state: null,
      by: '',
      want: null, // our newest move, as long as the server has not answered
      sending: false,
      moved: t, // when the last move came
      news: t, // when anything new came
      missed: 0, // questions without an answer
      rev: 0, // counts how often a state came that the game here did not make itself
      waits: -1,
      broken: false,
      stuck: '', // why the server does not help just now
      note: '', // why this device lost its seat
      shown: '',
      wake: () => {}
    };
    take(answer);
    plan();
  }
  function close() {
    clearTimeout(timer);
    const r = R;
    R = null;
    r?.want?.done(false);
    r?.wake();
  }
  function shut() {
    const { code } = R;
    close();
    remember(true);
    say({
      code,
      host: false,
      phase: 'closed',
      seats: [],
      friends: 0,
      state: null,
      maxSeats: MAX,
      seated: false,
      player: -1,
      nudge: false,
      trouble: SAY.closed,
      rev: 0
    });
  }

  /** An answer about the room: all of it, or only the news that nothing has changed. */
  function take(a) {
    const r = R,
      d = a.room;
    r.missed = 0;
    r.stuck = '';
    r.clock = Math.max(r.clock, int(a.now, 0, 1e15));
    if (!a.tag || (d && d.rid !== r.rid)) return shut(); // the last one has closed it, or the number belongs to other children now
    const n = int(+String(a.tag).split('.')[1], 0, 1e9);
    if (d && n > r.n) {
      // answers can overtake each other; an older picture is no news
      Object.assign(r, { n, tag: a.tag, host: isId(d.host), friends: int(d.friends, 0, MAX - 1) });
      r.seats = Check.list(d.seats)
        .map(Check.seat)
        .filter(Boolean)
        .sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))
        .slice(0, 9);
      r.seated = r.seats.some(s => s.id === me && !s.gone);
      if (r.seated && !r.choice) r.choice = r.seats.find(s => s.id === me);
      follow(d);
    }
    emit();
  }
  function follow(d) {
    // the game part of a new picture
    const r = R,
      game = int(d.game, 0, 1e6);
    if (d.phase !== 'play') {
      if (game < r.game) return; // our own start is still on its way
      if (r.phase !== 'lobby') r.rev++;
      return void Object.assign(r, { phase: 'lobby', game, state: null, by: '', broken: false });
    }
    const seq = int(d.s?.seq, 0, 1e15, -1),
      ahead = game - r.game || (r.state ? seq - r.state.seq : 1);
    if (ahead < 0 && r.want) return; // so is our own move
    if (!ahead && d.by === r.by) return; // that is ours, or we have it already
    const s = Check.state(d.s);
    r.broken = !s;
    if (s) Object.assign(r, { phase: 'play', game, state: s, by: isId(d.by), moved: now(), rev: r.rev + 1 });
  }

  /* ---------- looking at the room again and again ---------- */
  let touched = 0, // when somebody last used this device
    resting = false;
  function plan(ms) {
    clearTimeout(timer);
    resting = !!R && now() - Math.max(R.news, touched) > times.rest;
    if (!R || document.hidden || resting) return; // nobody is looking, so the server can rest too
    const r = R,
      base = r.phase === 'lobby' || r.state?.phase === 'over' ? times.lobby : role(r.state) === 'wait' ? times.fast : times.slow;
    timer = setTimeout(
      look,
      ms ?? (r.missed ? Math.min(10000, times.again * 2 ** r.missed) * shaky() : base * (now() - r.news > times.calm ? 3 : 1))
    );
  }
  async function look() {
    const r = R;
    if (r.looking) return;
    r.looking = true;
    const alive = r.seated && now() - signed >= times.beat; // a sign of life brings the same answer
    try {
      const a = await (alive ? send('beat', r.code) : call(`?room=${r.code}&since=${encodeURIComponent(r.tag)}`));
      if (R === r) take(a);
    } catch (e) {
      if (R === r) await stumble(e);
    }
    r.looking = false;
    if (R === r) plan();
  }
  async function stumble(e) {
    // looking did not work
    const r = R;
    if (passing(e)) r.missed++;
    else if (e.code === 'none') return shut();
    else if (e.code === 'lost') {
      // the page slept for long, and the seat was given away: sit down again, with the same animal or one that is free
      r.seated = false;
      const a = await call(`?room=${r.code}`).catch(() => null);
      if (R !== r) return;
      if (a) take(a);
      if (R === r && r.phase === 'lobby' && r.choice)
        for (const kind of [r.choice.kind, ...KINDS]) {
          if (R !== r || r.seated || r.seats.some(s => s.kind === kind)) continue;
          await sit({ kind, lvl: r.choice.lvl }).catch(e => e.code !== 'taken' && (r.note = e.message));
        }
      else r.note = SAY.started;
    } else r.stuck = e.message;
    emit();
  }
  document.addEventListener('visibilitychange', () => {
    touched = now();
    if (R) plan(document.hidden ? undefined : 0);
  });
  const touch = () => {
    touched = now();
    if (resting) plan(0);
  };
  for (const t of ['pointerdown', 'keydown', 'click']) addEventListener(t, touch, true);
  addEventListener('online', () => {
    if (!R) return;
    R.wake();
    plan(0);
  });

  /* ---------- moves ---------- */
  function want(s) {
    return new Promise(done => {
      R.want?.done(true); // the newer move carries the older one with it
      R.want = { s, game: R.game, done };
      if (!R.sending) deliver();
    });
  }
  async function deliver() {
    // brings the newest move to the server, however long it takes
    const r = R;
    r.sending = true;
    while (R === r && r.want) {
      const w = r.want;
      try {
        const a = await inLine(() => (R === r && r.want === w ? send('move', r.code, { game: w.game, s: w.s }) : null));
        if (R !== r || !a) continue;
        if (a.ok) {
          if (r.want === w) r.want = null;
          w.done(true);
        } else {
          // somebody was first, so everything that was built on our move falls away too
          r.want.done(false);
          w.done(false);
          Object.assign(r, { want: null, by: '?', n: 0 });
        }
        take(a);
      } catch (e) {
        if (R !== r) continue;
        if (passing(e)) {
          r.missed++;
          emit();
          await Promise.race([sleep(Math.min(10000, times.again * 2 ** (r.missed - 1)) * shaky()), new Promise(go => (r.wake = go))]);
        } else {
          r.want.done(false);
          r.want = null;
          await stumble(e);
        }
      }
    }
    r.sending = false;
    if (R === r) plan();
  }

  /* ---------- what the game calls ---------- */
  async function ready() {
    why = '';
    try {
      await known;
      if (!(await retry(() => call(''), 2)).on) throw fault('off');
      Check.prepare();
      return true;
    } catch (e) {
      why = e.message;
      return false;
    }
  }
  const pick = o => ({ kind: KINDS.includes(o?.kind) ? o.kind : KINDS[0], lvl: int(o?.lvl, 0, 2) });

  async function host(o) {
    await leave();
    await seatFor('new');
    const a = await retry(() => send('open', undefined, pick(o)));
    seatIn = a.code;
    enter(a.code, a);
    remember();
    return view();
  }
  async function join(c) {
    const code = String(c ?? '').replace(/\D/g, '');
    if (code.length !== 4) throw fault('digits');
    if (R?.code === code) return view();
    await leave();
    await seatFor(code);
    let a = await retry(() => call('?room=' + code));
    if (a.room && Check.list(a.room.seats).some(s => s?.id === me))
      try {
        a = await retry(() => send('beat', code)); // we sat here before the page was opened again
      } catch (e) {
        if (e.code !== 'lost') throw e;
      }
    if (!a.room) {
      if (last() === code) remember(true);
      throw fault('none', code);
    }
    const playing = a.room.phase === 'play',
      seats = Check.list(a.room.seats).filter(s => s && (playing || !s.gone)),
      mine = seats.some(s => s.id === me);
    if (!mine && playing) throw fault('started');
    if (!mine && seats.length >= MAX) throw fault('full');
    if (playing && !Check.state(a.room.s)) throw fault('broken');
    enter(code, a);
    if (mine) remember();
    return view();
  }
  async function sit(o) {
    const r = R,
      w = pick(o);
    if (!r) throw fault('closed');
    r.choice = w;
    try {
      await tell('sit', w, () => r.choice === w); // when another animal was tapped in the meantime, only that one counts
    } catch (e) {
      throw e.code === 'none' ? fault('closed') : e;
    }
    if (R !== r) throw fault('closed');
    r.note = '';
    remember();
    emit();
    return view();
  }
  const boss = () => {
    if (!R) throw fault('closed');
    if (lead(false) !== me) throw fault('host');
  };
  async function friends(n) {
    boss();
    const r = R,
      v = int(n, 0, Math.max(0, MAX - seated().length));
    if (r.phase !== 'lobby' || v === (r.asked ?? r.friends)) return;
    r.asked = v;
    emit();
    try {
      await tell('friends', { n: v }, () => r.asked === v); // of many fast taps only the last one goes out
    } finally {
      if (r.asked === v) r.asked = null;
      emit();
    }
  }
  async function start(s) {
    // the first state of a game; the players carry the id of their seat
    boss();
    if (!Check.state(s)) throw fault('broken');
    const r = R;
    if (r.phase === 'play' && r.state?.phase !== 'over') return;
    Object.assign(r, { game: r.game + 1, phase: 'play', state: s, by: me, moved: now(), rev: r.rev + 1 });
    emit();
    await want(s);
    plan();
  }
  async function again() {
    // back to choosing animals, with the same room number
    boss();
    const r = R;
    Object.assign(r, { game: r.game + 1, phase: 'lobby', state: null, by: '', rev: r.rev + 1 });
    emit();
    await tell('again', { game: r.game });
  }
  async function push(s) {
    // a newer state, by whoever just moved. True when it stands, false when somebody else was first; then room().state is theirs
    if (!R || R.phase !== 'play' || !s || (R.state && (s.seq <= R.state.seq || s.first !== R.state.first))) return false;
    Object.assign(R, { state: s, by: me, moved: now() });
    emit();
    return want(s);
  }
  // whose move is it: 'play' this device's own player, 'drive' this device moves a computer friend, or somebody who left or shows no
  // sign of life for long, 'wait' somebody on another device
  function role(s) {
    if (!R || !s || s.phase === 'over' || (R.state && s.seq < R.state.seq)) return 'wait';
    const p = s.players[s.turn],
      q = seatOf(p);
    if (!p.bot && p.id === me) return 'play';
    return (p.bot || !q || q.gone || quiet(q) > times.empty) && lead() === me ? 'drive' : 'wait';
  }
  const asked = s => {
    const a = role(s);
    if (R && s) R.waits = a === 'wait' ? s.seq : -1;
    return a;
  };
  let gone = Promise.resolve(); // until the server knows that this device has left
  async function leave() {
    const r = R;
    if (r) {
      if (r.want) await Promise.race([line, sleep(1500)]); // the last move goes out first
      if (R === r) close();
      if (r.seated) {
        remember(true);
        gone = retry(() => send('leave', r.code), 2).catch(() => {}); // otherwise the others notice by themselves
      }
    }
    await gone;
  }
  return {
    ready,
    host,
    join,
    sit,
    friends,
    start,
    again,
    push,
    leave,
    last,
    known,
    times,
    KINDS,
    clean: Check.state,
    role: asked,
    mine: s => asked(s) !== 'wait',
    why: () => why,
    me: () => me,
    room: () => (R ? view() : null),
    on(f) {
      hear.add(f);
      if (R) Promise.resolve().then(() => R && hear.has(f) && f(view()));
      return () => hear.delete(f);
    }
  };
})();
