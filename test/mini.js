// A small stand-in for app.js, used by online.test.js: the same steps when news arrive from the room, but without pictures. It plays by
// itself with the computer friend of the engine, and writes down what it did.
Object.assign(Net.times, {
  call: 1500,
  fast: 40,
  lobby: 50,
  slow: 120,
  calm: 60000,
  beat: 400,
  away: 1300,
  empty: 4500,
  stuck: 60000,
  again: 40
});
const T = { S: null, pushes: [], missed: [], log: {}, errs: [], views: 0, room: null, auto: false, delay: 14, closed: 0, troubles: [] };
let rev = 0,
  token = 0;
addEventListener('error', e => T.errs.push(String(e.message)));
addEventListener('unhandledrejection', e => T.errs.push('rejection ' + (e.reason?.message || JSON.stringify(e.reason))));
{
  const err = console.error;
  console.error = (...a) => {
    T.errs.push('console ' + a.map(x => x?.stack || String(x)).join(' '));
    err(...a);
  };
}
const nap = ms => new Promise(r => setTimeout(r, ms)),
  keep = s => {
    for (const l of s.log) T.log[l.q] = JSON.stringify(l.fx);
  };
async function present() {
  // looks once whose move it is, like app.js: when it has to wait, only news from Net gets it going again
  const my = ++token;
  if (!T.S || T.S.phase === 'over') return;
  const role = Net.role(T.S);
  if (role === 'wait') return;
  do await nap(T.delay);
  while (!T.auto);
  if (my !== token) return;
  const S = T.S,
    n = Engine.act(S, Engine.bot(S));
  T.S = n;
  keep(n);
  T.pushes.push({ seq: n.seq, who: S.players[S.turn].id, bot: S.players[S.turn].bot, role });
  Net.push(n).then(k => {
    if (!k) T.pushes.push({ seq: n.seq, lost: 1 });
  });
  present();
}
const enter = s => {
  // a state tells about the last five moves: who was further behind goes on from here and never sees the ones before
  for (let q = (T.S?.seq ?? 0) + 1; q <= s.seq - 5; q++) T.missed.push(q);
  T.S = s;
  keep(s);
  present();
};
Net.on(v => {
  T.views++;
  T.room = v;
  if (v.phase === 'closed') T.closed++;
  if (v.trouble && T.troubles.at(-1) !== v.trouble) T.troubles.push(v.trouble);
  if (!v.state) {
    T.S = null;
    token++;
    rev = v.rev;
    return;
  }
  if (!T.S) enter(v.state);
  else if (v.state !== T.S) {
    if (v.state.seq > T.S.seq && v.state.seq - T.S.seq < 6) {
      T.S = v.state;
      keep(v.state);
      present();
    } else if (v.state.seq !== T.S.seq || v.rev !== rev) enter(v.state);
    else T.errs.push('a state that the game would not notice');
  }
  rev = v.rev;
});
const go = () => {
    T.auto = true;
  },
  tryIt = p =>
    p.then(
      v => ({ ok: true, v }),
      e => ({ ok: false, code: e.code, say: e.message })
    );
const first = r =>
  Engine.create([
    ...r.seats.map(s => ({ kind: s.kind, lvl: s.lvl, id: s.id, bot: 0 })),
    ...Net.KINDS.filter(k => !r.seats.some(s => s.kind === k))
      .slice(0, r.friends)
      .map((kind, i) => ({ kind, bot: 1, lvl: 0, id: 'bot' + i }))
  ]);
