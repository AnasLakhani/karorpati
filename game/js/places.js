// places.js: the buildings, homes, trees and props of the toy town. Each function adds parts to a Kit, facing +z.
const Places = (() => {
  const { C, S, Kit, GLOSS, GOLD, CLOTH, CHROME, PI, V3 } = Toys,
    T = THREE;
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const arch = (w, h) => {
    const s = new T.Shape(),
      r = w / 2;
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, h - r);
    s.absarc(0, h - r, r, 0, PI);
    s.lineTo(-r, 0);
    return s;
  };
  const door = (k, x, y, z, w, h, c, o = {}) =>
    k.at({ x, y, z, ...o }, q => {
      q.cut(arch(w + 0.1, h + 0.06), 0.05, { c: o.frame ?? C.white, side: o.frame ?? C.white, bevel: 0.012 });
      q.cut(arch(w, h), 0.05, { z: 0.02, c, side: c, bevel: 0.012 });
      q.ball(0.022, { x: w * 0.3, y: h * 0.42, z: 0.055, c: C.gold, surf: GOLD, seg: 8 });
    });
  const pane = (k, x, y, z, w, h, o = {}) =>
    k.at({ x, y, z, ...o }, q => {
      q.box(w + 0.1, h + 0.1, 0.05, { mid: 1, r: 0.02, c: o.frame ?? C.white });
      q.box(w, h, 0.03, { mid: 1, z: 0.022, r: 0.01, c: 0x8fd6f2, surf: GLOSS });
      q.box(0.026, h, 0.02, { mid: 1, z: 0.034, r: 0.006, c: o.frame ?? C.white });
      q.box(w, 0.026, 0.02, { mid: 1, z: 0.034, r: 0.006, c: o.frame ?? C.white });
      if (o.sill) q.box(w + 0.18, 0.05, 0.11, { y: -h / 2 - 0.08, z: 0.04, r: 0.015, c: o.sill });
    });
  const wheel = (k, x, y, z, r, c = C.red) =>
    k.at({ x, y, z, rx: PI / 2 }, q => {
      q.peg(r, 0.1, { e: 0.03, y: -0.05, seg: 20, c: C.dark });
      q.peg(r * 0.66, 0.13, { e: 0.02, y: -0.065, seg: 16 });
      q.peg(r * 0.25, 0.17, { e: 0.02, y: -0.085, seg: 12, c });
    });
  const awning = (k, w, d, n, a, b, o) =>
    k.at(o, q =>
      times(n, i => {
        const s = w / n,
          x = -w / 2 + s * (i + 0.5),
          c = i % 2 ? b : a;
        q.box(s * 0.985, 0.055, d, { x, mid: 1, r: 0.02, c, surf: CLOTH });
        q.at({ x, y: -0.01, z: d / 2 - 0.01, rx: -(o.rx || 0) }, p =>
          p.cut(S.half(s * 0.49), 0.05, { c, side: c, bevel: 0.012, surf: CLOTH, curve: 8 })
        );
      })
    );
  const flag = (k, x, y, z, h, c, o = {}) =>
    k.at({ x, y, z, ...o }, q => {
      q.peg(0.022, h, { seg: 8, e: 0.01 });
      q.ball(0.04, { y: h + 0.02, c: C.gold, surf: GOLD, seg: 10 });
      q.cut(
        S.poly(
          [
            [0, 0],
            [0.4, 0.13],
            [0, 0.26]
          ],
          0.02
        ),
        0.035,
        { x: 0.015, y: h - 0.3, c, side: c, bevel: 0.008 }
      );
    });
  const mango = (k, o) =>
    k.at(o, q => {
      q.ball(0.1, { sx: 0.85, sy: 1.15, sz: 0.8, by: (x, y) => (y > 0.03 ? 0xf0792c : 0xfbb62d), seg: 12 });
      q.peg(0.012, 0.05, { y: 0.1, seg: 6, e: 0.004, c: C.dark });
    });
  const coinShape = (k, o = {}) =>
    k.at(o, q => {
      q.turn(
        [
          [0, 0],
          [0.4, 0, 0.03],
          [0.4, 0.1, 0.03],
          [0, 0.1]
        ],
        { rx: PI / 2, z: -0.05, c: C.gold, surf: GOLD, seg: 32 }
      );
      q.ring(0.33, 0.025, { z: 0.052, c: 0xffd566, surf: GOLD, seg: 32, rad: 6 });
      q.ring(0.33, 0.025, { z: -0.052, c: 0xffd566, surf: GOLD, seg: 32, rad: 6 });
      [1, -1].forEach(d =>
        q.at({ ry: d > 0 ? 0 : PI, z: d * 0.055 }, p => p.word('$', 0.58, 0.05, { y: -0.205, c: 0xfff0b0, side: 0xe89a1c, surf: GOLD }))
      );
    });

  const P = {
    /* ---------- shops ---------- */
    lemonade(k) {
      k.box(1.45, 0.7, 0.6, { z: 0.02, c: C.cream });
      times(6, i => k.box(0.232, 0.62, 0.05, { x: -0.6 + i * 0.24, y: 0.05, z: 0.325, r: 0.018, c: i % 2 ? C.white : C.yellow }));
      k.box(1.66, 0.09, 0.82, { y: 0.7, z: 0.04, r: 0.03 });
      [-0.74, 0.74].forEach(x => {
        k.peg(0.045, 1.5, { x, z: 0.38, seg: 10 });
        k.peg(0.045, 1.72, { x, z: -0.3, seg: 10 });
      });
      awning(k, 1.82, 1.12, 7, C.yellow, C.white, { y: 1.66, z: 0.06, rx: 0.3 });
      k.at({ y: 2.03, z: 0.02, rz: 0.22 }, q => {
        q.ball(0.36, { sx: 1.2, sy: 0.98, c: C.lemon, seg: 22 });
        q.ball(0.1, { x: 0.42, sx: 1.2, c: C.lemon });
        q.ball(0.08, { x: -0.42, sx: 1.2, c: C.lemon });
        q.ball(0.14, { x: -0.44, y: 0.12, rz: 0.7, sx: 1.4, sy: 0.25, sz: 0.7, c: C.leaf });
      });
      k.at({ x: 0.3, y: 0.79, z: 0.1 }, q => {
        q.turn(
          [
            [0, 0],
            [0.13, 0, 0.03],
            [0.155, 0.16, 0.05],
            [0.1, 0.32, 0.03],
            [0.12, 0.36]
          ],
          { c: 0xffec9a, surf: GLOSS, seg: 16 }
        );
        q.ring(0.08, 0.018, { x: 0.17, y: 0.18, c: 0xffec9a, surf: GLOSS, seg: 14 });
      });
      [-0.05, -0.24].forEach((x, i) => k.peg(0.055, 0.14, { x, y: 0.79, z: 0.2 - i * 0.06, r2: 0.066, c: 0xffec9a, surf: GLOSS, seg: 12 }));
      [
        [-0.5, 0.16],
        [-0.6, 0.02],
        [-0.42, 0]
      ].forEach(([x, z]) => k.ball(0.075, { x, y: 0.85, z, sx: 1.2, c: C.lemon, seg: 10 }));
    },
    icecream(k) {
      k.box(1.25, 0.66, 0.72, { y: 0.2, x: -0.12, r: 0.12, seg: 2, c: C.pink });
      k.box(1.28, 0.13, 0.75, { y: 0.42, x: -0.12, r: 0.05, c: C.white });
      k.box(1.32, 0.08, 0.8, { y: 0.86, x: -0.12, r: 0.035 });
      [-0.52, 0.26].forEach(x => wheel(k, x, 0.26, 0.42, 0.26, C.pink));
      [-0.52, 0.26].forEach(x => wheel(k, x, 0.26, -0.4, 0.26, C.pink));
      k.tube(
        [
          [-0.72, 0.74, 0],
          [-0.95, 0.78, 0],
          [-1.02, 0.92, 0]
        ],
        0.035,
        { rad: 8 }
      );
      times(3, i =>
        k.turn(
          [
            [0, 0],
            [0.1, 0, 0.02],
            [0.12, 0.09, 0.02],
            [0, 0.09]
          ],
          { x: -0.5 + i * 0.27, y: 0.93, z: 0.14, c: [C.choc, C.pink, C.lime][i], seg: 14 }
        )
      );
      k.peg(0.035, 1.25, { x: -0.12, y: 0.9, seg: 10 });
      k.at({ x: -0.12, y: 1.92 }, q => {
        times(8, i =>
          q.turn(
            [
              [0, 0.4],
              [0.36, 0.33, 0.1],
              [0.66, 0.17, 0.1],
              [0.84, -0.03, 0.02],
              [0.78, -0.05],
              [0, 0.27]
            ],
            { a: (i * PI) / 4, len: PI / 4, seg: 4, c: i % 2 ? C.white : C.pink, surf: CLOTH }
          )
        );
        q.ball(0.055, { y: 0.43, c: C.gold, surf: GOLD, seg: 10 });
      });
      k.at({ x: 0.92, z: 0.12, rz: -0.08 }, q => {
        q.peg(0.17, 0.08, { seg: 14 });
        q.turn(
          [
            [0, 0.06],
            [0.05, 0.06, 0.02],
            [0.25, 0.74, 0.03],
            [0, 0.74]
          ],
          { c: 0xe0a455, seg: 18, by: (x, y) => (Math.round(Math.atan2(x, 1) * 9 + y * 9) % 2 ? 0xe0a455 : 0xd2924a) }
        );
        q.ball(0.27, { y: 0.84, sy: 0.92, c: C.white });
        q.ball(0.24, { y: 1.13, sy: 0.92, c: C.pink });
        q.ball(0.2, { y: 1.38, sy: 0.95, c: 0x8a5230 });
        q.ball(0.07, { y: 1.6, c: C.red, surf: GLOSS, seg: 12 });
      });
    },
    toys(k) {
      k.box(1.6, 1.12, 1.02, { c: C.teal, r: 0.05 });
      k.box(1.72, 0.1, 1.14, { r: 0.03 });
      k.box(1.76, 0.13, 1.18, { y: 1.1, r: 0.045, c: C.yellow });
      door(k, -0.36, 0.1, 0.51, 0.42, 0.72, C.red);
      pane(k, 0.36, 0.6, 0.515, 0.6, 0.5, { sill: C.yellow });
      k.ball(0.1, { x: 0.24, y: 0.5, z: 0.58, c: C.red, seg: 12 });
      k.box(0.14, 0.14, 0.1, { x: 0.45, y: 0.38, z: 0.58, r: 0.02, c: C.yellow });
      k.at({ y: 1.22, z: 0.02, s: 0.95 }, q => {
        const b = 0xb87a45,
          l = 0xf0cf9e;
        q.ball(0.29, { y: 0.27, sy: 1.02, c: b });
        q.add(Toys.ball(0.2, 16), { y: 0.27, z: 0.15, sz: 0.75, c: l });
        q.ball(0.27, { y: 0.7, sx: 1.08, c: b, seg: 20 });
        [-1, 1].forEach(d => {
          q.ball(0.1, { x: d * 0.22, y: 0.92, sz: 0.6, c: b });
          q.ball(0.055, { x: d * 0.22, y: 0.92, z: 0.045, sz: 0.5, c: l, seg: 10 });
          q.ball(0.11, { x: d * 0.22, y: 0.09, z: 0.24, sz: 1.3, c: b });
          q.ball(0.07, { x: d * 0.22, y: 0.1, z: 0.37, sz: 0.4, c: l, seg: 10 });
          q.tube(
            [
              [d * 0.22, 0.44, 0.03],
              [d * 0.36, 0.32, 0.12]
            ],
            0.085,
            { c: b, seg: 5 }
          );
          q.ball(0.034, { x: d * 0.1, y: 0.74, z: 0.255, c: C.black, surf: GLOSS, seg: 10 });
        });
        q.ball(0.11, { y: 0.64, z: 0.22, sx: 1.15, sy: 0.85, c: l });
        q.ball(0.04, { y: 0.68, z: 0.32, sx: 1.3, c: C.black, surf: GLOSS, seg: 10 });
      });
      [
        ['A', -0.58, C.red, 0.25],
        ['B', 0.6, C.blue, -0.2]
      ].forEach(([ch, x, c, r]) =>
        k.at({ x, y: 1.23, z: 0.24, ry: r }, q => {
          q.box(0.36, 0.36, 0.36, { r: 0.035, c: C.white });
          q.word(ch, 0.36, 0.03, { y: 0.055, z: 0.185, c, side: c, bevel: 0.006 });
        })
      );
    },
    cake(k) {
      k.peg(1.02, 0.07, { c: C.white, seg: 32 });
      k.turn(
        [
          [0, 0.06],
          [0.84, 0.06, 0.05],
          [0.84, 0.8, 0.05],
          [0, 0.8]
        ],
        { c: 0xf7b6c4, seg: 36 }
      );
      k.ring(0.845, 0.045, { y: 0.42, rx: PI / 2, c: C.white, seg: 36 });
      k.turn(
        [
          [0, 0.72],
          [0.88, 0.72, 0.06],
          [0.88, 0.9, 0.08],
          [0, 0.92]
        ],
        { c: C.white, seg: 36 }
      );
      times(14, i => {
        const a = (i / 14) * PI * 2,
          h = 0.12 + ((i * 7) % 5) * 0.035;
        k.ball(0.085, {
          x: Math.sin(a) * 0.84,
          y: 0.74 - h * 0.35,
          z: Math.cos(a) * 0.84,
          sx: 0.95,
          sy: 0.9 + h * 3.4,
          c: C.white,
          seg: 10
        });
      });
      k.turn(
        [
          [0, 0.88],
          [0.54, 0.88, 0.04],
          [0.54, 1.38, 0.05],
          [0, 1.38]
        ],
        { c: C.choc, seg: 30 }
      );
      k.turn(
        [
          [0, 1.33],
          [0.58, 1.33, 0.06],
          [0.58, 1.48, 0.07],
          [0, 1.5]
        ],
        { c: C.rose, seg: 30 }
      );
      times(10, i => {
        const a = (i / 10) * PI * 2,
          h = ((i * 3) % 4) * 0.05;
        k.ball(0.07, { x: Math.sin(a) * 0.55, y: 1.34 - h * 0.5, z: Math.cos(a) * 0.55, sy: 1 + h * 6, c: C.rose, seg: 10 });
      });
      times(6, i => {
        const a = (i / 6) * PI * 2 + 0.3;
        k.at({ x: Math.sin(a) * 0.4, y: 1.48, z: Math.cos(a) * 0.4 }, q => {
          q.turn(
            [
              [0, 0],
              [0.1, 0, 0.03],
              [0.06, 0.08, 0.02],
              [0, 0.14]
            ],
            { c: C.white, seg: 12 }
          );
        });
      });
      k.ball(0.15, { y: 1.62, c: C.red, surf: GLOSS });
      k.tube(
        [
          [0, 1.74, 0],
          [0.03, 1.88, 0],
          [0.12, 1.98, 0]
        ],
        0.016,
        { c: C.green, rad: 6 }
      );
      times(16, i => {
        const a = i * 2.4,
          r = 0.62 + (i % 4) * 0.05;
        k.tube(
          [
            [-0.03, 0, 0],
            [0.03, 0, 0]
          ],
          0.014,
          { x: Math.sin(a) * r, y: 0.925, z: Math.cos(a) * r, ry: i, c: [C.red, C.sky, C.yellow, C.green][i % 4], seg: 2, rad: 5 }
        );
      });
      door(k, 0, 0.07, 0.83, 0.4, 0.56, C.choc);
      [-0.5, 0.5].forEach(x =>
        k.at({ x: Math.sin(x * 1.25) * 0.855, y: 0.4, z: Math.cos(x * 1.25) * 0.855, ry: x * 1.25 }, q => {
          q.cut(S.circle(0.13), 0.04, { c: 0x8fd6f2, surf: GLOSS, side: C.white, bevel: 0.01 });
          q.ring(0.13, 0.026, { z: 0.015, c: C.white, seg: 20 });
        })
      );
    },
    wheel(k) {
      // the wheel itself turns, see live.wheel
      k.box(1.9, 0.12, 1.0, { r: 0.04 });
      k.box(1.74, 0.04, 0.86, { y: 0.12, r: 0.015, c: C.lilac });
      [-0.33, 0.33].forEach(z => {
        [-1, 1].forEach(d =>
          k.tube(
            [
              [d * 0.68, 0.14, z],
              [0, 1.36, z * 0.92]
            ],
            0.055,
            { c: C.blue, seg: 4, rad: 10 }
          )
        );
        k.peg(0.1, 0.1, { x: 0, y: 1.36, z, rx: PI / 2, c: C.yellow });
      });
      k.tube(
        [
          [0, 1.36, -0.36],
          [0, 1.36, 0.4]
        ],
        0.05,
        { c: C.yellow, seg: 2 }
      );
      k.at({ x: -0.72, y: 0.15, z: 0.52 }, q => {
        q.box(0.34, 0.42, 0.3, { c: C.red, r: 0.03 });
        q.box(0.42, 0.06, 0.38, { y: 0.42, r: 0.02, c: C.white });
        q.box(0.18, 0.14, 0.02, { y: 0.2, z: 0.15, c: C.dark, r: 0.01 });
      });
    },
    rocket(k) {
      k.peg(0.86, 0.1, { seg: 28 });
      k.peg(0.72, 0.05, { y: 0.09, c: C.navy, seg: 28 });
      k.ring(0.6, 0.025, { y: 0.145, rx: PI / 2, c: C.yellow, seg: 32 });
      [0, 1, 2, 3].forEach(i =>
        k.at({ ry: (i * PI) / 2 + PI / 4, y: 0.14 }, q =>
          q.cut(
            S.poly(
              [
                [0.2, 0.38],
                [0.34, 0.62],
                [0.36, 0.95],
                [0.62, 0.45],
                [0.66, 0],
                [0.5, 0.02],
                [0.4, 0.24]
              ],
              0.04
            ),
            0.1,
            { c: C.red, side: C.red, bevel: 0.025 }
          )
        )
      );
      k.turn(
        [
          [0, 0.3],
          [0.16, 0.3, 0.02],
          [0.2, 0.46, 0.02],
          [0, 0.46]
        ],
        { c: C.dark, seg: 20 }
      );
      k.turn(
        [
          [0, 0.44],
          [0.22, 0.44, 0.05],
          [0.39, 0.85, 0.2],
          [0.375, 1.4, 0.3],
          [0.2, 1.95, 0.2],
          [0, 2.32]
        ],
        { c: C.white, seg: 30, by: (x, y) => (y > 1.72 ? C.red : y < 0.62 ? C.red : C.white) }
      );
      k.ring(0.392, 0.03, { y: 0.92, rx: PI / 2, c: C.red, seg: 30 });
      k.at({ y: 1.32, z: 0.37, rx: -0.04 }, q => {
        q.cut(S.circle(0.15), 0.06, { c: 0x7fd0f0, surf: GLOSS, side: C.white });
        q.ring(0.15, 0.04, { z: 0.02, c: C.gold, surf: GOLD, seg: 24 });
      });
      k.ball(0.045, { y: 2.32, c: C.gold, surf: GOLD, seg: 10 });
      k.at({ x: 0.82, z: -0.12 }, q => {
        [-0.12, 0.12].forEach(x => q.peg(0.032, 1.75, { x, seg: 8 }));
        times(6, i =>
          q.tube(
            [
              [-0.12, 0.22 + i * 0.28, 0],
              [0.12, 0.22 + i * 0.28, 0]
            ],
            0.024,
            { seg: 2, rad: 6 }
          )
        );
        q.box(0.5, 0.06, 0.26, { x: -0.2, y: 1.12, r: 0.02 });
        q.ball(0.06, { y: 1.8, c: C.red, surf: GLOSS, seg: 10 });
      });
    },
    /* ---------- places to work ---------- */
    mango(k) {
      k.tube(
        [
          [0, 0, 0],
          [0.03, 0.4, 0],
          [-0.04, 0.85, 0],
          [0.02, 1.2, 0]
        ],
        0.15,
        { w: t => 1.25 - t * 0.55, c: 0x9a6236, seg: 12, rad: 12 }
      );
      k.tube(
        [
          [-0.02, 0.75, 0],
          [-0.3, 1.02, 0.1],
          [-0.42, 1.25, 0.1]
        ],
        0.07,
        { c: 0x9a6236, seg: 8 }
      );
      k.tube(
        [
          [0, 0.8, 0],
          [0.28, 1.05, 0.05],
          [0.42, 1.25, 0]
        ],
        0.07,
        { c: 0x9a6236, seg: 8 }
      );
      [
        [0, 1.72, -0.05, 0.56],
        [-0.5, 1.42, 0.05, 0.42],
        [0.52, 1.45, 0, 0.43],
        [0.05, 1.4, 0.36, 0.42],
        [-0.18, 1.45, -0.38, 0.4],
        [0.3, 1.86, 0.12, 0.34],
        [-0.32, 1.82, 0.14, 0.36]
      ].forEach(([x, y, z, r], i) => k.ball(r, { x, y, z, sy: 0.86, c: [0x4aa650, 0x3f9648, 0x57b457][i % 3], seg: 18 }));
      [
        [-0.62, 1.08, 0.32],
        [-0.3, 1.02, 0.52],
        [0.12, 0.98, 0.66],
        [0.45, 1.08, 0.42],
        [0.72, 1.14, 0.2],
        [-0.1, 1.5, 0.66],
        [0.42, 1.6, 0.52],
        [-0.55, 1.55, 0.42]
      ].forEach(([x, y, z], i) => mango(k, { x, y, z, s: 1.15, rz: (i % 2) * 0.3 - 0.15 }));
      k.at({ x: 0.74, z: 0.42, ry: -0.25 }, q => {
        q.box(0.52, 0.05, 0.4, { r: 0.015 });
        [-0.18, 0.18].forEach(z => [0.06, 0.19].forEach(y => q.box(0.54, 0.1, 0.04, { y, z, r: 0.012 })));
        [-0.25, 0.25].forEach(x => [0.06, 0.19].forEach(y => q.box(0.04, 0.1, 0.36, { x, y, r: 0.012 })));
        [
          [-0.14, 0.05],
          [0.02, -0.06],
          [0.15, 0.06],
          [-0.02, 0.1],
          [0.1, -0.1],
          [-0.13, -0.08]
        ].forEach(([x, z], i) => mango(q, { x, y: 0.27 + (i % 2) * 0.03, z, rz: 1.3 + i, s: 0.95 }));
      });
    },
    burger(k) {
      k.box(1.4, 0.74, 0.86, { c: C.red, r: 0.06 });
      k.box(1.5, 0.1, 0.96, { r: 0.03 });
      k.box(1.0, 0.4, 0.05, { y: 0.28, z: 0.42, r: 0.02, c: C.dark });
      k.box(1.2, 0.07, 0.3, { y: 0.26, z: 0.5, r: 0.02 });
      times(5, i => k.box(0.1, 0.5, 0.02, { x: -0.6 + i * 0.3, y: 0.12, z: 0.432, r: 0.008, c: i % 4 ? C.red : C.white }));
      k.box(1.56, 0.1, 1.0, { y: 0.72, r: 0.035, c: C.white });
      [
        [-0.26, 0.33, C.lemon],
        [0, 0.33, C.lemon]
      ].forEach(([x, y, c]) => k.peg(0.07, 0.13, { x, y, z: 0.56, r2: 0.085, c: C.white, seg: 12 }));
      k.ball(0.1, { x: 0.3, y: 0.38, z: 0.55, sy: 0.7, c: 0xe6a04a, seg: 12 });
      k.at({ y: 0.8 }, q => {
        q.turn(
          [
            [0, 0],
            [0.58, 0, 0.08],
            [0.66, 0.1, 0.06],
            [0.6, 0.2, 0.04],
            [0, 0.2]
          ],
          { c: 0xe39a45, seg: 30 }
        );
        times(18, i => {
          const a = (i / 18) * PI * 2;
          q.ball(0.13, {
            x: Math.sin(a) * 0.58,
            y: 0.25 + (i % 2) * 0.035,
            z: Math.cos(a) * 0.58,
            sy: 0.32,
            sx: 1,
            c: i % 2 ? 0x7cc24a : 0x93d256,
            seg: 10
          });
        });
        q.turn(
          [
            [0, 0.26],
            [0.62, 0.26, 0.06],
            [0.62, 0.42, 0.06],
            [0, 0.42]
          ],
          { c: 0x6b3a22, seg: 28 }
        );
        q.box(1.02, 0.045, 1.02, { y: 0.42, ry: 0.6, r: 0.02, c: C.yellow });
        q.turn(
          [
            [0, 0.46],
            [0.56, 0.46, 0.03],
            [0.56, 0.54, 0.03],
            [0, 0.54]
          ],
          { c: C.red, seg: 26 }
        );
        q.turn(
          [
            [0, 0.54],
            [0.62, 0.54, 0.05],
            [0.65, 0.68, 0.12],
            [0.5, 0.92, 0.2],
            [0, 1.04]
          ],
          { c: 0xe9a24c, seg: 32 }
        );
        times(13, i => {
          const a = i * 2.4,
            r = 0.1 + i * 0.033;
          q.ball(0.032, {
            x: Math.sin(a) * r,
            y: 1.035 - r * r * 0.62,
            z: Math.cos(a) * r,
            sx: 0.7,
            sy: 0.5,
            ry: a,
            sz: 1.25,
            c: 0xfff3cf,
            seg: 8
          });
        });
      });
    },
    magic(k) {
      const n = 12,
        a = i => (i / n) * PI * 2;
      times(n, i => {
        const c = i % 2 ? C.white : C.lilac;
        k.turn(
          [
            [0.8, 0],
            [0.76, 0.72]
          ],
          { a: a(i), len: (PI * 2) / n, seg: 3, c, surf: CLOTH }
        );
        k.turn(
          [
            [0.98, 0.66],
            [0.93, 0.73],
            [0.45, 1.15, 0.2],
            [0.12, 1.75, 0.1],
            [0, 1.9]
          ],
          { a: a(i), len: (PI * 2) / n, seg: 3, c: i % 2 ? C.white : 0x8a63cf, surf: CLOTH }
        );
        k.at({ ry: a(i) + PI / n }, q =>
          q.cut(S.half(0.238), 0.05, { y: 0.69, z: 0.945, c, side: c, bevel: 0.012, surf: CLOTH, curve: 8 })
        );
      });
      k.turn(
        [
          [0, 0.6],
          [0.96, 0.66]
        ],
        { c: 0x6c4bb0 }
      );
      k.at({ z: 0.8 }, q => {
        q.cut(arch(0.56, 0.62), 0.06, { c: 0x3a2467, side: 0x3a2467, bevel: 0.01 });
        [-1, 1].forEach(d =>
          q.tube(
            [
              [d * 0.22, 0.6, 0.05],
              [d * 0.17, 0.4, 0.07],
              [d * 0.29, 0.24, 0.06],
              [d * 0.27, 0.02, 0.06]
            ],
            0.07,
            { c: C.rose, surf: CLOTH, w: t => 0.8 + Math.abs(t - 0.55) * 0.9 }
          )
        );
      });
      k.peg(0.03, 0.5, { y: 1.82, seg: 8 });
      k.cut(S.star(0.24, 0.12), 0.09, { y: 2.36, c: C.gold, side: C.gold, surf: GOLD, bevel: 0.025 });
      [
        [-0.86, 0.52, 0.16],
        [0.86, 0.5, -0.2]
      ].forEach(([x, z, r]) =>
        k.at({ x, z, ry: r }, q => {
          q.peg(0.13, 0.2, { r2: 0.16, c: C.navy, seg: 14 });
          q.peg(0.2, 0.03, { y: 0.2, c: C.navy, seg: 16 });
        })
      );
      k.at({ x: -0.86, z: 0.52, y: 0.22 }, q => {
        q.ball(0.07, { x: -0.05, y: 0.06, sz: 0.7, c: C.white, seg: 10 });
        [-0.075, -0.025].forEach(x =>
          q.tube(
            [
              [x, 0.1, 0],
              [x, 0.24, -0.01]
            ],
            0.022,
            { c: C.white, seg: 3, rad: 6 }
          )
        );
      });
    },
    balloon(k) {
      // balloons sway, see live.balloon
      k.box(0.98, 0.42, 0.6, { y: 0.18, c: C.sky, r: 0.07, seg: 2 });
      k.box(1.06, 0.07, 0.68, { y: 0.58, r: 0.025 });
      [-0.32, 0.32].forEach(x => {
        wheel(k, x, 0.2, 0.34, 0.2, C.yellow);
        wheel(k, x, 0.2, -0.32, 0.2, C.yellow);
      });
      k.tube(
        [
          [0.46, 0.5, 0],
          [0.75, 0.56, 0],
          [0.8, 0.74, 0]
        ],
        0.032,
        { rad: 7 }
      );
      k.cut(S.star(0.13), 0.03, { y: 0.4, z: 0.31, c: C.yellow, side: C.yellow, bevel: 0.008 });
      k.peg(0.05, 0.2, { y: 0.62, seg: 10, c: C.red });
    },
    carwash(k) {
      k.box(1.8, 0.06, 1.2, { r: 0.025, c: 0x9ed9ef });
      [-0.78, 0.78].forEach(x => {
        k.box(0.18, 1.35, 0.3, { x, z: -0.1, r: 0.04, c: C.blue });
        times(3, i => k.box(0.19, 0.14, 0.31, { x, y: 0.25 + i * 0.4, z: -0.1, r: 0.03, c: C.white }));
      });
      k.box(1.95, 0.3, 0.42, { y: 1.33, z: -0.1, r: 0.07, seg: 2, c: C.yellow });
      [-0.5, 0, 0.5].forEach(x =>
        k.at({ x, y: 1.48, z: 0.13 }, q => {
          q.ball(0.085, { y: -0.02, c: C.blue, surf: GLOSS, seg: 12 });
          q.turn(
            [
              [0.07, 0.02],
              [0.03, 0.12, 0.03],
              [0, 0.17]
            ],
            { c: C.blue, surf: GLOSS, seg: 12 }
          );
        })
      );
      [-0.52, 0.52].forEach(x =>
        times(5, i => k.peg(0.13, 0.19, { x, y: 0.1 + i * 0.235, z: -0.1, e: 0.06, seg: 12, c: i % 2 ? C.sky : C.rose, surf: CLOTH }))
      );
      k.at({ y: 0.06, z: 0.16, s: 0.86 }, q => P.car(q, C.red));
      [
        [-0.5, 0.28, 0.52, 0.13],
        [-0.62, 0.5, 0.4, 0.09],
        [0.55, 0.25, 0.5, 0.11],
        [0.4, 0.78, 0.3, 0.1],
        [-0.2, 0.86, 0.1, 0.12]
      ]
        .slice(0, 0)
        .forEach(() => 0);
    },
    car(k, c) {
      k.box(1.0, 0.3, 0.56, { y: 0.14, r: 0.11, seg: 2, c });
      k.box(0.56, 0.3, 0.48, { x: -0.05, y: 0.38, r: 0.11, seg: 2, c });
      k.box(0.44, 0.17, 0.5, { x: -0.05, y: 0.43, r: 0.05, c: 0xbfe8f7, surf: GLOSS });
      k.box(0.58, 0.17, 0.38, { x: -0.05, y: 0.43, r: 0.05, c: 0xbfe8f7, surf: GLOSS });
      [-0.3, 0.3].forEach(x => [-0.26, 0.26].forEach(z => wheel(k, x, 0.16, z, 0.155, C.yellow)));
      [-0.16, 0.16].forEach(z => {
        k.ball(0.055, { x: 0.49, y: 0.32, z, sx: 0.5, c: 0xfff2b8, surf: GLOSS, seg: 10 });
        k.ball(0.04, { x: -0.49, y: 0.32, z, sx: 0.5, c: 0xb92f22, surf: GLOSS, seg: 8 });
      });
    },
    post(k) {
      k.at({ x: -0.32 }, q => {
        q.peg(0.46, 0.12, { c: C.dark, seg: 26 });
        q.turn(
          [
            [0, 0.1],
            [0.4, 0.1, 0.03],
            [0.4, 1.35, 0.02],
            [0.48, 1.37, 0.03],
            [0.48, 1.47, 0.03],
            [0.34, 1.7, 0.16],
            [0, 1.78]
          ],
          { c: C.red, seg: 32 }
        );
        q.ring(0.41, 0.022, { y: 1.02, rx: PI / 2, c: 0xb92f22, seg: 30 });
        q.box(0.44, 0.075, 0.06, { y: 1.12, z: 0.375, r: 0.02, c: C.dark });
        q.box(0.36, 0.3, 0.04, { y: 0.6, z: 0.385, r: 0.02, c: C.white });
        times(3, i => q.box(0.22, 0.025, 0.02, { y: 0.68 + i * 0.07, z: 0.405, r: 0.008, c: C.navy }));
        q.ball(0.05, { y: 1.8, c: C.gold, surf: GOLD, seg: 10 });
      });
      k.at({ x: 0.52, z: 0.08 }, q => {
        q.box(0.62, 0.44, 0.5, { r: 0.03, c: C.card, ry: -0.12 });
        q.box(0.63, 0.45, 0.11, { ry: -0.12, r: 0.02, c: C.cream });
        q.at({ y: 0.44, ry: 0.25 }, p => {
          p.box(0.44, 0.32, 0.38, { r: 0.03, c: 0xd9a86c });
          p.box(0.45, 0.33, 0.08, { r: 0.02, c: C.sky });
          p.box(0.08, 0.33, 0.39, { r: 0.02, c: C.sky });
        });
        q.at({ y: 0.77, ry: -0.3 }, p => {
          p.box(0.28, 0.22, 0.26, { r: 0.025, c: C.card });
          p.box(0.06, 0.23, 0.27, { r: 0.015, c: C.rose });
        });
      });
      k.at({ x: 0.1, y: 0.02, z: 0.52, rx: -1.15, rz: 0.3 }, q => {
        q.box(0.44, 0.3, 0.03, { r: 0.01, c: C.white });
        q.tube(
          [
            [-0.2, 0.28, 0.02],
            [0, 0.13, 0.026],
            [0.2, 0.28, 0.02]
          ],
          0.011,
          { c: C.navy, seg: 8, rad: 5 }
        );
      });
    },
    /* ---------- other stops ---------- */
    quiz(k, c = C.blue) {
      k.peg(0.95, 0.12, { seg: 32 });
      k.peg(0.84, 0.08, { y: 0.1, c, seg: 32 });
      times(14, i => {
        const a = (i / 14) * PI * 2;
        k.ball(0.045, { x: Math.sin(a) * 0.885, y: 0.14, z: Math.cos(a) * 0.885, c: 0xfff3b0, surf: GLOSS, seg: 8 });
      });
      k.at({ z: -0.34, y: 0.16 }, q => {
        q.cut(
          (() => {
            const s = arch(1.56, 1.98),
              h = arch(1.2, 1.76);
            s.holes.push(new T.Path(h.getPoints(16)));
            return s;
          })(),
          0.22,
          { c: C.gold }
        );
        q.cut(arch(1.26, 1.78), 0.05, { z: -0.06, c: C.navy, side: C.navy });
        [-1, 1].forEach(d => {
          times(3, i =>
            q.tube(
              [
                [d * (0.52 - i * 0.12), 1.42 + i * 0.1, 0],
                [d * (0.54 - i * 0.1), 0.9, 0.02],
                [d * (0.6 - i * 0.05), 0.62, 0.03],
                [d * (0.58 - i * 0.08), 0.02, 0.03]
              ],
              0.085,
              { c: i % 2 ? 0xc9382a : C.red, surf: CLOTH, w: t => 0.8 + Math.abs(t - 0.6) * 0.7, seg: 10 }
            )
          );
        });
        times(9, i => {
          const a = (PI * i) / 8,
            x = Math.cos(a) * 0.69,
            y = 1.2 + Math.sin(a) * 0.69;
          q.ball(0.045, { x, y, z: 0.125, c: 0xfff3b0, surf: GLOSS, seg: 8 });
        });
        [-1, 1].forEach(d =>
          [0.25, 0.55, 0.85].forEach(y => q.ball(0.045, { x: d * 0.69, y, z: 0.125, c: 0xfff3b0, surf: GLOSS, seg: 8 }))
        );
      });
      k.word('?', 1.5, 0.26, { y: 0.24, z: 0.06, c: C.yellow, bevel: 0.03 });
    },
    gift(k, c = C.rose, r = C.white) {
      P.giftBox(k, c, r);
      k.at({ y: 0.62 }, q => P.giftLid(q, c, r));
    },
    giftBox(k, c, r) {
      k.box(0.96, 0.64, 0.96, { r: 0.05, c });
      k.box(0.2, 0.65, 0.98, { r: 0.03, c: r });
      k.box(0.98, 0.65, 0.2, { r: 0.03, c: r });
    },
    giftLid(k, c, r) {
      k.box(1.08, 0.2, 1.08, { r: 0.05, c });
      k.box(0.21, 0.21, 1.1, { r: 0.03, c: r });
      k.box(1.1, 0.21, 0.21, { r: 0.03, c: r });
      [-1, 1].forEach(d => {
        k.tube(
          [
            [0, 0.22, 0],
            [d * 0.2, 0.44, 0.02],
            [d * 0.4, 0.42, 0.04],
            [d * 0.36, 0.26, 0.06],
            [0, 0.22, 0.02]
          ],
          0.065,
          { c: r, seg: 20, rad: 8, sz: 1.6 }
        );
        k.tube(
          [
            [0, 0.22, 0.02],
            [d * 0.16, 0.24, 0.2],
            [d * 0.26, 0.215, 0.36]
          ],
          0.055,
          { c: r, seg: 8, sy: 0.9 }
        );
      });
      k.ball(0.1, { y: 0.26, c: r, seg: 14 });
    },
    picnic(k) {
      k.box(1.7, 0.035, 1.25, { r: 0.015, c: C.white, surf: CLOTH });
      times(7, i =>
        times(5, j => {
          if ((i + j) % 2)
            k.add(new T.PlaneGeometry(1.7 / 7, 1.25 / 5), {
              x: -0.85 + (1.7 / 7) * (i + 0.5),
              y: 0.0375,
              z: -0.625 + 0.25 * (j + 0.5),
              rx: -PI / 2,
              c: C.red,
              surf: CLOTH
            });
        })
      );
      k.at({ x: -0.42, z: -0.22, y: 0.03 }, q => {
        q.turn(
          [
            [0, 0],
            [0.26, 0, 0.04],
            [0.34, 0.3, 0.02],
            [0.3, 0.3],
            [0.28, 0.1],
            [0, 0.1]
          ],
          { seg: 22, sx: 1.15 }
        );
        [0.1, 0.2, 0.3].forEach(y => q.ring(0.29 + y * 0.16, 0.022, { y, rx: PI / 2, sx: 1.15, seg: 24, rad: 6, c: 0xc98d4f }));
        q.ring(0.33, 0.025, { y: 0.28, arc: PI, sx: 1.12, seg: 18 });
        q.ball(0.12, { x: 0.1, y: 0.3, c: C.red, seg: 14, surf: GLOSS });
        q.ball(0.11, { x: -0.12, y: 0.3, z: 0.04, c: C.lime, seg: 14, surf: GLOSS });
        q.tube(
          [
            [-0.05, 0.28, -0.1],
            [0.0, 0.5, -0.12],
            [0.12, 0.62, -0.1]
          ],
          0.06,
          { c: 0xe6a853, seg: 8 }
        );
      });
      k.at({ x: 0.42, y: 0.06, z: 0.16, ry: -0.35, rx: -0.5 }, q => {
        const s = new T.Shape();
        s.absarc(0, 0, 0.34, PI, PI * 2);
        s.lineTo(-0.34, 0);
        const g = new T.Shape();
        g.absarc(0, 0, 0.4, PI, PI * 2);
        g.lineTo(-0.4, 0);
        q.at({ y: 0.36 }, p => {
          p.cut(g, 0.13, { c: 0xdff0b8, side: C.green, bevel: 0.015 });
          p.cut(s, 0.15, { c: 0xf0524b, side: 0xf0524b, bevel: 0.015 });
          [
            [-0.18, -0.1],
            [-0.06, -0.18],
            [0.07, -0.1],
            [0.18, -0.12],
            [0, -0.27]
          ].forEach(([x, y]) => p.ball(0.02, { x, y, z: 0.077, sy: 1.5, sz: 0.4, c: C.black, seg: 6 }));
        });
      });
      k.at({ x: 0.12, y: 0.035, z: -0.36 }, q => {
        q.peg(0.1, 0.26, { r2: 0.11, c: 0xffb347, surf: GLOSS, seg: 16 });
        q.tube(
          [
            [0.02, 0.2, 0],
            [0.05, 0.4, 0],
            [0.13, 0.46, 0]
          ],
          0.014,
          { c: C.red, seg: 8, rad: 6 }
        );
      });
      k.at({ x: -0.18, y: 0.035, z: 0.36, rx: -PI / 2, rz: 0.4 }, q => {
        q.peg(0.2, 0.03, { rx: PI / 2, c: C.sky, seg: 20 });
        q.at({ z: 0.1, y: -0.02 }, p => {
          p.cut(
            S.poly(
              [
                [-0.14, -0.1],
                [0.14, -0.1],
                [0, 0.14]
              ],
              0.03
            ),
            0.05,
            { c: 0xf7ddb0, side: 0xd99a55, bevel: 0.01, z: 0.035 }
          );
          p.cut(
            S.poly(
              [
                [-0.15, -0.11],
                [0.15, -0.11],
                [0, 0.15]
              ],
              0.03
            ),
            0.025,
            { c: C.leaf, side: C.leaf, bevel: 0.006 }
          );
          p.cut(
            S.poly(
              [
                [-0.14, -0.1],
                [0.14, -0.1],
                [0, 0.14]
              ],
              0.03
            ),
            0.05,
            { c: 0xf7ddb0, side: 0xd99a55, bevel: 0.01, z: -0.035 }
          );
        });
      });
    },
    gate(k) {
      [-0.98, 0.98].forEach(x => {
        k.box(0.3, 0.14, 0.3, { x, r: 0.03 });
        k.peg(0.085, 2.3, { x, c: C.white, seg: 14 });
        times(5, i => k.peg(0.09, 0.17, { x, y: 0.25 + i * 0.4, c: C.red, seg: 14, e: 0.015 }));
        k.ball(0.15, { x, y: 2.42, c: C.gold, surf: GOLD });
      });
      k.cut(S.rect(2.3, 0.66, 0.16), 0.14, { y: 2.12, c: C.sky });
      k.word('HOME', 0.66, 0.1, { y: 1.9, z: 0.1, c: [C.red, C.yellow, C.white, C.lime], bevel: 0.012, gap: 0.05 });
      times(7, i => {
        const x = -0.78 + i * 0.26,
          y = 1.76 - Math.cos((((i - 3) / 3) * PI) / 2) * 0.1;
        k.cut(
          S.poly(
            [
              [-0.1, 0],
              [0.1, 0],
              [0, -0.21]
            ],
            0.015
          ),
          0.025,
          { x, y, z: 0.02, c: [C.red, C.yellow, C.sky, C.leaf][i % 4], side: [C.red, C.yellow, C.sky, C.leaf][i % 4], bevel: 0.006 }
        );
      });
    },
    /* ---------- homes: 0 box, 1 tent, 2 cottage, 3 mansion, 4 castle ---------- */
    home0(k, c) {
      const b = C.card,
        d = 0xb57f48;
      k.at({ y: 0.02, z: -0.12 }, q => {
        q.box(1.2, 0.05, 0.9, { r: 0.012, c: d });
        q.box(1.2, 0.82, 0.05, { z: -0.43, r: 0.012, c: b });
        [-0.58, 0.58].forEach(x => q.box(0.05, 0.82, 0.9, { x, r: 0.012, c: b }));
        q.box(1.2, 0.05, 0.9, { y: 0.8, r: 0.012, c: b });
        q.at({ x: -0.6, y: 0.42, z: 0.45, ry: -0.55 }, p => p.box(0.36, 0.8, 0.04, { x: -0.18, mid: 1, r: 0.01, c: 0xd9a86c }));
        q.at({ x: 0.6, y: 0.42, z: 0.45, ry: 0.45 }, p => p.box(0.36, 0.8, 0.04, { x: 0.18, mid: 1, r: 0.01, c: 0xd9a86c }));
        q.at({ y: 0.82, z: 0.45, rx: -0.5 }, p => p.box(1.16, 0.04, 0.34, { z: 0.17, mid: 1, r: 0.01, c: 0xd9a86c }));
        q.box(0.14, 0.85, 0.012, { x: 0, y: 0.0, z: -0.46, r: 0.004, c: 0xe8d3a8 });
        q.box(1.21, 0.012, 0.14, { y: 0.85, r: 0.004, c: 0xe8d3a8 });
      });
      k.box(0.86, 0.12, 0.56, { y: 0.07, z: -0.08, r: 0.05, c, surf: CLOTH });
      k.box(0.3, 0.13, 0.42, { x: -0.3, y: 0.16, z: -0.1, r: 0.06, seg: 2, c: C.white, surf: CLOTH });
      flag(k, 0.52, 0.86, -0.35, 0.55, c);
    },
    home1(k, c) {
      const h = 1.28,
        w = 0.82;
      [-1, 1].forEach(d =>
        times(5, i => {
          const z = -0.6 + i * 0.3;
          k.at({ x: (d * w) / 2, y: h / 2, z: z, rz: d * Math.atan2(w, h) }, q =>
            q.box(0.05, Math.hypot(w, h) + 0.04, 0.302, { mid: 1, r: 0.012, c: i % 2 ? C.white : c, surf: CLOTH })
          );
        })
      );
      k.add(
        Toys.cut(
          S.poly(
            [
              [-w, 0],
              [w, 0],
              [0, h]
            ],
            0.02
          ),
          0.03,
          0
        ),
        { z: -0.7, c, side: c }
      );
      [-0.78, 0.78].forEach(z =>
        [-1, 1].forEach(d =>
          k.tube(
            [
              [d * (w + 0.04), 0, z],
              [d * -0.09, h + 0.16, z]
            ],
            0.03,
            { seg: 2, rad: 7 }
          )
        )
      );
      k.tube(
        [
          [0, h + 0.02, -0.86],
          [0, h + 0.02, 0.86]
        ],
        0.03,
        { seg: 2, rad: 7 }
      );
      k.box(1.2, 0.05, 1.2, { y: 0.01, r: 0.02, c: C.yellow, surf: CLOTH });
      k.at({ z: 0.74 }, q =>
        [-1, 1].forEach(d =>
          q.tube(
            [
              [d * 0.02, h - 0.1, 0],
              [d * 0.3, 0.62, 0.02],
              [d * 0.6, 0.1, 0.05]
            ],
            0.07,
            { c: C.white, surf: CLOTH, w: t => 0.5 + t * 0.7 }
          )
        )
      );
      k.box(0.5, 0.13, 0.3, { y: 0.05, z: -0.2, r: 0.05, c: C.sky, surf: CLOTH });
      k.at({ x: 0.86, z: 0.78 }, q => {
        q.peg(0.09, 0.04, { c: C.dark, seg: 12 });
        q.peg(0.07, 0.15, { y: 0.04, c: 0xffe27a, surf: GLOSS, seg: 12 });
        q.peg(0.085, 0.05, { y: 0.18, c: C.dark, seg: 12 });
        q.ring(0.06, 0.01, { y: 0.27, c: C.dark, seg: 12, rad: 5 });
      });
    },
    home2(k, c) {
      k.box(1.42, 0.08, 1.12, { r: 0.03 });
      k.box(1.28, 0.86, 0.96, { y: 0.06, r: 0.03, c: C.cream });
      k.at({ y: 0.9 }, q => {
        q.cut(
          S.poly(
            [
              [-0.64, 0],
              [0.64, 0],
              [0, 0.62]
            ],
            0.02
          ),
          0.94,
          { c: C.cream, side: C.cream, bevel: 0.01 }
        );
        [-1, 1].forEach(d =>
          q.at({ x: d * 0.4, y: 0.335, rz: d * -0.77 }, p => {
            p.box(1.06, 0.09, 1.22, { mid: 1, r: 0.03, c });
            times(4, i => p.box(0.03, 0.03, 1.22, { x: -0.4 + i * 0.27, y: 0.045, mid: 1, r: 0.01, c }));
          })
        );
        q.at({ x: 0.4, y: 0.42, z: -0.2 }, p => {
          p.box(0.2, 0.5, 0.2, { r: 0.02, c: 0xc9674a });
          p.box(0.26, 0.07, 0.26, { y: 0.48, r: 0.02, c: C.white });
        });
        q.at({ y: 0.3, z: 0.47 }, p => {
          p.cut(S.circle(0.13), 0.04, { c: 0x8fd6f2, surf: GLOSS, side: C.white, bevel: 0.01 });
          p.ring(0.13, 0.024, { z: 0.012, c: C.white, seg: 18 });
        });
      });
      door(k, 0, 0.08, 0.48, 0.34, 0.62, c);
      [-0.42, 0.42].forEach(x => {
        pane(k, x, 0.52, 0.485, 0.26, 0.28);
        k.box(0.4, 0.1, 0.13, { x, y: 0.24, z: 0.54, r: 0.03 });
        times(4, i => k.ball(0.05, { x: x - 0.14 + i * 0.093, y: 0.37, z: 0.55, c: [C.red, C.yellow, C.pink][i % 3], seg: 8 }));
      });
      times(3, i => k.peg(0.13, 0.035, { x: (i % 2) * 0.08 - 0.04, z: 0.72 + i * 0.2, seg: 14, c: C.sand }));
    },
    home3(k, c) {
      k.box(2.0, 0.09, 1.24, { r: 0.03 });
      k.box(1.16, 1.62, 0.98, { x: -0.3, y: 0.06, r: 0.03, c: C.white });
      k.box(0.86, 0.98, 0.9, { x: 0.62, y: 0.06, r: 0.03, c: C.cream });
      k.box(1.28, 0.09, 1.1, { x: -0.3, y: 1.64, r: 0.03 });
      k.at({ x: -0.3, y: 1.72 }, q =>
        q.add(
          Toys.lathe(
            [
              [0, 0.62],
              [0.12, 0.56, 0.05],
              [0.93, 0.04, 0.03],
              [0.93, 0],
              [0, 0]
            ],
            4,
            PI / 4
          ),
          { sx: 1, sz: 0.86, c }
        )
      );
      k.box(0.98, 0.08, 1.02, { x: 0.62, y: 1.02, r: 0.03, c });
      [
        [0.24, 0.45],
        [0.98, 0.45],
        [0.98, -0.4]
      ].forEach(([x, z]) => k.peg(0.025, 0.22, { x, y: 1.08, z, c: C.white, seg: 8 }));
      times(5, i => k.peg(0.02, 0.2, { x: 0.24 + i * 0.185, y: 1.08, z: 0.46, c: C.white, seg: 6 }));
      k.tube(
        [
          [0.22, 1.29, 0.46],
          [1.0, 1.29, 0.46],
          [1.0, 1.29, -0.42]
        ],
        0.025,
        { c: C.white, seg: 14, rad: 6 }
      );
      k.at({ x: 0.62, y: 1.1, z: 0.05 }, q => {
        q.peg(0.02, 0.5, { seg: 6 });
        times(6, i =>
          q.turn(
            [
              [0, 0.62],
              [0.3, 0.46],
              [0.3, 0.43],
              [0, 0.52]
            ],
            { a: (i * PI) / 3, len: PI / 3, seg: 3, c: i % 2 ? C.white : C.yellow, surf: CLOTH }
          )
        );
      });
      [-0.62, 0.02].forEach(x => k.peg(0.055, 0.84, { x, y: 0.08, z: 0.66, c: C.white, seg: 12 }));
      k.box(0.86, 0.09, 0.4, { x: -0.3, y: 0.9, z: 0.6, r: 0.03, c });
      door(k, -0.3, 0.09, 0.495, 0.36, 0.66, c);
      [-0.62, 0.02].forEach(x => pane(k, x, 1.3, 0.495, 0.26, 0.32, { sill: c }));
      pane(k, -0.3, 1.3, 0.495, 0.2, 0.32);
      pane(k, 0.62, 0.56, 0.455, 0.5, 0.36, { sill: c });
      k.box(1.0, 0.06, 0.42, { x: -0.3, y: 0.03, z: 0.74, r: 0.02, c: C.sand });
      [-0.86, 0.3].forEach(x => {
        k.peg(0.1, 0.14, { x, y: 0.06, z: 0.86, r2: 0.12, c: C.orange, seg: 12 });
        k.ball(0.15, { x, y: 0.3, z: 0.86, c: C.green, seg: 12 });
      });
    },
    home4(k, c) {
      const st = 0xf3e6cf,
        sh = 0xe4d2b2;
      const tower = (x, z, r, h, o = {}) =>
        k.at({ x, z }, q => {
          q.turn(
            [
              [0, 0],
              [r * 1.08, 0, 0.02],
              [r, 0.12, 0.03],
              [r, h, 0.02],
              [r * 1.2, h + 0.06, 0.03],
              [r * 1.2, h + 0.2, 0.02],
              [0, h + 0.2]
            ],
            { c: st, seg: 20 }
          );
          times(7, i => {
            const a = (i / 7) * PI * 2;
            q.box(0.1, 0.11, 0.08, { x: Math.sin(a) * r * 1.1, y: h + 0.18, z: Math.cos(a) * r * 1.1, ry: a, r: 0.015, c: st });
          });
          q.turn(
            [
              [0, h + 0.95 * (o.k || 1)],
              [0.05, h + 0.84 * (o.k || 1), 0.02],
              [r * 1.12, h + 0.24, 0.03],
              [r * 1.0, h + 0.18],
              [0, h + 0.18]
            ],
            { c, seg: 20 }
          );
          flag(q, 0, h + 0.9 * (o.k || 1), 0, 0.34, o.f ?? C.yellow);
          q.at({ y: h * 0.66, z: r }, p => {
            p.cut(arch(0.12, 0.24), 0.03, { c: C.navy, side: C.navy, bevel: 0.006 });
          });
        });
      k.box(2.24, 0.1, 1.7, { r: 0.04 });
      k.box(1.7, 0.82, 1.1, { y: 0.08, z: -0.08, r: 0.03, c: sh });
      times(6, i => k.box(0.17, 0.15, 0.1, { x: -0.72 + i * 0.29, y: 0.88, z: 0.42, r: 0.02, c: st }));
      [
        [-0.88, 0.5, 0.24, 1.05],
        [0.88, 0.5, 0.24, 1.05],
        [-0.88, -0.56, 0.24, 1.25],
        [0.88, -0.56, 0.24, 1.25]
      ].forEach(([x, z, r, h]) => tower(x, z, r, h));
      k.box(0.96, 1.5, 0.8, { y: 0.08, z: -0.22, r: 0.03, c: st });
      times(4, i => k.box(0.16, 0.14, 0.1, { x: -0.39 + i * 0.26, y: 1.55, z: 0.14, r: 0.02, c: st }));
      k.at({ y: 1.0, z: -0.26 }, q => {
        k.stack;
        q.turn(
          [
            [0, 0],
            [0.32, 0],
            [0.32, 1.02, 0.02],
            [0.38, 1.08, 0.03],
            [0.38, 1.2, 0.02],
            [0, 1.2]
          ],
          { c: st, seg: 22 }
        );
        q.turn(
          [
            [0, 2.12],
            [0.06, 1.98, 0.02],
            [0.4, 1.24, 0.03],
            [0.36, 1.18],
            [0, 1.18]
          ],
          { c, seg: 22 }
        );
        flag(q, 0, 2.05, 0, 0.42, C.red);
      });
      k.at({ z: 0.5, y: 0.09 }, q => {
        q.cut(arch(0.62, 0.74), 0.1, { c: st, side: st, bevel: 0.02 });
        q.cut(arch(0.44, 0.62), 0.12, { c: 0x8a5230, side: 0x8a5230, bevel: 0.012 });
        [-0.11, 0, 0.11].forEach(x => q.box(0.012, 0.52, 0.01, { x, z: 0.062, r: 0.003, c: C.dark }));
        q.ball(0.024, { x: 0.07, y: 0.28, z: 0.07, c: C.gold, surf: GOLD, seg: 8 });
        q.box(0.52, 0.05, 0.5, { y: -0.05, z: 0.3, r: 0.02 });
      });
      [-0.24, 0.24].forEach(x => pane(k, x, 1.18, 0.185, 0.16, 0.24, { frame: C.gold }));
      k.cut(S.heart(0.3), 0.05, { y: 1.42, z: 0.19, c, side: c, bevel: 0.012 });
      k.word('$', 0.34, 0.04, { y: 0.62, z: 0.49, c: C.gold, side: C.gold, bevel: 0.008 });
    },
    /* ---------- greenery and props ---------- */
    tree(k, v = 0) {
      const g = [0x3f9a48, 0x4fae52, 0x36904a, 0xf08fae][v % 4],
        l = [0x57b257, 0x6cc062, 0x49a85a, 0xfab3c8][v % 4];
      k.peg(0.07, 0.5, { seg: 10, e: 0.02 });
      k.ball(0.42, { y: 0.86, sy: 0.96, c: g, seg: 18 });
      k.ball(0.27, { x: 0.22, y: 0.72, z: 0.2, c: l, seg: 14 });
      k.ball(0.24, { x: -0.24, y: 1.0, z: 0.14, c: l, seg: 14 });
    },
    pine(k, v = 0) {
      const c = [0x2f8a56, 0x3b9c63][v % 2];
      k.peg(0.075, 0.3, { seg: 10, e: 0.02 });
      [
        [0.46, 0.22, 0.46],
        [0.37, 0.52, 0.44],
        [0.26, 0.82, 0.44]
      ].forEach(([r, y, h], i) =>
        k.turn(
          [
            [0, 0],
            [r, 0, 0.05],
            [0.06, h, 0.04],
            [0, h]
          ],
          { y, c: i % 2 ? 0x46ab6e : c, seg: 18 }
        )
      );
    },
    bush(k, v = 0) {
      const c = [0x4aa650, 0x63bd5f][v % 2];
      k.ball(0.26, { y: 0.16, c, seg: 14 });
      k.ball(0.2, { x: 0.24, y: 0.12, z: 0.06, c: 0x5cb85a, seg: 12 });
      k.ball(0.19, { x: -0.23, y: 0.12, z: 0.05, c: 0x3f9f52, seg: 12 });
      if (v > 1)
        [
          [-0.1, 0.36, 0.12],
          [0.12, 0.3, 0.2],
          [0.3, 0.28, 0.12],
          [-0.3, 0.24, 0.17]
        ].forEach(([x, y, z]) => k.ball(0.045, { x, y, z, c: v > 2 ? C.red : C.pink, seg: 8 }));
    },
    palm(k) {
      k.tube(
        [
          [0, 0, 0],
          [0.08, 0.5, 0],
          [0.05, 1.0, 0],
          [0.2, 1.45, 0]
        ],
        0.09,
        { w: t => 1.15 - t * 0.4, c: 0xb98046, seg: 14, rad: 10 }
      );
      times(4, i =>
        k.ring(0.093 - i * 0.008, 0.012, { x: [0.055, 0.085, 0.06, 0.09][i], y: 0.3 + i * 0.28, rx: PI / 2, c: 0x9a6236, seg: 14, rad: 5 })
      );
      times(7, i => {
        const a = (i / 7) * PI * 2;
        k.at({ x: 0.2, y: 1.45, ry: a }, q =>
          q.tube(
            [
              [0, 0, 0],
              [0.28, 0.17, 0],
              [0.56, 0.1, 0],
              [0.76, -0.16, 0]
            ],
            0.1,
            { sz: 1, sy: 1, c: i % 2 ? 0x4aa650 : 0x63bd5f, seg: 10, w: t => 0.3 + Math.sin(PI * (0.1 + t * 0.85)) * 0.95 }
          )
        );
      });
      [
        [0.1, 1.36, 0.1],
        [0.3, 1.35, 0.08],
        [0.2, 1.34, -0.1]
      ].forEach(([x, y, z]) => k.ball(0.08, { x, y, z, c: 0x8a5230, seg: 10 }));
    },
    flower(k, c = C.red) {
      k.tube(
        [
          [0, 0, 0],
          [0.01, 0.1, 0],
          [0, 0.2, 0]
        ],
        0.014,
        { c: C.green, seg: 3, rad: 5 }
      );
      times(5, i => {
        const a = (i / 5) * PI * 2;
        k.ball(0.05, { x: Math.sin(a) * 0.055, y: 0.215, z: Math.cos(a) * 0.055, sy: 0.5, c, seg: 7 });
      });
      k.ball(0.036, { y: 0.235, c: C.yellow, seg: 7 });
    },
    fence(k, n = 4) {
      times(n, i =>
        k.cut(
          S.poly(
            [
              [-0.055, 0],
              [0.055, 0],
              [0.055, 0.28],
              [0, 0.36],
              [-0.055, 0.28]
            ],
            0.01
          ),
          0.045,
          { x: (i - (n - 1) / 2) * 0.19, c: C.white, bevel: 0.01 }
        )
      );
      [0.09, 0.22].forEach(y => k.box(n * 0.19, 0.045, 0.03, { y, z: -0.03, r: 0.01, c: C.white }));
    },
    boat(k, c = C.red) {
      k.at({}, q => {
        q.cut(
          (() => {
            const s = new T.Shape();
            s.moveTo(-0.62, 0.3);
            s.lineTo(0.66, 0.3);
            s.quadraticCurveTo(0.5, 0, 0.3, 0);
            s.lineTo(-0.4, 0);
            s.quadraticCurveTo(-0.58, 0.06, -0.62, 0.3);
            return s;
          })(),
          0.5,
          { c, bevel: 0.05 }
        );
        q.box(1.16, 0.05, 0.42, { y: 0.28, x: 0.02, r: 0.02 });
        q.peg(0.03, 1.15, { y: 0.3, seg: 8 });
        q.cut(
          S.poly(
            [
              [0.05, 0],
              [0.6, 0.06],
              [0.05, 0.92]
            ],
            0.04
          ),
          0.04,
          { y: 0.42, c: C.white, bevel: 0.01 }
        );
        q.cut(
          S.poly(
            [
              [-0.05, 0.08],
              [-0.42, 0.1],
              [-0.05, 0.7]
            ],
            0.04
          ),
          0.04,
          { y: 0.42, c: C.yellow, bevel: 0.01 }
        );
      });
    },
    whale(k) {
      k.ball(0.5, { y: 0.28, sx: 1.25, sy: 0.72, sz: 0.85, c: C.sky, seg: 24 });
      k.ball(0.46, { x: 0.04, y: 0.2, sx: 1.2, sy: 0.6, sz: 0.84, c: C.white, seg: 22 });
      k.tube(
        [
          [-0.5, 0.3, 0],
          [-0.78, 0.42, 0],
          [-0.88, 0.62, 0]
        ],
        0.13,
        { c: C.sky, w: t => 1.1 - t * 0.6 }
      );
      [-1, 1].forEach(d => {
        k.ball(0.16, { x: -0.92, y: 0.68, z: d * 0.14, sx: 0.8, sy: 0.3, sz: 1.2, ry: d * 0.5, c: C.sky, seg: 12 });
        k.ball(0.05, { x: 0.4, y: 0.36, z: d * 0.325, c: C.black, surf: GLOSS, seg: 10 });
      });
      [-0.6, 0, 0.6].forEach(a =>
        k.tube(
          [
            [0.1, 0.6, 0],
            [0.1 + Math.sin(a) * 0.2, 0.92, 0],
            [0.1 + Math.sin(a) * 0.55, 0.98 - Math.abs(a) * 0.22, 0]
          ],
          0.045,
          { c: C.white, seg: 8, rad: 6 }
        )
      );
    },
    crayon(k, c) {
      k.at({ rz: PI / 2 }, q => {
        q.turn(
          [
            [0, 0],
            [0.3, 0, 0.04],
            [0.3, 2.5, 0.03],
            [0.22, 2.52, 0.02],
            [0.09, 3.0, 0.04],
            [0, 3.02]
          ],
          { c, seg: 14 }
        );
        [0.35, 2.1].forEach(y => q.ring(0.302, 0.03, { y, rx: PI / 2, c: C.black, seg: 18, rad: 5 }));
      });
    },
    block(k, ch, c) {
      k.box(1.15, 1.15, 1.15, { r: 0.07, seg: 2 });
      k.box(0.98, 0.98, 1.18, { y: 0.085, r: 0.05, c: C.white });
      k.box(1.18, 0.98, 0.98, { y: 0.085, r: 0.05, c });
      k.box(0.98, 1.18, 0.98, { y: -0.015, r: 0.05, c: C.white });
      k.word(ch, 1.05, 0.06, { y: 0.22, z: 0.6, c, side: c, bevel: 0.012 });
    },
    cloud(k) {
      k.cut(
        S.blobs([
          [-0.6, -0.02, 0.3],
          [-0.2, 0.14, 0.42],
          [0.3, 0.1, 0.38],
          [0.66, -0.04, 0.28],
          [0.05, -0.08, 0.34],
          [-0.36, -0.08, 0.3],
          [0.42, -0.1, 0.28]
        ]),
        0.22,
        { c: C.white, bevel: 0.035 }
      );
    },
    coin: coinShape,
    mangoFruit: mango,
    heart(k, c = C.red) {
      k.cut(S.heart(0.8), 0.24, { c, side: c, surf: [0, 0.22, 0], bevel: 0.09, curve: 14 });
    },
    star(k, c = C.gold) {
      k.cut(S.star(0.46, 0.24, 5, 0.09), 0.2, { c, side: c, surf: GOLD, bevel: 0.06 });
    },
    die(k, c) {
      k.box(1, 1, 1, { mid: 1, r: 0.17, seg: 3, c, surf: [0, 0.28, 0] });
      const pip = (x, y, z, rx, ry) =>
          k.turn(
            [
              [0, 0.0],
              [0.098, 0],
              [0.075, 0.012],
              [0, 0.014]
            ],
            { x, y, z, rx, rz: ry, c: C.white, seg: 14 }
          ),
        q = 0.26,
        D = [
          [],
          [[0, 0]],
          [
            [-q, -q],
            [q, q]
          ],
          [
            [-q, -q],
            [0, 0],
            [q, q]
          ],
          [
            [-q, -q],
            [q, q],
            [-q, q],
            [q, -q]
          ],
          [
            [-q, -q],
            [q, q],
            [-q, q],
            [q, -q],
            [0, 0]
          ],
          [
            [-q, -q],
            [-q, 0],
            [-q, q],
            [q, -q],
            [q, 0],
            [q, q]
          ]
        ];
      D[1].forEach(([a, b]) => pip(a, 0.498, b, 0, 0));
      D[6].forEach(([a, b]) => pip(a, -0.498, b, PI, 0));
      D[2].forEach(([a, b]) => pip(a, b, 0.498, PI / 2, 0));
      D[5].forEach(([a, b]) => pip(a, b, -0.498, -PI / 2, 0));
      D[3].forEach(([a, b]) => pip(0.498, a, b, 0, -PI / 2));
      D[4].forEach(([a, b]) => pip(-0.498, a, b, 0, PI / 2));
    }
  };

  /* ---------- parts that move: each returns an object with userData.tick(time) ---------- */
  const live = {
    wheel() {
      const g = new T.Group(),
        w = Toys.kit(
          k => {
            [-0.17, 0.17].forEach(z => {
              k.ring(0.98, 0.042, { z, c: C.red, seg: 40 });
              k.ring(0.5, 0.025, { z, c: C.yellow, seg: 30 });
              times(8, i => {
                const a = (i * PI) / 4;
                k.tube(
                  [
                    [0, 0, z],
                    [Math.cos(a) * 0.98, Math.sin(a) * 0.98, z]
                  ],
                  0.024,
                  { c: C.white, seg: 2, rad: 6 }
                );
              });
            });
            times(8, i => {
              const a = (i * PI) / 4;
              k.tube(
                [
                  [Math.cos(a) * 0.98, Math.sin(a) * 0.98, -0.17],
                  [Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.17]
                ],
                0.025,
                { c: C.yellow, seg: 2, rad: 6 }
              );
            });
            k.peg(0.12, 0.44, { rx: PI / 2, z: -0.22, c: C.yellow });
          },
          { ao: 0 }
        );
      g.add(w);
      const cabs = times(8, i => {
        const m = Toys.kit(
          k => {
            const c = [C.sky, C.yellow, C.leaf, C.pink][i % 4];
            k.turn(
              [
                [0, -0.36],
                [0.13, -0.36, 0.04],
                [0.17, -0.2, 0.02],
                [0.14, -0.2],
                [0.12, -0.3],
                [0, -0.3]
              ],
              { c, seg: 14 }
            );
            [-0.13, 0.13].forEach(x => k.peg(0.012, 0.22, { x, y: -0.22, seg: 5, e: 0.004 }));
            k.turn(
              [
                [0, 0.07],
                [0.19, -0.02, 0.02],
                [0.17, -0.04],
                [0, -0.02]
              ],
              { c, seg: 14 }
            );
          },
          { ao: 0 }
        );
        g.add(m);
        return m;
      });
      g.position.y = 1.36;
      g.userData.tick = t => {
        const a = t * 0.22;
        w.rotation.z = a;
        cabs.forEach((m, i) => {
          const b = a + (i * PI) / 4;
          m.position.set(Math.cos(b) * 0.98, Math.sin(b) * 0.98 - 0.02, 0);
          m.rotation.z = Math.sin(t * 1.3 + i) * 0.08;
        });
      };
      return g;
    },
    carwash() {
      const mat = new T.MeshStandardMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.42,
          roughness: 0.04,
          metalness: 0.1,
          envMapIntensity: 1.6,
          depthWrite: false
        }),
        g = new T.Group(),
        ge = Toys.ball(1, 14);
      const b = [
        [-0.5, 0.28, 0.52, 0.13],
        [-0.66, 0.5, 0.4, 0.09],
        [0.58, 0.25, 0.5, 0.11],
        [0.42, 0.8, 0.34, 0.1],
        [-0.2, 0.9, 0.2, 0.12],
        [0.7, 0.46, 0.36, 0.07],
        [0.1, 1.02, 0.2, 0.07],
        [-0.36, 0.2, 0.64, 0.08]
      ].map(([x, y, z, r]) => {
        const m = new T.Mesh(ge, mat);
        m.position.set(x, y, z);
        m.scale.setScalar(r);
        m.userData.y = y;
        g.add(m);
        return m;
      });
      g.userData.tick = t =>
        b.forEach((m, i) => {
          m.position.y = m.userData.y + Math.sin(t * 1.1 + i * 1.7) * 0.07;
        });
      return g;
    },
    balloon() {
      const m = Toys.kit(
        k => {
          [
            [0, 1.5, 0, C.red],
            [-0.34, 1.36, 0.1, C.yellow],
            [0.34, 1.4, 0.06, C.sky],
            [-0.2, 1.24, 0.32, C.leaf],
            [0.2, 1.2, 0.34, C.pink],
            [-0.12, 1.72, -0.14, C.lilac],
            [0.24, 1.72, -0.1, C.orange],
            [-0.42, 1.62, -0.12, C.sky],
            [0.46, 1.1, -0.08, C.yellow]
          ].forEach(([x, y, z, c]) => {
            k.at({ x, y, z, rz: -x * 0.45, rx: z * 0.4 }, q => {
              q.ball(0.23, { sy: 1.16, c, surf: [0, 0.16, 0], seg: 18 });
              q.turn(
                [
                  [0.035, -0.3],
                  [0.012, -0.26]
                ],
                { c, seg: 8 }
              );
            });
            k.tube(
              [
                [x * 0.97, y - 0.28, z * 0.97],
                [x * 0.5, 0.62 + (y - 0.9) * 0.4, z * 0.5],
                [0, 0, 0]
              ],
              0.006,
              { c: C.white, seg: 5, rad: 4 }
            );
          });
        },
        { ao: 0 }
      );
      m.position.y = 0.78;
      m.userData.tick = t => {
        m.rotation.z = Math.sin(t * 0.9) * 0.06;
        m.rotation.x = Math.sin(t * 0.7 + 1) * 0.04;
      };
      return m;
    }
  };
  return { ...P, live, arch, wheel_: wheel, awning, flagPole: flag, door, pane, times };
})();
