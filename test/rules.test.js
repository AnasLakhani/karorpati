// node --test test/rules.test.js : plays thousands of games in the head, checks that the rules hold, and prints how long games last
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { dice, Engine as E, Quiz } from './rules.js';

const KINDS = ['tiger', 'elephant', 'parrot', 'rabbit'],
  mean = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);

/** One whole game; the first seat may play like a child who is getting the hang of it. */
function play(seats, rnd, child, look) {
  let s = E.create(
    KINDS.slice(0, seats).map((kind, i) => ({ kind, bot: 1, lvl: i % 3 })),
    rnd
  );
  for (let k = 0; s.phase !== 'over'; k++) {
    const move = E.bot(s, rnd, child && !s.turn),
      next = E.act(s, move, rnd);
    assert.ok(next, `the game knows what to do after ${move.t} in ${s.phase}`);
    assert.ok(k < 3000, 'the game comes to an end');
    look?.(next.log.at(-1).fx);
    for (const p of next.players) {
      assert.ok(Number.isInteger(p.money) && p.money >= 0, 'whole money, no debts');
      assert.ok(p.hearts >= 0 && p.hearts <= E.HEARTS && p.pos >= 0 && p.pos < E.N, 'hearts and places');
      assert.ok(p.home === 4 || p.money < E.unit(p) * E.FULL, 'ten coins always make a better home');
    }
    s = next;
  }
  return s;
}

describe('the rules', { concurrency: false }, () => {
  for (const seats of [1, 2, 3, 4])
    test(`${seats} at the board`, () => {
      const rnd = dice(seats);
      for (const child of [false, true]) {
        const rounds = [],
          wins = Array(seats).fill(0),
          naps = [];
        for (let g = 0; g < 500; g++) {
          let sleep = 0;
          const s = play(seats, rnd, child, fx => fx.forEach(f => f.t === 'sleep' && sleep++));
          assert.ok(s.players[s.win].money >= 1e6 && s.players[s.win].home === 4, 'the winner has a million and a castle');
          rounds.push(s.round);
          naps.push(sleep);
          wins[s.win]++;
        }
        rounds.sort((a, b) => a - b);
        const at = f => rounds[Math.floor(rounds.length * f)],
          share = wins.map(w => w / rounds.length);
        console.log(
          `  ${seats} at the board, ${child ? 'one plays like a child' : 'all play alike'}: ${at(0.1)} to ${at(0.9)} rounds, ${mean(naps)} naps, wins by seat ${share.map(w => Math.round(w * 100) + '%').join(' ')}`
        );
        assert.ok(at(0.5) >= 7 && at(0.5) <= 30 && rounds.at(-1) < 80, 'neither too short nor too long');
        if (child) assert.ok(share[0] >= 1 / seats, 'a child has at least as good a chance as the computer friends');
        else assert.ok(Math.min(...share) > 0.55 / seats, 'every seat has a fair chance');
      }
    });

  test('the questions', () => {
    const rnd = dice(7);
    for (const level of [0, 1, 2])
      for (let i = 0; i < 20000; i++) {
        const q = Quiz.draw(level, [], rnd);
        assert.ok(q.a.length === (level ? 4 : 3) && new Set(q.a).size === q.a.length, 'different answers: ' + JSON.stringify(q));
        assert.ok(q.k >= 0 && q.k < q.a.length, 'one of them is right: ' + JSON.stringify(q));
        assert.ok(
          q.a.every(a => a && !/NaN|undefined/.test(a)),
          'no broken words: ' + JSON.stringify(q)
        );
      }
  });

  test('a move that is not allowed changes nothing', () => {
    const s = E.create([{ kind: 'cat' }, { kind: 'panda' }], dice(3));
    for (const a of [{ t: 'go', i: 0 }, { t: 'buy' }, { t: 'open' }, { t: 'answer', k: 0 }, { t: 'job', stars: 3 }, {}])
      assert.equal(E.act(s, a, dice(1)), null);
    assert.equal(s.seq, 0);
  });
});
