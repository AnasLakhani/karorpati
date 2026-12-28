// minis2.js: three more places to work: the balloon cart in the park, the car wash and the post round.
// Nothing here runs against a clock, every game ends with a cheer, and close() leaves nothing behind.
(() => {
  const T = THREE,
    { C, S, kit, PI, V3, PAINT, WOOD, GLOSS, GOLD, CLOTH, CHROME } = Toys,
    P = Places,
    { mix, tween, wait } = World,
    INK = '#3a2117';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    soft = k => ((k = clamp(k, 0, 1)), k * k * (3 - 2 * k)),
    times = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
    lvl = who => clamp(who.lvl | 0, 0, 2);
  const pick = a => a[Math.floor(Math.random() * a.length)],
    shuffle = a => {
      a = [...a];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
  const photos = {},
    photo = (id, fn, o) => (photos[id] ||= World.thumb(fn, o)); // small pictures for the holes at the top, taken once
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same decoration every time
  const AWAY = { x: -400, y: -400 }; // where the helping hand waits while there is nothing to show

  /* ---------- what the three games share ---------- */
  // remembers everything a game switches on; close() switches it off and settles promises that still wait for the child
  const session = set => {
    const off = [];
    let over = false;
    const s = {
      on(t, ev, fn) {
        t.addEventListener(ev, fn);
        off.push(() => t.removeEventListener(ev, fn));
      },
      every(fn) {
        off.push(World.every((dt, t) => World.set === set && fn(dt, t)));
      },
      tidy(fn) {
        off.push(fn);
      },
      get over() {
        return over;
      },
      until: fn =>
        new Promise(done => {
          if (over) return done();
          off.push(done);
          fn(done);
        }),
      close() {
        if (over) return;
        over = true;
        off.forEach(f => f());
        World.canvas.style.cursor = '';
        World.stage(null);
        set.free();
      },
      part(fn, to, o = { ao: 0 }) {
        const m = kit(fn, o);
        set.own(m.geometry);
        (to || set.scene).add(m);
        return m;
      }, // a model of its own, on the scene or on another part
      fit(fn) {
        let w = 0,
          h = 0;
        const f = () => {
          if (World.W !== w || World.H !== h) {
            const now = !w || true;
            w = World.W;
            h = World.H;
            fn(w / h, now);
          }
        };
        f();
        s.every(f);
      }, // lays the scene out again when the screen changes shape
      hint(kind, at) {
        let stop = UI.hand(kind, () => at() || AWAY);
        const end = () => {
          stop?.();
          stop = null;
        };
        off.push(end);
        return end;
      },
      holes(n, pic) {
        const p = UI.progress(n, pic);
        off.push(() => p.end());
        return p;
      }
    };
    return s;
  };
  const onButton = e => !!(document.getElementById('veil') || e.target?.closest?.('button, a, #dock')); // or the menu is open
  // words, numbers or a drawing in dark ink on a clear ground, to lay on a painted board: w x h units
  const FONT = px => `900 ${px}px Grandstander, "Baloo 2", system-ui, sans-serif`;
  const ink = (s, set, w, h, draw, res = 190) => {
    const t = World.canvasTex(Math.round(w * res), Math.round(h * res), (x, W, H) => draw(x, W, H)),
      m = new T.Mesh(
        set.own(new T.PlaneGeometry(w, h)),
        set.mat({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })
      );
    m.receiveShadow = true;
    document.fonts?.load(FONT(60)).then(
      () => {
        if (s.over) return;
        const c = t.image,
          x = c.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, c.width, c.height);
        draw(x, c.width, c.height);
        t.needsUpdate = true;
      },
      () => 0
    );
    return m;
  };
  const words = (x, text, cx, cy, px, max, color = INK) => {
    x.font = FONT(px);
    const w = x.measureText(text).width;
    if (w > max) x.font = FONT((px * max) / w);
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.fillStyle = color;
    const m = x.measureText(text);
    x.fillText(text, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }; // centred by its real ink
  const phrase = (x, parts, cx, base) => {
    const w = parts.map(p => {
        x.font = FONT(p.px);
        return x.measureText(p.t).width;
      }),
      gap = Math.min(...parts.map(p => p.px)) * 0.3;
    let a = cx - (w.reduce((p, q) => p + q, 0) + gap * (parts.length - 1)) / 2;
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    parts.forEach((p, i) => {
      x.font = FONT(p.px);
      x.fillStyle = p.c || INK;
      x.fillText(p.t, a, base);
      a += w[i] + gap;
    });
  }; // words of different sizes on one line
  const strip = (w, f, base = 0, step = 0.5) => {
    const p = [[-w, base]];
    for (let x = -w; x <= w + 0.001; x += step) p.push([x, f(x)]);
    p.push([w, base]);
    return S.poly(p);
  }; // a long cut-out whose top edge follows f
  const sky = (set, c) => {
    const m = new T.Mesh(set.own(new T.PlaneGeometry(120, 60)), set.own(new T.MeshBasicMaterial({ color: c, toneMapped: false })));
    m.position.set(0, 28, -12.7);
    set.scene.add(m);
    return m;
  }; // clear, even colour behind everything
  const bright = (set, k = 0.2) => set.own(Toys.toyMaterial({ emissive: 0xffffff, emissiveIntensity: k })); // for clouds, which should stay white in the shade
  const glide = (g, to, h, sec, turn) => {
    const p = g.position.clone();
    return tween(
      sec,
      k => {
        g.position.lerpVectors(p, to, k);
        g.position.y += Math.sin(k * PI) * h;
        turn?.(k);
      },
      'lin'
    );
  }; // along an arc

  /* ================= the balloon cart ================= */
  const HUE = {
    red: C.red,
    yellow: 0xfcc22e,
    blue: C.blue,
    green: 0x4fb357,
    purple: 0x9468d6,
    orange: C.orange,
    pink: 0xf67ca4,
    white: 0xffffff
  };
  const OTHERS = {
    red: ['yellow', 'blue', 'purple', 'white'],
    yellow: ['red', 'blue', 'purple', 'green'],
    blue: ['red', 'yellow', 'orange', 'pink'],
    green: ['blue', 'purple', 'pink', 'white'],
    purple: ['yellow', 'orange', 'white', 'green'],
    orange: ['blue', 'purple', 'white', 'green'],
    pink: ['blue', 'yellow', 'white', 'green']
  }; // colours nobody mixes up
  const BR = 0.66,
    bulb = times(21, i => {
      const a = -PI / 2 + (i / 20) * PI,
        y = Math.sin(a),
        x = Math.cos(a);
      return [Math.max(0, x * (y < 0 ? 1 - 0.13 * y * y : 1)) * BR, (y < 0 ? y * 1.27 : y * 1.05) * BR];
    });
  const bulbR = y => {
    for (let i = 1; i < bulb.length; i++)
      if (bulb[i][1] >= y) {
        const [a, b] = bulb[i - 1],
          [c, d] = bulb[i];
        return a + ((c - a) * (y - b)) / (d - b);
      }
    return 0;
  };
  const balloonShape = (g = 1) =>
    S.poly([
      ...bulb.map(([x, y]) => [x * g, y * g]),
      ...bulb
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x * g, y * g])
    ]);
  const balloon = (k, c) => {
    k.turn(bulb, { c, surf: [0, 0.1, 0], seg: 34 });
    k.turn(
      [
        [0, -1.2 * BR],
        [0.03, -1.25 * BR],
        [0.085, -1.42 * BR, 0.01],
        [0.05, -1.42 * BR],
        [0, -1.34 * BR]
      ],
      { c, surf: [0, 0.2, 0], seg: 14 }
    );
  };
  const thread = k =>
    k.tube(
      [
        [0, -0.93, 0],
        [0.05, -1.14, 0],
        [-0.06, -1.42, 0.02],
        [0.055, -1.7, 0],
        [-0.03, -1.95, -0.02],
        [0.03, -2.15, 0]
      ],
      0.014,
      { c: C.white, seg: 18, rad: 5, surf: CLOTH }
    );
  const woodStar = k => k.cut(S.star(0.34, 0.19, 5, 0.06), 0.15, { c: C.lemon, bevel: 0.025 });
  const RULE = [
    () => {
      const name = pick(Object.keys(OTHERS));
      return {
        say: `Pop the ${name} balloons!`,
        name,
        yes: times(8, () => ({ c: name })),
        no: shuffle([...OTHERS[name], ...OTHERS[name]]).map(c => ({ c }))
      };
    },
    () => {
      const up = Math.random() < 0.6,
        n = pick(up ? [4, 5, 6] : [5, 6, 7]),
        all = times(10, i => i + 1),
        eight = a => shuffle([...a, ...a, ...a]).slice(0, 8);
      return {
        say: `Pop the numbers ${up ? 'bigger' : 'smaller'} than ${n}!`,
        sign: h => [
          [[{ t: up ? 'bigger' : 'smaller', px: h * 0.3 }], 0.36],
          [
            [
              { t: 'than', px: h * 0.3 },
              { t: String(n), px: h * 0.58, c: '#2466ae' }
            ],
            0.84
          ]
        ],
        yes: spread(all.filter(v => (up ? v > n : v < n))),
        no: spread(all.filter(v => (up ? v <= n : v >= n)))
      };
    },
    () => {
      const n = pick([2, 3, 3, 4, 5]),
        all = times(n * 10, i => i + 1);
      return {
        say: `Pop the numbers in the ${n} times table!`,
        sign: h => [
          [
            [
              { t: String(n), px: h * 0.58, c: '#c8382b' },
              { t: 'times', px: h * 0.3 }
            ],
            0.5
          ],
          [[{ t: 'table', px: h * 0.3 }], 0.85]
        ],
        yes: spread(all.filter(v => v % n === 0)),
        no: spread(all.filter(v => v % n && v > 1))
      };
    }
  ];
  const spread = a => {
    const o = [];
    while (o.length < 8) o.push(...shuffle(a));
    return o.slice(0, 8).map(v => ({ v }));
  }; // eight of them, with as few repeats as possible
  Minis.add('balloon', {
    title: 'Balloon cart',
    text: 'Pop the right balloons! The sign shows you which ones.',
    go: 'Start popping',
    open(who) {
      const set = World.makeSet({ wall: 0xaee2f6, floor: 'wood', reach: 9.5 }),
        s = session(set),
        L = lvl(who),
        white = bright(set),
        G = 0.3,
        Z = -0.35,
        SC = 1.4,
        rule = RULE[L]();
      seed = 23;
      // the park, from far to near
      sky(set, 0xb5e7fb);
      set.add(
        k => {
          k.cut(
            strip(18, x => 2.3 + Math.sin(x * 0.33 + 2) * 0.75 + Math.sin(x * 0.8) * 0.15),
            0.3,
            { z: -8.6, c: 0xc3e8a8, bevel: 0.04 }
          );
          k.cut(
            strip(18, x => 1.55 + Math.sin(x * 0.4 + 0.3) * 0.5 + Math.sin(x * 1.1) * 0.1),
            0.3,
            { z: -7, c: 0xa5da85, bevel: 0.04 }
          );
          [
            [-9.5, 1.7, 1.5],
            [-7.6, 1.55, 1.2],
            [-5.2, 1.0, 1.35],
            [6.2, 1.0, 1.5],
            [8.2, 1.3, 1.2],
            [10.4, 1.5, 1.5],
            [3.4, 1.25, 1.1]
          ].forEach(([x, y, c], i) => k.at({ x, y, z: -7.2, s: c }, q => P.tree(q, i % 3)));
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      const clouds = [
        [-2.3, 7.3, 1.15],
        [2.6, 5.7, 0.85],
        [6.6, 6.6, 1.3],
        [-7.4, 5.9, 1.3],
        [1.2, 9.9, 1.1],
        [-3.2, 10.9, 0.9],
        [11, 5.4, 1],
        [-11.6, 6.8, 1.1]
      ].map(([x, y, c]) => {
        const m = set.add(
          k => {
            P.cloud(k);
            k.tube(
              [
                [0, 0.4, 0],
                [0, 12, 0]
              ],
              0.02,
              { c: C.white, seg: 2, rad: 5 }
            );
          },
          x,
          y,
          -10,
          0,
          c,
          { ao: 0, material: white }
        );
        m.castShadow = false;
        m.userData.x = x;
        return m;
      });
      set.add(
        k => {
          // lawn with mowing stripes and a sandy path
          k.cut(S.rect(31, 9, 1.5), 0.24, { rx: -PI / 2, y: G - 0.13, z: -1.7, c: 0x7cc659, bevel: 0.05 });
          times(14, i => k.box(1.08, 0.02, 8.6, { x: (i - 6.5) * 2.16, y: G - 0.012, z: -1.7, r: 0.008, c: 0x8dd06a }));
          k.cut(
            S.blobs([
              [0, 0, 1.75],
              [-1.5, 0.1, 1.1],
              [1.5, -0.1, 1.1],
              [0.5, -0.9, 1.3]
            ]),
            0.05,
            { rx: -PI / 2, y: G + 0.012, z: 0.55, c: 0xf6dfae, bevel: 0.015 }
          );
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      // back row: hedge, lamp posts with a garland of flags
      set.add(
        k => {
          times(17, i =>
            k.at({ x: (i - 8) * 1.18, z: -3.6 + Math.sin(i * 2.3) * 0.12, s: 1.9 + Math.sin(i * 1.7) * 0.2 }, q =>
              P.bush(q, i % 4 === 1 ? 2 : i % 2)
            )
          );
          [
            [-6.8, -4.4, 2.3, 0],
            [7.2, -4.3, 2.5, 1],
            [-9.4, -3.9, 2.1, 2],
            [10, -4.2, 2.2, 0]
          ].forEach(([x, z, c, v]) => k.at({ x, z, s: c }, q => P.tree(q, v)));
        },
        0,
        G,
        0
      );
      const POLE = 4.55;
      set.add(
        k =>
          [-POLE, POLE].forEach(x => {
            k.turn(
              [
                [0, 0],
                [0.26, 0, 0.04],
                [0.2, 0.2, 0.05],
                [0.09, 0.3, 0.04],
                [0.075, 4.1],
                [0, 4.1]
              ],
              { x, c: C.white, seg: 16 }
            );
            k.ball(0.17, { x, y: 4.22, c: C.gold, surf: GOLD, seg: 14 });
            [0.7, 1.6, 2.5, 3.4].forEach(y => k.peg(0.092, 0.3, { x, y, c: C.red, seg: 14, e: 0.01 }));
          }),
        0,
        G,
        -2.5
      );
      const garland = set.add(
        k => {
          const n = 15,
            f = x => 4.02 - (1 - (x / POLE) ** 2) * 0.85;
          k.tube(
            times(13, i => {
              const x = ((i - 6) / 6) * POLE;
              return [x, f(x), 0];
            }),
            0.022,
            { c: C.white, seg: 30, rad: 5, surf: CLOTH }
          );
          times(n, i => {
            const x = (i + 0.5 - n / 2) * ((POLE * 2) / n),
              c = [C.rose, C.white, C.yellow, C.white, C.sky, C.white][i % 6];
            k.at({ x, y: f(x), rz: -Math.atan(((-2 * x) / POLE ** 2) * -0.85) }, q =>
              q.cut(
                S.poly(
                  [
                    [-0.24, 0],
                    [0.24, 0],
                    [0, -0.5]
                  ],
                  0.03
                ),
                0.045,
                { c, side: c, bevel: 0.012, surf: CLOTH }
              )
            );
          });
        },
        0,
        G,
        -2.5,
        0,
        1,
        { ao: 0 }
      );
      // front row: flowers and tufts of grass, further out a bench, a picnic and a pond with ducks
      set.add(
        k => {
          const f = [C.red, C.pink, C.white, C.lilac, C.yellow];
          times(30, i => {
            const x = (i - 14.5) * 0.8 + rnd() * 0.5,
              z = i % 3 ? 1.9 + rnd() * 0.55 : -2.4 + rnd() * 0.4;
            k.at({ x, z, s: 1.3 + rnd() * 0.5, ry: rnd() * 6 }, q => P.flower(q, f[i % 5]));
          });
          times(34, i => {
            const x = (i - 16.5) * 0.72 + rnd() * 0.4,
              z = 1.75 + rnd() * 0.85;
            [-0.14, 0, 0.15].forEach((r, j) =>
              k.tube(
                [
                  [x + r * 0.4, 0, z],
                  [x + r, 0.2 + (j % 2) * 0.08, z + 0.02]
                ],
                0.035,
                { c: j % 2 ? 0x5aa945 : 0x67b84f, seg: 2, rad: 5, w: t => 1.1 - t * 0.7 }
              )
            );
          });
        },
        0,
        G,
        0
      );
      set.add(
        k => {
          // bench
          [-0.85, 0.85].forEach(x => {
            k.box(0.12, 0.5, 0.62, { x, r: 0.03, c: C.teal });
            k.at({ x, y: 0.5, z: -0.28, rx: -0.16 }, q => q.box(0.12, 0.72, 0.1, { r: 0.03, c: C.teal }));
          });
          [-0.2, 0.02, 0.24].forEach(z => k.box(2.1, 0.08, 0.19, { y: 0.5, z, r: 0.025 }));
          [0.28, 0.54].forEach((y, i) => k.at({ y: 0.5 + y, z: -0.3 - i * 0.045, rx: -0.16 }, q => q.box(2.1, 0.2, 0.07, { r: 0.025 })));
        },
        5,
        G,
        -1.2,
        -0.32,
        1.15
      );
      set.add(
        k => {
          k.cut(
            S.blobs([
              [0, 0, 1.1],
              [0.9, 0.15, 0.75],
              [-0.9, -0.1, 0.7]
            ]),
            0.07,
            { rx: -PI / 2, c: C.white, bevel: 0.02 }
          );
          k.cut(
            S.blobs([
              [0, 0, 0.98],
              [0.9, 0.15, 0.63],
              [-0.9, -0.1, 0.58]
            ]),
            0.09,
            { rx: -PI / 2, y: 0.01, c: 0x6fc4ea, surf: [0, 0.08, 0], bevel: 0.02 }
          );
          if (Things.duck)
            [
              [-0.5, 0.25, 0.6, 0.5],
              [0.7, -0.1, 0.45, -0.7]
            ].forEach(([x, z, c, r]) => k.at({ x, z, y: 0.02, s: c, ry: r }, q => Things.duck(q)));
        },
        -5.4,
        G + 0.02,
        0.2,
        0,
        1.15
      );
      // the cart that blows up balloons
      const cart = new T.Group();
      cart.position.set(0, G, Z);
      set.scene.add(cart);
      s.part(
        k => {
          k.box(1.62, 0.6, 0.95, { y: 0.44, r: 0.1, seg: 2, c: 0xf2684f });
          k.box(1.78, 0.1, 1.1, { y: 1.02, r: 0.04, seg: 1 });
          times(7, i => {
            const c = i % 2 ? C.white : C.yellow;
            k.cut(S.half(0.118), 0.05, { x: (i - 3) * 0.236, y: 1.03, z: 0.56, c, side: c, bevel: 0.012, surf: CLOTH, curve: 8 });
          });
          [-0.5, 0.5].forEach(x => [-0.52, 0.52].forEach(z => P.wheel_(k, x, 0.38, z, 0.38, C.yellow)));
          k.cut(S.star(0.2, 0.1, 5, 0.03), 0.05, { y: 0.7, z: 0.485, c: C.white, side: C.white, bevel: 0.012 });
          k.tube(
            [
              [0.78, 0.95, 0.32],
              [1.1, 1.05, 0.32],
              [1.12, 1.28, 0.32],
              [1.12, 1.28, -0.32],
              [1.1, 1.05, -0.32],
              [0.78, 0.95, -0.32]
            ],
            0.045,
            { rad: 8, seg: 26 }
          );
          k.at({ y: 1.12 }, q => {
            q.turn(
              [
                [0, 0],
                [0.36, 0, 0.05],
                [0.36, 0.4, 0.05],
                [0.27, 0.6, 0.14],
                [0.09, 0.66, 0.04],
                [0.085, 0.86, 0.02],
                [0.14, 0.9, 0.02],
                [0.14, 0.96, 0.02],
                [0, 0.96]
              ],
              { c: C.sky, surf: GLOSS, seg: 30 }
            );
            q.ring(0.362, 0.03, { y: 0.12, rx: PI / 2, c: C.gold, surf: GOLD, seg: 30 });
            q.peg(0.15, 0.06, { y: 0.3, z: 0.33, rx: PI / 2 - 0.12, c: C.white, seg: 18, e: 0.012 });
            q.at({ y: 0.3, z: 0.4, rx: -0.12 }, p => {
              p.tube(
                [
                  [0, -0.02, 0],
                  [0.055, 0.075, 0]
                ],
                0.014,
                { c: C.red, seg: 2, rad: 5 }
              );
              p.ball(0.022, { c: C.dark, seg: 6 });
            });
            q.at({ x: -0.36, y: 0.16 }, p => {
              p.tube(
                [
                  [0, 0, 0],
                  [-0.16, 0, 0]
                ],
                0.035,
                { c: C.gold, surf: GOLD, seg: 2 }
              );
              p.ring(0.09, 0.025, { x: -0.18, ry: PI / 2, c: C.red, seg: 16 });
            });
          });
        },
        cart,
        {}
      );
      const TIP = 1.12 + 0.96;
      // the sign that shows what to pop
      const post = new T.Group();
      post.position.set(-1.93, G, 0.25);
      set.scene.add(post);
      s.part(
        k => {
          k.peg(0.085, 1.5, { seg: 14 });
          k.ball(0.24, { y: 0.02, sy: 0.5, c: 0x6cbf52, seg: 12 });
        },
        post,
        {}
      );
      const board = new T.Group();
      board.position.y = L ? 1.95 : 2.05;
      post.add(board);
      if (!L) {
        s.part(k => {
          const c = HUE[rule.name];
          k.cut(balloonShape(1.16), 0.09, { c: C.white === c ? C.sky : C.white, bevel: 0.02 });
          k.cut(balloonShape(0.98), 0.14, { z: 0.05, c, side: c, surf: GLOSS, bevel: 0.045 });
          k.ball(0.12, { x: -0.26, y: 0.3, z: 0.12, sx: 0.62, sy: 1.15, sz: 0.12, rz: -0.5, c: C.white, seg: 14 });
          k.box(1.32, 0.46, 0.1, { y: -1.36, z: 0.16, r: 0.045, c: C.cream });
          k.box(1.42, 0.56, 0.08, { y: -1.41, z: 0.12, r: 0.04 });
        }, board);
        const w = ink(s, set, 1.22, 0.42, (x, W, H) => words(x, rule.name, W / 2, H / 2, H * 0.92, W * 0.92));
        w.position.set(0, -1.13, 0.213);
        board.add(w);
      } else {
        s.part(k => {
          k.cut(S.rect(2.02, 1.72, 0.36), 0.09, { bevel: 0.02 });
          k.cut(S.rect(1.84, 1.54, 0.29), 0.1, { z: 0.03, c: C.cream, bevel: 0.02 });
          [
            [-0.82, 0.67],
            [0.82, 0.67],
            [-0.82, -0.67],
            [0.82, -0.67]
          ].forEach(([x, y]) => k.ball(0.04, { x, y, z: 0.08, sz: 0.5, c: C.gold, surf: GOLD, seg: 8 }));
        }, board);
        const w = ink(s, set, 1.8, 1.5, (x, W, H) => rule.sign(H).forEach(([parts, y]) => phrase(x, parts, W / 2, H * y)));
        w.position.z = 0.085;
        board.add(w);
      }
      const a = set.actor(who.kind, 1.72, G, 0.3, -0.3, SC);

      // balloons, painted once per colour
      const skins = {},
        skin = c => (skins[c] ||= set.own(kit(k => balloon(k, HUE[c]), { ao: 0 }).geometry)),
        string = set.own(kit(thread, { ao: 0 }).geometry),
        starG = set.own(kit(woodStar, { ao: 0 }).geometry);
      const PR = 0.46,
        plate = set.own(new T.RingGeometry(0.001, PR, 40, 7));
      {
        const p = plate.attributes.position,
          n = plate.attributes.normal,
          v = V3();
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i) + 0.02,
            r = bulbR(y),
            q = (bulbR(y + 0.02) - bulbR(y - 0.02)) / 0.04,
            z = Math.sqrt(Math.max(0, r * r - x * x));
          p.setXYZ(i, x, y, z + 0.012);
          v.set(x, -r * q, z).normalize();
          n.setXYZ(i, v.x, v.y, v.z);
        }
      }
      const paint = (x, W, H, v) => {
        x.fillStyle = '#fff4dc';
        x.fillRect(0, 0, W, H);
        words(x, String(v), W / 2, H / 2, H * (v > 9 ? 0.62 : 0.74), W * 0.8);
      };
      const smile = L
        ? null
        : set.mat({
            map: World.canvasTex(192, 192, x => {
              x.strokeStyle = INK;
              x.lineWidth = 13;
              x.lineCap = 'round';
              [
                [62, 74],
                [130, 74]
              ].forEach(([a, b]) => {
                x.beginPath();
                x.arc(a, b + 8, 15, PI * 1.12, PI * 1.88);
                x.stroke();
              });
              x.beginPath();
              x.arc(96, 98, 34, PI * 0.14, PI * 0.86);
              x.stroke();
            }),
            transparent: true,
            opacity: 0,
            roughness: 0.5,
            polygonOffset: true,
            polygonOffsetFactor: -2
          });
      const make = q => {
        // one balloon: body, string and, for the older ones, its number
        const g = new T.Group(),
          c = q.c || pick(['red', 'yellow', 'blue', 'green', 'purple', 'orange', 'pink']),
          m = new T.Mesh(skin(c), Toys.material),
          t = new T.Mesh(string, Toys.material);
        m.castShadow = true;
        g.add(m, t);
        let face = null;
        if (q.v) {
          const f = World.canvasTex(192, 192, (x, W, H) => paint(x, W, H, q.v));
          document.fonts?.load(FONT(60)).then(
            () => {
              if (!s.over) {
                paint(f.image.getContext('2d'), 192, 192, q.v);
                f.needsUpdate = true;
              }
            },
            () => 0
          );
          g.add(new T.Mesh(plate, set.mat({ map: f, roughness: 0.45 })));
        } else if (smile) {
          face = new T.Mesh(plate, smile.clone());
          set.own(face.material);
          face.visible = false;
          g.add(face);
        }
        set.scene.add(g);
        return { ...q, c, g, m, t, face, yes: q.yes, age: 0, wob: 0, ph: Math.random() * 6 };
      };

      // which part of the park is on screen, and how the scene sits in it
      let wide = 2,
        top = 9;
      s.fit(A => {
        const V = Math.max(World.H < 480 ? 8.1 : 9.2, 6 / A);
        set.look({ x: 0, y: V / 2 - 0.62, z: 0, w: 6, h: V, p: 0.13 }, true);
      });
      World.stage(set);
      let live = false,
        hint = null,
        popped = 0,
        gap = 0,
        party = 0,
        done = null,
        sel = null;
      const queue = [],
        air = [],
        got = [];
      const at = b => World.toScreen(b.g.position),
        lane = (() => {
          let last = [],
            side = 1;
          return () => {
            let x = 0;
            side = -side;
            for (let i = 0; i < 24; i++) {
              x = side * (0.12 + Math.random() * 0.88);
              if (last.every(v => Math.abs(v - x) > 0.42)) break;
            }
            last = [x, ...last].slice(0, 2);
            return x;
          };
        })();
      const launch = q => {
        const b = make(q);
        b.x = lane();
        b.g.scale.setScalar(0.02);
        b.g.position.set(0, G + TIP, Z);
        air.push(b);
        return b;
      };
      let puff = 0,
        wag = 0; // the cart puffs, the sign wiggles
      s.every((dt, t) => {
        const e = World.onPlane(World.W, World.H / 2, 'z', Z),
          u = World.onPlane(World.W / 2, 0, 'z', Z);
        if (e && u) {
          wide = Math.min(4.3, Math.abs(e.x) - BR - 0.22);
          top = u.y;
        }
        clouds.forEach((m, i) => (m.position.x = m.userData.x + Math.sin(t * 0.13 + i * 1.9) * 0.4));
        garland.rotation.x = Math.sin(t * 1.1) * 0.05;
        if ((live || party) && (queue.length || party) && (gap -= dt) <= 0 && air.length < (party ? 12 : 4)) {
          if (party) {
            party--;
            gap = 0.24;
            const b = launch({ c: ['red', 'yellow', 'blue', 'green', 'purple', 'orange', 'pink'][party % 7], fun: true });
            b.x = (party % 2 ? 1 : -1) * (0.25 + ((party * 0.37) % 0.75));
            b.deep = ((party % 5) - 2) * 0.22;
          } else {
            gap = 1.72;
            launch(queue.shift());
          }
        }
        let blow = 0;
        for (const b of [...air]) {
          b.age += dt;
          const G1 = b.fun ? 0.34 : 1.05,
            k = clamp(b.age / G1, 0, 1),
            f = Math.max(0, b.age - G1),
            rise = (top + BR * 1.7 - G - TIP) / (b.fun ? 3.2 : 7),
            sc = k < 1 ? 0.06 + 0.94 * (1 - (1 - k) ** 2) + Math.sin(k * PI * 5) * 0.025 * k : 1;
          if (k < 1) blow = 1;
          const up = f < 0.8 ? (f * f) / 1.6 : f - 0.4,
            sway = Math.sin(b.age * 1.25 + b.ph) * 0.16 * soft(f / 1.6);
          b.g.position.set(
            b.x * wide * soft(f / (b.fun ? 1.5 : 4)) + sway,
            G + TIP + 1.42 * BR * sc + up * rise,
            Z + soft(f) * (b.fun ? b.deep : 0.25)
          );
          b.wob = Math.max(0, b.wob - dt * 0.85);
          const w = Math.sin(b.wob * 26) * b.wob;
          b.g.rotation.z = -Math.cos(b.age * 1.25 + b.ph) * 0.07 * soft(f / 1.6) + w * 0.2;
          b.t.rotation.z = Math.sin(b.age * 1.25 + b.ph - 0.7) * 0.16 - w * 0.3;
          b.t.scale.y = k;
          b.g.scale.set(sc * (1 + w * 0.1), sc * (1 - w * 0.1), sc);
          if (b.face?.visible) {
            b.smile = Math.min(1, b.smile + dt * 6);
            b.face.material.opacity = b.smile;
          }
          if (b.g.position.y > top + BR * 1.6) {
            drop(b);
            if (b.yes && !b.fun) holes?.miss();
          }
        }
        puff += ((blow ? Math.sin(t * 15) * 0.5 + 0.5 : 0) - puff) * Math.min(1, dt * 12);
        cart.scale.set(1 + puff * 0.012, 1 - puff * 0.018, 1 + puff * 0.012);
        wag = Math.max(0, wag - dt);
        board.rotation.z = Math.sin(t * 1.3) * 0.02 + Math.sin(wag * 17) * wag * 0.13;
        if (sel && !air.includes(sel)) sel = near(sel.g.position);
        mark.visible = !!sel && live;
        if (mark.visible) {
          mark.position.copy(sel.g.position);
          mark.position.y -= 0.06;
          mark.scale.setScalar((1 + Math.sin(t * 5) * 0.03) * sel.g.scale.z);
        }
        if (live && !queue.length && !air.length) {
          live = false;
          done?.();
        }
      });
      const drop = b => {
        air.splice(air.indexOf(b), 1);
        set.scene.remove(b.g);
      };
      const near = p => air.filter(b => b.age > 0.6).sort((a, b) => a.g.position.distanceTo(p) - b.g.position.distanceTo(p))[0] || null;
      const mark = s.part(k => {
        k.ring(BR * 1.34, 0.06, { sy: 1.13, c: C.white, seg: 44 });
        k.ring(BR * 1.34, 0.035, { sy: 1.13, z: -0.05, s: 1.055, c: C.dark, seg: 44 });
      });
      mark.visible = false;
      let holes = null,
        cheering = false;
      const cheer = async () => {
        if (cheering) return;
        cheering = true;
        await a.cheer(1);
        cheering = false;
      };
      const tap = b => {
        if (b.age < 0.35 && !b.fun) return;
        const p = b.g.position.clone();
        if (b.yes || b.fun) {
          air.splice(air.indexOf(b), 1);
          Sound.play('pop');
          World.burst(p, HUE[b.c], b.fun ? 10 : 16);
          const z = b.g.scale.x;
          tween(0.1, k => b.g.scale.setScalar(z * (1 + k * 0.24)), 'out').then(() => set.scene.remove(b.g));
          if (b.fun) return;
          popped++;
          holes?.good();
          hint?.();
          hint = null;
          star(p, popped);
          cheer();
        } else {
          b.wob = 1;
          Sound.play('boing');
          wag = 1;
          if (b.face) {
            b.face.visible = true;
            b.smile = 0;
          }
        }
      };
      const star = async (p, n) => {
        // a wooden star drops out, bounces and stays on the path
        const m = new T.Mesh(starG, Toys.material);
        m.castShadow = m.receiveShadow = true;
        m.position.copy(p);
        set.scene.add(m);
        const free = times(8, i => i).filter(i => !got.includes(i)),
          slot = i => (i - 3.5) * 0.62,
          i = free.sort((a, b) => Math.abs(slot(a) - p.x) - Math.abs(slot(b) - p.x))[0];
        got.push(i);
        const y = G + 0.3,
          x1 = slot(i),
          z1 = 1.62 + (i % 2) * 0.12,
          spin = (p.x > x1 ? 1 : -1) * (PI * 2),
          sec = 0.42 + Math.sqrt(Math.max(0.1, p.y - y)) * 0.2;
        await tween(
          sec,
          k => {
            m.position.set(mix(p.x, x1, k), mix(p.y, y, k * k), mix(p.z, z1, k));
            m.rotation.z = spin * k;
          },
          'lin'
        );
        if (s.over) return;
        Sound.play('coin', n);
        await tween(
          0.62,
          k => {
            const h = k < 0.62 ? Math.sin((k / 0.62) * PI) * 0.5 : Math.sin(((k - 0.62) / 0.38) * PI) * 0.14;
            m.position.y = y + h;
            m.rotation.z = Math.sin(k * PI * 4) * 0.16 * (1 - k);
          },
          'lin'
        );
        m.rotation.z = 0;
      };
      s.on(window, 'pointerdown', e => {
        if (onButton(e)) return;
        const x = e.clientX,
          y = e.clientY;
        let best = null,
          bd = 1e9;
        for (const b of air) {
          const p = at(b),
            q = World.toScreen(b.g.position.clone().setX(b.g.position.x + BR * b.g.scale.x)),
            r = Math.max(60, Math.abs(q.x - p.x) + 16),
            d = Math.hypot(p.x - x, p.y - y);
          if (d < r && d < bd) {
            bd = d;
            best = b;
          }
        }
        if (best) return tap(best);
        const p = World.onPlane(x, y, 'z', 0.3);
        if (p && Math.abs(p.x - post.position.x) < 0.95 && p.y < 3.2 && p.y > 0.3) {
          wag = 1;
          Sound.play('tap');
          if (live) Sound.say(rule.say);
        } else if (p && Math.abs(p.x - a.g.position.x) < 0.8 && p.y < 2.6 && p.y > 0.2) cheer();
      });
      s.on(window, 'keydown', e => {
        if (!live || onButton(e)) return;
        const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (D) {
          e.preventDefault();
          if (!sel) {
            sel = near(V3(0, 5, Z));
            return;
          }
          const o = sel.g.position;
          let best = null,
            bq = 1e9;
          for (const b of air) {
            if (b === sel || b.age < 0.6) continue;
            const x = b.g.position.x - o.x,
              y = b.g.position.y - o.y,
              f = x * D[0] + y * D[1],
              q = f + Math.abs(x * D[1] + y * D[0]) * 0.8;
            if (f > 0.05 && q < bq) {
              bq = q;
              best = b;
            }
          }
          if (best) {
            sel = best;
            Sound.play('tap');
          }
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (sel) tap(sel);
          else sel = near(V3(0, 5, Z));
        }
      });
      return {
        set,
        a,
        rule,
        air,
        tap,
        get live() {
          return live;
        },
        async play() {
          const yes = rule.yes.map(q => ({ ...q, yes: true })),
            no = rule.no.map(q => ({ ...q }));
          queue.push(yes.shift());
          let run = 1;
          while (yes.length || no.length) {
            const last = queue[queue.length - 1].yes,
              y = !yes.length ? false : !no.length ? true : run > 1 ? !last : Math.random() < yes.length / (yes.length + no.length);
            run = y === !!last ? run + 1 : 1;
            queue.push((y ? yes : no).shift());
          }
          holes = s.holes(8, photo('star', woodStar, { az: 0.3, el: 0.12 }));
          Sound.say(rule.say);
          wag = 1;
          hint = s.hint('tap', () => {
            for (const b of air)
              if (b.yes && b.age > 1.3) {
                const p = at(b);
                if (p.y > 105) return p;
              }
          });
          await wait(0.7);
          await s.until(f => {
            done = f;
            live = true;
          });
          if (s.over) return 1;
          hint?.();
          hint = null;
          await wait(0.35);
          if (s.over) return 1;
          Sound.play('cheer');
          party = 9;
          gap = 0;
          a.mood = 'happy';
          await a.cheer(4);
          await wait(0.4);
          a.mood = 'idle';
          holes.end();
          return popped >= 7 ? 3 : popped >= 4 ? 2 : 1;
        },
        close: s.close
      };
    }
  });
  /* ================= the car wash ================= */
  // The car is one smooth shape given by a distance: how far is a point from its skin? Body, windows, mud and sponge all follow it.
  const slab = (x, y, z, a, b, c, r) => {
    const u = Math.abs(x) - a + r,
      v = Math.abs(y) - b + r,
      w = Math.abs(z) - c + r;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r;
  };
  const shell = (x, y, z) => {
    const q = 1 + Math.max(0, y - 1.05) * 0.2,
      a = slab(x, y - 0.84, z * (1 + Math.max(0, x - 0.9) * 0.1), 1.78, 0.45, 0.86, 0.38),
      b = slab((x + 0.22) * q, y - 1.42, z * q, 1.12, 0.68, 0.82, 0.42),
      h = Math.max(0.34 - Math.abs(a - b), 0) / 0.34;
    return Math.min(a, b) - h * h * 0.085;
  };
  const WHEEL = { x: 1.04, y: 0.44, z: 0.84, r: 0.44 },
    tread = (x, y, z) => {
      const u = Math.hypot(Math.abs(x) - WHEEL.x, y - WHEEL.y) - WHEEL.r + 0.07,
        v = Math.abs(Math.abs(z) - WHEEL.z) - 0.15 + 0.07;
      return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.07;
    };
  const whole = (x, y, z) => Math.min(shell(x, y, z), tread(x, y, z));
  const march = (o, d, f = shell, far = 9) => {
    let t = 0,
      best = 1e9,
      bt = 0;
    for (let i = 0; i < 90; i++) {
      const q = f(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
      if (q < best) {
        best = q;
        bt = t;
      }
      if (q < 0.002) break;
      t += q * 0.92;
      if (t > far) break;
    }
    return { t: bt, gap: best };
  }; // walks along a line until it touches; otherwise tells where it came closest
  const slope = (p, f = shell, n = V3()) => {
    const e = 0.012;
    return n
      .set(
        f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z),
        f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z),
        f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)
      )
      .normalize();
  };
  const lay = (ax, d, u, v) => {
    const o = ax === 'z' ? V3(u, v, d * 2) : ax === 'x' ? V3(d * 3, v, u) : V3(u, 3.4, v),
      q = ax === 'z' ? V3(0, 0, -d) : ax === 'x' ? V3(-d, 0, 0) : V3(0, -1, 0);
    const h = march(o, q);
    lay.gap = h.gap;
    return o.addScaledVector(q, h.t);
  }; // puts a point on the car, coming from one side; gap tells how far it missed
  // a patch that lies on the car: ax and d say from which side, u v is its middle, out(angle) its outline
  const skin = ({ ax, d = 1, u, v, out, rings = 5, seg = 36, lift = 0.02, side = 0.93 }, A = { P: [], N: [], I: [] }) => {
    // flat on top, with a narrow bevelled rim
    const b = A.P.length / 3,
      c = lay(ax, d, u, v),
      cn = slope(c),
      w = V3(),
      at = (i, j) => b + i * (seg + 1) + j,
      pt = i => V3(A.P[i * 3], A.P[i * 3 + 1], A.P[i * 3 + 2]);
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= seg; j++) {
        const last = i === rings,
          q = last ? 1 : (i / (rings - 1)) * side,
          [x, y] = out((j / seg) * PI * 2),
          p = lay(ax, d, u + x * q, v + y * q),
          n = slope(p);
        if (i) w.copy(p).sub(c).addScaledVector(n, -w.dot(n)).normalize();
        p.addScaledVector(n, last ? -0.008 : lift);
        if (last) n.addScaledVector(w, 1.3).normalize();
        else if (i === rings - 1) n.addScaledVector(w, 0.25).normalize();
        A.P.push(p.x, p.y, p.z);
        A.N.push(n.x, n.y, n.z);
      }
    const o = pt(at(1, 0)),
      flip =
        pt(at(2, 0))
          .sub(o)
          .cross(pt(at(2, 1)).sub(o))
          .dot(cn) < 0;
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const p = at(i, j),
          q = at(i + 1, j),
          r = at(i, j + 1),
          t = at(i + 1, j + 1);
        flip ? A.I.push(p, r, q, q, r, t) : A.I.push(p, q, r, q, t, r);
      }
    return A;
  };
  const mesh3 = A => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
    g.setIndex(A.I);
    return g;
  };
  const oval =
    (a, b, n = 4) =>
    t => {
      const c = Math.cos(t),
        s = Math.sin(t),
        r = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
      return [c * r * a, s * r * b];
    }; // from round (2) to nearly square (8)
  const hull = (() => {
    let g;
    return () => {
      if (g) return g;
      g = new T.BoxGeometry(2, 2, 2, 52, 28, 34);
      const P = g.attributes.position,
        N = g.attributes.normal,
        c = V3(-0.06, 0.98, 0),
        v = V3(),
        o = V3();
      for (let i = 0; i < P.count; i++) {
        v.set(P.getX(i) * 1.9, P.getY(i) * 1.12, P.getZ(i) * 0.95);
        o.copy(c).addScaledVector(v, 1.2);
        v.normalize().negate();
        o.addScaledVector(v, march(o, v).t);
        P.setXYZ(i, o.x, o.y, o.z);
        slope(o, shell, v);
        N.setXYZ(i, v.x, v.y, v.z);
      }
      return g;
    };
  })();
  const lamp = e => {
    const p = lay('x', 1, e * 0.49, 0.9),
      n = slope(p);
    p.a = -Math.atan2(n.z, n.x) * 0.8;
    return p;
  }; // where a headlight sits and which way it looks
  const bigCar = (k, c, dark) => {
    k.add(hull(), { c, surf: [0, 0.2, 0] });
    const on = (o, m) => k.add(mesh3(skin(o)), m),
      glass = { c: 0xbfe9f8, surf: [0, 0.08, 0] },
      frame = { c: C.white };
    [-1, 1].forEach(d => {
      // each side: wheel arch, windows with white frames, door, wheels
      [-1, 1].forEach(e =>
        on(
          {
            ax: 'z',
            d,
            u: e * WHEEL.x,
            v: 0.5,
            out: t => {
              const [x, y] = oval(0.53, 0.53, 2)(t);
              return [x, Math.max(-0.02, y)];
            },
            rings: 4,
            seg: 34,
            lift: 0.014,
            side: 0.96
          },
          { c: 0x3b2b2a }
        )
      );
      [
        [0.3, 0.4],
        [-0.62, 0.4]
      ].forEach(([u, a]) => {
        on({ ax: 'z', d, u, v: 1.58, out: oval(a + 0.05, 0.32, 5), lift: 0.02 }, frame);
        on({ ax: 'z', d, u, v: 1.58, out: oval(a - 0.02, 0.25, 5), lift: 0.036 }, glass);
      });
      const line = pts =>
        k.tube(
          pts.map(([u, v]) => {
            const p = lay('z', d, u, v);
            return [p.x, p.y, p.z + d * 0.008];
          }),
          0.013,
          { c: dark, seg: 26, rad: 5 }
        );
      line([
        [-0.15, 1.2],
        [-0.15, 0.9],
        [-0.13, 0.62],
        [0.05, 0.56],
        [0.5, 0.56],
        [0.68, 0.62],
        [0.76, 0.85],
        [0.77, 1.05],
        [0.77, 1.2]
      ]);
      const h = lay('z', d, 0, 1.06);
      k.tube(
        [
          [h.x - 0.02, h.y, h.z + d * 0.035],
          [h.x + 0.15, h.y, h.z + d * 0.035]
        ],
        0.026,
        { c: C.gold, surf: GOLD, seg: 3 }
      );
      [-1, 1].forEach(e =>
        k.at({ x: e * WHEEL.x, y: WHEEL.y, z: d * WHEEL.z, rx: PI / 2 }, q => {
          q.turn(
            [
              [0, -0.15],
              [WHEEL.r, -0.15, 0.09],
              [WHEEL.r, 0.15, 0.09],
              [0, 0.15]
            ],
            { c: 0x4a3732, surf: [0, 0.8, 0], seg: 30 }
          );
          q.turn(
            [
              [0, d * 0.13],
              [0.27, d * 0.13, 0.02],
              [0.25, d * 0.18, 0.02],
              [0, d * 0.18]
            ],
            { seg: 26 }
          );
          q.turn(
            [
              [0, d * 0.16],
              [0.12, d * 0.16, 0.02],
              [0.1, d * 0.225, 0.03],
              [0, d * 0.235]
            ],
            { c: C.yellow, seg: 18 }
          );
        })
      );
    });
    [1, -1].forEach(d => {
      on({ ax: 'x', d, u: 0, v: 1.63, out: oval(0.62, 0.285, 5), lift: 0.02 }, frame);
      on({ ax: 'x', d, u: 0, v: 1.63, out: oval(0.55, 0.215, 5), lift: 0.036 }, glass);
      k.tube(
        times(9, i => {
          const z = ((i - 4) / 4) * 0.74,
            p = lay('x', d, z, 0.5);
          return [p.x + d * 0.05, p.y, z];
        }),
        0.085,
        { c: C.white, seg: 18 }
      );
    });
    k.tube(
      times(9, i => {
        const z = ((i - 4) / 4) * 0.34,
          p = lay('x', 1, z, 0.66 + 0.11 * (z / 0.34) ** 2);
        return [p.x + 0.012, p.y, p.z];
      }),
      0.032,
      { c: C.dark, seg: 16, rad: 7 }
    );
    [-1, 1].forEach(e => {
      const p = lamp(e);
      k.at({ x: p.x - 0.03, y: p.y, z: p.z, ry: p.a, rz: -PI / 2 }, q =>
        q.turn(
          [
            [0, 0],
            [0.235, 0, 0.02],
            [0.235, 0.07, 0.03],
            [0.19, 0.08],
            [0, 0.06]
          ],
          { c: C.white, seg: 30 }
        )
      );
      on({ ax: 'x', d: 1, u: e * 0.63, v: 0.6, out: oval(0.095, 0.06, 2), rings: 3, seg: 20, lift: 0.01 }, { c: 0xf58f8f });
      const r = lay('x', -1, e * 0.6, 0.9);
      k.at({ x: r.x + 0.02, y: r.y, z: r.z, rz: PI / 2 }, q =>
        q.turn(
          [
            [0, 0],
            [0.13, 0, 0.02],
            [0.12, 0.07, 0.04],
            [0, 0.09]
          ],
          { c: 0xd7382c, surf: GLOSS, seg: 20 }
        )
      );
    });
    k.tube(
      [
        [-1.7, 0.42, 0.45],
        [-2.0, 0.42, 0.45]
      ],
      0.05,
      { c: C.grey, surf: CHROME, seg: 3 }
    );
    const p = lay('y', 1, 0.72, -0.62);
    k.tube(
      [
        [p.x, p.y - 0.02, p.z],
        [p.x - 0.06, p.y + 0.55, p.z],
        [p.x - 0.16, p.y + 1.05, p.z]
      ],
      0.016,
      { c: C.dark, seg: 6, rad: 5 }
    );
    k.ball(0.065, { x: p.x - 0.16, y: p.y + 1.08, z: p.z, c: C.red, seg: 12 });
  };
  const SPLATS = [
    ['z', 1, 0.98, 1.05, 0.33],
    ['z', 1, 0.1, 0.82, 0.3],
    ['z', 1, -0.62, 1.5, 0.3],
    ['x', -1, 0.12, 1.12, 0.32],
    ['x', -1, -0.4, 1.62, 0.27],
    ['z', -1, -1.18, 1.02, 0.31],
    ['z', -1, -0.12, 0.8, 0.31],
    ['z', -1, 0.3, 1.52, 0.3],
    ['x', 1, -0.05, 1.08, 0.3],
    ['x', 1, 0.3, 1.62, 0.27],
    ['y', 1, -0.62, 0.16, 0.36],
    ['y', 1, 1.24, -0.2, 0.32]
  ]; // from which side, where on the car, how big
  const toot = Sound.parts?.FX;
  if (toot && !toot.toot)
    toot.toot = (c, d, t) =>
      [
        [0, 0.12],
        [0.21, 0.3]
      ].forEach(([w, len]) =>
        [392, 494].forEach((f, i) => {
          const o = c.createOscillator(),
            q = c.createBiquadFilter(),
            g = c.createGain(),
            a = t + w;
          o.type = 'sawtooth';
          o.frequency.value = f;
          q.type = 'lowpass';
          q.frequency.value = 1250;
          g.gain.setValueAtTime(0, a);
          g.gain.linearRampToValueAtTime(0.085 - i * 0.02, a + 0.025);
          g.gain.setValueAtTime(0.085 - i * 0.02, a + len);
          g.gain.linearRampToValueAtTime(0, a + len + 0.07);
          o.connect(q);
          q.connect(g);
          g.connect(d);
          o.start(a);
          o.stop(a + len + 0.1);
        })
      ); // a small friendly horn
  Minis.add('carwash', {
    title: 'Car wash',
    text: 'This car is so muddy! Rub it with the sponge until it shines.',
    go: 'Start washing',
    open(who) {
      const set = World.makeSet({ wall: 0xfde7b4, floor: null, reach: 7.5 }),
        s = session(set),
        SC = 1.35,
        H0 = 0.36;
      seed = 41;
      // the hall: tiles on the wall and the floor
      const tiles = (w, h, tone, line, gap) =>
        World.canvasTex(
          512,
          512,
          (x, W) => {
            const n = 8,
              q = W / n;
            x.fillStyle = line;
            x.fillRect(0, 0, W, W);
            for (let i = 0; i < n; i++)
              for (let j = 0; j < n; j++) {
                x.fillStyle = tone[Math.floor(rnd() * tone.length)];
                const tile = [i * q + gap, j * q + gap, q - gap * 2, q - gap * 2];
                x.beginPath();
                if (x.roundRect) x.roundRect(...tile, 7);
                else x.rect(...tile); // Safari 15
                x.fill();
              }
          },
          { repeat: [w, h] }
        );
      const flat = (w, h, m, x, y, z, rx = 0) => {
        const q = new T.Mesh(set.own(new T.PlaneGeometry(w, h)), m);
        q.position.set(x, y, z);
        q.rotation.x = rx;
        q.receiveShadow = true;
        set.scene.add(q);
        return q;
      };
      flat(
        48,
        32,
        set.mat({ map: tiles(6, 4, ['#cfe6e4', '#d8ecea', '#c9e2e1', '#d3e9e6'], '#eef7f4', 3), roughness: 0.35 }),
        0,
        0,
        10,
        -PI / 2
      );
      flat(
        48,
        4.6,
        set.mat({ map: tiles(12, 1.15, ['#8fd3dc', '#9ad9e0', '#86cdd8', '#a5dee3'], '#dff4f3', 3.5), roughness: 0.3 }),
        0,
        2.3,
        -4.2
      );
      flat(48, 16, set.mat({ color: 0xfde7b4 }), 0, 12.6, -4.2);
      // the arch: striped posts, a yellow roof with shower heads, two fluffy rollers and a curtain of cloth strips
      const AX = 2.3,
        AZ = -2.15,
        RED = 0xf0614c;
      set.add(k => {
        [-1, 1].forEach(d => {
          k.box(1, 0.16, 1.15, { x: d * AX, z: AZ, r: 0.05 });
          k.box(0.46, 3.8, 0.56, { x: d * (AX + 0.2), y: 0.14, z: AZ - 0.1, r: 0.1, seg: 2, c: 0x2f86d0 });
          times(5, i => k.box(0.48, 0.24, 0.58, { x: d * (AX + 0.2), y: 0.46 + i * 0.68, z: AZ - 0.1, r: 0.05, c: C.white }));
        });
        k.box(5.7, 0.78, 1.2, { y: 3.8, z: AZ, r: 0.17, seg: 3, c: C.yellow });
        times(12, i => {
          const c = i % 2 ? C.white : RED;
          k.cut(S.half(0.232), 0.07, { x: (i - 5.5) * 0.465, y: 3.86, z: AZ + 0.6, c, side: c, bevel: 0.015, surf: CLOTH, curve: 10 });
        });
        [-1.35, -0.45, 0.45, 1.35].forEach(x =>
          k.turn(
            [
              [0, 0],
              [0.05, 0],
              [0.05, -0.12],
              [0.17, -0.2, 0.02],
              [0.17, -0.27],
              [0, -0.27]
            ],
            { x, y: 3.82, z: AZ + 0.25, c: C.grey, surf: CHROME, seg: 18 }
          )
        );
        [
          [-2.35, 0.85],
          [2.35, 0.85]
        ].forEach(([x, q]) =>
          k.turn(
            [
              [0, 0],
              [0.2, 0.05, 0.1],
              [0.23, 0.22, 0.1],
              [0.09, 0.46, 0.1],
              [0, 0.64]
            ],
            { x, y: 4.6, z: AZ, s: q, c: 0x4fb3ec, surf: GLOSS, seg: 20 }
          )
        );
      });
      const board = ink(s, set, 3.4, 0.62, (x, W, H) => words(x, 'Car wash', W / 2, H / 2, H * 0.96, W * 0.96));
      board.position.set(0, 4.27, AZ + 0.606);
      set.scene.add(board);
      const rollers = [-1, 1].map(d => {
        const g = s.part(k => {
          k.peg(0.09, 3.5, { seg: 10, c: C.grey, surf: CHROME });
          times(9, i => {
            const c = [C.rose, C.white, 0x62b5ea][i % 3];
            k.cut(S.star(0.4, 0.28, 13, 0), 0.345, { rx: -PI / 2, y: 0.3 + i * 0.35, ry: i * 0.13, c, side: c, bevel: 0.03, surf: CLOTH });
          });
        });
        g.position.set(d * (AX - 0.52), 0.14, AZ + 0.02);
        return g;
      });
      const cloth = [C.white, 0xa9e0ee].map(c =>
          set.own(kit(k => k.box(0.4, 2.2, 0.045, { y: -2.2, r: 0.02, c, surf: CLOTH }), { ao: 0 }).geometry)
        ),
        strips = times(7, i => {
          const m = new T.Mesh(cloth[i % 2], Toys.material);
          m.position.set((i - 3) * 0.425, 3.84, AZ - 0.3);
          m.castShadow = m.receiveShadow = true;
          set.scene.add(m);
          return m;
        });
      // things around it; the animal and its bucket find their place in fit()
      set.add(
        k => {
          k.turn(
            [
              [0, 0],
              [2.36, 0, 0.06],
              [2.36, 0.17, 0.06],
              [2.2, 0.21],
              [0, 0.21]
            ],
            { c: 0x4aa6d8, seg: 64 }
          );
          [
            [-3.1, 3.3, 0.55, 0.3],
            [2.6, 5.1, 0.7, 0.36],
            [-0.7, 5.9, 0.5, 0.24],
            [4.3, 3.0, 0.8, 0.4],
            [-5.2, 3.4, 0.7, 0.4]
          ].forEach(([x, z, a, b]) =>
            k.cut(
              S.blobs([
                [0, 0, a],
                [a * 0.7, 0.06, b],
                [-a * 0.7, -0.05, b]
              ]),
              0.02,
              { rx: -PI / 2, y: 0.008, x, z, sy: 0.55, c: 0xa9e2f0, surf: [0, 0.03, 0.1], bevel: 0.008 }
            )
          );
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      set.add(k => {
        // left: tyres, a shelf with soap; right: towels, a hose, a cone; further out more of both
        const tyre = (x, y, z, r = 0.62) =>
          k.turn(
            [
              [r * 0.5, 0, 0.04],
              [r, 0, 0.12],
              [r, 0.36, 0.12],
              [r * 0.5, 0.36, 0.04],
              [r * 0.5, 0]
            ],
            { x, y, z, c: 0x4a3732, surf: [0, 0.8, 0], seg: 26 }
          );
        [
          [-4.7, 0],
          [-4.62, 0.36],
          [-4.74, 0.72],
          [-6.1, 0],
          [-6.02, 0.36]
        ].forEach(([x, y]) => tyre(x, y, -2.7));
        k.box(3.1, 0.12, 0.62, { x: -5.4, y: 2.45, z: -3.86, r: 0.03 });
        [-6.6, -4.2].forEach(x => k.at({ x, y: 2.18, z: -3.95 }, q => q.box(0.1, 0.3, 0.42, { r: 0.03 })));
        [
          [-6.55, 0x7cc94f, 0.5],
          [-6.05, C.rose, 0.66],
          [-5.5, C.yellow, 0.44],
          [-4.98, 0x62b5ea, 0.62],
          [-4.42, C.lilac, 0.5]
        ].forEach(([x, c, h], i) => {
          k.turn(
            [
              [0, 0],
              [0.17, 0, 0.04],
              [0.17, h, 0.08],
              [0.07, h + 0.1, 0.03],
              [0.07, h + 0.16],
              [0, h + 0.16]
            ],
            { x, y: 2.57, z: -3.84, c, surf: [0, 0.2, 0], seg: 18 }
          );
          k.turn(
            [
              [0, 0],
              [0.085, 0],
              [0.085, 0.1, 0.02],
              [0, 0.11]
            ],
            { x, y: 2.57 + h + 0.14, z: -3.84, c: C.white, seg: 14 }
          );
          k.cut(i % 2 ? S.circle(0.085) : S.heart(0.15), 0.02, {
            x,
            y: 2.57 + h * 0.48,
            z: -3.665,
            c: C.white,
            side: C.white,
            bevel: 0.005
          });
        });
        k.tube(
          [
            [3.6, 2.9, -3.86],
            [6.7, 2.9, -3.86]
          ],
          0.06,
          { c: C.gold, surf: GOLD, seg: 2 }
        );
        [3.6, 6.7].forEach(x => k.ball(0.11, { x, y: 2.9, z: -3.92, c: C.gold, surf: GOLD, seg: 12 }));
        [
          [4.25, C.rose],
          [5.2, C.white],
          [6.1, 0x62b5ea]
        ].forEach(([x, c]) => {
          k.box(0.76, 1.3, 0.1, { x, y: 1.62, z: -3.82, r: 0.045, c, surf: CLOTH });
          [0.22, 0.4].forEach(y =>
            k.box(0.775, 0.09, 0.115, { x, y: 1.62 + y, z: -3.82, r: 0.03, c: c === C.white ? C.yellow : C.white, surf: CLOTH })
          );
        });
        const cone = (x, z) =>
          k.at({ x, z }, q => {
            q.box(0.7, 0.08, 0.7, { r: 0.03, c: 0xf2762c });
            q.turn(
              [
                [0, 0.06],
                [0.25, 0.06, 0.02],
                [0.06, 0.92, 0.02],
                [0, 0.94]
              ],
              { c: 0xf2762c, seg: 22 }
            );
            q.turn(
              [
                [0.202, 0.3],
                [0.215, 0.3],
                [0.155, 0.56],
                [0.14, 0.56]
              ],
              { c: C.white, seg: 22 }
            );
          });
        cone(4.5, -0.4);
        cone(-7.2, 0.3);
        [0, 1, 2, 3].forEach(i => k.ring(0.44 - i * 0.015, 0.07, { x: 5.3, y: 0.1 + i * 0.13, z: -2.6, rx: PI / 2, c: 0x4fb357, seg: 28 }));
        k.tube(
          [
            [5.72, 0.5, -2.5],
            [5.95, 0.3, -2.0],
            [5.7, 0.1, -1.5],
            [6.2, 0.08, -1.1]
          ],
          0.07,
          { c: 0x4fb357, seg: 16 }
        );
        k.at({ x: 6.2, y: 0.08, z: -1.1, ry: 0.5 }, q =>
          q.tube(
            [
              [0, 0, 0],
              [0.32, 0.02, 0]
            ],
            0.085,
            { c: C.gold, surf: GOLD, seg: 2 }
          )
        );
        [
          [7.6, -2.4],
          [-8, -2.6]
        ].forEach(([x, z]) =>
          k.at({ x, z }, q => {
            q.turn(
              [
                [0, 0],
                [0.38, 0, 0.05],
                [0.5, 0.7, 0.04],
                [0.42, 0.7],
                [0.4, 0.6],
                [0, 0.6]
              ],
              { c: RED, seg: 24 }
            );
            times(9, i => {
              const a = (i / 9) * PI * 2;
              q.tube(
                [
                  [0, 0.6, 0],
                  [Math.sin(a) * 0.28, 1.25, Math.cos(a) * 0.28],
                  [Math.sin(a) * 0.72, 1.55 + (i % 3) * 0.14, Math.cos(a) * 0.72]
                ],
                0.1,
                { c: i % 2 ? 0x4aa650 : 0x63bd5f, seg: 8, w: t => 0.35 + Math.sin(PI * (0.1 + t * 0.85)) }
              );
            });
          })
        );
        k.cut(S.circle(1.02), 0.2, { y: 6.75, z: -4.1, c: C.white, bevel: 0.04, curve: 26 });
        k.cut(S.circle(0.86), 0.2, { y: 6.75, z: -4.05, c: 0x9fdcf6, side: 0x9fdcf6, bevel: 0.02, curve: 24 });
        k.at({ x: -0.1, y: 6.62, z: -3.93, s: 0.62 }, q => P.cloud(q));
        k.box(0.09, 1.74, 0.1, { y: 5.88, z: -3.9, r: 0.03, c: C.white });
        k.box(1.74, 0.09, 0.1, { y: 6.71, z: -3.9, r: 0.03, c: C.white });
      });
      const gear = s.part(
        k => {
          k.turn(
            [
              [0, 0],
              [0.36, 0, 0.05],
              [0.47, 0.72, 0.02],
              [0.52, 0.74, 0.02],
              [0.52, 0.79, 0.02],
              [0.42, 0.79],
              [0.4, 0.66],
              [0, 0.66]
            ],
            { c: RED, seg: 30 }
          );
          k.ring(0.42, 0.03, { y: 0.28, rx: PI / 2, c: C.white, seg: 30 });
          k.tube(
            times(9, i => {
              const a = (PI * i) / 8;
              return [Math.cos(a) * 0.52, 0.74 + Math.sin(a) * 0.16, 0.1 + Math.sin(a) * 0.5];
            }),
            0.025,
            { c: C.grey, surf: CHROME, seg: 18 }
          );
          times(15, i => {
            const a = i * 2.4,
              r = 0.1 + (i % 4) * 0.085;
            k.ball(0.12 + (i % 3) * 0.035, {
              x: Math.sin(a) * r,
              y: 0.8 + (4 - (i % 4)) * 0.03,
              z: Math.cos(a) * r,
              c: 0xffffff,
              surf: [0, 0.15, 0],
              seg: 12
            });
          });
          if (Things.duck) k.at({ x: 0.95, z: 0.25, s: 0.62, ry: -0.6 }, q => Things.duck(q));
        },
        null,
        {}
      );
      const a = set.actor(who.kind, 0, 0, 0, 0, SC);

      // the car on its turning table
      const table = new T.Group(),
        auto = new T.Group();
      set.scene.add(table);
      auto.position.y = H0;
      table.add(auto);
      table.rotation.y = -0.55;
      s.part(k => {
        k.turn(
          [
            [0, 0.2],
            [2.14, 0.2, 0.03],
            [2.14, H0, 0.04],
            [0, H0]
          ],
          { seg: 60 }
        );
        k.turn(
          [
            [1.93, H0 - 0.01],
            [1.93, H0 + 0.012],
            [2.03, H0 + 0.012],
            [2.03, H0 - 0.01]
          ],
          { c: C.yellow, seg: 60 }
        );
        times(20, i => {
          const q = (i / 20) * PI * 2;
          k.peg(0.055, 0.02, { x: Math.sin(q) * 1.82, y: H0 - 0.004, z: Math.cos(q) * 1.82, seg: 12, e: 0.008, c: i % 2 ? RED : C.white });
        });
      }, table);
      const paint = pick([
        [0x3fa9e6, 0x2b7fb5],
        [0xf27f9f, 0xc9567a],
        [0x8ccf4d, 0x5f9f2c]
      ]);
      s.part(k => bigCar(k, ...paint), auto);
      const glow = set.mat({ color: 0xfff3d2, emissive: 0xffd45e, emissiveIntensity: 0.1, roughness: 0.1, envMapIntensity: 0.9 }),
        dome = set.own(new T.SphereGeometry(0.185, 24, 16)),
        shineM = set.own(
          new T.MeshBasicMaterial({
            map: set.own(
              World.canvasTex(128, 128, x => {
                const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
                g.addColorStop(0, 'rgba(255,236,170,.95)');
                g.addColorStop(0.35, 'rgba(255,220,120,.45)');
                g.addColorStop(1, 'rgba(255,210,90,0)');
                x.fillStyle = g;
                x.fillRect(0, 0, 128, 128);
              })
            ),
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            opacity: 0
          })
        );
      const eyes = [-1, 1].map(e => {
        const p = lamp(e),
          g = new T.Group(),
          m = new T.Mesh(dome, glow);
        g.position.set(p.x + 0.03, p.y, p.z);
        g.rotation.y = p.a;
        m.scale.set(0.5, 1, 1);
        g.add(m);
        s.part(k => {
          k.ball(0.085, { x: 0.07, y: 0.02, z: -e * 0.025, sx: 0.45, c: C.black, surf: GLOSS, seg: 16 });
          k.ball(0.026, { x: 0.108, y: 0.055, z: -e * 0.025 + 0.02, sx: 0.4, c: 0xffffff, seg: 8 });
        }, g);
        auto.add(g);
        const f = new T.Mesh(set.own(new T.PlaneGeometry(1.7, 1.7)), shineM);
        set.scene.add(f);
        f.visible = false;
        return { g, f };
      });

      // mud: patches that lie on the car. Each corner of a patch has its own strength, so it goes exactly where the sponge goes
      const brown = new T.Color(0x70451f),
        mudM = set.mat({ vertexColors: true, transparent: true, roughness: 0.4, envMapIntensity: 0.5 });
      const mud = SPLATS.map(([ax, d, u, v, R]) => {
        const f = times(3, () => rnd() * 6),
          out = t => {
            const r = R * (1 + 0.2 * Math.sin(3 * t + f[0]) + 0.15 * Math.sin(5 * t + f[1]) + 0.07 * Math.sin(9 * t + f[2]));
            return [Math.cos(t) * r, Math.sin(t) * r];
          },
          A = skin({ ax, d, u, v, out, rings: 7, seg: 40, lift: 0.052 });
        for (let i = 0, n = 0; i < 12 && n < 4; i++) {
          const a = rnd() * 6.3,
            q = R * (1.32 + rnd() * 0.3),
            r = 0.035 + rnd() * 0.045,
            U = u + Math.cos(a) * q,
            V = v + Math.sin(a) * q;
          lay(ax, d, U, V);
          if (lay.gap > 0.01 || (ax !== 'y' && V < 0.5)) continue;
          n++;
          skin({ ax, d, u: U, v: V, out: oval(r, r * 1.2, 2), rings: 3, seg: 12, lift: 0.045 }, A);
        }
        const g = set.own(mesh3(A)),
          N = A.P.length / 3,
          K = new Float32Array(N * 4);
        for (let i = 0; i < N; i++) {
          const q = 0.86 + rnd() * 0.2;
          K.set([brown.r * q, brown.g * q, brown.b * q, 1], i * 4);
        }
        g.setAttribute('color', new T.BufferAttribute(K, 4));
        const m = new T.Mesh(g, mudM);
        m.receiveShadow = true;
        m.renderOrder = 1;
        auto.add(m);
        const c = lay(ax, d, u, v);
        return { g, m, c, n: slope(c), R, left: 1, clean: false };
      });
      // foam and drops: little balls, many at once
      const many = (n, m, to) => {
          const q = new T.InstancedMesh(set.own(new T.SphereGeometry(1, 12, 9)), m, n);
          q.count = 0;
          q.frustumCulled = false;
          q.renderOrder = 2;
          to.add(q);
          return set.own(q);
        },
        foam = many(
          120,
          set.mat({ color: 0xffffff, roughness: 0.16, envMapIntensity: 0.8, emissive: 0xffffff, emissiveIntensity: 0.1 }),
          auto
        ),
        rainM = many(70, set.mat({ color: 0x7fd0f5, roughness: 0.08, envMapIntensity: 1.1 }), set.scene),
        air = many(
          16,
          set.mat({
            color: 0xffffff,
            transparent: true,
            opacity: 0.4,
            roughness: 0.04,
            metalness: 0.1,
            envMapIntensity: 1.6,
            depthWrite: false
          }),
          set.scene
        );
      const suds = [],
        M4 = new T.Matrix4(),
        bubble = (p, wide, r, life) => {
          const q = p.clone().add(V3((Math.random() - 0.5) * wide, (Math.random() - 0.5) * wide, (Math.random() - 0.5) * wide)),
            n = slope(q, whole);
          q.addScaledVector(n, r * 0.3 - whole(q.x, q.y, q.z));
          if (suds.length >= 120) suds.shift();
          suds.push({ p: q, r, life, t: 0 });
        };
      const floats = times(16, i => ({
        x: (rnd() - 0.5) * 9,
        y: rnd() * 7,
        z: rnd() * 5 - 1.5,
        r: 0.06 + rnd() * 0.1,
        v: 0.16 + rnd() * 0.16,
        ph: rnd() * 6
      }));
      // the sponge: its green side lies on the car
      const sponge = new T.Group();
      set.scene.add(sponge);
      s.part(k => {
        k.box(0.84, 0.58, 0.3, { mid: 1, r: 0.1, seg: 2, c: 0xffd23f, surf: CLOTH });
        k.box(0.85, 0.59, 0.1, { mid: 1, z: -0.12, r: 0.045, c: 0x45b06a, surf: CLOTH });
        [
          [-0.28, 0.14],
          [-0.1, -0.1],
          [0.08, 0.16],
          [0.27, -0.05],
          [-0.3, -0.14],
          [0.1, -0.17],
          [0.28, 0.17],
          [-0.08, 0.06]
        ].forEach(([x, y], i) => k.ball(0.032 + (i % 3) * 0.012, { x, y, z: 0.143, sz: 0.3, c: 0xe3a51f, seg: 9 }));
      }, sponge);
      const lather = s.part(
        k =>
          times(14, i => {
            const q = (i / 14) * PI * 2,
              x = Math.cos(q),
              y = Math.sin(q),
              r = (Math.abs(x) ** 4 + Math.abs(y) ** 4) ** -0.25;
            k.ball(0.07 + ((i * 5) % 4) * 0.018, {
              x: x * r * 0.42,
              y: y * r * 0.3,
              z: -0.1 + (i % 3) * 0.03,
              c: 0xffffff,
              surf: [0, 0.15, 0],
              seg: 10
            });
          }),
        sponge
      );
      lather.scale.setScalar(0.01);
      // four-pointed sparkles
      const spark = set.own(new T.ShapeGeometry(S.star(1, 0.16, 4, 0.02))),
        glints = times(4, () => {
          const m = new T.Mesh(
            spark,
            set.own(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false }))
          );
          m.visible = false;
          m.renderOrder = 5;
          set.scene.add(m);
          return m;
        });
      let gi = 0;
      const glint = (p, size = 0.5, sec = 0.8) => {
        const m = glints[gi++ % 4],
          at = p.clone();
        m.visible = true;
        tween(
          sec,
          k => {
            const q = Math.sin(k * PI) * size;
            m.position.copy(at);
            m.quaternion.copy(set.cam.quaternion);
            m.rotateZ(k * 0.9);
            m.scale.setScalar(Math.max(0.001, q));
          },
          'lin'
        ).then(() => (m.visible = false));
      };

      let wide = false;
      s.fit(A => {
        wide = A > 1.15;
        const V = Math.max(wide ? (World.H < 480 ? 6.9 : 7.4) : 9.4, 5.5 / A);
        set.look(wide ? { x: 0, y: 1.95, z: 0, w: 5.5, h: V, p: 0.34 } : { x: 0, y: 2.35, z: 0, w: 5.5, h: V, p: 0.36 }, true);
        if (wide) {
          a.at(-3.55, 0, 1.3, 0.5);
          gear.position.set(3.35, 0, 1.5);
        } else {
          a.at(-1.6, 0, 3.9, 0.25);
          gear.position.set(1.35, 0, 4.15);
        }
      });
      World.stage(set);

      let live = false,
        done = null,
        holes = null,
        hint = null,
        speed = 0,
        turned = 0,
        busy = 0,
        rain = 0,
        px = null,
        py = 0,
        qx = 0,
        qy = 0,
        touch = false,
        down = false,
        used = false,
        wet = 0,
        last = null,
        away = 0;
      const keys = new Set(),
        O = V3(),
        D = V3(),
        inv = new T.Matrix4(),
        goal = V3(),
        gq = new T.Quaternion(),
        Z1 = V3(0, 0, 1),
        up = V3(),
        rt = V3();
      const where = (x, y) => {
        const r = World.ray(x, y).ray;
        O.copy(r.origin).applyMatrix4(inv);
        D.copy(r.direction).transformDirection(inv);
        const h = march(O, D, whole, 60),
          p = O.clone().addScaledVector(D, h.t);
        return { p, n: slope(p, whole), on: h.gap < 0.03 };
      }; // what the finger points at, in the car's own space
      const out = p => auto.localToWorld(p.clone()),
        seen = q => {
          const w = q.n.clone().transformDirection(auto.matrixWorld),
            c = set.cam.position.clone().sub(out(q.c)).normalize();
          return w.dot(c);
        },
        next = () =>
          mud
            .filter(q => !q.clean)
            .map(q => [seen(q), q])
            .sort((a, b) => b[0] - a[0])[0]; // the dirty patch that faces the child most
      const rub = (p, far) => {
        let any = false;
        for (const q of mud) {
          if (q.clean || q.c.distanceTo(p) > q.R * 1.7 + 0.45) continue;
          const P = q.g.attributes.position,
            K = q.g.attributes.color,
            n = P.count;
          let sum = 0,
            hit = false;
          for (let i = 0; i < n; i++) {
            let a = K.getW(i);
            if (a > 0) {
              const d = Math.hypot(P.getX(i) - p.x, P.getY(i) - p.y, P.getZ(i) - p.z) / 0.46;
              if (d < 1) {
                a = Math.max(0, a - far * 2 * (1 - d * d));
                K.setW(i, a);
                hit = true;
              }
            }
            sum += a;
          }
          if (hit) {
            K.needsUpdate = true;
            any = true;
            q.left = sum / n;
            if (q.left < 0.22) shine(q);
          }
        }
        return any;
      };
      const fade = (q, sec) => {
        const K = q.g.attributes.color,
          from = times(K.count, i => K.getW(i));
        return tween(
          sec,
          k => {
            from.forEach((v, i) => K.setW(i, v * (1 - k)));
            K.needsUpdate = true;
            if (k === 1) q.m.visible = false;
          },
          'lin'
        );
      };
      const shine = q => {
        q.clean = true;
        fade(q, 0.35);
        times(9, () => bubble(q.c, q.R * 1.5, 0.07 + Math.random() * 0.08, 1 + Math.random() * 0.5));
        Sound.play('good');
        holes?.good();
        hint?.();
        hint = null;
        const p = q.c.clone().addScaledVector(q.n, 0.25);
        wait(0.5).then(() => {
          if (!s.over) glint(out(p), 0.55);
        });
        if (mud.filter(q => q.clean).length % 4 === 0) a.cheer(1);
      };
      s.every((dt, t) => {
        busy = Math.max(0, busy - dt);
        if (live) {
          speed += ((busy > 0 ? 0 : (PI * 2) / 26) - speed) * Math.min(1, dt * 5);
          turned += speed * dt;
          table.rotation.y += speed * dt;
        }
        auto.updateWorldMatrix(true, false);
        inv.copy(auto.matrixWorld).invert();
        rollers.forEach((g, i) => (g.rotation.y = (i ? -1 : 1) * t * 0.7));
        strips.forEach((m, i) => (m.rotation.x = Math.sin(t * 0.9 + i * 0.8) * 0.045));
        // the sponge
        if (live && keys.size) {
          const v = 330 * dt;
          if (px == null) start();
          px = clamp(px + v * ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)), 10, World.W - 10);
          py = clamp(py + v * ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)), 10, World.H - 10);
        }
        let x = px,
          y = py,
          press = 0;
        if (px == null) {
          const q = next(),
            c = q ? World.toScreen(out(q[1].c)) : { x: World.W / 2, y: World.H / 2 };
          x = c.x + Math.cos(t * 4.2) * 24;
          y = c.y + Math.sin(t * 4.2) * 16;
        } // shows how, until the child takes over
        let h;
        if (px != null && live && (!touch || down)) {
          const n = clamp(Math.ceil(Math.hypot(px - qx, py - qy) / 14), 1, 9),
            moving = Math.hypot(px - qx, py - qy) > 0.5;
          let any = false;
          for (let i = 1; i <= n; i++) {
            h = where(mix(qx, px, i / n), mix(qy, py, i / n));
            if (h.on) {
              if (last) {
                const far = Math.min(0.5, last.distanceTo(h.p));
                if (far > 0.002) {
                  press = 1;
                  if (rub(h.p, far)) any = true;
                  wet += far * (any ? 7 : 2.2);
                  while (wet > 1) {
                    wet--;
                    bubble(h.p, 0.5, 0.045 + Math.random() * 0.075, 1.1 + Math.random() * 1.1);
                  }
                }
              }
              last = h.p.clone();
            } else last = null;
          }
          if (any && moving) busy = 0.5;
          if (press && moving) Sound.play('scrub');
        } else {
          h = where(x, y);
          last = null;
        }
        qx = px ?? x;
        qy = py ?? y;
        const lift = px == null ? 0.3 : touch && !down ? 0.42 : 0.17;
        goal.copy(h.p).addScaledVector(h.n, lift).applyMatrix4(auto.matrixWorld);
        const n = h.n.clone().transformDirection(auto.matrixWorld);
        if (away) {
          goal.lerp(gear.position.clone().add(V3(0, 1.5, 0)), away);
          n.lerp(Z1, away).normalize();
        }
        up.set(0, 1, 0);
        if (Math.abs(n.y) > 0.9) up.set(0, 0, -1);
        rt.copy(up).cross(n).normalize();
        up.copy(n).cross(rt);
        gq.setFromRotationMatrix(M4.makeBasis(rt, up, n));
        const f = 1 - Math.exp(-dt * 20);
        sponge.position.lerp(goal, sponge.userData.ok ? f : 1);
        sponge.quaternion.slerp(gq, sponge.userData.ok ? f * 0.6 : 1);
        sponge.userData.ok = true;
        sponge.scale.setScalar(1 - away * 0.5);
        const w = (sponge.userData.w = mix(sponge.userData.w || 0, press, Math.min(1, dt * 6)));
        lather.scale.setScalar(0.01 + w * 0.99);
        sponge.children[0].scale.z = 1 - w * 0.18;
        // foam, falling water, floating bubbles
        let j = 0;
        for (let i = suds.length - 1; i >= 0; i--) {
          const b = suds[i];
          b.t += dt;
          if (b.t > b.life) suds.splice(i, 1);
        }
        for (const b of suds) {
          const r = b.r * Math.min(1, b.t * 6) * Math.min(1, (b.life - b.t) * 3.5);
          foam.setMatrixAt(j++, M4.makeScale(r, r, r).setPosition(b.p));
        }
        foam.count = j;
        foam.instanceMatrix.needsUpdate = true;
        rain = Math.max(0, rain - dt);
        if (rain || rainM.count) {
          drops.forEach(o => {
            o.y -= o.v * dt;
            if (o.y < 0.4 && rain > 0.3) {
              o.y = 3.5 + Math.random() * 0.3;
              o.x = (Math.random() - 0.5) * 4;
              o.z = Math.random() * 3 - 1.6;
            }
          });
          let c = 0;
          drops.forEach(o => {
            if (o.y > 0.4 && o.y < 3.6) rainM.setMatrixAt(c++, M4.makeScale(0.035, 0.13, 0.035).setPosition(o.x, o.y, o.z));
          });
          rainM.count = c;
          rainM.instanceMatrix.needsUpdate = true;
        }
        floats.forEach((o, i) => {
          o.y += o.v * dt;
          if (o.y > 8) o.y = -0.3;
          const r = o.r * (1 + Math.sin(t * 2 + o.ph) * 0.05);
          air.setMatrixAt(i, M4.makeScale(r, r, r).setPosition(o.x + Math.sin(t * 0.6 + o.ph) * 0.3, o.y, o.z));
        });
        air.count = 16;
        air.instanceMatrix.needsUpdate = true;
        eyes.forEach(({ g, f }) => {
          if (!f.visible) return;
          f.position.copy(g.getWorldPosition(V3())).addScaledVector(n.copy(set.cam.position).sub(f.position).normalize(), 0.35);
          f.quaternion.copy(set.cam.quaternion);
        });
        if (live && (mud.every(q => q.clean) || turned > PI * 2.5)) {
          live = false;
          done?.();
        }
      });
      const drops = times(70, () => ({ x: 0, y: -Math.random() * 3 + 0.39, z: 0, v: 5.5 + Math.random() * 1.5 })),
        start = () => {
          const q = next(),
            c = q ? World.toScreen(out(q[1].c)) : { x: World.W / 2, y: World.H / 2 };
          px = qx = c.x;
          py = qy = c.y;
        };
      const follow = e => {
        if (!live || onButton(e)) return;
        touch = e.pointerType !== 'mouse';
        if (touch && e.type === 'pointermove' && !down) return;
        const x = e.clientX,
          y = e.clientY - (touch ? 14 : 0);
        if (px == null || (touch && e.type === 'pointerdown')) {
          qx = x;
          qy = y;
          last = null;
        }
        px = x;
        py = y;
      };
      s.on(window, 'pointerdown', e => {
        down = true;
        follow(e);
      });
      s.on(window, 'pointermove', follow);
      for (const n of ['pointerup', 'pointercancel', 'blur'])
        s.on(window, n, () => {
          down = false;
          if (n === 'blur') keys.clear();
        });
      s.on(window, 'keydown', e => {
        if (!live || onButton(e) || !/^Arrow/.test(e.key)) return;
        e.preventDefault();
        touch = false;
        keys.add(e.key);
      });
      s.on(window, 'keyup', e => keys.delete(e.key));
      return {
        set,
        a,
        mud,
        table,
        get live() {
          return live;
        },
        get turned() {
          return turned;
        },
        spot: q => World.toScreen(out(q.c)),
        seen,
        async play() {
          holes = s.holes(mud.length, World.pic('sponge'));
          Sound.say('Rub the mud away!');
          hint = s.hint('rub', () => {
            const q = next();
            return q && World.toScreen(out(q[1].c));
          });
          await wait(0.4);
          await s.until(f => {
            done = f;
            live = true;
          });
          if (s.over) return 1;
          const share = mud.filter(q => q.clean).length / mud.length;
          hint?.();
          hint = null;
          World.canvas.style.cursor = '';
          tween(0.6, k => (away = k));
          await wait(0.35);
          if (s.over) return 1;
          rain = 1.5;
          Sound.play('whoosh');
          mud.filter(q => !q.clean).forEach(q => fade(q, 1.3));
          const from = table.rotation.y,
            d = ((((-PI / 2 + 0.5 - from) % (PI * 2)) + PI * 3) % (PI * 2)) - PI;
          await tween(1.7, k => (table.rotation.y = from + d * k));
          if (s.over) return 1; // the arch rinses the car while it turns its face to the child
          [
            [0.2, 1.7, -0.9],
            [1.2, 1.1, 0.7],
            [-0.6, 2.0, 0.3]
          ].forEach(([x, y, z], i) =>
            wait(i * 0.18).then(() => {
              if (!s.over) glint(out(V3(x, y, z)).addScaledVector(V3(0, 0.1, 0.3), 1), 0.6);
            })
          );
          Sound.play('toot');
          eyes.forEach(e => (e.f.visible = true));
          a.mood = 'happy';
          a.cheer(4);
          await tween(
            1.5,
            k => {
              const b = Math.max(0, Math.sin(k * PI * 4)) ** 0.5 * (k < 0.5 ? 1 : 1),
                j = Math.abs(Math.sin(k * PI * 2)) * (1 - k * 0.5);
              glow.emissiveIntensity = 0.1 + b * 1.5;
              shineM.opacity = b * 0.9;
              auto.position.y = H0 + j * 0.16;
              auto.rotation.z = Math.sin(k * PI * 4) * 0.025 * (1 - k);
            },
            'lin'
          );
          if (s.over) return 1;
          Sound.play('cheer');
          auto.position.y = H0;
          auto.rotation.z = 0;
          shineM.opacity = 0;
          glow.emissiveIntensity = 0.5;
          await wait(0.9);
          a.mood = 'idle';
          holes.end();
          return share >= 0.9 ? 3 : share >= 0.6 ? 2 : 1;
        },
        close: s.close
      };
    }
  });
  /* ================= the post round ================= */
  const SHAPES = {
    star: [0xf5a81c, () => S.star(0.4, 0.21, 5, 0.05)],
    heart: [C.red, () => S.heart(0.7)],
    circle: [C.blue, () => S.circle(0.34)],
    square: [0x45ab55, () => S.rect(0.62, 0.62, 0.07)],
    triangle: [
      0x9468d6,
      () =>
        S.poly(
          [
            [-0.42, -0.33],
            [0.42, -0.33],
            [0, 0.4]
          ],
          0.07
        )
    ]
  };
  const gable = (kind, w, E) => {
    const both = (r, top = []) => [...r, ...top, ...r.map(([x, y]) => [-x, y]).reverse()]; // the top of a house: a peak, steps or a bell
    return kind === 0
      ? both([[w, E]], [[0, E + 1.3]])
      : kind === 1
        ? both([
            [w, E + 0.3],
            [0.67, E + 0.3],
            [0.67, E + 0.68],
            [0.34, E + 0.68],
            [0.34, E + 1.08]
          ])
        : both(
            [
              [w, E + 0.06],
              [0.86, E + 0.18],
              [0.68, E + 0.34],
              [0.58, E + 0.58],
              ...times(5, i => {
                const a = ((i / 5) * PI) / 2;
                return [Math.cos(a) * 0.56, E + 0.78 + Math.sin(a) * 0.46];
              })
            ],
            [[0, E + 1.24]]
          );
  };
  const front = (kind, w, E, g = 0) =>
    S.poly(
      [[w + g, g ? E - 0.22 : 0], ...gable(kind, w, E).map(([x, y]) => [x + Math.sign(x) * g, y + g]), [-w - g, g ? E - 0.22 : 0]],
      0.045
    );
  const hole = (shape, pts) => {
      shape.holes.push(new T.Path(pts));
      return shape;
    },
    archAt = (w, h, y) =>
      P.arch(w, h)
        .getPoints(14)
        .map(q => q.setY(q.y + y)),
    boxAt = (w, h, y) =>
      [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h]
      ].map(([a, b]) => new T.Vector2(a / 2, y + b / 2));
  const EAVES = 4.05,
    HX = [-2.12, 0, 2.12],
    WY = 3.28; // height of the walls, where the three houses stand, middle of the big window
  const HOMES = [
    { wall: 0xf28b6e, roof: 0xb4503f, door: 0x1f9c93, bloom: C.white },
    { wall: 0xf9d272, roof: 0xd28f38, door: 0xdc4030, bloom: C.pink },
    { wall: 0x86d0c0, roof: 0x3f9187, door: 0x7f59cc, bloom: C.yellow }
  ];
  const townhouse = (k, kind, { wall, roof, door, bloom }) => {
    k.cut(hole(hole(front(kind, 0.975, EAVES), archAt(0.86, 1.5, 0.12)), boxAt(1.02, 0.98, WY)), 0.18, {
      c: wall,
      side: wall,
      bevel: 0.02,
      curve: 4
    });
    k.cut(front(kind, 0.975, EAVES, 0.085), 0.14, { z: -0.13, c: C.white, side: C.white, bevel: 0.03, curve: 3 });
    [-1, 1].forEach(d => k.box(0.1, EAVES, 1.45, { x: d * 0.92, z: -0.82, r: 0.02, c: wall }));
    k.box(1.9, EAVES, 0.1, { z: -1.55, r: 0.02, c: wall });
    k.box(1.8, 0.1, 1.4, { y: 2.2, z: -0.85, r: 0.02 });
    k.cut(
      S.poly(
        [
          [0.96, EAVES - 0.08],
          [0, EAVES + 1],
          [-0.96, EAVES - 0.08]
        ],
        0.04
      ),
      1.5,
      { z: -0.95, c: roof, side: roof, bevel: 0.03 }
    );
    [-1, 1].forEach(d => k.box(0.46, 0.3, 0.1, { x: d * 0.73, z: 0.09, r: 0.03, c: roof }));
    k.cut(hole(P.arch(1.08, 1.6), archAt(0.84, 1.48, 0)), 0.1, { y: 0.12, z: 0.11, c: C.white, side: C.white, bevel: 0.02 });
    k.box(1.24, 0.13, 0.5, { z: 0.3, r: 0.035, c: 0xe9dcc9 }); // foot of the wall, door frame, step
    k.cut(hole(S.rect(1.2, 1.16, 0.08), boxAt(0.98, 0.94, 0)), 0.1, { y: WY, z: 0.11, c: C.white, side: C.white, bevel: 0.02 });
    k.box(1.28, 0.07, 0.26, { y: WY - 0.6, z: 0.17, r: 0.025, c: C.white });
    [-1, 1].forEach(d => {
      k.box(0.31, 1.12, 0.07, { x: d * 0.775, y: WY - 0.56, z: 0.115, r: 0.03, c: door });
      times(4, i => k.box(0.23, 0.16, 0.03, { x: d * 0.775, y: WY - 0.46 + i * 0.25, z: 0.155, r: 0.012, c: door }));
    }); // window, sill, shutters
    k.box(1.06, 0.17, 0.22, { y: WY - 0.77, z: 0.22, r: 0.03 });
    times(9, i => {
      const x = (i - 4) * 0.115;
      k.ball(0.085, { x, y: WY - 0.575, z: 0.22 + (i % 2) * 0.04, c: i % 2 ? 0x4aa650 : 0x63bd5f, seg: 9 });
      if (i % 2 === 0) k.ball(0.055, { x, y: WY - 0.5, z: 0.29, c: bloom, seg: 8 });
    });
    const ay = EAVES + [0.4, 0.5, 0.72][kind];
    k.at({ y: ay, z: 0.1, rx: PI / 2 }, q => {
      q.peg(0.21, 0.06, { c: C.white, seg: 24, e: 0.02 });
      q.peg(0.145, 0.075, { c: 0x7cc3e6, surf: GLOSS, seg: 20, e: 0.015 });
    });
    k.box(1.7, 0.07, 0.1, { y: EAVES - 0.13, z: 0.1, r: 0.02, c: C.white });
    k.turn(
      [
        [0, 0],
        [0.13, 0, 0.02],
        [0.17, 0.25, 0.02],
        [0.13, 0.25],
        [0.12, 0.2],
        [0, 0.2]
      ],
      { x: -0.79, y: 0.02, z: 0.42, c: door, seg: 16 }
    );
    k.ball(0.19, { x: -0.79, y: 0.42, z: 0.42, c: 0x55b257, seg: 12 });
    [
      [-0.86, 0.5],
      [-0.7, 0.47],
      [-0.8, 0.33]
    ].forEach(([x, y]) => k.ball(0.045, { x, y, z: 0.57, c: bloom, seg: 8 }));
    k.tube(
      [
        [0.75, 1.42, 0.1],
        [0.75, 1.5, 0.24],
        [0.75, 1.36, 0.28]
      ],
      0.02,
      { c: C.dark, seg: 6, rad: 5 }
    );
  };
  const leaf = (k, c) => {
    k.cut(P.arch(0.83, 1.46), 0.08, { x: 0.42, c, side: c, bevel: 0.018 });
    k.cut(S.circle(0.17), 0.06, { x: 0.42, y: 1.02, z: 0.035, c: C.white, side: C.white, bevel: 0.012, curve: 14 });
    k.cut(S.circle(0.12), 0.06, { x: 0.42, y: 1.02, z: 0.05, c: 0xbfe9f8, side: 0xbfe9f8, surf: GLOSS, bevel: 0.01, curve: 12 });
    [-1, 1].forEach(d => k.box(0.24, 0.44, 0.03, { x: 0.42 + d * 0.16, y: 0.16, z: 0.045, r: 0.025, c }));
    k.box(0.24, 0.07, 0.03, { x: 0.42, y: 0.68, z: 0.05, r: 0.015, c: C.gold, surf: GOLD });
    k.ball(0.045, { x: 0.7, y: 0.74, z: 0.08, c: C.gold, surf: GOLD, seg: 10 });
  }; // a door, hinged at x = 0
  const neighbour = (k, kind, wall, door) => {
    const E = 3.35;
    k.cut(front(kind, 0.97, E), 0.2, { c: wall, side: wall, curve: 2 });
    k.cut(front(kind, 0.97, E, 0.08), 0.14, { z: -0.12, c: C.white, side: C.white, curve: 2 });
    k.box(1.9, E - 0.1, 1.3, { z: -0.78, r: 0.03, c: wall });
    P.door(k, -0.42, 0, 0.1, 0.6, 1.28, door);
    P.pane(k, 0.42, 0.92, 0.11, 0.5, 0.62);
    [-0.42, 0.42].forEach(x => P.pane(k, x, 2.4, 0.11, 0.48, 0.78));
    k.ball(0.15, { y: E + 0.45, z: 0.06, sz: 0.5, c: C.white, seg: 14 });
  };
  const PW = 1.66,
    PH = 1.08,
    PD = 0.95,
    box = (k, c) => {
      k.box(PW, PH, PD, { r: 0.06, seg: 2, c: C.card });
      k.box(PW + 0.015, 0.16, PD + 0.015, { y: PH / 2 - 0.08, r: 0.03, c });
      k.box(0.2, 0.1, PD + 0.015, { y: PH - 0.085, r: 0.03, c });
      k.box(0.2, 0.07, PD + 0.015, { y: 0, r: 0.025, c });
      k.box(PW - 0.16, PH - 0.16, 0.04, { y: 0.08, z: PD / 2 + 0.005, r: 0.02, c: C.cream });
      [-1, 1].forEach(d => k.at({ y: PH + 0.05, rz: d * 0.5 }, q => q.ring(0.13, 0.045, { x: d * 0.14, sy: 0.62, c, seg: 16, rad: 6 })));
      k.ball(0.07, { y: PH + 0.04, c, seg: 10 });
    };
  const NUMBERS = [6, 8, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40, 42, 45, 48, 50];
  const round = L => {
    // three houses, and six parcels: two for each house, never the same house twice in a row
    const keys = L
      ? shuffle(L > 1 ? NUMBERS : times(7, i => i + 4))
          .slice(0, 3)
          .sort((a, b) => a - b)
      : shuffle(Object.keys(SHAPES)).slice(0, 3);
    const sums = n =>
        shuffle(
          L > 1
            ? times(9, i => i + 2)
                .filter(a => n % a === 0 && n / a > 1 && n / a < 11)
                .map(a => [a, n / a])
            : times(n - 1, i => [i + 1, n - i - 1])
        ),
      S2 = keys.map(k => (L ? sums(k) : []));
    let o;
    do o = shuffle([0, 1, 2, 0, 1, 2]);
    while (o.some((h, i) => i && h === o[i - 1]));
    const used = [0, 0, 0],
      sign = L > 1 ? '×' : '+';
    return {
      keys,
      list: o.map(h => {
        const q = S2[h][used[h]++ % (S2[h].length || 1)];
        return L
          ? { h, text: `${q[0]} ${sign} ${q[1]}`, say: `${q[0]} ${sign} ${q[1]}. Which house?` }
          : { h, say: `Which house has a ${keys[h]}?` };
      })
    };
  };
  Minis.add('post', {
    title: 'Post office',
    text: 'Bring the parcels home! The label shows you which house.',
    go: 'Start the round',
    open(who) {
      const set = World.makeSet({ wall: 0xffdfbe, floor: 0xc4b0bd, reach: 9.5 }),
        s = session(set),
        L = lvl(who),
        white = bright(set, 0.22),
        SC = 1.35,
        KERB = 0.14,
        job = round(L);
      seed = 67;
      // evening sky, hills and the rest of the town
      sky(set, 0xffe0c2);
      set.add(
        k => {
          k.cut(S.circle(1.35), 0.16, { x: 3.7, y: 6.2, z: -8, c: 0xffd766, side: 0xffd766, bevel: 0.03, curve: 26 });
          k.cut(
            strip(20, x => 4.1 + Math.sin(x * 0.3 + 1) * 1 + Math.sin(x * 0.75) * 0.2),
            0.3,
            { z: -6.6, c: 0xecc4d6, bevel: 0.04 }
          );
          k.cut(
            strip(20, x => 3 + Math.sin(x * 0.36 + 3.4) * 0.7 + Math.sin(x * 0.9) * 0.2),
            0.3,
            { z: -4.6, c: 0xcfaede, bevel: 0.04 }
          );
          k.cut(
            strip(16, x => 1.75 + Math.abs(Math.sin(x * 1.5)) * 0.28, 0, 0.35),
            0.3,
            { z: -2.3, c: 0x86c574, side: 0x6fb062, bevel: 0.05 }
          );
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0, material: white }
      );
      const clouds = [
        [2.6, 8.3, 1.15],
        [-2.5, 9.7, 0.95],
        [7.2, 7.2, 1.2],
        [-8.4, 7.7, 1.25],
        [0.4, 11.6, 0.9],
        [12, 8.6, 1]
      ].map(([x, y, c]) => {
        const m = set.add(
          k => {
            P.cloud(k);
            k.tube(
              [
                [0, 0.4, 0],
                [0, 12, 0]
              ],
              0.02,
              { c: C.white, seg: 2, rad: 5 }
            );
          },
          x,
          y,
          -10.4,
          0,
          c,
          { ao: 0, material: white }
        );
        m.castShadow = false;
        m.userData.x = x;
        return m;
      });
      // pavements, crossing, neighbours, trees and street lamps
      set.add(
        k => {
          times(27, i => {
            const x = (i - 13) * 1.06,
              c = [0xf6e6cb, 0xf1dcbc, 0xf8ebd5][(i * 7) % 3];
            k.box(1.04, KERB, 3.3, { x, z: -0.2, r: 0.03, c });
            k.box(1.04, KERB, 3.2, { x, z: 6.7, r: 0.03, c: [0xf1dcbc, 0xf8ebd5, 0xf6e6cb][(i * 7) % 3] });
          });
          times(5, i => k.box(0.46, 0.02, 2.5, { x: (i - 2) * 0.86, z: 3.25, r: 0.008, c: C.white }));
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      set.add(
        k => {
          [
            [-4.75, 2, 0xd9c4ee, 0x5d8fd6],
            [4.75, 1, 0xf3c0cd, 0x4fa35c],
            [-6.85, 0, 0xbfdcf0, C.orange],
            [6.85, 2, 0xf2dfae, C.blue],
            [-8.95, 1, 0xf6cdb4, C.teal],
            [-11.05, 2, 0xe6cfe6, C.blue]
          ].forEach(([x, g, w, d]) => k.at({ x }, q => neighbour(q, g, w, d)));
          [
            [3.4, 1.0],
            [-3.4, 1.0]
          ].forEach(([x, z]) =>
            k.at({ x, z }, q => {
              q.turn(
                [
                  [0, 0],
                  [0.2, 0, 0.03],
                  [0.15, 0.16, 0.04],
                  [0.06, 0.3, 0.03],
                  [0.05, 2.7],
                  [0.12, 2.76, 0.02],
                  [0, 2.8]
                ],
                { c: C.teal, seg: 16 }
              );
              q.turn(
                [
                  [0.1, 3.14],
                  [0.26, 3.14, 0.02],
                  [0.04, 3.34, 0.03],
                  [0, 3.42]
                ],
                { c: C.teal, seg: 16 }
              );
            })
          );
          [
            [5.8, 1.0, 1.5, 0],
            [-5.85, 0.75, 1.5, 1]
          ].forEach(([x, z, c, v]) =>
            k.at({ x, z }, q => {
              q.box(0.8, 0.5, 0.8, { r: 0.05, c: C.white });
              q.at({ y: 0.4, s: c }, r => P.tree(r, v));
            })
          );
          k.at({ x: 4.45, z: 1.05 }, q => {
            q.turn(
              [
                [0, 0],
                [0.34, 0, 0.03],
                [0.34, 0.12, 0.03],
                [0.3, 0.14],
                [0.3, 1.2, 0.02],
                [0.36, 1.23, 0.03],
                [0.36, 1.32, 0.03],
                [0.2, 1.5, 0.1],
                [0, 1.54]
              ],
              { c: C.red, seg: 28 }
            );
            q.box(0.34, 0.06, 0.05, { y: 1.0, z: 0.285, r: 0.015, c: C.dark });
            q.box(0.3, 0.24, 0.04, { y: 0.6, z: 0.285, r: 0.015, c: C.white });
          });
        },
        0,
        KERB,
        0
      );
      set.add(
        k => {
          k.box(30, 0.2, 4, { z: 10.3, r: 0.06, c: 0x8dd06a });
          const f = [C.red, C.pink, C.white, C.lilac, C.yellow];
          times(17, i =>
            k.at({ x: (i - 8) * 0.62 + rnd() * 0.3, y: 0.2, z: 8.75 + rnd() * 0.75, s: 1.25 + rnd() * 0.5, ry: rnd() * 6 }, q =>
              P.flower(q, f[i % 5])
            )
          );
          times(20, i => {
            const x = (i - 9.5) * 0.55 + rnd() * 0.3,
              z = 8.6 + rnd() * 1;
            [-0.13, 0, 0.14].forEach((r, j) =>
              k.tube(
                [
                  [x + r * 0.4, 0.2, z],
                  [x + r, 0.38 + (j % 2) * 0.08, z + 0.02]
                ],
                0.033,
                { c: j % 2 ? 0x5aa945 : 0x67b84f, seg: 2, rad: 5, w: t => 1.1 - t * 0.7 }
              )
            );
          });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      ); // grass and flowers nearest to the child
      const warm = set.own(Toys.toyMaterial({ emissive: 0xffb545, emissiveIntensity: 0.55 })); // lamps and a string of little lights along the houses
      set.add(
        k => {
          [3.4, -3.4].forEach(x => k.ball(0.21, { x, y: 2.97, z: 1.0, c: 0xfff1c4, seg: 16 }));
          HX.forEach(x => k.ball(0.085, { x: x + 0.75, y: 1.29, z: 0.28, sy: 1.2, c: 0xfff1c4, seg: 12 }));
          const f = x => 4.02 - Math.sin(Math.abs(((x + 3.18) % 2.12) / 2.12) * PI) * 0.16;
          times(19, i => {
            const x = (i - 9) * 0.353;
            k.ball(0.055, { x, y: f(x) - 0.05, z: 0.36, sy: 1.25, c: [0xffe9a8, 0xffd0c0, 0xfff4d8][i % 3], seg: 9 });
          });
        },
        0,
        KERB,
        0,
        0,
        1,
        { ao: 0, material: warm }
      );
      set.add(
        k => {
          const f = x => 4.02 - Math.sin(Math.abs(((x + 3.18) % 2.12) / 2.12) * PI) * 0.16;
          k.tube(
            times(37, i => {
              const x = ((i - 18) / 18) * 3.18;
              return [x, f(Math.min(3.179, x)), 0.36];
            }),
            0.014,
            { c: C.dark, seg: 48, rad: 5 }
          );
        },
        0,
        KERB,
        0,
        0,
        1,
        { ao: 0 }
      );

      // the three houses: a door on hinges, a sign, a room that lights up and somebody who lives there
      const DARK = new T.Color(0x4a3a63),
        LIT = new T.Color(0xffdc8c),
        folk = shuffle(Object.keys(Toys.ANIMALS).filter(q => q !== who.kind)),
        homes = HX.map((x, i) => {
          const g = new T.Group(),
            o = HOMES[i],
            door = new T.Group(),
            sign = new T.Group();
          g.position.set(x, KERB, 0);
          set.scene.add(g);
          s.part(k => townhouse(k, i, o), g, {});
          door.position.set(-0.42, 0.125, 0.03);
          g.add(door);
          s.part(k => leaf(k, o.door), door);
          const room = set.own(new T.MeshBasicMaterial({ color: DARK.clone(), toneMapped: false })),
            back = (w, h, y, z) => {
              const m = new T.Mesh(set.own(new T.PlaneGeometry(w, h)), room);
              m.position.set(0, y, z);
              g.add(m);
            };
          back(1.75, 1.7, 3.15, -1.3);
          back(1.75, 2, 1.05, -1.0);
          sign.position.set(0, 2.12, 0.17);
          g.add(sign);
          s.part(k => {
            k.cut(S.rect(1.6, 0.98, 0.17), 0.09, { bevel: 0.02 });
            k.cut(S.rect(1.45, 0.83, 0.12), 0.09, { z: 0.035, c: C.cream, bevel: 0.02 });
            if (!L) {
              const [c, f] = SHAPES[job.keys[i]];
              k.at({ y: job.keys[i] === 'heart' ? -0.02 : 0, s: 0.92 }, q =>
                q.cut(f(), 0.09, { z: 0.1, c, side: c, bevel: 0.025, curve: 16 })
              );
            }
          }, sign);
          if (L) {
            const w = ink(s, set, 1.4, 0.8, (x, W, H) => words(x, String(job.keys[i]), W / 2, H / 2, H * 1.02, W * 0.92));
            w.position.z = 0.085;
            sign.add(w);
          }
          const pal = set.actor(folk[i], x, 1.2, -0.62, 0, 0.8);
          pal.g.visible = false;
          return { g, door, sign, room, pal, x, home: false };
        });
      // the post cart with six parcels, and the child's animal
      const cart = new T.Group();
      set.scene.add(cart);
      s.part(
        k => {
          k.box(1.85, 0.34, 1.12, { y: 0.46, r: 0.07, seg: 2, c: C.red });
          k.box(1.95, 0.08, 1.22, { y: 0.78, r: 0.03 });
          [-0.58, 0.58].forEach(z => P.wheel_(k, 0.3, 0.4, z, 0.4, C.yellow));
          k.box(0.12, 0.46, 0.12, { x: -0.72, r: 0.03 });
          k.tube(
            [
              [0.9, 0.62, 0.4],
              [1.35, 0.8, 0.4],
              [1.5, 1.05, 0.4],
              [1.5, 1.05, -0.4],
              [1.35, 0.8, -0.4],
              [0.9, 0.62, -0.4]
            ],
            0.045,
            { seg: 26 }
          );
          k.at({ x: -0.42, y: 0.63, z: 0.57 }, q => {
            q.box(0.42, 0.27, 0.04, { mid: 1, r: 0.015, c: C.white });
            q.tube(
              [
                [-0.18, 0.1, 0.025],
                [0, -0.03, 0.03],
                [0.18, 0.1, 0.025]
              ],
              0.012,
              { c: C.dark, seg: 8, rad: 5 }
            );
          });
        },
        cart,
        {}
      );
      const boxes = [C.rose, 0x62b5ea, 0x5cb85a].map(c => set.own(kit(k => box(k, c), { ao: 0 }).geometry)),
        SEAT = [
          [-0.44, 0.86, -0.27],
          [0.44, 0.86, -0.27],
          [-0.44, 0.86, 0.27],
          [0.44, 0.86, 0.27],
          [-0.4, 1.375, -0.02],
          [0.42, 1.375, 0.02]
        ],
        MINI = 0.47;
      const parcels = job.list.map((q, i) => {
        const g = new T.Group(),
          m = new T.Mesh(boxes[i % 3], Toys.material);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        if (L) {
          const w = ink(s, set, 1.46, 0.88, (x, W, H) => words(x, q.text, W / 2, H / 2, H * 0.72, W * 0.94));
          w.position.set(0, PH / 2, PD / 2 + 0.03);
          g.add(w);
        } else {
          const [c, f] = SHAPES[job.keys[q.h]];
          s.part(
            k =>
              k.at({ y: PH / 2 + (job.keys[q.h] === 'heart' ? -0.02 : 0), z: PD / 2 + 0.03, s: 0.92 }, r =>
                r.cut(f(), 0.08, { c, side: c, bevel: 0.022, curve: 16 })
              ),
            g
          );
        }
        const [x, y, z] = SEAT[5 - i];
        g.position.set(x, y, z);
        g.rotation.y = ((i % 3) - 1) * 0.07;
        g.scale.setScalar(MINI);
        cart.add(g);
        return { ...q, g };
      });
      const a = set.actor(who.kind, 0, 0, 0, 0, SC),
        arrow = s.part(k =>
          k.turn(
            [
              [0, 0],
              [0.3, 0.38, 0.05],
              [0.12, 0.38, 0.02],
              [0.12, 0.72, 0.04],
              [0, 0.72]
            ],
            { c: C.gold, surf: GOLD, seg: 20 }
          )
        );
      arrow.visible = false;
      s.fit(A => {
        // tall: the animal stands on the pavement in front; wide: beside the houses
        const wide = A > 1.15,
          bar = (World.W < 480 ? 132 : 76) / World.H,
          p = wide ? 0.2 : 0.42,
          foot = wide ? 2.7 : 6.95,
          cos = Math.cos(p),
          sin = Math.sin(p),
          F = 2 * Math.tan((14 * PI) / 180);
        const at = (y, z, V, c) => (((y - c) * cos - z * sin) * V) / F / (V / F - (y - c) * sin - z * cos),
          look = (y, z, V, to) => {
            let lo = -6,
              hi = 12;
            for (let i = 0; i < 24; i++) {
              const m = (lo + hi) / 2;
              at(y, z, V, m) > to ? (lo = m) : (hi = m);
            }
            return lo;
          }; // how high to look so that a point lands on this height of the screen
        let V = (wide ? 11.9 : 6.85) / A,
          top = 0,
          low = 0;
        for (let i = 0; i < 80; i++) {
          top = look(5.68, 0, V, V * (0.5 - bar) - 0.12);
          low = look(0, foot, V, -V / 2 + 0.22);
          if (top <= low) break;
          V += 0.12;
        } // roofs below the progress board, feet above the lower edge
        set.look({ x: wide ? -2.1 : 0, y: mix(top, low, 0.55), z: 0, w: 5, h: V, p }, true);
        if (wide) {
          a.at(-4.35, 0, 2.1, 0.12);
          cart.position.set(-6.2, 0, 1.7);
          cart.rotation.y = 0.12;
        } else {
          a.at(1.05, KERB, 6.2, -0.06);
          cart.position.set(-1.42, KERB, 6.1);
          cart.rotation.y = 0.1;
        }
      });
      World.stage(set);
      s.every((dt, t) => {
        clouds.forEach((m, i) => (m.position.x = m.userData.x + Math.sin(t * 0.12 + i * 1.7) * 0.4));
        homes.forEach((h, i) => {
          h.sign.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.008;
        });
        if (arrow.visible) arrow.position.set(HX[sel], 5.75 + Math.sin(t * 3.4) * 0.1, 0.4);
      });

      let now = null,
        live = false,
        tries = 0,
        answer = null,
        hint = null,
        holes = null,
        rest = 0,
        sel = 1;
      const rig = a.a.rig,
        spot = i => World.toScreen(V3(HX[i], 1.05, 0.3)),
        show = i => World.toScreen(V3(HX[i], World.W > World.H ? 1.2 : 1.75, 0.3));
      const choose = i => {
        if (!live || clockNow() < rest) return;
        if (i === now.h) {
          live = false;
          arrow.visible = false;
          hint?.();
          hint = null;
          answer(!tries);
          return;
        }
        tries++;
        rest = clockNow() + 0.55;
        Sound.play('wrong');
        a.shake();
        const h = homes[i];
        tween(
          0.8,
          k => {
            const q = Math.sin(k * PI * 5) * (1 - k);
            h.g.rotation.z = q * 0.014;
            h.g.position.x = h.x + q * 0.045;
          },
          'lin'
        );
        if (tries > 1 && !hint) hint = s.hint('tap', () => now && show(now.h));
      };
      let time = 0;
      const clockNow = () => time;
      s.every(dt => (time += dt));
      const aimed = e => {
          const p = World.onPlane(e.clientX, e.clientY, 'z', 0.15);
          return p && p.y > -0.35 && p.y < 5.7 ? HX.findIndex(x => Math.abs(x - p.x) < 1.06) : -1;
        },
        onParcel = e => {
          if (!now || now.g.parent !== rig) return false;
          const c = World.toScreen(now.g.localToWorld(V3(0, PH / 2, 0))),
            r = World.toScreen(now.g.localToWorld(V3(PW / 2, PH / 2, 0))),
            w = Math.abs(r.x - c.x);
          return Math.abs(e.clientX - c.x) < w * 1.1 && Math.abs(e.clientY - c.y) < w * 0.85;
        };
      s.on(window, 'pointerdown', e => {
        if (onButton(e)) return;
        if (onParcel(e)) {
          if (live) {
            Sound.play('tap');
            Sound.say(now.say);
          }
          return;
        }
        const i = aimed(e);
        if (i >= 0) choose(i);
      });
      s.on(window, 'pointermove', e => {
        if (e.pointerType === 'mouse') World.canvas.style.cursor = live && !onButton(e) && aimed(e) >= 0 ? 'pointer' : '';
      });
      s.on(window, 'keydown', e => {
        if (!live || onButton(e)) return;
        const n = '123'.indexOf(e.key);
        if (e.key.length === 1 && n >= 0) return choose(n);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          if (arrow.visible) sel = clamp(sel + (e.key === 'ArrowLeft' ? -1 : 1), 0, 2);
          arrow.visible = true;
          Sound.play('tap');
        } else if ((e.key === 'Enter' || e.key === ' ') && arrow.visible) {
          e.preventDefault();
          choose(sel);
        }
      });
      const fetch = async q => {
        // the next parcel hops from the cart onto the animal's head
        now = q;
        const g = q.g;
        set.scene.attach(g);
        const z = g.scale.x,
          r = g.rotation.y,
          top = V3(a.g.position.x, a.g.position.y + 1.44 * SC, a.g.position.z);
        Sound.play('hop', 1);
        a.mood = 'carry';
        await glide(g, top, 1.1, 0.62, k => {
          g.scale.setScalar(mix(z, 1, soft(k)));
          g.rotation.set(0, mix(r, a.g.rotation.y, k), 0);
        });
        if (s.over) return;
        rig.attach(g);
        g.position.set(0, 1.44, 0);
        g.rotation.set(0, 0, 0);
        g.scale.setScalar(1 / SC);
        Sound.play('drop');
        await tween(0.22, k => (a.sq = -0.1 * Math.sin(k * PI)));
        a.sq = 0;
      };
      const bring = async (q, first) => {
        // the door opens, the parcel hops in, the light goes on and somebody waves
        const h = homes[q.h],
          g = q.g,
          far = a.g.position.z > 4;
        Sound.play('cup');
        tween(0.4, k => (h.door.rotation.y = 1.75 * k), 'out');
        await wait(0.12);
        if (s.over) return;
        set.scene.attach(g);
        a.mood = 'idle';
        Sound.play('hop', 2);
        await glide(g, V3(h.x, KERB + 0.13, 1.15), far ? 1.5 : 1.3, 0.78, k => {
          g.scale.setScalar(mix(1, 0.56, k));
          g.rotation.set(0, mix(a.g.rotation.y, 0, k), 0);
        });
        if (s.over) return;
        Sound.play('hop', 4);
        await glide(g, V3(h.x, KERB + 0.16, -0.55), 0.34, 0.42, k => g.scale.setScalar(mix(0.56, 0.44, k)));
        if (s.over) return;
        set.scene.remove(g);
        first ? holes.good() : holes.miss();
        await tween(0.32, k => (h.door.rotation.y = 1.75 * (1 - k)), 'in');
        if (s.over) return;
        Sound.play('lock');
        const p = h.pal;
        if (!h.home) {
          h.home = true;
          p.g.visible = true;
          tween(0.4, k => h.room.color.lerpColors(DARK, LIT, k));
          await tween(0.5, k => p.at(h.x, mix(1.2, 2.56, k), -0.62), 'back');
          await tween(0.2, k => p.at(h.x, 2.56, mix(-0.62, -0.34, k)));
        } else p.cheer(1);
        if (s.over) return;
        Sound.play('good');
        p.wave();
        World.burst(V3(h.x, 3.9, 0.5), h.x ? C.yellow : C.rose, 7);
        a.wave();
        await wait(0.95);
      };
      return {
        set,
        a,
        homes,
        job,
        choose,
        get live() {
          return live;
        },
        get now() {
          return now;
        },
        spot,
        async play() {
          let right = 0;
          holes = s.holes(6, World.pic('parcel'));
          await wait(0.35);
          for (const q of parcels) {
            if (s.over) return 1;
            await fetch(q);
            if (s.over) return 1;
            Sound.say(q.say);
            tries = 0;
            if (q === parcels[0]) hint = s.hint('tap', () => show(q.h));
            const first = await s.until(f => {
              answer = f;
              live = true;
            });
            if (s.over) return 1;
            if (first) right++;
            await bring(q, first);
          }
          if (s.over) return 1;
          World.canvas.style.cursor = '';
          Sound.play('cheer');
          homes.forEach((h, i) =>
            wait(i * 0.15).then(() => {
              if (s.over) return;
              h.pal.mood = 'happy';
              World.burst(V3(h.x, 4.1, 0.6), null, 12);
            })
          );
          a.mood = 'happy';
          await a.cheer(4);
          await wait(0.5);
          a.mood = 'idle';
          homes.forEach(h => (h.pal.mood = 'idle'));
          holes.end();
          return right >= 5 ? 3 : right >= 3 ? 2 : 1;
        },
        close: s.close
      };
    }
  });
})();
