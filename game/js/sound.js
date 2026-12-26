// sound.js: every sound in the toy town, made from scratch with WebAudio: marimba bars, kalimba tongues, woodblocks, shakers and small bells.
// Instruments take (context, destination, time, ...), so the same code plays live and can be rendered offline to be checked.
const Sound = (() => {
  const hz = m => 440 * 2 ** ((m - 69) / 12),
    rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- building blocks ---------- */
  const hissOf = new WeakMap();
  function hiss(c) {
    // two seconds of soft noise, shared by all breaths, brushes and shakers
    let b = hissOf.get(c);
    if (b) return b;
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      l += 0.55 * (Math.random() * 2 - 1 - l);
      d[i] = l * 1.5;
    }
    hissOf.set(c, b);
    return b;
  }
  // swell and fade. Every voice goes through one of these, which is why nothing clicks
  function fade(c, d, t, v, a, len, hold = 0) {
    const g = c.createGain(),
      p = g.gain,
      e = t + a + hold;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + a);
    if (hold) p.setValueAtTime(v, e);
    p.exponentialRampToValueAtTime(v * 0.002, e + len);
    p.linearRampToValueAtTime(0, e + len + 0.012);
    g.connect(d);
    return g;
  }
  function tone(c, d, t, f, v, len, o = {}) {
    // o: a attack, hold, to: slide to this pitch, over: slide time, type
    const s = c.createOscillator(),
      a = o.a ?? 0.003;
    s.type = o.type || 'sine';
    if (o.curve) s.frequency.setValueCurveAtTime(o.curve, t, a + len);
    else s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.over || len));
    s.connect(fade(c, d, t, v, a, len, o.hold));
    s.start(t);
    s.stop(t + a + (o.hold || 0) + len + 0.03);
    return s;
  }
  function air(c, d, t, f, v, len, o = {}) {
    // filtered noise; o.path: [[seconds, frequency], ...]
    const s = c.createBufferSource(),
      q = c.createBiquadFilter(),
      a = o.a ?? 0.004;
    s.buffer = hiss(c);
    s.loop = true;
    q.type = o.type || 'bandpass';
    q.Q.value = o.q ?? 0.8;
    q.frequency.setValueAtTime(f, t);
    (o.path || []).forEach(([w, x]) => q.frequency.exponentialRampToValueAtTime(x, t + w));
    s.connect(q);
    q.connect(fade(c, d, t, v * 1.7, a, len, o.hold));
    s.start(t, Math.random() * 1.5);
    s.stop(t + a + (o.hold || 0) + len + 0.03);
  }

  /* ---------- instruments (m is a midi note: 60 is middle C) ---------- */
  function marimba(c, d, t, m, v = 0.3, len = 0.5) {
    // round bar: strong first note, a short overtone two octaves up, a touch of felt; quiet notes skip the parts nobody hears
    const f = hz(m),
      low = Math.min(1, 330 / f);
    tone(c, d, t, f, v, len * (0.75 + 0.5 * low));
    tone(c, d, t, f * 3.96, v * 0.2 * Math.min(1, 900 / f), 0.085);
    if (v < 0.1) return;
    if (low > 0.6) tone(c, d, t, f * 2, v * 0.16 * low, len * 0.5);
    air(c, d, t, 2600, v * 0.3, 0.014, { a: 0.002 });
  }
  function kalimba(c, d, t, m, v = 0.25, len = 0.9) {
    const f = hz(m);
    tone(c, d, t, f, v, len, { a: 0.004 });
    tone(c, d, t, f * 2.01, v * 0.13, len * 0.45);
    if (v < 0.1) return;
    tone(c, d, t, f * 5.4, v * 0.06 * Math.min(1, 520 / f), 0.06);
    air(c, d, t, 1900, v * 0.22, 0.012, { a: 0.002 });
  }
  function bell(c, d, t, m, v = 0.15, len = 1) {
    const f = hz(m);
    tone(c, d, t, f, v, len, { a: 0.005 });
    tone(c, d, t, f * 2.76, v * 0.2 * Math.min(1, 1000 / f), len * 0.35);
    tone(c, d, t, f * 5.4, v * 0.05 * Math.min(1, 800 / f), 0.09);
    tone(c, d, t, f * 1.003, v * 0.3, len * 1.15, { a: 0.008 });
  }
  function block(c, d, t, f, v = 0.3, len = 0.06) {
    tone(c, d, t, f * 1.22, v, len, { a: 0.0018, to: f, over: 0.014 });
    tone(c, d, t, f * 2.45, v * 0.25, len * 0.45, { a: 0.0018 });
    air(c, d, t, Math.max(2200, f * 2.6), v * 0.55, 0.012, { a: 0.0015 });
  }
  function thud(c, d, t, f, v = 0.4, len = 0.14) {
    tone(c, d, t, f, v, len, { a: 0.004, to: f * 0.5 });
    tone(c, d, t, f * 2, v * 0.3, len * 0.5, { a: 0.004, to: f });
    air(c, d, t, 420, v * 0.5, 0.05, { type: 'lowpass', q: 0.5, a: 0.003 });
  }
  function shake(c, d, t, v = 0.05, len = 0.05) {
    air(c, d, t, 4200, v, len, { q: 0.7, a: 0.014 });
  }

  /* ---------- effects: (context, destination, time, n) ---------- */
  const STEPS = [67, 69, 72, 74, 76, 79, 81, 84],
    COINS = [
      [74, 79],
      [76, 81],
      [79, 84],
      [81, 86],
      [84, 88],
      [86, 91]
    ];
  const at = (list, n) => list[Math.min(list.length, Math.max(1, Math.round(n) || 1)) - 1];
  const FX = {
    tap(c, d, t) {
      block(c, d, t, 640 * rnd(0.97, 1.03), 0.5, 0.05);
    },
    hop(c, d, t, n) {
      marimba(c, d, t, at(STEPS, n), 0.44, 0.42);
      block(c, d, t, 430, 0.2, 0.045);
    }, // counting steps plays a little tune
    land(c, d, t) {
      thud(c, d, t, 170, 0.3);
      marimba(c, d, t, 60, 0.24, 0.6);
      marimba(c, d, t + 0.012, 67, 0.2, 0.6);
      kalimba(c, d, t + 0.03, 76, 0.13, 0.8);
    },
    dice(c, d, t) {
      // two wooden cubes bouncing to rest
      [0, 0.06, 0.14, 0.21, 0.32, 0.43, 0.57, 0.73, 0.93, 1.17, 1.36].forEach((w, i, a) => {
        const last = i > a.length - 3;
        block(c, d, t + w + rnd(0, 0.012), (i % 2 ? 560 : 690) * rnd(0.93, 1.07), last ? 0.46 : 0.46 - i * 0.02, 0.055);
        if (i < 5) thud(c, d, t + w, 190, 0.1, 0.07);
      });
    },
    coin(c, d, t, n) {
      const [a, b] = n > 6 ? COINS[4 + (Math.round(n) % 2)] : at(COINS, n);
      bell(c, d, t, a, 0.17, 0.5);
      bell(c, d, t + 0.075, b, 0.19, 0.85);
      block(c, d, t, 900, 0.05, 0.03);
    }, // n = 1, 2, 3... climbs, for coins that arrive one after the other
    lose(c, d, t) {
      tone(c, d, t, 440, 0.2, 0.34, { a: 0.025, hold: 0.06, to: 262, over: 0.42 });
      tone(c, d, t, 880, 0.035, 0.3, { a: 0.025, hold: 0.04, to: 524, over: 0.42 });
      marimba(c, d, t + 0.4, 57, 0.16, 0.4);
    },
    heart(c, d, t) {
      tone(c, d, t, hz(60), 0.1, 0.7, { a: 0.12 });
      kalimba(c, d, t, 67, 0.24, 0.8);
      kalimba(c, d, t + 0.16, 72, 0.27, 1.1);
      kalimba(c, d, t + 0.2, 76, 0.12, 1);
    },
    buy(c, d, t) {
      block(c, d, t, 520, 0.3);
      block(c, d, t + 0.1, 700, 0.32);
      [72, 76, 79].forEach((m, i) => kalimba(c, d, t + 0.2 + i * 0.07, m, 0.2, 0.9));
      bell(c, d, t + 0.42, 84, 0.14, 1.1);
    },
    gift(c, d, t) {
      air(c, d, t, 900, 0.16, 0.22, { a: 0.06, path: [[0.28, 2400]] });
      block(c, d, t + 0.05, 480, 0.16);
      [72, 76, 79, 84, 88].forEach((m, i) => kalimba(c, d, t + 0.16 + i * 0.085, m, 0.22 - i * 0.012, 1));
      bell(c, d, t + 0.62, 88, 0.1, 1.1);
    },
    pop(c, d, t) {
      const f = 620 * rnd(0.86, 1.16);
      tone(c, d, t, f * 1.5, 0.8, 0.085, { a: 0.002, to: f * 0.45, over: 0.075 });
      air(c, d, t, 2000, 0.3, 0.025, { a: 0.0015 });
    },
    splat(c, d, t) {
      tone(c, d, t, 260, 0.6, 0.13, { to: 95 });
      air(c, d, t, 1300, 0.5, 0.12, { type: 'lowpass', path: [[0.13, 300]] });
      [
        [0.09, 520],
        [0.15, 690],
        [0.2, 590]
      ].forEach(([w, f]) => tone(c, d, t + w, f, 0.17, 0.045, { to: f * 1.5 }));
    },
    good(c, d, t) {
      [72, 76, 79].forEach((m, i) => marimba(c, d, t + i * 0.09, m, 0.27, 0.55));
      bell(c, d, t + 0.28, 84, 0.16, 0.9);
      marimba(c, d, t + 0.28, 60, 0.16, 0.7);
    },
    wrong(c, d, t) {
      marimba(c, d, t, 62, 0.25, 0.5);
      marimba(c, d, t + 0.24, 57, 0.25, 0.75);
    }, // kind, never a buzzer
    think(c, d, t) {
      [57, 64, 60, 64, 57, 64, 62, 64].forEach((m, i) => {
        marimba(c, d, t + i * 0.195, m, 0.13 + i * 0.011, 0.2);
        if (i % 2 === 0) block(c, d, t + i * 0.195, 760, 0.05, 0.035);
      });
    },
    lock(c, d, t) {
      thud(c, d, t, 140, 0.42, 0.2);
      marimba(c, d, t + 0.02, 60, 0.24, 0.8);
      marimba(c, d, t + 0.02, 67, 0.2, 0.8);
    },
    star(c, d, t, n) {
      const [a, b] = at(
        [
          [72, 76],
          [76, 79],
          [79, 84]
        ],
        n
      );
      kalimba(c, d, t, a, 0.25, 1);
      bell(c, d, t + 0.05, b, 0.18, 1.2);
      block(c, d, t, 520, 0.12);
      if (n >= 3) [88, 91].forEach((m, i) => bell(c, d, t + 0.2 + i * 0.1, m, 0.075, 0.9));
    },
    whoosh(c, d, t) {
      air(c, d, t, 260, 0.3, 0.3, {
        q: 0.7,
        a: 0.2,
        path: [
          [0.26, 1200],
          [0.5, 420]
        ]
      });
    },
    sleep(c, d, t) {
      [
        [0, 67],
        [0.42, 64],
        [0.84, 60]
      ].forEach(([w, m]) => kalimba(c, d, t + w, m, 0.2, 1));
      air(c, d, t + 0.1, 420, 0.08, 0.6, { q: 0.6, a: 0.5 });
    },
    boing(c, d, t) {
      const k = new Float32Array(64);
      for (let i = 0; i < 64; i++) {
        const s = (i / 63) * 0.5;
        k[i] = 175 + 110 * s + 85 * Math.exp(-s * 6) * Math.sin(s * PI2 * 11);
      }
      tone(c, d, t, 175, 0.42, 0.48, { a: 0.006, curve: k });
      tone(c, d, t, 350, 0.18, 0.42, { a: 0.006, curve: k.map(x => x * 2) });
      block(c, d, t, 480, 0.22);
    },
    scrub(c, d, t) {
      const f = rnd(1300, 1700);
      air(c, d, t, f, 0.28, 0.07, { a: 0.035 });
      air(c, d, t + 0.11, f * 0.8, 0.24, 0.07, { a: 0.035 });
    },
    drop(c, d, t) {
      thud(c, d, t, 200, 0.6, 0.13);
      air(c, d, t, 800, 0.2, 0.07, { a: 0.006 });
      marimba(c, d, t + 0.01, 55, 0.22, 0.3);
    },
    cup(c, d, t) {
      block(c, d, t, 350, 0.52, 0.09);
      block(c, d, t + 0.085, 440, 0.34, 0.07);
    },
    flag(c, d, t) {
      block(c, d, t, 430, 0.3);
      block(c, d, t + 0.14, 500, 0.32);
      [0, 1, 2, 3].forEach(i => air(c, d, t + 0.27 + i * 0.075, 850, 0.13 - i * 0.02, 0.035, { a: 0.025 }));
      kalimba(c, d, t + 0.28, 79, 0.2, 1);
      kalimba(c, d, t + 0.36, 84, 0.16, 1);
    },
    cheer(c, d, t) {
      // the toys clap and call out
      for (let i = 0; i < 12; i++) {
        block(c, d, t + i * 0.075 + rnd(0, 0.03), rnd(480, 860), rnd(0.05, 0.11), 0.035);
        shake(c, d, t + i * 0.075 + rnd(0, 0.03), 0.05);
      }
      [
        [0, 330, 520],
        [0.1, 392, 620],
        [0.19, 294, 466]
      ].forEach(([w, a, b]) => tone(c, d, t + w, a, 0.075, 0.4, { a: 0.09, hold: 0.12, to: b, over: 0.34 }));
      [72, 76, 79, 84].forEach((m, i) => marimba(c, d, t + 0.08 + i * 0.1, m, 0.16, 0.5));
    },
    level(c, d, t) {
      // a new home
      [
        [0, 67],
        [0.13, 72],
        [0.26, 76],
        [0.39, 79],
        [0.66, 76]
      ].forEach(([w, m]) => marimba(c, d, t + w, m, 0.25, 0.5));
      thud(c, d, t + 0.39, 130, 0.24, 0.18);
      [55, 64].forEach(m => marimba(c, d, t + 0.39, m, 0.13, 0.5));
      thud(c, d, t + 0.8, 120, 0.28, 0.2);
      [48, 60, 67, 79, 84].forEach(m => marimba(c, d, t + 0.8, m, 0.16, 0.9));
      [84, 88, 91].forEach((m, i) => bell(c, d, t + 0.86 + i * 0.09, m, 0.085, 0.9));
      for (let i = 0; i < 6; i++) shake(c, d, t + 0.39 + i * 0.068, 0.03 + i * 0.006);
    },
    win(c, d, t) {
      [
        [0, 67],
        [0.15, 72],
        [0.3, 76],
        [0.45, 79],
        [1.05, 76],
        [1.2, 77],
        [1.35, 79],
        [1.5, 81],
        [2.1, 79],
        [2.25, 81],
        [2.4, 83],
        [2.55, 84]
      ].forEach(([w, m]) => {
        marimba(c, d, t + w, m, 0.23, 0.55);
        if (w >= 1.05) kalimba(c, d, t + w, m - 12, 0.08, 0.6);
      });
      [
        [0.45, [48, 64, 67]],
        [1.5, [53, 69, 72]],
        [2.1, [55, 71, 74]],
        [2.55, [48, 60, 64, 67, 72]]
      ].forEach(([w, k]) => {
        k.forEach(m => marimba(c, d, t + w, m, 0.115, 0.9));
        thud(c, d, t + w, 120, 0.22, 0.2);
      });
      [0.75, 0.9, 1.8, 1.95].forEach(w => block(c, d, t + w, 620, 0.1));
      for (let i = 0; i < 14; i++) shake(c, d, t + 1.95 + i * 0.045, 0.015 + i * 0.0028);
      [84, 88, 91, 88, 91].forEach((m, i) => bell(c, d, t + 2.72 + i * 0.14, m, 0.085, 1));
      [60, 67, 76, 84].forEach(m => kalimba(c, d, t + 3.45, m, 0.11, 0.9));
    }
  };
  const PI2 = Math.PI * 2;

  /* ---------- music: three quiet loops of eight bars ---------- */
  const CH = {
    C: [48, 60, 64, 67],
    Am: [45, 57, 60, 64],
    F: [41, 57, 60, 65],
    G: [43, 59, 62, 67],
    Em: [40, 59, 64, 67],
    Dm: [50, 57, 62, 65],
    D: [50, 57, 62, 66],
    E: [40, 59, 64, 68],
    G5: [43, 55, 59, 62]
  };
  // play(k, bar, pass): k(instrument, beat, note, loudness, length) puts one note down; pass counts the rounds, so that each one is a little different
  const TUNES = {
    town: {
      bpm: 92,
      play(k, b, pass) {
        const ch = CH[['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'][b]],
          tune = [
            [
              [0, 76],
              [1, 79],
              [1.5, 76],
              [2, 72]
            ],
            [
              [0, 74],
              [0.5, 72],
              [1, 69],
              [2.5, 72],
              [3, 74]
            ],
            [
              [0, 72],
              [1, 69],
              [1.5, 72],
              [2, 77],
              [3, 76]
            ],
            [
              [0, 74],
              [2, 71],
              [3, 67]
            ],
            [
              [0, 79],
              [1, 76],
              [1.5, 79],
              [2, 81],
              [3, 79]
            ],
            [
              [0, 76],
              [1, 74],
              [1.5, 72],
              [2, 76]
            ],
            [
              [0, 77],
              [0.5, 76],
              [1, 74],
              [2, 72],
              [3, 69]
            ],
            [
              [0, 71],
              [0.5, 72],
              [1, 74],
              [2, 71]
            ]
          ][b];
        k(marimba, 0, ch[0], 0.34, 0.8);
        k(marimba, 2, ch[0] + (b % 2 ? 12 : 7), 0.17, 0.5);
        (pass % 2 ? [1, 1.5, 3, 3.5] : [0.5, 1.5, 2.5, 3.5]).forEach((w, i) => k(kalimba, w, ch[[1, 2, 3, 2][i]], 0.085, 0.8));
        if (pass % 3 < 2)
          tune.forEach(([w, m]) => {
            if (Math.random() < 0.92) k(pass % 3 ? kalimba : marimba, w, m, 0.16, 0.7);
          });
        else if (b % 2 === 0) k(bell, 2, ch[3] + 12, 0.045, 1.2); // every third round the tune takes a rest
        if (pass % 4) [0.5, 1.5, 2.5, 3.5].forEach((w, i) => k(shake, w, i % 2 ? 0.016 : 0.011));
      }
    },
    game: {
      bpm: 100,
      play(k, b, pass) {
        const ch = CH[['G', 'G', 'C', 'D', 'G', 'Em', 'C', 'D'][b]],
          tune = [
            [
              [0, 71],
              [0.5, 74],
              [1.5, 76],
              [2, 74]
            ],
            [
              [0, 67],
              [1, 71],
              [2, 69]
            ],
            [
              [0, 76],
              [0.5, 79],
              [1.5, 76],
              [2, 72]
            ],
            [
              [0, 74],
              [1, 69],
              [2, 66]
            ],
            [
              [0, 71],
              [0.5, 74],
              [1.5, 79],
              [2, 76]
            ],
            [
              [0, 74],
              [1, 71],
              [2, 67],
              [3, 69]
            ],
            [
              [0, 72],
              [0.5, 74],
              [1, 76],
              [2, 79],
              [3, 76]
            ],
            [
              [0, 74],
              [1.5, 71],
              [2, 69]
            ]
          ][b];
        k(marimba, 0, ch[0], 0.32, 0.4);
        k(marimba, 1.5, ch[0] + 12, 0.13, 0.25);
        k(marimba, 2, ch[0] + (b % 4 === 3 ? 4 : 7), 0.2, 0.35);
        [1, 3].forEach((w, i) => k(block, w, i ? 700 : 560, 0.045, 0.04));
        if (pass % 3 !== 2 || b > 3)
          tune.forEach(([w, m]) => {
            if (Math.random() < 0.93) k(pass % 2 ? marimba : kalimba, w, m, 0.15, 0.5);
          });
        else k(kalimba, 1, ch[2] + 12, 0.08, 0.8);
        if (pass % 2) [0.5, 2.5, 3.5].forEach(w => k(shake, w, 0.013));
      }
    },
    quiz: {
      bpm: 84,
      play(k, b, pass) {
        const ch = CH[['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'][b]];
        k(marimba, 0, ch[0], 0.3, 1);
        if (b % 2) k(marimba, 2.5, ch[0] + 7, 0.13, 0.5);
        [0, 1, 2, 1, 3, 1, 2, 1].forEach((j, i) => {
          if (i && (i + b + pass) % 7) k(marimba, i / 2, ch[Math.max(1, j)], i % 4 ? 0.068 : 0.09, 0.28);
        });
        if (b % 2 === pass % 2) k(bell, 2.5, ch[1 + ((b + pass) % 3)] + 12, 0.05, 1.2);
        if (pass % 2) [1, 3].forEach(w => k(block, w, 820, 0.022, 0.03));
      }
    }
  };
  // put one bar of a tune down at time t; returns its length in seconds
  function bar(c, d, t, tune, b, pass) {
    const s = 60 / tune.bpm;
    tune.play(
      (ins, beat, m, v, len) => {
        const w = Math.max(t, t + beat * s + rnd(-0.006, 0.008));
        ins === shake ? shake(c, d, w, m * rnd(0.8, 1.1)) : ins(c, d, w, m, v * rnd(0.88, 1.06), len);
      },
      b,
      pass
    );
    return s * 4;
  }

  /* ---------- the way out: a small wooden room, then a gentle limiter ---------- */
  function chain(c) {
    const fx = c.createGain(),
      music = c.createGain(),
      duck = c.createGain(),
      sum = c.createGain(),
      wet = c.createGain(),
      room = c.createConvolver(),
      cmp = c.createDynamicsCompressor(),
      out = c.createGain(),
      soft = c.createWaveShaper();
    const n = Math.floor(c.sampleRate * 0.42),
      ir = c.createBuffer(2, n, c.sampleRate);
    for (let h = 0; h < 2; h++) {
      const d = ir.getChannelData(h);
      let l = 0;
      for (let i = 0; i < n; i++) {
        const e = i / n;
        l += (0.5 - 0.38 * e) * (Math.random() * 2 - 1 - l);
        d[i] = l * (1 - e) ** 3.2;
      }
    }
    room.buffer = ir;
    cmp.threshold.value = -16;
    cmp.knee.value = 14;
    cmp.ratio.value = 5;
    cmp.attack.value = 0.004;
    cmp.release.value = 0.18;
    out.gain.value = 0.72;
    wet.gain.value = 0.3;
    music.gain.value = 0.46;
    const N = 1025,
      cv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * 2 - 1,
        a = Math.abs(x);
      cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.25 * Math.tanh((a - 0.6) / 0.25));
    }
    soft.curve = cv; // never above .85
    fx.connect(sum);
    music.connect(duck);
    duck.connect(sum);
    sum.connect(cmp);
    sum.connect(wet);
    wet.connect(room);
    room.connect(cmp);
    cmp.connect(out);
    out.connect(soft);
    soft.connect(c.destination);
    return { fx, music, duck };
  }

  /* ---------- settings ---------- */
  const KEY = 'karo2.sound',
    on = { fx: true, music: true, voice: true };
  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k in on) if (typeof o[k] === 'boolean') on[k] = o[k];
  } catch {}
  function set(o = {}) {
    for (const k in on) if (typeof o[k] === 'boolean') on[k] = o[k];
    try {
      localStorage.setItem(KEY, JSON.stringify(on));
    } catch {}
    if (!on.voice) hush();
    tune();
  }

  /* ---------- playing live ---------- */
  let ctx = null,
    bus = null,
    waking = 0,
    want = null,
    now = null,
    timer = 0;
  function unlock() {
    // call from a tap; browsers keep sound off until then
    try {
      if (!ctx) {
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        ctx = new A();
        bus = chain(ctx);
        timer = setInterval(pump, 200);
        prime();
      }
      if (ctx.state !== 'running' && !document.hidden) {
        waking = Date.now();
        ctx.resume()?.then?.(pump, () => {});
      }
      tune();
    } catch {}
  }
  const ready = () => ctx && (ctx.state === 'running' || Date.now() - waking < 500); // just woken up counts: its first sound waits in line
  const last = {}; // the same sound again within a blink is dropped, so rubbing and tapping fast never pile up
  function play(name, n) {
    try {
      if (!on.fx || !ready() || !Object.hasOwn(FX, name)) return;
      const t = ctx.currentTime,
        k = name + (n ?? '');
      if (t - (last[k] ?? -9) < (name === 'scrub' ? 0.17 : 0.04)) return;
      last[k] = t;
      FX[name](ctx, bus.fx, t + 0.012, n);
    } catch {}
  }
  function music(name) {
    want = Object.hasOwn(TUNES, name || '') ? name : null;
    tune();
  }
  function tune() {
    // make what is playing match what is wanted
    try {
      if (!ctx) return;
      const name = on.music ? want : null,
        t = ctx.currentTime;
      if ((now && now.name) === name) return;
      if (now) {
        const g = now.g;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 1.3);
        setTimeout(() => g.disconnect(), 4500);
        now = null;
      }
      if (name) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(1, t + 1.8);
        g.connect(bus.music);
        now = { name, g, bar: 0, pass: 0, next: t + 0.25 };
        pump();
      }
    } catch {}
  }
  function pump() {
    // keeps a little more than half a second of music ready ahead of the clock
    try {
      if (!now || !ready()) return;
      const t = ctx.currentTime;
      if (now.next < t) now.next = t + 0.06;
      while (now.next < t + 0.7) {
        now.next += bar(ctx, now.g, now.next, TUNES[now.name], now.bar, now.pass);
        if (++now.bar === 8) {
          now.bar = 0;
          now.pass++;
        }
      }
    } catch {}
  }
  function duck(down) {
    try {
      if (!bus) return;
      const p = bus.duck.gain,
        t = ctx.currentTime;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(down ? 0.28 : 1, t, down ? 0.09 : 0.4);
    } catch {}
  }
  document.addEventListener('visibilitychange', () => {
    try {
      if (document.hidden) {
        hush();
        ctx?.suspend()?.catch?.(() => {});
      } else if (ctx) {
        waking = Date.now();
        ctx.resume()?.then?.(pump, () => {});
      }
    } catch {}
  }); // the clock stops with the page, so the music picks up where it was

  /* ---------- reading aloud: with the voice of the device ---------- */
  const phone = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.TextToSpeech : null; // in the apps; Android has no voice for web pages
  const synth = (() => {
    try {
      return !phone && window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
    } catch {
      return null;
    }
  })();
  const LIKE = [
    /(Libby|Sonia|Aria|Jenny|Emma|Neerja).*Natural/i,
    /Samantha/i,
    /\b(Serena|Ava|Allison|Kate|Zoe)\b/i,
    /\b(Karen|Moira|Tessa|Veena|Isha)\b/i,
    /\b(Zira|Hazel|Susan|Heera|Aria|Jenny|Libby)\b/i
  ];
  const ODD =
    /albert|bad news|bahh|bells|boing|bubbles|cellos|zarvox|trinoids|whisper|wobble|superstar|jester|organ|good news|fred|junior|ralph|kathy|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|espeak|eloquence|compact/i;
  function voice() {
    let best = null,
      top = 0;
    const mine = (navigator.language || 'en-US').toLowerCase();
    for (const v of synth.getVoices()) {
      const l = (v.lang || '').replace('_', '-').toLowerCase();
      if (!l.startsWith('en') || v.localService === false) continue; // some voices send every sentence to a server; children deserve one that stays on the device
      const i = LIKE.findIndex(r => r.test(v.name));
      let s =
        10 +
        (i < 0 ? 0 : 80 - i * 9) +
        (/natural|enhanced|premium|neural/i.test(v.name) ? 14 : 0) +
        (l === mine ? 8 : 0) +
        (v.default ? 2 : 0) -
        (ODD.test(v.name) ? 60 : 0);
      s = Math.max(1, s);
      if (s > top) {
        top = s;
        best = v;
      }
    }
    return best;
  }
  // numbers and signs as a person would say them: "$13,000" becomes "13 thousand dollars"
  const big = n => {
    const o = [];
    if (n >= 1e6) o.push(Math.floor(n / 1e6) + ' million');
    if (n % 1e6 >= 1e3) o.push(Math.floor((n % 1e6) / 1e3) + ' thousand');
    if (n % 1e3 || !o.length) o.push(String(n % 1e3));
    return o.join(' ');
  };
  const SAID = { Karorpati: 'Karor patti', Sheru: 'Sheroo', Appu: 'Appoo', Mithu: 'Mittoo', Pandu: 'Pandoo', Mano: 'Mahno' };
  function spoken(text) {
    return String(text ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\$\s?(\d[\d,]*)(\.\d\d)?/g, (_, a, b) => {
        const n = +a.replace(/,/g, ''),
          c = b ? +b.slice(1) : 0;
        return big(n) + (n === 1 ? ' dollar' : ' dollars') + (c ? ' and ' + c + ' cents' : '') + (/,$/.test(a) ? ',' : '');
      })
      .replace(/\b\d{1,3}(,\d{3})+\b/g, a => big(+a.replace(/,/g, '')))
      .replace(/°\s?C\b/g, ' degrees Celsius')
      .replace(/(\d)\s*%/g, '$1 percent')
      .replace(/\s*×\s*/g, ' times ')
      .replace(/\s*÷\s*/g, ' divided by ')
      .replace(/\s*−\s*(?=\d)/g, ' minus ')
      .replace(/\s*\+\s*(?=\d)/g, ' plus ')
      .replace(/\s*=\s*/g, ' equals ')
      .replace(/\b(Karorpati|Sheru|Appu|Mithu|Pandu|Mano)\b/g, w => SAID[w])
      .replace(/["“”*_#]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/ ([!?.,])/g, '$1')
      .trim();
  }
  // Chrome goes silent in the middle of long speech, so hand it over a sentence or two at a time
  function pieces(s) {
    const o = [];
    for (const p of s.match(/[^.!?]+[.!?]*\s*/g) || [s]) {
      let q = p;
      while (q.length > 170) {
        let i = q.lastIndexOf(' ', 160);
        if (i < 40) i = 160;
        o.push(q.slice(0, i));
        q = q.slice(i);
      }
      if (o.length && o[o.length - 1].length + q.length < 110) o[o.length - 1] += q;
      else o.push(q);
    }
    return o.map(p => p.trim()).filter(p => /[\p{L}\p{N}]/u.test(p));
  }
  let talk = null,
    mute = 0; // mute counts tries in a row that never made a sound
  try {
    synth?.addEventListener?.('voiceschanged', () => {
      mute = 0;
    });
    synth?.getVoices();
  } catch {}
  function prime() {
    try {
      if (synth && on.voice) {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        synth.speak(u);
      }
    } catch {}
  } // phones want the first word to come from a tap
  function hush() {
    try {
      const t = talk;
      talk = null;
      if (synth && (synth.speaking || synth.pending)) synth.cancel();
      if (phone && t) phone.stop().catch(() => {});
      t?.end();
    } catch {}
  }
  function say(text) {
    let busy = false;
    try {
      busy = !!synth && (synth.speaking || synth.pending);
    } catch {}
    hush();
    const s = spoken(text),
      parts = pieces(s);
    if (!on.voice || !ctx || !(synth || phone) || !parts.length || document.hidden || mute >= 2) return Promise.resolve();
    return new Promise(done => {
      let left = parts.length,
        began = false,
        timers = [];
      const me = {
        end() {
          if (me.over) return;
          me.over = true;
          timers.forEach(clearTimeout);
          if (talk === me || !talk) duck(false);
          if (talk === me) talk = null;
          done();
        }
      };
      talk = me;
      if (phone) {
        const lang = /^en\b/i.test(navigator.language) ? navigator.language : 'en-US';
        duck(true);
        phone.speak({ text: s, lang, rate: 0.95, pitch: 1.1, volume: 1, category: 'ambient', queueStrategy: 0 }).then(
          () => {
            mute = 0;
            me.end();
          },
          () => {
            if (!me.over) mute++;
            me.end();
          }
        );
        timers.push(setTimeout(() => me.end(), 2500 + 110 * s.length)); // never wait for a voice that does not come
        return;
      }
      const go = () => {
        if (me.over || me.words) return;
        try {
          const v = voice();
          if (!v && synth.getVoices().length) return me.end();
          duck(true);
          me.words = parts.map(p => {
            const u = new SpeechSynthesisUtterance(p);
            if (v) u.voice = v;
            u.lang = v ? v.lang.replace('_', '-') : 'en-US';
            u.rate = 0.95;
            u.pitch = 1.1;
            u.onstart = () => {
              began = true;
              mute = 0;
            };
            u.onend = () => {
              if (!--left) me.end();
            };
            u.onerror = () => {
              if (!began && !me.over) mute++;
              me.end();
            };
            return u;
          }); // kept on me: Chrome forgets the end event otherwise
          if (synth.paused) synth.resume();
          me.words.forEach(u => synth.speak(u));
        } catch {
          me.end();
        }
      };
      timers.push(
        setTimeout(
          () => {
            if (!began) {
              mute++;
              try {
                synth.cancel();
              } catch {}
            }
            me.end();
          },
          1200 + 90 * s.length
        )
      ); // never wait for a voice that does not come
      let none = false;
      try {
        none = !synth.getVoices().length;
      } catch {}
      if (none) {
        try {
          synth.addEventListener('voiceschanged', go, { once: true });
        } catch {}
        timers.push(setTimeout(go, 300));
      } else if (busy) timers.push(setTimeout(go, 60));
      else go(); // some browsers drop words that follow a cancel too closely
    });
  }
  return { unlock, set, get: () => ({ ...on }), play, music, say, hush, parts: { FX, TUNES, chain, bar, spoken, pieces, voice } }; // parts: for tests
})();
