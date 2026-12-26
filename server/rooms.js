// rooms.js: the rules for playing together on several devices.
//
// There are no accounts. A room is a four-digit number that children tell each other. Every device makes up two random
// words for itself: an id, which the others can see, and a key, which proves that a seat is its own. Only a fingerprint
// of the key is kept. A room holds no names and no messages, only animals, coins and questions, and it disappears by
// itself: a waiting room three hours after the last sign of life of a device, a game one day after it.
//
// This file knows nothing about the web or about a database, so it can be tested on its own.
import { createHash, randomInt } from 'node:crypto';

export const KINDS = ['tiger', 'elephant', 'parrot', 'rabbit', 'panda', 'cat'];
export const SEATS = 4;
const HOUR = 60 * 60;
const BIGGEST = 16_000; // bytes of one saved game; a real one has about 1,200, the largest in 1,500 games had 2,500
const LEAP = 1000; // so many moves can be missing between two that arrive; a whole game has about 200

/** An answer that is not an error of the program: the animal is taken, the room is full and so on. */
export class Refused extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const int = (x, min, max) => (Number.isFinite(x) ? Math.max(min, Math.min(max, Math.trunc(x))) : min);
const fingerprint = key => createHash('sha256').update(key).digest('base64url').slice(0, 22);
const randomWord = n => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[randomInt(32)]).join('');
/** A game has six levels. Thousands of lists inside each other could be stored, but not sent out again. */
const tooDeep = (x, left = 10) => !!x && typeof x === 'object' && (!left || Object.values(x).some(v => tooDeep(v, left - 1)));
const isId = x => typeof x === 'string' && /^[a-z0-9]{6,24}$/i.test(x);
const isKey = x => typeof x === 'string' && /^[a-z0-9]{20,64}$/i.test(x);
export const isCode = x => typeof x === 'string' && /^\d{4}$/.test(x);

export const tagOf = room => `${room.rid}.${room.n}`;

/** What every device may see: everything except the fingerprints. */
function view(room) {
  const seats = Object.entries(room.seats).map(([id, { print, ...seat }]) => ({ id, ...seat }));
  const { rid, host, phase, friends, game, by, s } = room;
  return { tag: tagOf(room), room: { rid, host, phase, friends, game, by, s, seats } };
}

const others = (room, id) => Object.entries(room.seats).filter(([sid, seat]) => sid !== id && !seat.gone);

/** The seat of the device that asks. Whatever it asks for is also a sign of life. */
function ownSeat(room, me, now) {
  const seat = room.seats[me.id];
  if (!seat || seat.print !== me.print) throw new Refused('lost');
  seat.seen = now;
  return seat;
}

/** The room always belongs to somebody who is there. */
function handOver(room) {
  const host = room.seats[room.host];
  if (host && !host.gone) return;
  const next = Object.entries(room.seats)
    .filter(([, seat]) => !seat.gone)
    .sort(([, a], [, b]) => a.at - b.at)[0];
  if (next) room.host = next[0];
}

const CLOSE = Symbol('close the room');

/* Each of these changes the room, or throws Refused. `false` means: somebody else was first, nothing changed. */
const actions = {
  sit(room, me, { kind, lvl }, now) {
    if (room.phase !== 'lobby') throw new Refused('started');
    if (!KINDS.includes(kind)) throw new Refused('bad');
    const old = room.seats[me.id];
    if (old) ownSeat(room, me, now);
    const rest = others(room, me.id);
    if (rest.some(([, seat]) => seat.kind === kind)) throw new Refused('taken');
    if (rest.length >= SEATS) throw new Refused('full');
    const at = old?.at ?? Math.max(now, ...rest.map(([, seat]) => seat.at + 1)); // the order in which they came
    room.seats[me.id] = { kind, lvl: int(lvl, 0, 2), at, seen: now, gone: 0, print: me.print };
  },

  /** Only a sign of life. It also brings somebody back who left during a game. */
  beat(room, me, _, now) {
    ownSeat(room, me, now).gone = 0;
  },

  /** Before a game the seat becomes free. During a game it is kept, and the computer plays on for the animal. */
  leave(room, me, _, now) {
    const seat = ownSeat(room, me, now);
    if (room.phase === 'lobby') delete room.seats[me.id];
    else seat.gone = 1;
    if (!others(room, me.id).length) return CLOSE;
  },

  friends(room, me, { n }, now) {
    ownSeat(room, me, now);
    if (room.phase !== 'lobby') return false;
    room.friends = int(n, 0, SEATS - 1);
  },

  /** A move carries the whole game. The first one to arrive counts; whoever comes too late gets to see it instead. */
  move(room, me, { game, s }, now) {
    ownSeat(room, me, now);
    if (!s || typeof s !== 'object' || Array.isArray(s) || !Number.isInteger(s.seq) || s.seq < 0 || tooDeep(s)) throw new Refused('bad');
    if (Buffer.byteLength(JSON.stringify(s)) > BIGGEST) throw new Refused('big');
    const starts = game === room.game + 1 && (room.phase === 'lobby' || room.s?.phase === 'over');
    const goesOn = game === room.game && room.phase === 'play' && (s.seq > room.s.seq || (s.seq === room.s.seq && room.by === me.id));
    if (!starts && !goesOn) return false;
    if (s.seq > (starts ? 0 : room.s.seq) + LEAP) throw new Refused('bad'); // no move could follow after a huge number
    Object.assign(room, { phase: 'play', game, s, by: me.id });
  },

  /** Back to choosing animals, with the same number. */
  again(room, me, { game }, now) {
    ownSeat(room, me, now);
    if (room.phase !== 'play' || game !== room.game + 1) return false;
    Object.assign(room, { phase: 'lobby', game, s: null, by: '' });
  }
};

/**
 * @param {object} o
 * @param {object} o.store   where rooms are kept, see store.js
 * @param {number} [o.idle]  after how many milliseconds without a sign of life a seat in a waiting room is free again
 * @param {() => number} [o.clock]
 * @param {() => string} [o.pick]  chooses the number of a new room
 */
export function createRooms({ store, idle = 120_000, clock = Date.now, pick = () => String(randomInt(1000, 10_000)) }) {
  const keep = (code, tag, room) => store.swap(code, tag, room, (room?.phase === 'play' ? 24 : 3) * HOUR);

  const person = who => {
    if (!isId(who?.id) || !isKey(who?.key)) throw new Refused('bad');
    return { id: who.id, print: fingerprint(who.key) };
  };

  function tidy(room, me, now) {
    if (room.phase !== 'lobby') return;
    for (const [id, seat] of Object.entries(room.seats)) if (id !== me.id && (seat.gone || now - seat.seen > idle)) delete room.seats[id];
  }

  /** Every answer carries the clock of the server, so that wrong clocks on phones do not matter. */
  const say = o => ({ now: clock(), ...o });

  /** The room as it is now, or only its tag when nothing has changed since `since`. */
  async function look(code, since) {
    if (!isCode(code)) throw new Refused('bad');
    const found = await store.read(code);
    if (!found) return say({ tag: '', room: null });
    return say(found.tag === since ? { tag: found.tag } : view(found.room));
  }

  /** A new room with a number that is free, and the first animal in it. */
  async function open(who, data) {
    const me = person(who);
    for (let i = 0; i < 10; i++) {
      const code = pick();
      const room = { rid: randomWord(10), n: 1, host: me.id, phase: 'lobby', friends: 0, game: 0, by: '', s: null, seats: {} };
      actions.sit(room, me, data, clock());
      if (await keep(code, '', room)) return say({ ok: true, code, ...view(room) });
    }
    throw new Refused('busy');
  }

  async function act(what, code, who, data) {
    if (!isCode(code) || !Object.hasOwn(actions, what)) throw new Refused('bad');
    const me = person(who);
    for (let i = 0; i < 10; i++) {
      const found = await store.read(code);
      if (!found || (what !== 'sit' && !Object.hasOwn(found.room.seats, me.id))) {
        // without a seat this is the same answer as without a room, so that nobody can find rooms this way
        if (what === 'leave') return say({ ok: true, tag: '', room: null });
        throw new Refused(what === 'sit' ? 'none' : 'lost');
      }
      const room = found.room,
        now = clock();
      const done = actions[what](room, me, data, now);
      if (done === false) return say({ ok: false, ...view((await store.read(code))?.room ?? room) });
      if (done === CLOSE) {
        if (await keep(code, found.tag, null)) return say({ ok: true, tag: '', room: null });
      } else {
        tidy(room, me, now);
        handOver(room);
        room.n++;
        if (await keep(code, found.tag, room)) return say({ ok: true, ...view(room) });
      }
      await new Promise(ok => setTimeout(ok, Math.random() * 30 * (i + 1))); // two devices at the same moment: look again
    }
    throw new Refused('busy');
  }

  return { look, open, act };
}
