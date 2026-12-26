// minis1.js: three places to work, each on its own little stage: the mango tree, the burger place and the magic tent.
// Nothing here runs against a clock, and every game ends with a cheer.
{
  const T = THREE,
    { C, S, kit, PI, V3, GLOSS, GOLD, CLOTH, WOOD } = Toys,
    P = Places,
    { mix, tween, wait } = World;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    times = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
    level = who => clamp(who.lvl | 0, 0, 2),
    one = (a, b) => a + Math.random() * (b - a);
  const pics = {},
    photo = (id, fn, o) => (pics[id] ||= World.thumb(fn, o)); // small picture for the holes at the top, taken once
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same decoration every time

  /* ================= shared by the three stages ================= */
  // remembers everything a game switches on, so that close() leaves nothing behind
  function session(set) {
    const off = [];
    let over = false;
    return {
      on(t, ev, fn) {
        t.addEventListener(ev, fn);
        off.push(() => t.removeEventListener(ev, fn));
      },
      every(fn) {
        off.push(
          World.every((dt, t) => {
            if (World.set === set) fn(Math.min(dt, 0.1), t);
          })
        );
      },
      tidy(fn) {
        off.push(fn);
      },
      get over() {
        return over;
      },
      close() {
        if (over) return;
        over = true;
        off.forEach(f => f());
        World.canvas.style.cursor = '';
        World.stage(null);
        set.free();
      }
    };
  }
  // shows x from -w/2 to w/2 and the heights from lo to hi, with room for the holes at the top; what is left over on tall screens goes below (up) and above; then calls top(edge), where edge(z) is the height of the upper edge of the picture at that depth
  function frame(set, s, get) {
    const go = () => {
      const asp = World.W / World.H,
        { w, lo, hi, up = 0.4, p = 0.15, z = 0, top } = get(asp),
        h = (hi - lo) / (1 - 76 / World.H),
        v = Math.max(h, w / asp),
        y = lo - (v - h) * up + v / 2,
        a = (set.cam.fov * PI) / 360,
        d = v / 2 / Math.tan(a);
      set.look({ x: 0, y, z, w, h, p }, true);
      top?.(q => y + Math.sin(p) * d + (z + Math.cos(p) * d - q) * Math.tan(a - p));
    };
    go();
    s.on(window, 'resize', go);
  }
  const onButton = e => document.getElementById('veil') || e.target?.closest?.('button, a, #dock'); // or the menu is open
  const part = (set, fn, to, o = { ao: 0 }) => {
    const m = kit(fn, o);
    set.own(m.geometry);
    (to || set.scene).add(m);
    return m;
  };
  const strip = (w, f, base = 0, step = 0.5) => {
    const p = [[-w, base]];
    for (let x = -w; x <= w + 0.001; x += step) p.push([x, f(x)]);
    p.push([w, base]);
    return S.poly(p);
  }; // a long board with one shaped edge
  // a thin sheet (leaf, cloth, cheese): at(u, v) -> [x, y, z]; u runs to the right and v down as you look at its front
  function sheet(at, nu, nv, th = 0.03, rim) {
    const A = [],
      I = [],
      g = new T.BufferGeometry(),
      id = (i, j) => i * (nv + 1) + j;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) A.push(...at(i / nu, j / nv));
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = id(i, j),
          b = id(i + 1, j);
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
    g.setAttribute('position', new T.Float32BufferAttribute(A, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const N = Array.from(g.attributes.normal.array),
      n = A.length / 3,
      B = A.map((v, i) => v - N[i] * th),
      PP = [...A, ...B],
      NN = [...N, ...N.map(v => -v)],
      II = [...I];
    for (let i = 0; i < I.length; i += 3) II.push(I[i] + n, I[i + 2] + n, I[i + 1] + n);
    if (rim) {
      const e = [];
      for (let i = 0; i < nu; i++) e.push([id(i + 1, 0), id(i, 0)], [id(i, nv), id(i + 1, nv)]);
      for (let j = 0; j < nv; j++) e.push([id(0, j), id(0, j + 1)], [id(nu, j + 1), id(nu, j)]);
      e.forEach(([a, b]) => {
        const v = q => V3(PP[q * 3], PP[q * 3 + 1], PP[q * 3 + 2]),
          a0 = v(a),
          b0 = v(b),
          a1 = v(a + n),
          m = b0.clone().sub(a0).cross(a1.clone().sub(a0)).normalize().negate(),
          k = PP.length / 3;
        [a, b, a + n, b + n].forEach(q => {
          PP.push(PP[q * 3], PP[q * 3 + 1], PP[q * 3 + 2]);
          NN.push(m.x, m.y, m.z);
        });
        II.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      });
    }
    g.setAttribute('position', new T.Float32BufferAttribute(PP, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(NN, 3));
    g.setIndex(II);
    return g;
  }
  let leafHalves;
  const leaf = (k, o, c) => {
    // a carved leaf that hangs from its stalk; its two halves meet in a fold
    leafHalves ||= [0, 1].map(h =>
      sheet(
        (u, v) => {
          const w = 0.21 * Math.sin(PI * v ** 0.74) ** 0.85;
          return [(h ? u : u - 1) * w, -v * 1.15, -(h ? u : 1 - u) * w * 0.6 + v * v * 0.16];
        },
        1,
        6,
        0.02
      )
    );
    leafHalves.forEach(g => k.add(g, { ...o, c }));
  };
  function tileGeo(w, h, d = 0.07, b = 0.045) {
    // a glazed tile: a flat front with four slanting edges
    const x = w / 2,
      y = h / 2,
      i = x - b,
      j = y - b,
      q = [
        [
          [-i, -j, d],
          [i, -j, d],
          [i, j, d],
          [-i, j, d]
        ],
        [
          [-x, -y, 0],
          [x, -y, 0],
          [i, -j, d],
          [-i, -j, d]
        ],
        [
          [x, -y, 0],
          [x, y, 0],
          [i, j, d],
          [i, -j, d]
        ],
        [
          [x, y, 0],
          [-x, y, 0],
          [-i, j, d],
          [i, j, d]
        ],
        [
          [-x, y, 0],
          [-x, -y, 0],
          [-i, -j, d],
          [-i, j, d]
        ]
      ],
      g = new T.BufferGeometry(),
      I = [];
    g.setAttribute('position', new T.Float32BufferAttribute(q.flat(2), 3));
    q.forEach((_, n) => I.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  const fir = (k, o, c) =>
    k.at(o, q => {
      q.box(0.13, 0.3, 0.1, { r: 0.02 });
      q.cut(
        S.poly(
          [
            [-0.46, 0.22],
            [0.46, 0.22],
            [0.27, 0.56],
            [0.36, 0.56],
            [0.18, 0.9],
            [0.25, 0.9],
            [0, 1.32],
            [-0.25, 0.9],
            [-0.18, 0.9],
            [-0.36, 0.56],
            [-0.27, 0.56]
          ],
          0.05
        ),
        0.16,
        { c, bevel: 0.03, curve: 3 }
      );
    }); // a plywood fir tree
  const crate = (k, o, load) =>
    k.at(o, q => {
      q.box(1.3, 0.08, 0.95, { r: 0.02 });
      [-0.45, 0.45].forEach(z => [0.12, 0.42].forEach(y => q.box(1.34, 0.24, 0.07, { y, z, r: 0.02 })));
      [-0.63, 0.63].forEach(x => [0.12, 0.42].forEach(y => q.box(0.07, 0.24, 0.86, { x, y, r: 0.02 })));
      load?.(q);
    });

  /* ================= mango tree ================= */
  const mangoFruit = (k, seg = 20) => {
    k.ball(0.31, {
      sx: 0.9,
      sy: 1.16,
      sz: 0.82,
      seg,
      by: (x, y) => {
        const v = y - x * 0.55;
        return v > 0.2 ? 0xec6a2c : v > 0.02 ? 0xf6902b : 0xfcb934;
      }
    });
    k.tube(
      [
        [0, 0.33, 0],
        [0.02, 0.42, 0]
      ],
      0.03,
      { c: C.dark, seg: 2, rad: 6 }
    );
    leaf(k, { x: 0.02, y: 0.4, z: 0.02, rz: 1.25, s: 0.42 }, 0x55ad4e);
  };
  Minis.add('mango', {
    title: 'Mango tree',
    text: 'Pick the mangoes! Hold the basket under each one.',
    go: 'Start picking',
    open(who) {
      const set = World.makeSet({ wall: 0xa9e2f7, floor: 'wood', reach: 9 }),
        s = session(set),
        L = level(who),
        G = 0.36,
        SC = 1.45;
      seed = 5;
      // sky and hills, cut from plywood; always in the sun
      const sky = new T.Mesh(
        set.own(new T.PlaneGeometry(90, 50)),
        set.own(new T.MeshBasicMaterial({ color: 0xa5dcf2, toneMapped: false }))
      );
      sky.position.set(0, 16, -12.4);
      set.scene.add(sky);
      const far = set.add(
        k => {
          k.at({ x: 3.1, y: 3.35, z: -9 }, q => {
            q.cut(S.star(1.7, 1.32, 14, 0.1), 0.18, { c: 0xffb52e, bevel: 0.03, curve: 3 });
            q.cut(S.circle(1.16), 0.22, { z: 0.05, c: 0xffd94a, bevel: 0.04, curve: 20 });
          });
          k.cut(
            strip(17, x => 2.95 + Math.sin(x * 0.42 + 0.4) * 0.55 + Math.sin(x * 0.9) * 0.14),
            0.3,
            { z: -7.6, c: 0xa8dc8c, bevel: 0.045 }
          );
          k.cut(
            strip(17, x => 1.85 + Math.sin(x * 0.36 + 2.4) * 0.55 + Math.sin(x * 1.05) * 0.1),
            0.3,
            { z: -6.2, c: 0x86cd6c, bevel: 0.045 }
          );
          k.at({ x: -5.4, y: 2.2, z: -6.9, ry: 0.25, s: 1.05 }, q => P.home2(q, C.red));
          [
            [-7.5, 2.2, 1.5],
            [6.2, 2.0, 1.7],
            [7.5, 2.1, 1.35],
            [-1.9, 1.95, 1.05],
            [-10, 1.9, 1.7],
            [10.3, 2.2, 1.7],
            [-8.5, 2, 1.15],
            [2.2, 1.7, 0.9]
          ].forEach(([x, y, s], i) => fir(k, { x, y, z: -6.95 + (i % 2) * 0.2, s }, i % 2 ? 0x46ab6e : 0x348f5a));
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      far.receiveShadow = far.castShadow = false;
      const clouds = [
        [-2.2, 4.45, -9.6, 0.92],
        [6.9, 5.1, -9.6, 1.25],
        [-8.2, 5.4, -9.4, 1.35],
        [11, 4.6, -9.2, 1]
      ].map(([x, y, z, c]) => {
        const m = set.add(
          k => {
            k.cut(
              S.blobs(
                [
                  [-0.6, -0.02, 0.3],
                  [-0.2, 0.14, 0.42],
                  [0.3, 0.1, 0.38],
                  [0.66, -0.04, 0.28],
                  [0.05, -0.08, 0.34],
                  [-0.36, -0.08, 0.3],
                  [0.42, -0.1, 0.28]
                ],
                56
              ),
              0.2,
              { c: C.white, bevel: 0.035 }
            );
            k.tube(
              [
                [0, 0.4, 0],
                [0, 9, 0]
              ],
              0.02,
              { c: C.white, seg: 2, rad: 5 }
            );
          },
          x,
          y,
          z,
          0,
          c,
          { ao: 0 }
        );
        m.castShadow = m.receiveShadow = false;
        m.userData.x = x;
        return m;
      });
      // the meadow is a thick board on the play table
      set.add(
        k => {
          k.cut(S.rect(31, 9.4, 1.6), 0.2, { rx: -PI / 2, y: 0.1, z: -1.55, c: C.sand, bevel: 0.04 });
          k.cut(S.rect(30.2, 8.7, 1.4), 0.18, { rx: -PI / 2, y: G - 0.09, z: -1.55, c: 0x7cc25a, bevel: 0.04 });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      const picket = Toys.cut(
        S.poly(
          [
            [-0.16, 0],
            [0.16, 0],
            [0.16, 0.82],
            [0, 1.02],
            [-0.16, 0.82]
          ],
          0.03
        ),
        0.1,
        0.02,
        2
      );
      set.add(
        k => {
          const n = 42;
          times(n, i => k.add(picket, { x: (i - (n - 1) / 2) * 0.56, c: C.white }));
          [0.26, 0.64].forEach(y => k.box(n * 0.56, 0.12, 0.07, { y, z: -0.07, r: 0.02, c: C.white }));
        },
        0,
        G,
        -3.5
      );
      // the tree: a turned trunk, bent branches, and five boards of leaves, one in front of the other
      set.add(
        k => {
          const b = 0x9a6236;
          k.tube(
            [
              [0.1, 0, 0],
              [-0.04, 1.6, 0],
              [0.1, 3.4, 0],
              [0, 7, 0]
            ],
            0.52,
            { c: b, seg: 16, rad: 14, w: t => 1.32 - t * 0.75 + Math.max(0, 0.12 - t) * 3 }
          );
          [
            [-0.75, 0.5],
            [0.8, 0.3],
            [0.15, 0.85]
          ].forEach(([x, z]) =>
            k.tube(
              [
                [0, 0.5, 0],
                [x * 0.6, 0.16, z * 0.6],
                [x * 1.25, 0.02, z * 1.25]
              ],
              0.24,
              { c: b, seg: 7, w: t => 1.1 - t * 0.55 }
            )
          );
          [
            [-1, 3.7, -2.3, 5.2, -3.8, 6.9],
            [1, 3.9, 2.2, 5.3, 3.8, 6.9],
            [-1, 4.6, -1.2, 5.6, -1.7, 6.9]
          ].forEach(([, y, x1, y1, x2, y2]) =>
            k.tube(
              [
                [0, y, 0],
                [x1 * 0.5, (y + y1) / 2 + 0.1, 0],
                [x1, y1, 0],
                [x2, y2, 0]
              ],
              0.24,
              { c: b, seg: 10, w: t => 1.1 - t * 0.4 }
            )
          );
          k.ring(0.21, 0.07, { x: -0.02, y: 2.45, z: 0.56, sy: 1.25, c: 0x8a5630, seg: 18 });
          k.ball(0.2, { x: -0.02, y: 2.45, z: 0.54, sy: 1.25, sz: 0.22, c: 0x4a2b1b, seg: 14 });
        },
        0,
        G - 0.06,
        -1.75
      );
      const crown = set.add(
        k =>
          [
            [6.85, -1.35, 0x2f8040, 1.5, 0.4],
            [7.75, -0.95, 0x3c944a, 1.7, 1.3],
            [8.75, -0.55, 0x4ba653, 1.6, 0.2],
            [9.8, -0.15, 0x5cb658, 1.8, 0.9],
            [10.95, 0.25, 0x70c463, 1.6, 0.1]
          ].forEach(([y, z, c, w, ph], i) => {
            const e = x => y - 0.42 * Math.abs(Math.cos((x / w + ph) * PI)) ** 0.6;
            k.cut(strip(13, e, y + 2.6, 0.2), 0.2, { z, c, bevel: 0.045 });
            for (let x = -11.5; x < 11.6; x += 0.66)
              [
                [0.62, 0, 0.16],
                [1.12, 0.31, 0.24]
              ].forEach(([up, dx, dz], j) =>
                leaf(
                  k,
                  {
                    x: x + dx + rnd() * 0.16,
                    y: e(x + dx) + up + rnd() * 0.14,
                    z: z + dz,
                    rz: (rnd() - 0.5) * 0.95,
                    s: 0.86 + rnd() * 0.3
                  },
                  [
                    [0x3f9a48, 0x57b257],
                    [0x4aa650, 0x66bd58],
                    [0x5cb657, 0x79ca62],
                    [0x6cc05c, 0x8ad46c],
                    [0x7fce69, 0x9adc78]
                  ][i][j]
                )
              );
          }),
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      crown.castShadow = false;
      // ladder, crates, a swing, flowers and a bird house
      const picked =
        (n = 5) =>
        q =>
          times(n, i =>
            q.at(
              {
                x: [-0.36, 0.02, 0.4, -0.18, 0.24][i],
                y: 0.5 + (i > 2 ? 0.26 : 0),
                z: [0.12, -0.14, 0.14, -0.02, 0.04][i],
                rz: 1.45 + (i % 2) * 0.3,
                ry: i * 0.5 - 1
              },
              p => mangoFruit(p, 12)
            )
          );
      set.add(
        k => {
          k.at({ x: 1.72, z: -0.72, rz: 0.2, rx: -0.1 }, q => {
            [-0.32, 0.32].forEach(x => q.peg(0.07, 5.1, { x, seg: 9, e: 0.02 }));
            times(9, i =>
              q.tube(
                [
                  [-0.32, 0.5 + i * 0.52, 0],
                  [0.32, 0.5 + i * 0.52, 0]
                ],
                0.048,
                { seg: 1, rad: 7, c: i % 2 ? C.red : C.yellow }
              )
            );
          });
          crate(k, { x: -2.45, z: -1.75, ry: 0.22 }, picked());
          crate(k, { x: -4.6, z: -0.6, ry: -0.1 }, picked(3));
          crate(k, { x: -4.72, y: 0.72, z: -0.65, ry: 0.16 }, picked());
          crate(k, { x: -6.3, z: -0.8, ry: 0.3 }, picked());
          crate(k, { x: 7.2, z: -0.7, ry: -0.2 }, picked());
          crate(k, { x: 8.75, z: -0.3, ry: 0.15 });
          [
            [9.9, -2, 1.9, 0],
            [-8.4, -1.9, 2.1, 1],
            [-10.6, -1.4, 1.8, 0]
          ].forEach(([x, z, c, v]) => k.at({ x, z, s: c }, q => P.tree(q, v)));
          [
            [2.75, -2.2, 1.3, 3],
            [-3.7, -2.4, 1.2, 2],
            [5.9, -2.5, 1.4, 1],
            [-6.9, -2.5, 1.3, 3]
          ].forEach(([x, z, c, v]) => k.at({ x, z, s: c }, q => P.bush(q, v)));
          const f = [C.red, C.pink, C.white, C.lilac, C.yellow];
          times(13, i => {
            const x = (i - 6) * 1.5 + rnd() * 0.6,
              z = i % 3 ? 1.85 + rnd() * 0.75 : -2.6 + rnd() * 0.4;
            k.at({ x, z, s: 1.35 + rnd() * 0.5, ry: rnd() * 6 }, q => P.flower(q, f[i % 5]));
          });
          times(18, i => {
            const x = (i - 8.5) * 1.15 + rnd() * 0.5,
              z = 1.3 + rnd() * 1.3;
            [-0.14, 0, 0.15].forEach((r, j) =>
              k.tube(
                [
                  [x + r * 0.4, 0, z],
                  [x + r, 0.2 + (j % 2) * 0.08, z + 0.02]
                ],
                0.035,
                { c: j % 2 ? 0x5aa945 : 0x67b84f, seg: 1, rad: 5, w: t => 1.1 - t * 0.7 }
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
          k.tube(
            [
              [0, 0.6, 0],
              [0, 2.4, 0]
            ],
            0.025,
            { c: C.white, seg: 1, rad: 5 }
          );
          k.box(0.62, 0.6, 0.5, { c: C.sky, r: 0.04 });
          [-1, 1].forEach(d => k.at({ x: d * 0.2, y: 0.72, rz: d * -0.72 }, q => q.box(0.62, 0.08, 0.68, { mid: 1, r: 0.03, c: C.red })));
          k.ball(0.13, { y: 0.36, z: 0.235, sz: 0.3, c: C.dark, seg: 12 });
          k.peg(0.03, 0.2, { y: 0.16, z: 0.24, rx: PI / 2, seg: 7, e: 0.01 });
        },
        -2.72,
        4.55,
        -1.1,
        0.2,
        1,
        { ao: 0 }
      );
      set.add(k => {
        k.at({ x: -1.5, z: 5.3, ry: 0.5, y: 0.3, s: 0.9 }, q => P.crayon(q, C.red));
        k.ball(0.42, { x: 2.3, y: 0.42, z: 5.7, c: C.sky, surf: GLOSS, seg: 20 });
      });
      const swing = set.add(
        k => {
          [-0.5, 0.5].forEach(x =>
            k.tube(
              [
                [x, 0, 0],
                [x, -6.4, 0]
              ],
              0.035,
              { c: 0xe9d2a4, seg: 1, rad: 6, surf: CLOTH }
            )
          );
          k.box(1.3, 0.12, 0.5, { y: -6.46, r: 0.04, c: C.red });
          [-0.5, 0.5].forEach(x => k.ball(0.08, { x, y: -6.32, c: C.yellow, seg: 8 }));
        },
        5.3,
        7.9,
        -0.9,
        0.12,
        1,
        { ao: 0 }
      );
      const flies = [
        [C.rose, -1.9, 3.1, 1.2, 0],
        [C.sky, 2.3, 4.2, 0.9, 2],
        [C.yellow, 5.8, 2.6, 1, 4]
      ].map(([c, x, y, z, ph]) => {
        const g = new T.Group(),
          w = [-1, 1].map(d =>
            part(
              set,
              k => {
                k.cut(S.circle(0.17), 0.03, { x: d * 0.16, y: 0.07, c, side: c, bevel: 0.008 });
                k.cut(S.circle(0.12), 0.03, { x: d * 0.12, y: -0.12, c, side: c, bevel: 0.008 });
              },
              g
            )
          );
        part(
          set,
          k =>
            k.tube(
              [
                [0, 0.17, 0],
                [0, -0.18, 0]
              ],
              0.035,
              { c: C.dark, seg: 3, rad: 6 }
            ),
          g
        );
        set.scene.add(g);
        return { g, w, x, y, z, ph };
      });
      const breeze = t => {
        clouds.forEach((m, i) => (m.position.x = m.userData.x + Math.sin(t * 0.16 + i) * 0.35));
        swing.rotation.x = Math.sin(t * 0.9) * 0.1;
        flies.forEach(f => {
          const q = t * 0.45 + f.ph;
          f.g.position.set(f.x + Math.sin(q) * 0.9 + Math.sin(q * 2.3) * 0.25, f.y + Math.sin(q * 1.7) * 0.45, f.z);
          f.g.rotation.set(-0.5, Math.cos(q) * 0.7, 0);
          f.w.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.25 + Math.abs(Math.sin(t * 7 + f.ph)) * 0.95)));
        });
      };
      breeze(1);
      if (!World.quiet) s.every((dt, t) => breeze(t));
      // the child's animal with the basket on its head
      const a = set.actor(who.kind, 0, G, 0.35, 0, SC);
      a.mood = 'carry';
      const basket = part(
        set,
        k => {
          k.turn(
            [
              [0, 0],
              [0.47, 0, 0.07],
              [0.67, 0.4, 0.03],
              [0.615, 0.4],
              [0.45, 0.07],
              [0, 0.07]
            ],
            { seg: 30, c: 0xe2b06f, surf: WOOD }
          );
          [0.09, 0.19, 0.29].forEach((y, j) => {
            const r = 0.49 + y * 0.5;
            times(22, i => {
              const q = ((i + (j % 2) / 2) / 22) * PI * 2;
              k.ball(0.06, {
                x: Math.sin(q) * r,
                y,
                z: Math.cos(q) * r,
                ry: q,
                sx: 1.2,
                sy: 0.8,
                sz: 0.42,
                c: (i + j) % 2 ? 0xd9a25e : 0xc4873f,
                seg: 6
              });
            });
          });
          k.ring(0.655, 0.042, { y: 0.4, rx: PI / 2, c: 0xc98d4f, seg: 30, rad: 7 });
          [-1, 1].forEach(d => k.ring(0.15, 0.035, { x: d * 0.66, y: 0.39, ry: PI / 2, arc: PI, c: C.red, seg: 10, rad: 7 }));
        },
        a.a.rig
      );
      basket.position.y = 1.4;
      // the ten mangoes, each on its own stalk
      const fruit = kit(k => mangoFruit(k, 20), { ao: 0 }).geometry,
        stalk = kit(
          k => {
            k.tube(
              [
                [0, 0.4, 0],
                [0.03, 1.0, -0.02],
                [0, 1.9, -0.05]
              ],
              0.032,
              { c: 0x8a6a34, seg: 4, rad: 6 }
            );
            leaf(k, { y: 1.34, z: 0.04, rz: -0.62 }, 0x5cb657);
            leaf(k, { y: 1.3, z: 0.08, rz: 0.55, s: 0.9 }, 0x74c660);
          },
          { ao: 0 }
        ).geometry;
      set.own(fruit);
      set.own(stalk);
      const M = times(10, i => {
        const g = new T.Group(),
          m = new T.Mesh(fruit, Toys.material),
          l = new T.Mesh(stalk, Toys.material);
        m.castShadow = l.castShadow = m.receiveShadow = l.receiveShadow = true;
        l.position.y = 1.9;
        const hang = new T.Group();
        hang.add(l);
        l.position.y = -1.9;
        g.add(hang);
        set.scene.add(g, m);
        return {
          m,
          g,
          l: hang,
          u: (i - 4.5 + Math.sin(i * 5.1) * 0.22) / 4.6,
          y: [5.75, 6.5, 5.95, 6.75, 5.6, 6.45, 5.9, 6.7, 5.7, 6.4][i],
          on: true
        };
      });
      let half = 2.5,
        limit = 2.1;
      const spread = () =>
        M.forEach(q => {
          q.x = q.u * half;
          q.g.position.set(q.x, q.y + 1.9, 0.5);
          if (q.on) q.m.position.set(q.x, q.y, 0.5);
        });
      frame(set, s, asp => {
        half = asp > 1.15 ? 3.6 : 2.5;
        limit = half - 0.4;
        spread();
        return { w: half * 2 + 1.15, lo: -0.15, hi: 8.35, up: 0.36, p: 0.13 };
      });
      World.stage(set);
      const order = (() => {
        let best,
          bq = 1e9;
        for (let n = 0; n < 80; n++) {
          const o = [...M].sort(() => Math.random() - 0.5);
          let q = Math.abs(o[0].x) > 1.3 ? 6 : 0;
          for (let i = 1; i < 10; i++) {
            const d = Math.abs(o[i].x - o[i - 1].x);
            q += Math.max(0, d - 3) * 4 + Math.max(0, 0.9 - d) * 2;
          }
          if (q < bq) {
            bq = q;
            best = o;
          }
        }
        return best;
      })(); // no long runs from one side to the other
      const PILE = [
        [-0.36, 0.3, 0.1],
        [0.33, 0.3, 0.14],
        [0, 0.3, -0.24],
        [-0.02, 0.34, 0.34],
        [0.4, 0.34, -0.22],
        [-0.38, 0.36, -0.24],
        [-0.2, 0.62, 0.12],
        [0.22, 0.62, 0.06],
        [0, 0.64, -0.2],
        [0.02, 0.9, 0.06]
      ];

      let cur = order[0],
        goal = 0,
        keys = 0,
        steps = 0,
        live = false,
        moved = 0,
        hand = null,
        caught = 0;
      const helped = () => {
        hand?.();
        hand = null;
      };
      s.tidy(helped);
      const slide = e => {
        if (live && !onButton(e)) goal = clamp(World.onPlane(e.clientX, e.clientY, 'z', 0.35).x, -limit, limit);
      };
      s.on(window, 'pointermove', slide);
      s.on(window, 'pointerdown', slide);
      const held = new Set(),
        way = e => ({ arrowleft: -1, a: -1, arrowright: 1, d: 1 })[(e.key || '').toLowerCase()];
      s.on(window, 'keydown', e => {
        const k = way(e);
        if (!k || !live || onButton(e)) return;
        e.preventDefault();
        held.add(k);
        keys = [...held].pop();
      });
      s.on(window, 'keyup', e => {
        held.delete(way(e));
        keys = [...held].pop() || 0;
      });
      s.on(window, 'blur', () => {
        held.clear();
        keys = 0;
      });
      s.every(dt => {
        if (!live || !dt) return;
        if (keys) goal = clamp(goal + keys * 5.4 * dt, -limit, limit);
        const g = a.g,
          d = clamp((goal - g.position.x) * (1 - Math.exp(-dt * 9)), -9 * dt, 9 * dt),
          v = clamp(d / dt / 3.2, -1, 1),
          w = Math.min(1, Math.abs(v) * 1.6);
        g.position.x += d;
        steps += Math.abs(d) * 4.4;
        moved += Math.abs(d);
        a.lift = Math.abs(Math.sin(steps)) * 0.075 * w;
        a.sway = Math.sin(steps) * 0.075 * w;
        g.rotation.y += (v * 0.6 - g.rotation.y) * Math.min(1, dt * 9);
      });

      async function fall(q) {
        // one mango: it wiggles, lets go, and lands in the basket or in the grass
        const { m, l } = q,
          rim = G + 1.8 * SC + 0.22,
          low = G + 0.3,
          y0 = q.y,
          sec = [2.35, 1.95, 1.6][L] * ((y0 - low) / (y0 - rim)) ** (1 / 1.3),
          spin = Math.random() < 0.5 ? 0.5 : -0.5;
        let got = false;
        await tween(
          0.95,
          k => {
            const r = Math.sin(k * PI * 7) * 0.16 * Math.min(1, k * 2.5);
            l.rotation.z = r;
            m.position.set(q.x + Math.sin(r) * 1.9, y0 + (1 - Math.cos(r)) * 1.9, 0.5);
            m.rotation.z = r;
          },
          'lin'
        );
        if (s.over) return false;
        q.on = false;
        Sound.play('drop');
        tween(
          0.8,
          k => {
            if (!s.over) l.rotation.z = Math.sin(k * PI * 6) * 0.13 * (1 - k);
          },
          'lin'
        );
        return new Promise(done =>
          tween(
            sec,
            k => {
              if (got || s.over) return;
              m.position.set(q.x, mix(y0, low, k ** 1.3), 0.5);
              m.rotation.z = Math.sin(k * 5) * spin;
              if (m.position.y < rim && m.position.y > rim - 0.7 && Math.abs(q.x - a.g.position.x) < 1.24) {
                got = true;
                hold(m);
                done(true);
              }
            },
            'lin'
          ).then(() => done(got))
        );
      }
      async function roll(q) {
        // a missed one bounces and comes to rest in the grass
        const { m } = q,
          d = (q.x > 0 ? 1 : -1) * (Math.abs(q.x) > limit ? -1 : 1),
          dx = d * one(0.25, 0.55),
          low = G + 0.28,
          r0 = m.rotation.z,
          z = m.position.z,
          x = m.position.x,
          dz = one(-0.1, 1.1),
          turn = one(1, 2),
          end = -d * one(0.75, 1.5);
        Sound.play('land');
        await tween(
          0.55,
          k => {
            m.position.set(x + dx * k, low + Math.sin(k * PI) * 0.62, z + dz * k * 0.75);
            m.rotation.set(0, turn * k, mix(r0, end * 0.8, k));
          },
          'lin'
        );
        if (s.over) return;
        Sound.play('land');
        await tween(
          0.4,
          k => {
            m.position.set(x + dx * (1 + k * 0.35), low - 0.04 * k + Math.sin(k * PI) * 0.2, z + dz * (0.75 + k * 0.25));
            m.rotation.z = end * mix(0.8, 1, k);
          },
          'lin'
        );
      }
      function hold(m) {
        // a caught one drops into its place on the pile
        const [px, py, pz] = PILE[caught++];
        basket.worldToLocal(m.position);
        m.scale.setScalar(1 / SC);
        basket.add(m);
        const p = m.position.clone(),
          r = m.rotation.z,
          to = (px < 0 ? 1 : -1) * (0.7 + Math.abs(px));
        Sound.play('hop', caught);
        World.burst(V3(a.g.position.x, G + 2.9, 0.6), C.yellow, 7);
        helped();
        tween(
          0.24,
          k => {
            m.position.set(mix(p.x, px, k), mix(p.y, py, k) + Math.sin(k * PI) * 0.16, mix(p.z, pz, k));
            m.rotation.set(0, px * 2, mix(r, to, k));
          },
          'in'
        )
          .then(() =>
            tween(
              0.4,
              k => {
                basket.scale.y = 1 - Math.sin(k * PI) * 0.13 * (1 - k * 0.4);
                a.sq = -Math.sin(k * PI) * 0.07;
              },
              'lin'
            )
          )
          .then(() => (a.sq = 0));
      }
      return {
        set,
        a,
        order,
        get now() {
          return cur;
        },
        get caught() {
          return caught;
        },
        async play() {
          const holes = UI.progress(
            10,
            photo('mango', k => mangoFruit(k, 24), { az: 0.2, el: 0.1 })
          );
          s.tidy(() => holes.end());
          live = true;
          hand = UI.hand('slide', () => {
            const p = World.toScreen(V3(a.g.position.x, G + 0.3, 1));
            return { x: p.x, y: Math.min(p.y, World.H - 90) };
          });
          await wait(0.7);
          for (const q of order) {
            if (s.over) return 1;
            cur = q;
            const got = await fall(q);
            if (s.over) return 1;
            if (got) holes.good();
            else {
              holes.miss();
              roll(q);
            }
            await wait([0.45, 0.25, 0.12][L]);
          }
          await wait(0.6);
          if (s.over) return 1;
          live = false;
          helped();
          a.lift = a.sway = 0;
          a.face(0, 0.3);
          Sound.play('cheer');
          World.burst(V3(a.g.position.x, G + 3.4, 0.5), null, 22);
          await a.cheer(3);
          await wait(0.3);
          holes.end();
          return caught >= 8 ? 3 : caught >= 5 ? 2 : 1;
        },
        close: s.close
      };
    }
  });

  /* ================= burger place ================= */
  // everything that goes into a burger: h is how much room it takes in the pile
  const BUN = 0xe59a45,
    CRUMB = 0xffe2ae,
    FOOD = {
      base: {
        h: 0.44,
        f: k =>
          k.turn(
            [
              [0, 0],
              [1.0, 0, 0.2],
              [1.2, 0.24, 0.16],
              [1.15, 0.44, 0.05],
              [0, 0.45]
            ],
            { seg: 40, by: (x, y, z, nx, ny) => (ny > 0.8 && y > 0.4 ? CRUMB : y > 0.36 ? 0xf3bd72 : BUN), surf: [0, 0.4, 0] }
          )
      },
      patty: {
        h: 0.36,
        f(k) {
          const c = [0x7a4326, 0x6b3a22, 0x85502f];
          k.turn(
            [
              [0, 0],
              [1.1, 0, 0.1],
              [1.17, 0.18, 0.12],
              [1.1, 0.36, 0.1],
              [0, 0.36]
            ],
            { seg: 40, c: c[1], surf: CLOTH }
          );
          times(34, i => {
            const a = (i / 34) * PI * 2;
            k.ball(0.14 + ((i * 7) % 5) * 0.012, {
              x: Math.sin(a) * 1.1,
              y: 0.11 + ((i * 5) % 4) * 0.05,
              z: Math.cos(a) * 1.1,
              sy: 0.72,
              c: c[i % 3],
              surf: CLOTH,
              seg: 8
            });
          });
          [-0.6, -0.2, 0.2, 0.6].forEach(x =>
            k.box(0.1, 0.03, 2 * Math.sqrt(1 - x * x) - 0.1, { x, y: 0.345, ry: 0.0, r: 0.012, c: 0x4a2716 })
          );
        }
      },
      cheese: {
        h: 0.08,
        f: k =>
          k.at({ ry: 0.38 }, q =>
            q.add(
              sheet(
                (u, v) => {
                  const x = (u - 0.5) * 2.36,
                    z = (v - 0.5) * 2.36,
                    r = Math.hypot(x, z);
                  return [
                    x * (r > 1.12 ? 1 - (r - 1.12) * 0.3 : 1),
                    0.085 - Math.max(0, r - 1.05) ** 1.35 * 0.95,
                    z * (r > 1.12 ? 1 - (r - 1.12) * 0.3 : 1)
                  ];
                },
                16,
                16,
                0.075,
                true
              ),
              { c: 0xffc42e, surf: [0, 0.35, 0] }
            )
          )
      },
      tomato: {
        h: 0.2,
        f: k =>
          [
            [0, 0.56],
            [(PI * 2) / 3, 0.56],
            [(PI * 4) / 3, 0.56]
          ].forEach(([a, r], i) =>
            k.at({ x: Math.sin(a + 0.5) * r, y: i * 0.012, z: Math.cos(a + 0.5) * r }, q => {
              q.turn(
                [
                  [0, 0],
                  [0.62, 0, 0.06],
                  [0.65, 0.1, 0.05],
                  [0.62, 0.19, 0.05],
                  [0, 0.19]
                ],
                { seg: 28, by: (x, y, z, nx, ny) => (ny > 0.8 && Math.hypot(x, z) < 0.6 ? 0xf2705a : 0xdf3a2b), surf: GLOSS }
              );
              times(5, j => {
                const b = (j / 5) * PI * 2;
                q.ball(0.15, {
                  x: Math.sin(b) * 0.33,
                  y: 0.185,
                  z: Math.cos(b) * 0.33,
                  sx: 0.8,
                  sy: 0.16,
                  sz: 1.1,
                  ry: b,
                  c: 0xf9b45e,
                  seg: 10
                });
              });
            })
          )
      },
      lettuce: {
        h: 0.15,
        f: k =>
          [
            [1.32, 11, 0.3, 0, 0x5fae3c, 0x93d256],
            [1.17, 9, 1.9, 0.07, 0x78c548, 0xabe068]
          ].forEach(([R, n, ph, y, c, e]) =>
            k.add(
              sheet(
                (u, v) => {
                  const a = u * PI * 2 + PI,
                    w = v ** 2.4,
                    r = v * R * (1 + 0.05 * Math.sin(a * n + ph + 1.3));
                  return [Math.sin(a) * r, y + 0.05 + w * (Math.sin(a * n + ph) * 0.11 - 0.09), Math.cos(a) * r];
                },
                n * 7,
                5,
                0.035,
                true
              ),
              { by: (x, _, z) => (Math.hypot(x, z) > R * 0.88 ? e : c), surf: [0, 0.5, 0] }
            )
          )
      },
      onion: {
        h: 0.16,
        f: k =>
          [
            [0, 0, 0.3],
            [0.62, 0.3, 0.42],
            [-0.6, 0.34, 0.44],
            [0.4, -0.6, 0.4],
            [-0.42, -0.56, 0.42],
            [0.02, 0.74, 0.4]
          ].forEach(([x, z, r], i) =>
            k.add(new T.TorusGeometry(r, 0.085, 8, 24), {
              x,
              y: 0.085 + (i % 2) * 0.02,
              z,
              rx: PI / 2,
              sz: 0.95,
              by: (a, b, c, nx, ny) => (a * nx + b * ny > 0.12 * r ? 0xb35cc4 : 0xf7e9fa),
              surf: [0, 0.3, 0]
            })
          )
      },
      top: {
        h: 0.86,
        f(k) {
          k.turn(
            [
              [0, 0],
              [1.08, 0, 0.06],
              [1.24, 0.2, 0.2],
              [1.02, 0.62, 0.45],
              [0, 0.9]
            ],
            { seg: 44, by: (x, y) => (y < 0.05 ? CRUMB : y < 0.14 ? 0xf0b264 : 0xe8963c), surf: [0, 0.26, 0] }
          );
          times(26, i => {
            const a = i * 2.4,
              r = 0.12 + Math.sqrt(i / 26) * 0.82,
              y = 0.9 - r * r * 0.3 - r ** 6 * 0.12;
            k.ball(0.055, {
              x: Math.sin(a) * r,
              y: y + 0.004,
              z: Math.cos(a) * r,
              rx: Math.cos(a) * r * 0.7,
              rz: -Math.sin(a) * r * 0.7,
              ry: 0,
              sx: 0.72,
              sy: 0.5,
              sz: 1.2,
              c: 0xfff3cf,
              seg: 7
            });
          });
        }
      }
    },
    ORDER = ['patty', 'cheese', 'tomato', 'lettuce', 'onion', 'top'];
  const wholeBurger = k => {
    let y = 0;
    ['base', ...ORDER].forEach(n => {
      k.at({ y }, FOOD[n].f);
      y += FOOD[n].h;
    });
  };
  const chefHat = k => {
    k.turn(
      [
        [0, 0],
        [0.27, 0, 0.02],
        [0.29, 0.2, 0.02],
        [0, 0.2]
      ],
      { c: C.white, seg: 24 }
    );
    times(6, i => {
      const a = (i / 6) * PI * 2;
      k.ball(0.17, { x: Math.sin(a) * 0.2, y: 0.3, z: Math.cos(a) * 0.2, c: C.white, seg: 12 });
    });
    k.ball(0.24, { y: 0.38, c: C.white, seg: 14 });
    k.ring(0.285, 0.022, { y: 0.05, rx: PI / 2, c: C.red, seg: 24, rad: 6 });
  };
  const bottle = (k, o, c, mark) =>
    k.at(o, q => {
      q.turn(
        [
          [0, 0],
          [0.27, 0, 0.06],
          [0.29, 0.12, 0.05],
          [0.28, 0.66, 0.14],
          [0.13, 0.86, 0.06],
          [0.13, 0.9],
          [0, 0.9]
        ],
        { c, surf: GLOSS, seg: 22 }
      );
      q.turn(
        [
          [0, 0.9],
          [0.15, 0.9, 0.02],
          [0.15, 0.98, 0.03],
          [0.04, 1.28, 0.02],
          [0, 1.28]
        ],
        { c: C.white, seg: 16 }
      );
      q.turn(
        [
          [0.283, 0.2],
          [0.298, 0.2],
          [0.296, 0.56],
          [0.28, 0.56]
        ],
        { c: C.white, seg: 22 }
      );
      q.at({ y: 0.38, z: 0.3 }, mark);
    });
  const jar = (k, x, y, c, lid = C.red, s = 1) =>
    k.at({ x, y, s }, q => {
      q.turn(
        [
          [0, 0],
          [0.26, 0, 0.06],
          [0.28, 0.5, 0.1],
          [0.2, 0.6],
          [0, 0.6]
        ],
        { c, surf: GLOSS, seg: 20 }
      );
      q.peg(0.23, 0.13, { y: 0.58, seg: 18, c: lid });
    });
  Minis.add('burger', {
    title: 'Burger place',
    text: 'Build a big burger! Tap when the food is over the plate.',
    go: 'Start cooking',
    open(who) {
      const set = World.makeSet({ wall: 0xbfe6d6, floor: 'wood', reach: 8 }),
        s = session(set),
        L = level(who),
        TOP = 2.1,
        WALL = -3.6;
      seed = 11;
      // the kitchen wall with tiles, shelves and a window
      set.add(
        k => {
          k.box(34, 17, 0.2, { y: 0, z: WALL - 0.1, r: 0.02, c: 0xbfe6d6 });
          k.box(34, 3.4, 0.1, { y: 1, z: WALL, r: 0.02, c: 0xe9d3b0 });
          const tile = tileGeo(0.63, 0.63);
          times(4, j =>
            times(42, i =>
              k.add(tile, {
                x: (i - 20.5) * 0.66,
                y: 1.62 + j * 0.66,
                z: WALL + 0.05,
                c: j === 3 ? (i % 2 ? C.red : C.white) : C.white,
                surf: [0, 0.22, 0]
              })
            )
          );
          k.box(34, 0.14, 0.34, { y: 4.4, z: WALL + 0.16, r: 0.04 });
          const shelf = (x, y, w) => {
            k.box(w, 0.13, 0.8, { x, y: y - 0.13, z: WALL + 0.42, r: 0.035 });
            [-1, 1].forEach(d =>
              k.cut(
                S.poly(
                  [
                    [0, 0],
                    [0.42, 0],
                    [0, -0.42]
                  ],
                  0.06
                ),
                0.09,
                { x: x + d * (w / 2 - 0.25), y: y - 0.13, z: WALL + 0.06, ry: -PI / 2, c: C.red, curve: 3 }
              )
            );
          };
          k.at({ z: WALL + 0.42 }, q => {
            jar(q, -2.95, 6.35, 0xe8573f, C.yellow);
            jar(q, -2.3, 6.35, 0xf6b63a, C.red, 0.86);
            q.turn(
              [
                [0, 0],
                [0.2, 0, 0.03],
                [0.46, 0.3, 0.03],
                [0.41, 0.3],
                [0.18, 0.05],
                [0, 0.05]
              ],
              { x: 2.95, y: 6.35, c: C.sky, seg: 22 }
            );
            q.turn(
              [
                [0, 0],
                [0.2, 0, 0.03],
                [0.46, 0.3, 0.03],
                [0.41, 0.3],
                [0.18, 0.05],
                [0, 0.05]
              ],
              { x: 2.95, y: 6.47, c: C.white, seg: 22 }
            );
            q.turn(
              [
                [0, 0],
                [0.2, 0, 0.03],
                [0.46, 0.3, 0.03],
                [0.41, 0.3],
                [0.18, 0.05],
                [0, 0.05]
              ],
              { x: 2.95, y: 6.59, c: C.rose, seg: 22 }
            );
            jar(q, 2.15, 6.35, 0x7cc25a, C.white, 0.9);
            jar(q, 3.75, 6.35, 0x8a5a34, C.yellow, 1);
            jar(q, -3.75, 6.35, 0xfff0d2, C.sky, 1.05);
            q.at({ x: 4.45, y: 6.35 }, p => {
              p.turn(
                [
                  [0, 0],
                  [0.2, 0, 0.03],
                  [0.26, 0.36, 0.03],
                  [0, 0.36]
                ],
                { c: 0xd9693c, seg: 18 }
              );
              times(7, i => {
                const a = (i / 7) * PI * 2;
                leaf(
                  p,
                  { x: Math.sin(a) * 0.08, y: 0.36, z: Math.cos(a) * 0.08, rz: PI + Math.sin(a) * 0.7, rx: Math.cos(a) * 0.4, s: 0.55 },
                  i % 2 ? 0x57b257 : 0x74c660
                );
              });
            });
          });
          shelf(-3.1, 6.35, 2.4);
          shelf(3.3, 6.35, 3.1);
          // spoon, whisk and turner on hooks
          [
            [1.75, 0],
            [2.4, 1],
            [3.05, 2]
          ].forEach(([x, n]) =>
            k.at({ x, y: 4.28, z: WALL + 0.3 }, q => {
              q.peg(0.035, 0.22, { y: 0.05, z: -0.2, rx: PI / 2, c: C.gold, surf: GOLD, seg: 8 });
              q.tube(
                [
                  [0, 0.06, 0],
                  [0, -0.75, 0]
                ],
                0.05,
                { c: [C.red, C.blue, C.yellow][n], seg: 2, rad: 7 }
              );
              if (!n) q.ball(0.24, { y: -1.0, sy: 1.2, sz: 0.4, seg: 14 });
              if (n === 1)
                [-0.5, 0, 0.5].forEach(a =>
                  q.ring(0.18, 0.02, { y: -1.0, sy: 1.5, ry: a * 2, c: C.grey, surf: Toys.CHROME, seg: 16, rad: 5 })
                );
              if (n === 2) q.cut(S.rect(0.42, 0.52, 0.08), 0.05, { y: -1.0, bevel: 0.012, curve: 4 });
            })
          );
          // window with a hill and the sun, menu board, fridge and stove for wide screens
          k.at({ x: -6.1, y: 6.1, z: WALL }, q => {
            q.box(2.5, 2.3, 0.1, { mid: 1, r: 0.02, c: 0xa5dcf2, surf: CLOTH });
            q.cut(S.circle(0.42), 0.08, { x: 0.55, y: 0.4, z: 0.08, c: 0xffd94a });
            q.cut(
              S.poly(
                [
                  [-1.2, -1.1],
                  [1.2, -1.1],
                  [1.2, -0.35],
                  [0.5, -0.12],
                  [-0.2, -0.42],
                  [-1.2, 0]
                ],
                0.3
              ),
              0.1,
              { z: 0.1, c: 0x86cd6c }
            );
            [-1.25, 0, 1.25].forEach(x => q.box(x ? 0.18 : 0.1, 2.5, 0.22, { x, mid: 1, z: 0.1, r: 0.03, c: C.white }));
            [-1.15, 0, 1.15].forEach(y => q.box(2.68, y ? 0.18 : 0.1, 0.22, { y, mid: 1, z: 0.1, r: 0.03, c: C.white }));
            q.box(2.9, 0.12, 0.5, { y: -1.4, z: 0.2, r: 0.03 });
          });
          k.at({ x: -8.7, z: WALL + 1.0 }, q => {
            q.box(2.1, 6.4, 1.6, { r: 0.16, seg: 2, c: C.red });
            q.box(2.14, 0.05, 1.62, { y: 4.1, r: 0.02, c: 0xb8331f });
            [
              [4.5, 0.8],
              [2.6, 1.2]
            ].forEach(([y, h]) => q.box(0.12, h, 0.14, { x: 0.8, y, z: 0.86, r: 0.05, c: C.grey, surf: Toys.CHROME }));
            q.cut(S.star(0.2, 0.1), 0.06, { x: -0.4, y: 5.4, z: 0.83, c: C.yellow, side: C.yellow });
            q.cut(S.heart(0.36), 0.06, { x: 0.1, y: 4.9, z: 0.83, c: C.pink, side: C.pink });
          });
          k.at({ x: 6.9, y: 5.75, z: WALL + 0.1 }, q => {
            q.box(2.6, 2.1, 0.12, { r: 0.04, y: -0.4 });
            q.box(2.34, 1.84, 0.1, { y: -0.27, z: 0.05, r: 0.03, c: 0x2f5d50, surf: CLOTH });
            q.at({ y: 0.15, z: 0.16, rx: PI / 2 - 0.12, s: 0.52 }, p => p.at({ rx: -PI / 2, y: 0, sz: 0.12 }, wholeBurger));
          });
          k.at({ x: 8.2, z: WALL + 1.0 }, q => {
            q.box(2.6, 2.3, 1.7, { r: 0.08, c: C.white });
            q.box(2.7, 0.14, 1.8, { y: 2.3, r: 0.04, c: C.dark });
            times(4, i => q.peg(0.11, 0.1, { x: -0.9 + i * 0.6, y: 2.0, z: 0.86, rx: PI / 2, c: i % 2 ? C.yellow : C.red, seg: 12 }));
            q.box(1.9, 1.1, 0.08, { y: 0.4, z: 0.85, r: 0.05, c: 0x57525e });
            q.turn(
              [
                [0, 0],
                [0.62, 0, 0.06],
                [0.62, 0.75, 0.04],
                [0.56, 0.75],
                [0.56, 0.1],
                [0, 0.1]
              ],
              { y: 2.44, x: -0.45, c: C.sky, seg: 26 }
            );
            q.turn(
              [
                [0, 0.86],
                [0.3, 0.84],
                [0.64, 0.76, 0.03],
                [0.64, 0.8],
                [0.3, 0.9],
                [0, 0.92]
              ],
              { y: 2.44, x: -0.45, c: C.sky, seg: 26 }
            );
            q.ball(0.09, { y: 3.42, x: -0.45, c: C.yellow, seg: 10 });
          });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      ).castShadow = false;
      // the counter: a red box with white tiles and a thick wooden top
      set.add(k => {
        k.box(30, 1.86, 2.5, { z: 0.1, r: 0.03, c: C.red });
        const tile = tileGeo(0.55, 0.55, 0.06, 0.03);
        times(3, j =>
          times(50, i => (i + j) % 2 && k.add(tile, { x: (i - 24.5) * 0.575, y: 0.43 + j * 0.575, z: 1.35, c: C.white, surf: [0, 0.2, 0] }))
        );
        k.box(30, 0.14, 2.62, { z: 0.1, r: 0.03 });
      });
      set.add(
        k => {
          k.box(30.4, 0.24, 3.0, { y: TOP - 0.24, z: 0.08, r: 0.07, seg: 2 });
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
          k.turn(
            [
              [0, 0],
              [1.0, 0, 0.05],
              [1.68, 0.13, 0.05],
              [1.74, 0.2, 0.02],
              [1.66, 0.2, 0.02],
              [1.05, 0.08, 0.05],
              [0, 0.08]
            ],
            { c: C.white, seg: 44, surf: [0, 0.22, 0] }
          );
          k.ring(1.5, 0.035, { y: 0.165, rx: PI / 2, sz: 0.5, c: C.blue, seg: 44, rad: 6 });
        },
        0,
        TOP,
        0,
        0,
        1,
        { ao: 0 }
      );
      // sauces, napkins and a little plant beside the plate
      set.add(
        k => {
          bottle(k, { x: 2.02, z: -0.55, s: 1.08 }, C.red, q => q.ball(0.12, { sz: 0.3, c: C.red, seg: 12 }));
          bottle(k, { x: 2.62, z: -0.15, s: 0.98, ry: -0.2 }, C.yellow, q =>
            q.cut(S.star(0.12, 0.06), 0.05, { c: C.yellow, side: C.yellow, bevel: 0.012 })
          );
          k.at({ x: 4.3, z: 0.1, ry: -0.2 }, q => {
            q.box(0.9, 0.1, 0.6, { r: 0.03 });
            [-0.36, 0.36].forEach(x => q.box(0.1, 0.62, 0.6, { x, r: 0.03, c: C.blue }));
            times(4, i => q.box(0.56, 0.74, 0.05, { z: -0.18 + i * 0.11, y: 0.08, r: 0.01, c: i % 2 ? C.white : 0xffd9d2 }));
          });
          k.at({ x: -4.2, z: 0.1 }, q => {
            q.box(1.5, 0.1, 1.0, { r: 0.03 });
            [
              [-0.36, 0.1],
              [0.34, -0.1],
              [0, 0.22]
            ].forEach(([x, z], i) =>
              q.at({ x, y: 0.1 + (i === 2 ? 0.24 : 0), z, s: 0.3 }, p => {
                FOOD.base.f(p);
                p.at({ y: 0.44 }, FOOD.top.f);
              })
            );
          });
          k.at({ x: -6.4, z: 0.1 }, q => {
            q.peg(0.5, 0.1, { seg: 24 });
            q.turn(
              [
                [0, 0.1],
                [0.34, 0.1, 0.04],
                [0.4, 0.8, 0.04],
                [0.34, 0.8],
                [0.3, 0.16],
                [0, 0.16]
              ],
              { c: C.sky, seg: 24 }
            );
            [
              [-0.1, 0.1, 0.16],
              [0.12, 0.02, -0.12],
              [0, -0.12, 0.02]
            ].forEach(([x, z, r], i) =>
              q.at({ x, y: 0.5, z, rz: r }, p => {
                p.tube(
                  [
                    [0, 0, 0],
                    [0, 0.85, 0]
                  ],
                  0.045,
                  { seg: 1, rad: 6 }
                );
                p.ball(0.13, { y: 0.92, sy: 1.3, sz: 0.5, c: [C.red, C.yellow, C.leaf][i], seg: 10 });
              })
            );
          });
          k.at({ x: 6.2, z: 0 }, q => {
            [0, 1, 2, 3].forEach(i =>
              q.turn(
                [
                  [0, 0],
                  [0.5, 0, 0.03],
                  [0.72, 0.1, 0.02],
                  [0.66, 0.1],
                  [0, 0.05]
                ],
                { y: i * 0.09, c: i % 2 ? C.white : 0xffe1a8, seg: 26 }
              )
            );
          });
        },
        0,
        TOP,
        0
      );
      // the crane: striped posts, a beam, and a small trolley that rolls to and fro
      const BEAM = 8.15,
        POST = 2.9,
        BACK = -2.9;
      set.add(
        k => {
          const n = 11,
            h = (BEAM - 1.4) / n;
          [-POST, POST].forEach(x => {
            times(n, i => k.box(0.3, h, 0.3, { x, y: 1.4 + i * h, z: BACK, r: 0.02, c: i % 2 ? C.white : C.red }));
            k.ball(0.24, { x, y: BEAM + 0.55, z: BACK, c: C.gold, surf: GOLD, seg: 16 });
            k.box(0.26, 0.32, 3.2, { x, y: BEAM, z: BACK + 1.45, r: 0.05, c: C.yellow });
            k.tube(
              [
                [x, BEAM - 1.2, BACK],
                [x, BEAM - 0.05, BACK + 1.25]
              ],
              0.09,
              { seg: 1, rad: 8, c: C.yellow }
            );
            k.ball(0.2, { x, y: BEAM + 0.16, z: -0.02, c: C.red, seg: 14 });
          });
          k.box(POST * 2 + 0.5, 0.28, 0.28, { y: BEAM + 0.02, z: -0.12, r: 0.05, c: C.yellow });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      const car = part(set, k => {
        k.box(0.95, 0.3, 0.5, { y: 0.34, r: 0.07, c: C.blue });
        [-0.27, 0.27].forEach(x =>
          k.at({ x, y: 0.4, z: 0.27 }, q => {
            q.peg(0.17, 0.1, { rx: PI / 2, c: C.white, seg: 18 });
            q.peg(0.07, 0.13, { rx: PI / 2, c: C.red, seg: 12 });
          })
        );
        k.box(0.5, 0.36, 0.2, { y: -0.02, z: 0.1, r: 0.05, c: C.blue });
        k.peg(0.17, 0.34, { y: 0, z: -0.07, rx: PI / 2, c: C.gold, surf: GOLD, seg: 18 });
      });
      car.position.set(0, BEAM, -0.12);
      const rope = part(set, k =>
          k.tube(
            [
              [0, 0, 0],
              [0, -1, 0]
            ],
            0.05,
            { c: 0xe9d2a4, surf: CLOTH, seg: 1, rad: 8 }
          )
        ),
        hook = new T.Group();
      set.scene.add(hook);
      part(
        set,
        k => {
          k.turn(
            [
              [0, -0.12],
              [0.3, -0.12, 0.06],
              [0.36, 0.06, 0.08],
              [0.2, 0.3, 0.05],
              [0, 0.34]
            ],
            { c: C.red, seg: 26 }
          );
          k.ball(0.1, { y: 0.38, c: C.gold, surf: GOLD, seg: 12 });
          k.ring(0.345, 0.03, { y: 0.06, rx: PI / 2, c: C.white, seg: 26, rad: 6 });
        },
        hook
      );
      const arms = [-1, 1].map(d => {
        const g = new T.Group();
        g.position.x = d * 0.2;
        hook.add(g);
        part(
          set,
          k => {
            k.tube(
              [
                [0, 0, 0],
                [d * 0.62, 0.02, 0],
                [d * 1.12, -0.26, 0],
                [d * 1.2, -0.72, 0],
                [d * 1.02, -1.0, 0]
              ],
              0.085,
              { seg: 16, rad: 9, c: C.yellow }
            );
            k.ball(0.13, { x: d * 0.02, c: C.red, seg: 12 });
            k.ball(0.12, { x: d * 1.03, y: -1.0, c: C.red, seg: 12 });
          },
          g
        );
        return g;
      });
      const grip = o => arms.forEach((g, i) => (g.rotation.z = (i ? 1 : -1) * o));
      grip(0);
      // an awning and paper flags hang from the upper edge of the picture
      const over = new T.Group();
      set.scene.add(over);
      part(
        set,
        k => {
          const n = 30;
          times(n, i => {
            const c = i % 2 ? C.white : C.red,
              x = (i - (n - 1) / 2) * 0.82;
            k.at({ x, rx: -0.5 }, q => {
              q.box(0.82, 0.1, 1.7, { y: 0.5, z: -0.7, r: 0.02, c });
            });
            k.cut(S.half(0.41), 0.1, { x, y: 0.02, z: 0.12, c, side: c, bevel: 0.02, curve: 8 });
          });
          k.box(25, 0.12, 0.16, { y: -0.04, z: 0.1, r: 0.03 });
        },
        over
      ).castShadow = false;
      const lamps = [-1, 1].map(() => {
        const m = part(set, q => {
          q.tube(
            [
              [0, 0.5, 0],
              [0, 7, 0]
            ],
            0.03,
            { c: C.dark, seg: 1, rad: 6 }
          );
          q.turn(
            [
              [0.52, 0],
              [0.55, 0, 0.02],
              [0.16, 0.5, 0.1],
              [0.1, 0.62],
              [0, 0.62]
            ],
            { c: C.red, seg: 26 }
          );
          q.turn(
            [
              [0, 0.02],
              [0.5, 0.02]
            ],
            { c: 0xffe9b0, seg: 22 }
          );
          q.ball(0.2, { y: 0.02, c: 0xffe27a, surf: GLOSS, seg: 14 });
        });
        m.castShadow = false;
        return m;
      });
      // stools in front of the counter, for tall screens
      const stools = set.add(k =>
        [-1.95, 1.95].forEach(x =>
          k.at({ x, z: 3.5 }, q => {
            q.turn(
              [
                [0, 0],
                [0.5, 0, 0.04],
                [0.5, 0.08, 0.04],
                [0.12, 0.16, 0.04],
                [0.1, 0.9, 0.02],
                [0.2, 0.98, 0.02],
                [0, 0.98]
              ],
              { seg: 22 }
            );
            q.turn(
              [
                [0, 0.96],
                [0.52, 0.96, 0.06],
                [0.56, 1.1, 0.06],
                [0.5, 1.22, 0.06],
                [0, 1.24]
              ],
              { c: x > 0 ? C.red : C.sky, surf: CLOTH, seg: 26 }
            );
          })
        )
      );
      // the cook
      const a = set.actor(who.kind, -1.98, 1.42, -2.2, 0.28, 1.52),
        hat = part(set, chefHat, a.a.head);
      hat.position.set(0.02, 0.66, 0.02);
      hat.rotation.z = -0.12;
      // the pile on the plate: every layer knows its place and gives a little when something lands on it
      const pile = [],
        tower = new T.Group();
      tower.position.set(0, TOP + 0.08, 0);
      set.scene.add(tower);
      let lean = 0,
        vl = 0,
        bounce = 0;
      const lay = (n, dx = 0, rz = 0, ry = 0) => {
          const m = part(set, FOOD[n].f, tower),
            q = { m, h: FOOD[n].h, dx, rz, ry, sq: 0, v: 0 };
          pile.push(q);
          return q;
        },
        height = () => pile.reduce((y, q) => y + q.h, 0);
      const settle = () => {
        let y = 0;
        const H = height();
        pile.forEach(q => {
          const f = y / H;
          q.m.position.set(q.dx + lean * f * f * 1.1, y, 0);
          q.m.rotation.set(0, q.ry, q.rz - lean * f * 0.8);
          q.m.scale.set(1 + q.sq * 0.3, 1 - q.sq, 1 + q.sq * 0.3);
          y += q.h * (1 - q.sq);
        });
      };
      lay('base');
      settle();
      const food = ORDER.map((n, i) => {
        const m = kit(FOOD[n].f, { ao: 0 });
        set.own(m.geometry);
        m.visible = false;
        m.rotation.y = i * 0.7;
        set.scene.add(m);
        return { n, m, h: FOOD[n].h };
      });
      frame(set, s, asp => ({
        w: 6.35,
        lo: -0.05,
        hi: asp > 1.15 ? 8.75 : 9.1,
        up: 0.42,
        p: 0.15,
        top: e => {
          const tall = asp < 0.95;
          stools.visible = tall;
          over.position.set(0, Math.max(9.6, e(0.3) - 0.95), 0.3);
          lamps.forEach((m, i) =>
            m.position.set((i ? 1 : -1) * (tall ? 2.05 : 4.45), tall ? Math.max(9.05, e(-1.6) - 2.95) : e(-1.6) - 1.55, -1.6)
          );
        }
      }));
      World.stage(set);

      const REACH = 1.62,
        PERIOD = [5, 4.2, 3.6][L],
        NEAR = [0.42, 0.34, 0.27][L],
        FAR = [1.2, 1.12, 1.05][L],
        LOW = 6.45;
      const rest = [0, 0];
      let ph = 0,
        hang = 0,
        vh = 0,
        hookY = LOW,
        held = null,
        live = false,
        tap = null,
        hand = null,
        on = 0;
      const helped = () => {
        hand?.();
        hand = null;
      };
      s.tidy(helped);
      s.tidy(() => tap?.(null));
      const press = () => {
        if (live && tap) {
          live = false;
          tap(hook.position.x);
        }
      };
      s.on(window, 'pointerdown', e => {
        if (!onButton(e) && !(e.button > 0)) press();
      });
      s.on(window, 'keydown', e => {
        if (e.repeat || !live || onButton(e) || (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        press();
      });
      const step = dt => {
        ph += (dt * PI * 2) / PERIOD;
        const x = Math.sin(ph) * REACH,
          acc = -x * ((PI * 2) / PERIOD) ** 2;
        vh += (-acc * 0.05 - hang * 9 - vh * 1.2) * dt;
        hang += vh * dt;
        car.position.x = x;
        const y0 = BEAM - 0.02,
          len = y0 - hookY - 0.35;
        hook.position.set(x + Math.sin(hang) * len, hookY, 0);
        hook.rotation.z = hang * 0.6;
        rope.position.set(x, y0, 0);
        rope.scale.y = len;
        rope.rotation.z = hang;
        if (held) {
          held.m.position.set(hook.position.x, hookY - 0.62 - held.h * 0.5, 0);
          held.m.rotation.z = hang * 0.6;
        }
        a.turnY = clamp(hook.position.x * 0.1 + 0.1, -0.3, 0.45);
        for (let n = 0; n < 3; n++) {
          const d = dt / 3;
          vl += (-lean * 70 - vl * 3.4) * d;
          lean += vl * d;
          pile.forEach(q => {
            q.v += (-q.sq * 260 - q.v * 11) * d;
            q.sq += q.v * d;
          });
        }
        settle();
        tower.position.y = TOP + 0.08 + bounce;
      };
      step(0);
      s.every(dt => {
        if (dt) step(dt);
      });

      async function load(q) {
        // the claw goes up, takes the next thing and comes down with it
        await tween(0.45, k => {
          hookY = mix(LOW, LOW + 0.75, k);
          grip(0.5 * (1 - k * 0.2));
        });
        if (s.over) return;
        held = q;
        q.m.visible = true;
        Sound.play('pop');
        await tween(
          0.42,
          k => {
            q.m.scale.setScalar(Math.max(0.01, k));
            grip(0.4 * (1 - k));
          },
          'back'
        );
        await tween(0.5, k => (hookY = mix(LOW + 0.75, LOW, k)));
      }
      async function drop(q, d) {
        // straight down: right in the middle, a little crooked, or past the burger
        held = null;
        Sound.play('drop');
        tween(0.2, k => grip(0.5 * k), 'out');
        const m = q.m,
          y0 = m.position.y,
          hit = TOP + 0.08 + height(),
          r0 = m.rotation.z,
          side = Math.sign(d) || 1,
          ok = Math.abs(d) < FAR;
        await tween(
          0.2 + 0.2 * Math.sqrt(y0 - hit),
          k => {
            m.position.y = mix(y0, hit, k);
            m.rotation.z = r0 * (1 - k);
          },
          'in'
        );
        if (s.over) return ok;
        if (ok) {
          const good = Math.abs(d) < NEAR;
          m.visible = false;
          const l = lay(q.n, d, 0, m.rotation.y),
            to = good ? 0 : d * 0.5,
            rz = good ? 0 : -side * (0.035 + Math.abs(d) * 0.05);
          pile.forEach((p, i) => (p.v += (good ? 5.2 : 4) * (0.45 + (0.55 * i) / pile.length)));
          vl += side * (good ? 0.5 : 1.7 + Math.abs(d)) * (0.4 + pile.length * 0.13);
          tween(
            good ? 0.16 : 0.3,
            k => {
              l.dx = mix(d, to, k);
              l.rz = rz * k;
            },
            'out'
          );
          Sound.play('hop', pile.length);
          Sound.play('land');
          if (good) {
            World.burst(V3(0, hit + 0.2, 1), C.yellow, 12);
            Sound.play('good');
          }
          helped();
        } else {
          Sound.play('land');
          vl += side * 1.1;
          const x = m.position.x,
            i = side > 0 ? 1 : 0,
            y1 = TOP + 0.01 + rest[i];
          rest[i] += q.h * 0.56;
          await tween(
            0.7,
            k => {
              m.position.set(mix(x, side * 2.36, k), mix(hit, y1, k ** 2.2) + Math.sin(k * PI) * 0.45, mix(0, 0.82, k));
              m.rotation.z = -side * k * PI * 2;
              m.scale.setScalar(mix(1, 0.56, k));
            },
            'lin'
          );
          if (!s.over) {
            Sound.play('boing');
            m.rotation.z = 0;
            tween(
              0.3,
              k => m.scale.set(0.56 + Math.sin(k * PI) * 0.05, 0.56 - Math.sin(k * PI) * 0.1, 0.56 + Math.sin(k * PI) * 0.05),
              'lin'
            );
          }
        }
        return ok;
      }
      return {
        set,
        a,
        get x() {
          return hook.position.x;
        },
        get live() {
          return live;
        },
        get on() {
          return on;
        },
        near: NEAR,
        far: FAR,
        async play() {
          const holes = UI.progress(ORDER.length, photo('burger', wholeBurger, { az: 0.3, el: 0.16 }));
          s.tidy(() => holes.end());
          let first = true;
          for (const q of food) {
            await load(q);
            if (s.over) return 1;
            if (first) {
              first = false;
              hand = UI.hand('tap', () => {
                const p = World.toScreen(V3(0.35, TOP - 0.55, 1.6));
                return { x: p.x, y: Math.min(p.y, World.H - 90) };
              });
            }
            live = true;
            const d = await new Promise(r => (tap = r));
            tap = null;
            if (d == null || s.over) return 1;
            const ok = await drop(q, d);
            if (s.over) return 1;
            if (ok) {
              on++;
              holes.good();
              a.mood = 'happy';
              wait(0.8).then(() => {
                if (!s.over && a.mood === 'happy') a.mood = 'idle';
              });
            } else {
              holes.miss();
              a.shake();
            }
            await wait(0.35);
            if (s.over) return 1;
          }
          // the flag goes on top, and everybody is happy
          tween(0.6, k => {
            hookY = mix(LOW, LOW + 1.0, k);
            grip(0.5 * (1 - k));
          });
          const top = pile[pile.length - 1],
            f = part(
              set,
              k => {
                k.peg(0.035, 1.3, { seg: 8, e: 0.01 });
                k.cut(
                  S.poly(
                    [
                      [0, 0],
                      [0.72, 0.24],
                      [0, 0.5]
                    ],
                    0.05
                  ),
                  0.06,
                  { x: 0.03, y: 0.74, c: Toys.ANIMALS[who.kind]?.c ?? C.red, bevel: 0.012 }
                );
                k.ball(0.07, { y: 1.32, c: C.gold, surf: GOLD, seg: 10 });
              },
              tower
            ),
            peak = () => V3(top.m.position.x, height() - 0.2, 0);
          await tween(
            0.55,
            k => {
              const r = peak();
              f.position.set(r.x, r.y + (1 - k) * 3.4, r.z);
            },
            'in'
          );
          if (s.over) return 1;
          Sound.play('flag');
          vl += 1.2;
          pile.forEach(p => (p.v += 3));
          s.every(() => {
            f.position.copy(peak());
            f.rotation.z = -lean * 0.7;
          });
          await wait(0.35);
          if (s.over) return 1;
          a.mood = 'idle';
          Sound.play('cheer');
          World.burst(V3(top.m.position.x, TOP + height() + 1.2, 0.4), null, 24);
          a.cheer(3);
          for (let i = 0; i < 2; i++) {
            await tween(0.5, k => (bounce = Math.sin(k * PI) * 0.5), 'lin');
            if (s.over) return 1;
            Sound.play('land');
            pile.forEach(p => (p.v += 4.5));
          }
          bounce = 0;
          await wait(0.6);
          holes.end();
          return on === 6 ? 3 : on >= 4 ? 2 : 1;
        },
        close: s.close
      };
    }
  });

  /* ================= magic tent ================= */
  const moonShape = (R, r = R * 0.8, d = R * 0.52) => {
    const a = Math.acos((d * d + R * R - r * r) / (2 * d * R)),
      f = Math.atan2(R * Math.sin(a), R * Math.cos(a) - d),
      s = new T.Shape();
    s.absarc(0, 0, R, a, PI * 2 - a);
    s.absarc(d, 0, r, PI * 2 - f, f, true);
    s.closePath();
    return s;
  };
  const smilingStar = k => {
    k.cut(S.star(0.46, 0.25, 5, 0.1), 0.2, { c: 0xffcb3a, side: 0xffb91f, surf: [0, 0.25, 0.12], bevel: 0.06, curve: 5 });
    [-1, 1].forEach(d => {
      k.ball(0.038, { x: d * 0.095, y: 0.05, z: 0.1, sy: 1.3, sz: 0.5, c: C.black, surf: GLOSS, seg: 10 });
      k.ball(0.035, { x: d * 0.175, y: -0.045, z: 0.092, sz: 0.35, c: 0xf98d6a, seg: 8 });
    });
    k.ring(0.065, 0.014, { y: -0.015, z: 0.103, arc: 2.3, rz: -PI / 2 - 1.15, c: C.black, seg: 10, rad: 5 });
  };
  const magicCup = k => {
    const c = C.red;
    k.turn(
      [
        [0, 1.1],
        [0.35, 1.1, 0.04],
        [0.53, 0.02],
        [0.62, 0, 0.03],
        [0.64, 0.13, 0.04],
        [0.58, 0.18, 0.03],
        [0.43, 1.12, 0.1],
        [0.3, 1.24, 0.05],
        [0, 1.25]
      ],
      { seg: 34, by: (x, y, z, nx, ny, nz) => (nx * x + nz * z < -0.001 ? 0x8f2232 : y > 0.42 && y < 0.78 ? C.cream : c) }
    );
    [
      [0.625, 0.08, 0.04],
      [0.545, 0.42, 0.024],
      [0.49, 0.78, 0.024]
    ].forEach(([R, y, r]) => k.ring(R, r, { y, rx: PI / 2, c: C.gold, surf: GOLD, seg: 32, rad: 6 }));
    k.ball(0.1, { y: 1.3, c: C.gold, surf: GOLD, seg: 14 });
  };
  const topHat = k => {
    k.turn(
      [
        [0, 0],
        [0.42, 0, 0.02],
        [0.45, 0.04, 0.02],
        [0.27, 0.06, 0.03],
        [0.245, 0.2],
        [0.29, 0.56, 0.03],
        [0, 0.58]
      ],
      { c: 0x35427a, seg: 26 }
    );
    k.turn(
      [
        [0.26, 0.075],
        [0.268, 0.075],
        [0.262, 0.18],
        [0.25, 0.18]
      ],
      { c: C.rose, surf: CLOTH, seg: 26 }
    );
    k.at({ y: 0.36, z: 0.265, rx: 0.08 }, q =>
      q.cut(S.star(0.1, 0.05, 5, 0.02), 0.04, { c: C.gold, side: C.gold, surf: GOLD, bevel: 0.012 })
    );
  };
  // a heavy curtain that is tied to the side with a gold cord
  function drape(k, { out, inn, top, z, c, dark, folds = 7, tie = 0.5, at = 0.6 }) {
    const left = out < inn,
      pull = v => (v < at ? tie * (v / at) ** 2 : tie * (1 - 0.5 * ((v - at) / (1 - at)) ** 0.7)),
      edge = v => inn + (out - inn) * pull(v),
      deep = 0.19;
    k.add(
      sheet(
        (u, v) => {
          const e = edge(v),
            l = left ? out : e,
            r = left ? e : out;
          return [mix(l, r, u), top * (1 - v), Math.cos(u * folds * PI * 2) * deep * (1 - 0.35 * Math.exp(-(((v - at) / 0.07) ** 2)))];
        },
        folds * 8,
        14,
        0.06
      ),
      { z, by: (x, y, d) => (d < -0.05 ? dark : c), surf: CLOTH }
    );
    const e = edge(at),
      y = top * (1 - at),
      d = left ? 1 : -1;
    k.tube(
      [
        [e + d * 0.06, y + 0.1, z + 0.1],
        [e - d * 0.1, y - 0.02, z + 0.34],
        [(e * 2 + out) / 3, y - 0.02, z + 0.36],
        [(e + out * 2) / 3, y + 0.22, z + 0.34]
      ],
      0.075,
      { c: C.gold, surf: GOLD, seg: 14, rad: 7 }
    );
    k.ball(0.13, { x: e - d * 0.12, y: y - 0.1, z: z + 0.4, c: C.gold, surf: GOLD, seg: 12 });
    k.turn(
      [
        [0, 0],
        [0.13, 0, 0.03],
        [0.07, 0.4, 0.03],
        [0, 0.42]
      ],
      { x: e - d * 0.12, y: y - 0.58, z: z + 0.4, c: C.gold, seg: 12 }
    );
  }
  Minis.add('magic', {
    title: 'Magic tent',
    text: 'Watch the golden star. Which cup is it under?',
    go: 'Start the magic',
    open(who) {
      const set = World.makeSet({ wall: 0x4a3c96, floor: 'wood', reach: 8 }),
        s = session(set),
        L = level(who),
        Y = 2.05,
        SLOT = [-1.66, 0, 1.66];
      seed = 23;
      // the tent from the inside: striped cloth, curtains and a round stage
      set.add(
        k => {
          const n = 22;
          times(n, i => {
            const x = j => (j - n / 2) * 1.75;
            k.cut(
              S.poly([
                [0, 13],
                [x(i), -1],
                [x(i + 1), -1]
              ]),
              0.1,
              { z: -6.9 + (i % 2) * 0.02, c: i % 2 ? 0x5a49ad : 0x4a3c96, side: 0x4a3c96, bevel: 0, surf: CLOTH }
            );
          });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      ).castShadow = false;
      const cloth = set.add(
        k => {
          [-1, 1].forEach(d => {
            drape(k, { out: d * 6.4, inn: d * 1.35, top: 11.5, z: -5.2, c: 0x8d55c9, dark: 0x6a39a3, folds: 8, tie: 0.42 });
            drape(k, { out: d * 14, inn: d * 5.0, top: 11.5, z: -3.6, c: 0xa365d8, dark: 0x7a44b3, folds: 9, tie: 0.3, at: 0.66 });
          });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0 }
      );
      cloth.castShadow = false;
      set.add(k => {
        k.turn(
          [
            [0, 0],
            [4.75, 0, 0.04],
            [4.75, 0.3, 0.07],
            [0, 0.3]
          ],
          { c: 0x7b58c9, seg: 60 }
        );
        k.turn(
          [
            [0, 0.3],
            [4.2, 0.3],
            [4.2, 0.315],
            [0, 0.315]
          ],
          { c: 0x8f6cd8, seg: 60 }
        );
        k.ring(4.76, 0.05, { y: 0.27, rx: PI / 2, c: C.gold, surf: GOLD, seg: 60, rad: 6 });
        times(17, i => {
          const a = (i - 8) * 0.19;
          k.ball(0.1, { x: Math.sin(a) * 4.79, y: 0.13, z: Math.cos(a) * 4.79, c: 0xffe27a, surf: GLOSS, seg: 9 });
        });
      });
      // the round table with its cloth
      set.add(
        k => {
          const r0 = 2.5;
          k.add(
            sheet(
              (u, v) => {
                const a = u * PI * 2 + PI,
                  r = r0 - 0.06 + v * 0.1 + Math.sin(a * 18) * 0.1 * v ** 0.5;
                return [Math.sin(a) * r, Y - 0.06 - v * 1.66, Math.cos(a) * r];
              },
              126,
              4,
              0.04
            ),
            { by: (x, y, z) => (Math.hypot(x, z) < r0 - 0.06 + ((Y - 0.06 - y) / 1.66) * 0.1 ? 0xb93661 : 0xe0507c), surf: CLOTH }
          );
          k.add(
            sheet(
              (u, v) => {
                const a = u * PI * 2 + PI,
                  r = r0 + 0.02 + v * 0.13;
                return [Math.sin(a) * r, Y - 0.03 - v * (0.24 + 0.3 * Math.abs(Math.sin(a * 9))), Math.cos(a) * r];
              },
              108,
              2,
              0.04
            ),
            { c: 0xffc845, surf: CLOTH }
          );
          k.turn(
            [
              [0, Y - 0.12],
              [r0 - 0.02, Y - 0.12],
              [r0 + 0.04, Y - 0.06, 0.05],
              [r0 - 0.02, Y, 0.03],
              [0, Y]
            ],
            { c: 0x3a4a9c, surf: CLOTH, seg: 64 }
          );
          k.ring(r0 - 0.2, 0.022, { y: Y, rx: PI / 2, c: C.gold, surf: GOLD, seg: 60, rad: 5 });
          times(12, i => {
            const a = ((i + 0.5) / 12) * PI * 2;
            k.cut(S.star(0.1, 0.05, 5, 0.01), 0.02, {
              x: Math.sin(a) * 2.06,
              y: Y + 0.006,
              z: Math.cos(a) * 2.06,
              rx: -PI / 2,
              ry: 0,
              c: 0xffe9b0,
              side: 0xffe9b0,
              bevel: 0,
              curve: 2
            });
          });
        },
        0,
        0,
        0,
        0,
        1,
        { ao: 0.5 }
      );
      // a box to stand on, a hat with somebody in it, a chest, balls and cards
      const bunny = k => {
        k.turn(
          [
            [0.4, 0],
            [0.44, 0.02, 0.02],
            [0.52, 0.62, 0.03],
            [0.72, 0.64, 0.02],
            [0.72, 0.7, 0.02],
            [0.48, 0.7],
            [0.38, 0.1],
            [0, 0.08],
            [0, 0]
          ],
          { c: 0x35427a, seg: 28 }
        );
        k.turn(
          [
            [0.505, 0.42],
            [0.52, 0.42],
            [0.535, 0.6],
            [0.515, 0.6]
          ],
          { c: C.rose, surf: CLOTH, seg: 28 }
        );
        k.ball(0.34, { y: 0.82, c: C.white, seg: 18 });
        [-1, 1].forEach(d => {
          k.tube(
            [
              [d * 0.12, 1.05, 0],
              [d * 0.17, 1.4, -0.02],
              [d * 0.24, 1.68, 0.02]
            ],
            0.09,
            { c: C.white, seg: 7, w: t => 0.8 + Math.sin(t * PI) * 0.4 }
          );
          k.tube(
            [
              [d * 0.125, 1.15, 0.06],
              [d * 0.175, 1.4, 0.06],
              [d * 0.225, 1.58, 0.08]
            ],
            0.045,
            { c: C.pink, seg: 5, rad: 6 }
          );
          k.ball(0.045, { x: d * 0.13, y: 0.9, z: 0.3, sz: 0.6, c: C.black, surf: GLOSS, seg: 10 });
          k.ball(0.1, { x: d * 0.3, y: 0.72, z: 0.4, c: C.white, seg: 10 });
        });
        k.ball(0.04, { y: 0.82, z: 0.34, c: C.rose, seg: 8 });
      };
      const wand = (k, o) =>
          k.at(o, q => {
            q.peg(0.055, 1.7, { c: C.black, seg: 10 });
            q.peg(0.06, 0.26, { c: C.white, seg: 10 });
            q.peg(0.06, 0.26, { y: 1.45, c: C.white, seg: 10 });
          }),
        card = (k, o, sh, c) =>
          k.at(o, q => {
            q.cut(S.rect(0.8, 1.15, 0.1), 0.05, { c: C.white, bevel: 0.012, curve: 4 });
            q.cut(sh, 0.03, { z: 0.035, c, side: c, bevel: 0.006, curve: 5 });
          });
      set.add(k => {
        k.box(1.5, 1.35, 1.1, { y: 0.3, z: -2.95, r: 0.06, c: C.sky });
        k.at({ x: -4.15, z: -1.2, y: 0.3 }, q => {
          q.peg(0.8, 0.9, { c: C.cream, seg: 28 });
          q.ring(0.8, 0.06, { y: 0.08, rx: PI / 2, c: C.red, seg: 28 });
          q.ring(0.8, 0.06, { y: 0.84, rx: PI / 2, c: C.red, seg: 28 });
          times(8, i =>
            q.cut(S.star(0.15, 0.075, 5, 0.01), 0.04, {
              x: Math.sin(i * 0.785) * 0.8,
              y: 0.46,
              z: Math.cos(i * 0.785) * 0.8,
              ry: i * 0.785,
              c: C.red,
              side: C.red,
              bevel: 0,
              curve: 2
            })
          );
          q.at({ y: 0.9, ry: 0.3 }, bunny);
        });
        k.at({ x: 4.2, z: -1.1, y: 0.3, ry: -0.3 }, q => {
          q.box(1.7, 0.95, 1.1, { r: 0.06, c: C.teal });
          q.at({ y: 0.95, z: -0.52, rx: -0.75 }, p => p.box(1.76, 0.2, 1.14, { z: 0.55, r: 0.07, c: C.teal }));
          [-0.55, 0.55].forEach(x => q.box(0.16, 0.98, 1.14, { x, r: 0.03, c: C.yellow }));
          q.box(0.3, 0.3, 0.08, { y: 0.62, z: 0.55, r: 0.04, c: C.gold, surf: GOLD });
          [
            [C.red, -0.3],
            [C.yellow, 0],
            [C.rose, 0.3]
          ].forEach(([c, x], i) => q.ball(0.26, { x, y: 1.02 + (i % 2) * 0.06, z: 0.05, sy: 0.8, c, surf: CLOTH, seg: 12 }));
        });
        wand(k, { x: 3.1, y: 0.36, z: 0.6, rz: -1.35, ry: 0.5 });
        card(k, { x: 5.45, y: 0.92, z: -0.2, ry: -0.35, rx: -0.18, rz: -0.12 }, S.heart(0.42), C.red);
        card(k, { x: -5.5, y: 0.92, z: -0.3, ry: 0.35, rx: -0.18, rz: 0.1 }, S.star(0.25, 0.12), C.blue);
        k.at({ x: -1.85, z: 6.0, ry: 0.25, s: 0.95 }, bunny);
        wand(k, { x: 1.05, y: 0.07, z: 6.6, rz: -PI / 2 + 0.02, ry: 0.35 });
        [
          [2.0, 5.5, 0.38, C.red],
          [1.45, 5.85, 0.3, C.yellow],
          [2.45, 6.1, 0.32, C.sky]
        ].forEach(([x, z, r, c]) => k.ball(r, { x, y: r, z, c, surf: GLOSS, seg: 20 }));
      });
      // stars and a moon on strings
      const hung = [
        [-2.45, 6.3, -2.6, 'm', 0.62],
        [2.35, 6.7, -2.9, 's', 0.5],
        [-1.05, 7.7, -3.1, 's', 0.3],
        [1.0, 7.35, -2.7, 's', 0.24],
        [0.1, 8.7, -3, 's', 0.42],
        [-2.2, 8.75, -2.8, 's', 0.34],
        [2.35, 8.7, -2.9, 'm', 0.4],
        [-4.3, 5.9, -2.6, 's', 0.42],
        [4.4, 5.75, -2.6, 's', 0.34],
        [-6.2, 6.4, -2.4, 's', 0.3],
        [6.3, 6.3, -2.4, 'm', 0.5],
        [-7.9, 5.4, -2.2, 's', 0.42],
        [8, 5.2, -2.2, 's', 0.36]
      ].map(([x, y, z, kind, r], i) => {
        const g = new T.Group(),
          LEN = 7;
        g.position.set(x, y + LEN, z);
        set.scene.add(g);
        const m = part(
          set,
          k => {
            k.tube(
              [
                [0, LEN, 0],
                [0, kind === 'm' ? r * 0.8 : r * 0.95, 0]
              ],
              0.016,
              { c: 0xe9d2a4, seg: 1, rad: 5 }
            );
            kind === 'm'
              ? k.cut(moonShape(r), 0.16, { x: r * 0.12, rz: -0.45, c: 0xffe38a, side: 0xf3c04a, bevel: 0.04, curve: 16 })
              : k.cut(S.star(r, r * 0.52, 5, 0.06), 0.14, { c: i % 3 ? 0xffd25a : 0xfff0c0, side: 0xf3b63a, bevel: 0.035, curve: 4 });
          },
          g
        );
        m.position.y = -LEN;
        m.castShadow = false;
        return g;
      });
      // two lamps that shine on the table
      const beamTex = World.canvasTex(8, 128, x => {
        const g = x.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.55, '#666');
        g.addColorStop(1, '#000');
        x.fillStyle = g;
        x.fillRect(0, 0, 8, 128);
      });
      set.own(beamTex);
      const glow = set.own(
          new T.MeshBasicMaterial({
            color: 0xffeebb,
            alphaMap: beamTex,
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
            side: T.DoubleSide,
            toneMapped: false
          })
        ),
        cone = set.own(new T.CylinderGeometry(0.2, 1.5, 1, 40, 1, true).translate(0, -0.5, 0));
      const lamps = [-1, 1].map(d => {
        const g = new T.Group(),
          can = part(
            set,
            k => {
              k.turn(
                [
                  [0, 0.62],
                  [0.2, 0.6, 0.06],
                  [0.3, 0.3, 0.05],
                  [0.36, -0.2, 0.03],
                  [0.3, -0.2],
                  [0.26, -0.1],
                  [0, -0.08]
                ],
                { c: C.navy, seg: 26 }
              );
              k.turn(
                [
                  [0, -0.12],
                  [0.29, -0.12]
                ].reverse(),
                { c: 0xffe9a0, surf: GLOSS, seg: 22 }
              );
              k.ring(0.35, 0.035, { y: -0.18, rx: PI / 2, c: C.gold, surf: GOLD, seg: 26, rad: 6 });
            },
            g
          ),
          ray = new T.Mesh(cone, glow);
        part(
          set,
          k => {
            k.tube(
              [
                [-0.42, 0, 0],
                [-0.42, 0.5, 0],
                [0, 0.8, 0],
                [0.42, 0.5, 0],
                [0.42, 0, 0]
              ],
              0.045,
              { c: C.gold, surf: GOLD, seg: 14, rad: 7 }
            );
            k.tube(
              [
                [0, 0.8, 0],
                [0, 6, 0]
              ],
              0.05,
              { c: C.gold, surf: GOLD, seg: 1, rad: 7 }
            );
          },
          g
        );
        can.castShadow = false;
        ray.renderOrder = 5;
        g.add(ray);
        set.scene.add(g);
        return { g, can, ray, d };
      });
      // a border of cloth along the upper edge of the picture
      const over = new T.Group();
      set.scene.add(over);
      part(
        set,
        k => {
          times(13, i => {
            const w = 2.1;
            k.add(
              sheet(
                (u, v) => {
                  const h = Math.sin(PI * u);
                  return [(u - 0.5) * w * 1.04, -v * (0.42 + h * 0.72), Math.sin(v * PI * 6) * 0.09 * h + h * 0.22];
                },
                12,
                18,
                0.04
              ),
              {
                x: (i - 6) * w,
                by: (x, y, z) => {
                  const h = Math.sin(PI * (x / w / 1.04 + 0.5));
                  return z - h * 0.22 < -0.02 * h ? 0x7a44b3 : 0xa365d8;
                },
                surf: CLOTH
              }
            );
            k.ball(0.17, { x: (i - 6.5) * w, y: -0.02, z: 0.12, c: C.gold, surf: GOLD, seg: 14 });
            k.turn(
              [
                [0, 0],
                [0.13, 0, 0.03],
                [0.07, 0.42, 0.03],
                [0, 0.44]
              ],
              { x: (i - 6.5) * w, y: -0.56, z: 0.12, c: C.gold, seg: 12 }
            );
          });
          k.box(28, 5, 0.1, { y: -0.05, z: -0.1, r: 0.03, c: 0x8d55c9, surf: CLOTH });
          k.box(28, 0.14, 0.2, { y: 0, z: 0.02, r: 0.05, c: C.gold, surf: GOLD });
        },
        over
      ).castShadow = false;
      // the magician
      const a = set.actor(who.kind, 0, 1.66, -2.9, 0, 1.5),
        hat = part(set, topHat, a.a.head);
      hat.position.set(0.03, 0.68, 0.02);
      hat.rotation.z = -0.14;
      // cups and star
      const cupGeo = set.own(kit(magicCup, { ao: 0 }).geometry),
        cups = SLOT.map((x, i) => {
          const m = new T.Mesh(cupGeo, Toys.material),
            g = new T.Group();
          m.castShadow = m.receiveShadow = true;
          g.add(m);
          set.scene.add(g);
          return { g, m, x, z: 0, up: 0, hop: 0, lean: 0, pos: i };
        });
      const star = new T.Group();
      part(set, smilingStar, star);
      star.scale.setScalar(0.92);
      set.scene.add(star);
      const ring = part(set, k => {
        k.ring(0.8, 0.05, { rx: PI / 2, c: 0xffe27a, surf: GLOSS, seg: 40, rad: 7 });
      });
      ring.visible = false;
      const put = c => {
        c.g.position.set(c.x, Y + c.up * 1.12 + c.hop, c.z - c.up * 0.34);
        c.g.rotation.set(-c.up * 0.62, 0, c.lean);
      };
      cups.forEach(put);
      star.visible = false;
      frame(set, s, asp => ({
        w: 5.75,
        lo: asp > 1.15 && World.H < 541 ? 0.4 : -1.05, // on a phone that lies the cups need the height more than the floor does
        hi: asp > 1.15 && World.H < 541 ? 6.5 : 6.8, // room for the hat below the border of cloth
        up: 0.5,
        p: 0.4,
        top: e => {
          over.position.set(0, Math.max(6.4, e(1.6) - 0.3), 1.6);
          const wide = asp > 1.15;
          lamps.forEach(l => {
            const z = 0.6;
            l.g.position.set(l.d * (wide ? 5.1 : 2.2), over.position.y - (wide ? 1.55 : 2.35), z);
            const dir = V3(l.d * 0.5, Y, 0.4).sub(l.g.position),
              len = dir.length(),
              q = new T.Quaternion().setFromUnitVectors(V3(0, -1, 0), dir.normalize());
            l.can.quaternion.copy(q);
            l.ray.quaternion.copy(q);
            l.ray.scale.set(1, len, 1);
          });
        }
      }));
      World.stage(set);

      let home = null,
        live = false,
        tap = null,
        hand = null,
        sel = -1,
        found = 0,
        keysUsed = false;
      const helped = () => {
        hand?.();
        hand = null;
      };
      s.tidy(helped);
      s.tidy(() => tap?.(null));
      const at = p => cups.find(c => c.pos === p),
        spot = p => {
          const c = at(p);
          return World.toScreen(V3(c.x, Y + 0.6, c.z));
        };
      const under = e => {
        let best = -1,
          bd = 1;
        const u = Math.abs(World.toScreen(V3(1, Y, 0)).x - World.toScreen(V3(0, Y, 0)).x);
        [0, 1, 2].forEach(p => {
          const q = spot(p),
            d = Math.max(Math.abs(e.clientX - q.x) / Math.max(38, u * 0.83), Math.abs(e.clientY - q.y) / Math.max(48, u * 1.25));
          if (d < bd) {
            bd = d;
            best = p;
          }
        });
        return best;
      };
      const choose = p => {
        if (live && p >= 0 && tap) {
          live = false;
          sel = -1;
          World.canvas.style.cursor = '';
          tap(at(p));
        }
      };
      s.on(window, 'pointerdown', e => {
        if (live && !onButton(e) && !(e.button > 0)) choose(under(e));
      });
      s.on(window, 'pointermove', e => {
        if (!live || e.pointerType !== 'mouse') return;
        sel = under(e);
        World.canvas.style.cursor = sel >= 0 ? 'pointer' : '';
      });
      s.on(window, 'keydown', e => {
        if (!live || e.repeat || onButton(e)) return;
        if ('123'.includes(e.key)) choose(+e.key - 1);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          sel = sel < 0 ? 1 : clamp(sel + (e.key === 'ArrowLeft' ? -1 : 1), 0, 2);
          Sound.play('tap');
        } else if ((e.key === 'Enter' || e.key === ' ') && sel >= 0) choose(sel);
        else return;
        e.preventDefault();
      });
      let watch = 0,
        twirl = 0;
      s.every((dt, t) => {
        if (!World.quiet)
          hung.forEach((g, i) => {
            g.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.02;
            g.rotation.y = Math.sin(t * 0.6 + i * 2.3) * 0.5;
          });
        cups.forEach(c => {
          const w = live && sel === c.pos ? 0.1 : 0;
          c.hop += (w - c.hop) * Math.min(1, dt * 10) * (c.busy ? 0 : 1);
          put(c);
        });
        ring.visible = live && sel >= 0;
        if (ring.visible) {
          const c = at(sel);
          ring.position.set(c.x, Y + 0.03, c.z);
        }
        if (home) {
          star.position.set(home.x, Y + 0.42 + twirl * 0.9, home.z);
        }
        a.turnY += (watch - a.turnY) * Math.min(1, dt * 5);
      });

      const lift = (c, on, sec = 0.5) => {
        const f = c.up,
          e = on ? 1 : 0;
        Sound.play('cup');
        return tween(sec, k => (c.up = mix(f, e, k)), on ? 'out' : 'io');
      };
      const swap = async (p, q, sec, first) => {
        // two cups change places: one goes round the front, the other round the back
        const A = at(p),
          B = at(q),
          xa = A.x,
          xb = B.x,
          cx = (xa + xb) / 2,
          r = (xb - xa) / 2,
          far = Math.abs(p - q) > 1,
          deep = far ? 1.24 : 0.74,
          d = first ? 1 : -1;
        Sound.play('whoosh');
        watch = clamp(cx * 0.18, -0.3, 0.3);
        await tween(
          sec * (far ? 1.22 : 1),
          k => {
            const w = k * PI,
              c = Math.cos(w),
              n = Math.sin(w);
            A.x = cx - r * c;
            A.z = n * deep * d;
            B.x = cx + r * c;
            B.z = -n * deep * d;
            A.lean = B.lean = 0;
            A.lean = -n * 0.05 * Math.sign(r);
            B.lean = n * 0.05 * Math.sign(r);
          },
          'io'
        );
        A.pos = q;
        B.pos = p;
        A.x = xb;
        B.x = xa;
        A.z = B.z = A.lean = B.lean = 0;
      };
      const jump = (x0, z0, x1, z1, h, sec) =>
        tween(
          sec,
          k => {
            star.position.set(mix(x0, x1, k), Y + 0.42 + Math.sin(k * PI) * h, mix(z0, z1, k));
            star.rotation.y = k * PI * 2;
          },
          'lin'
        ).then(() => (star.rotation.y = 0));
      async function round(n) {
        const c = at([Math.floor(Math.random() * 3), 1, Math.floor(Math.random() * 3)][n]);
        star.visible = true;
        home = null;
        star.position.set(0, Y + 0.42, 1.62);
        watch = 0;
        Sound.play('star', n + 1);
        World.burst(V3(0, Y + 0.5, 1.7), C.yellow, 10);
        await tween(
          0.55,
          k => {
            star.scale.setScalar(Math.max(0.01, 0.92 * k));
            star.rotation.y = (1 - k) * -PI * 2;
          },
          'back'
        );
        if (s.over) return null;
        await wait(0.5);
        if (s.over) return null;
        watch = clamp(c.x * 0.18, -0.3, 0.3);
        await lift(c, true);
        if (s.over) return null;
        Sound.play('hop', 3);
        await jump(0, 1.62, c.x, 0, 0.5, 0.6);
        if (s.over) return null;
        home = c;
        Sound.play('land');
        await wait(0.55);
        if (s.over) return null;
        await lift(c, false, 0.6);
        await wait(0.45);
        if (s.over) return null;
        const many = [
            [2, 3, 3],
            [3, 4, 5],
            [3, 4, 5]
          ][L][n],
          sec = [1.2, 0.92, 0.74][L] - n * 0.04;
        let last = -1;
        for (let i = 0; i < many; i++) {
          const pairs = [
              [0, 1],
              [1, 2],
              [0, 2]
            ],
            ok = [0, 1, 2].filter(j => j !== last && (i || pairs[j].includes(home.pos))),
            j = ok[Math.floor(Math.random() * ok.length)];
          last = j;
          await swap(...pairs[j], sec, Math.random() < 0.5);
          if (s.over) return null;
          await wait([0.26, 0.14, 0.08][L]);
          if (s.over) return null;
        }
        watch = 0;
        [0, 1, 2].forEach(p => {
          const q = at(p);
          wait(p * 0.12)
            .then(() => {
              if (s.over) return;
              q.busy = true;
              Sound.play('hop', p + 1);
              return tween(0.32, k => (q.hop = Math.sin(k * PI) * 0.22), 'lin');
            })
            .then(() => (q.busy = false));
        });
        await wait(0.62);
        if (s.over) return null;
        if (!found && n < 2) {
          let z = 0;
          hand = UI.hand('tap', () => {
            z += 1 / 60;
            const p = World.toScreen(V3(Math.sin(performance.now() / 900) * 1.66, Y + 0.25, 0.8));
            return { x: p.x, y: Math.min(p.y, World.H - 90) };
          });
        }
        live = true;
        const pick = await new Promise(r => (tap = r));
        tap = null;
        helped();
        if (!pick || s.over) return null;
        const good = pick === home;
        if (good) {
          await lift(pick, true, 0.42);
          if (s.over) return null;
          Sound.play('good');
          World.burst(V3(home.x, Y + 1.1, 0.6), C.yellow, 20);
          a.cheer(2);
          await tween(
            0.8,
            k => {
              twirl = Math.sin(k * PI);
              star.rotation.y = k * PI * 4;
            },
            'lin'
          );
        } else {
          await lift(pick, true, 0.42);
          if (s.over) return null;
          Sound.play('think');
          await a.shake();
          if (s.over) return null;
          await lift(pick, false, 0.4);
          if (s.over) return null;
          watch = clamp(home.x * 0.18, -0.3, 0.3);
          await tween(0.5, k => (home.lean = Math.sin(k * PI * 4) * 0.12 * (1 - k)), 'lin');
          home.lean = 0;
          await lift(home, true, 0.5);
          if (s.over) return null;
          Sound.play('pop');
          World.burst(V3(home.x, Y + 1, 0.6), C.yellow, 8);
          await tween(
            0.6,
            k => {
              twirl = Math.sin(k * PI) * 0.4;
              star.rotation.y = k * PI * 2;
            },
            'lin'
          );
          a.nod();
        }
        twirl = 0;
        star.rotation.y = 0;
        return good;
      }
      return {
        set,
        a,
        spot,
        get live() {
          return live;
        },
        get right() {
          return home ? home.pos : -1;
        },
        get found() {
          return found;
        },
        async play() {
          const holes = UI.progress(3, photo('star', smilingStar, { az: 0.2, el: 0.1 }));
          s.tidy(() => holes.end());
          await wait(0.4);
          if (s.over) return 1;
          for (let n = 0; n < 3; n++) {
            const good = await round(n);
            if (good == null || s.over) return 1;
            if (good) {
              found++;
              holes.good();
            } else holes.miss();
            await wait(0.6);
            if (s.over) return 1;
            if (n < 2) {
              const c = home;
              await tween(0.35, k => star.scale.setScalar(Math.max(0.01, 0.92 * (1 - k))), 'in');
              if (s.over) return 1;
              star.visible = false;
              home = null;
              await lift(c, false, 0.45);
              if (s.over) return 1;
            }
          }
          const c = home;
          home = null;
          watch = 0;
          Sound.play('hop', 5);
          await jump(c.x, 0, 0, 1.62, 0.9, 0.7);
          if (s.over) return 1;
          Sound.play('cheer');
          World.burst(V3(0, Y + 1, 1.7), null, 26);
          a.cheer(3);
          cups.forEach((q, i) => {
            q.busy = true;
            wait(i * 0.1)
              .then(() => tween(1.1, k => (q.hop = Math.abs(Math.sin(k * PI * 3)) * 0.34), 'lin'))
              .then(() => (q.busy = false));
          });
          await tween(
            1.4,
            k => {
              star.position.y = Y + 0.42 + Math.abs(Math.sin(k * PI * 3)) * 0.45;
              star.rotation.y = k * PI * 2;
            },
            'lin'
          );
          await wait(0.3);
          holes.end();
          return Math.max(1, found);
        },
        close: s.close
      };
    }
  });
}
