// things.js: little models for the picture questions, the surprise cards and the buttons, made from the same toy parts as places.js.
// Things[id](kit, colour) adds a model that stands on y = 0, is about 1 unit big and faces +z (colour is optional).
// Things.pic(id) finds the function behind any picture name:
//   'apple', 'b.red', 's.star', 'home3', 'trophy' ... the models in this file, then the stops of the town ('gate', 'lemonade', 'toys' ...)
//   'at.mango'   the building of a stop, needed where a thing has the same name (mango, balloon, cake, burger, icecream, rocket)
//   'g.balloon'  the picture of a surprise card (Engine.GIFTS ids), needed where a thing has the same name (balloon)
//   Functions marked .group = true take no kit and return an Object3D: the six players and the owl. All others are ordinary kit functions.
// Things.make(id, colour) returns a ready Object3D in every case. Unknown names give the star.
// Things.VIEW[id] = { az, el } is the best side for a photo; World.pic reads it.
const Things = (() => {
  const { C, S, GLOSS, CLOTH, WOOD, PI } = Toys,
    T = THREE,
    P = Places,
    { times, arch } = P;
  const SATIN = [0, 0.24, 0],
    GOLD = [0, 0.26, 0.16],
    INK = 0x201418,
    BLUSH = 0xf98d86,
    GLASS = 0x8fd6f2,
    G1 = 0xffc233,
    G2 = 0xffdb74,
    STEM = 0x4fae52;

  /* ---------- helpers ---------- */
  const blend = (a, b, t) => new T.Color(a).lerp(new T.Color(b), Math.round(Math.max(0, Math.min(1, t)) * 12) / 12).getHex();
  const sin = Math.sin,
    cos = Math.cos;
  // a place on an egg round x y z with half sizes [a, b, c]: az turns right, el tilts up; the part put there faces outwards
  const on = (x, y, z, [a, b, c], az, el, lift = 0) => ({
    x: x + sin(az) * cos(el) * (a + lift),
    y: y + sin(el) * (b + lift),
    z: z + cos(az) * cos(el) * (c + lift),
    ry: az,
    rx: -el
  });
  const eye = (k, o, r = 0.07) =>
    k.at(o, q => {
      q.ball(r, { sy: 1.22, sz: 0.62, c: INK, surf: GLOSS, seg: 11 });
      q.ball(r * 0.34, { x: r * 0.3, y: r * 0.5, z: r * 0.5, sz: 0.5, c: 0xffffff, surf: [0, 0.4, 0], seg: 6 });
      q.ball(r * 0.17, { x: -r * 0.32, y: -r * 0.42, z: r * 0.5, sz: 0.5, c: 0xffffff, surf: [0, 0.4, 0], seg: 4 });
    });
  const cheek = (k, o, r = 0.06) => k.ball(r, { ...o, sy: 0.76, sz: 0.3, c: BLUSH, seg: 8 });
  const smile = (k, o, r = 0.06, t = 0.013, arc = 2.1) => k.ring(r, t, { ...o, arc, rz: -PI / 2 - arc / 2, c: C.dark, seg: 8, rad: 5 });
  const tiny = (k, w, h, d, o) => k.add(new T.BoxGeometry(w, h, d), { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) }); // plain little block for small details
  const soft = (list, n = 9) =>
    new T.CatmullRomCurve3(
      list.map(([x, y]) => new T.Vector3(x, y, 0)),
      false,
      'centripetal'
    )
      .getPoints(n)
      .map(p => [Math.max(0, p.x), p.y]); // smooth outline for turned shapes
  const turn = (k, list, o, n) => k.turn(soft(list, n), o);
  const disc = (k, r, h, o) =>
    k.turn(
      [
        [0, 0],
        [r, 0],
        [r, h],
        [0, h]
      ],
      { seg: 14, ...o }
    ); // flat disc, cheap
  const plate = (k, r, h, o) => {
    const e = Math.min(r * 0.06, h * 0.3);
    return k.turn(
      [
        [0, 0],
        [r - e * 2, 0],
        [r, e],
        [r, h - e],
        [r - e, h],
        [r - e * 2.4, h],
        [0, h]
      ],
      { seg: 24, ...o }
    );
  }; // disc with a soft rim and flat faces
  const rod = (k, p, r, o = {}) => {
    k.tube(p, r, o);
    const n = p.length,
      w = o.w ? o.w(1) : 1,
      a = p[n - 2],
      b = p[n - 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1,
      q = (r * w * 0.52) / l;
    k.ball(r * w * 0.5, {
      ...o,
      x: (o.x || 0) + b[0] + (b[0] - a[0]) * q,
      y: (o.y || 0) + b[1] + (b[1] - a[1]) * q,
      z: (o.z || 0) + b[2] + (b[2] - a[2]) * q,
      w: 0,
      seg: r > 0.06 ? 6 : 4
    });
  }; // round rod with a closed tip
  // an egg along z (nose at +z), L half its length, R its radius, painted in rings: [from, to, colour] with 0 the tail and 1 the nose
  const bands = (k, L, R, list, o = {}) =>
    list.forEach(([a, b, c]) => {
      const n = Math.max(2, Math.round((b - a) * 13));
      k.turn(
        times(n + 1, i => {
          const t = (a + ((b - a) * i) / n) * PI;
          return [(!a && !i) || (b === 1 && i === n) ? 0 : sin(t) * R, -cos(t) * L];
        }),
        { c, seg: 22, rx: PI / 2, ...o }
      );
    });
  const cap = (R, ang, seg = 20) => new T.SphereGeometry(R, seg, 5, 0, PI * 2, 0, ang); // round painted patch on a ball; its middle points to +y
  const round = (r, n = 36) => S.poly(times(n, i => [cos((i / n) * PI * 2) * r, sin((i / n) * PI * 2) * r]));
  const crescent = (R, r, d, n = 18, e = 0.06) => {
    const x = (R * R - r * r + d * d) / (2 * d),
      y = Math.sqrt(R * R - x * x),
      a = Math.atan2(y, x) + e,
      b = Math.atan2(y, x - d) + e;
    return S.poly([
      ...times(n + 1, i => {
        const q = a + ((PI * 2 - a * 2) * i) / n;
        return [cos(q) * R, sin(q) * R];
      }),
      ...times(n - 1, i => {
        const q = PI * 2 - b - ((PI * 2 - b * 2) * i) / (n - 2);
        return [d + cos(q) * r, sin(q) * r];
      })
    ]);
  }; // moon with blunt tips
  const half = r => {
    const s = new T.Shape();
    s.absarc(0, 0, r, PI, PI * 2);
    s.closePath();
    return s;
  };
  const wavy = (w, n, h, base) => {
    const s = new T.Shape(),
      d = w / n;
    s.moveTo(-w / 2, base);
    for (let i = 0; i < n; i++) s.quadraticCurveTo(-w / 2 + d * (i + 0.5), base + h * 2, -w / 2 + d * (i + 1), base);
    s.lineTo(w / 2, 0);
    s.lineTo(-w / 2, 0);
    s.closePath();
    return s;
  };
  function puff(shape, depth, curve = 5, rings = 9) {
    // plump cushion from an outline around the origin
    let p = shape.getPoints(curve);
    if (p[0].distanceTo(p[p.length - 1]) < 1e-4) p.pop();
    p = p.filter((a, i) => a.distanceTo(p[(i + 1) % p.length]) > 1e-4);
    if (T.ShapeUtils.area(p) < 0) p.reverse();
    const n = p.length,
      V = [],
      I = [];
    for (let i = 0; i <= rings; i++) {
      const f = (i / rings) * PI,
        s = Math.max(0.001, sin(f)) ** 0.82,
        z = (cos(f) * depth) / 2;
      p.forEach(q => V.push(q.x * s, q.y * s, z));
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n);
        I.push(a, a + n, b, b, a + n, b + n);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  const sign = (k, text, size, depth, o = {}) => {
    const g = [...text].map(Toys.glyph),
      W = g.reduce((a, q) => a + q.w, 0);
    let x = -W / 2;
    k.at(o, q =>
      g.forEach(e => {
        e.shapes.forEach(s => q.add(Toys.cut(s, depth / size, 0, 2), { x: x * size, s: size, c: o.c, side: o.side ?? o.c, surf: o.surf }));
        x += e.w;
      })
    );
  }; // light cut-out letters

  /* ---------- parts used by more than one picture ---------- */
  const leaf = (k, o, r = 0.15, c = C.leaf) => k.ball(r, { sx: 1.25, sy: 0.28, sz: 0.62, c, seg: 10, ...o });
  const starlet = (k, r, o) => k.add(puff(S.star(r, r * 0.54, 5, r * 0.22), r * 0.7, 2, 5), { c: G1, surf: GOLD, ...o });
  const money = (k, o) =>
    k.at(o, q => {
      plate(q, 0.4, 0.1, { rx: PI / 2, z: -0.05, c: G1, surf: GOLD, seg: 28 });
      q.ring(0.33, 0.026, { z: 0.05, c: G2, surf: GOLD, seg: 28, rad: 5 });
      sign(q, '$', 0.6, 0.04, { y: -0.213, z: 0.06, c: 0xfff2bd, side: 0xe89a1c, surf: GOLD });
    }); // centred coin, .8 across
  const smallCoin = (k, o, r = 0.15, seg = 14) =>
    k.at(o, q => {
      disc(q, r, r * 0.3, { rx: PI / 2, z: -r * 0.15, c: G1, surf: GOLD, seg });
      disc(q, r * 0.7, r * 0.34, { rx: PI / 2, z: -r * 0.17, c: G2, surf: GOLD, seg: seg - 3 });
    });
  const drop = (k, o, r = 0.05) =>
    k.turn(
      [
        [0, 0],
        [r * 0.8, r * 0.4],
        [r, r],
        [r * 0.7, r * 1.8],
        [r * 0.2, r * 2.8],
        [0, r * 3.1]
      ],
      { c: 0x4aa6e8, surf: GLOSS, seg: 9, ...o }
    );
  const bow = (k, o, c = C.yellow) =>
    k.at(o, q => {
      [-1, 1].forEach(d => q.ball(0.09, { x: d * 0.085, rz: d * 0.35, sx: 1.05, sy: 0.7, sz: 0.5, c, seg: 10 }));
      q.ball(0.042, { z: 0.02, c, seg: 7 });
    });
  const cherry = (k, o, r = 0.07) =>
    k.at(o, q => {
      q.ball(r, { c: C.red, surf: GLOSS, seg: 12 });
      q.tube(
        [
          [0, r * 0.8, 0],
          [r * 0.3, r * 2, 0],
          [r * 1.3, r * 2.7, 0]
        ],
        r * 0.15,
        { c: C.green, seg: 5, rad: 5 }
      );
    });
  const bloom = (k, o, c, seg = 7) =>
    k.at(o, q => {
      times(5, i => {
        const a = (i / 5) * PI * 2;
        q.ball(0.165, { x: sin(a) * 0.18, y: cos(a) * 0.18, sz: 0.42, c, seg });
      });
      q.ball(0.13, { z: 0.05, sz: 0.6, c: c === C.lemon ? C.orange : C.yellow, seg: seg + 1 });
    });
  const cone = (k, o) =>
    k.at(o, q => {
      q.turn(
        [
          [0, 0],
          [0.035, 0],
          [0.05, 0.02],
          [0.21, 0.53],
          [0.205, 0.56],
          [0.19, 0.565],
          [0, 0.565]
        ],
        { c: 0xe0a455, seg: 16 }
      );
      [-1, 1].forEach(d =>
        times(5, i => {
          const a = (i * PI * 2) / 5;
          q.tube(
            times(4, j => {
              const t = 0.1 + j * 0.3,
                r = 0.045 + t * 0.158,
                A = a + d * t * 1.5;
              return [sin(A) * r, t * 0.54, cos(A) * r];
            }),
            0.009,
            { c: 0xc27f35, seg: 3, rad: 4 }
          );
        })
      );
    });
  const cakeBody = k => {
    k.turn(
      [
        [0, 0],
        [0.48, 0],
        [0.56, 0.03],
        [0.55, 0.05],
        [0.5, 0.046],
        [0, 0.046]
      ],
      { c: C.sky, seg: 26 }
    );
    k.turn(
      [
        [0.44, 0.04],
        [0.44, 0.45]
      ],
      { c: 0xf0bf7c, seg: 26 }
    );
    k.ring(0.435, 0.032, { y: 0.235, rx: PI / 2, c: C.white, seg: 26, rad: 6 });
    k.turn(
      [
        [0.4, 0.41],
        [0.465, 0.42],
        [0.475, 0.5],
        [0.455, 0.545],
        [0.41, 0.562],
        [0.37, 0.565],
        [0, 0.57]
      ],
      { c: C.pink, seg: 26 }
    );
    times(11, i => {
      const a = (i / 11) * PI * 2,
        h = [0.1, 0.05, 0.13, 0.07][i % 4];
      k.ball(0.066, { x: sin(a) * 0.427, y: 0.44 - h * 0.5, z: cos(a) * 0.427, sy: 1 + h * 7, sz: 0.9, c: C.pink, seg: 8 });
    });
    times(12, i => {
      const a = i * 2.4 + 0.5,
        r = 0.16 + (i % 3) * 0.1;
      tiny(k, 0.055, 0.02, 0.022, {
        x: sin(a) * r,
        y: 0.56,
        z: cos(a) * r,
        ry: i * 1.3,
        c: [C.red, C.sky, C.yellow, C.green, C.white][i % 5]
      });
    });
  };
  const sandwich = (k, o) =>
    k.at(o, q => {
      const t = [
          [-0.24, 0],
          [0.24, 0],
          [0, 0.34]
        ],
        b = [
          [-0.27, -0.02],
          [0.27, -0.02],
          [0, 0.37]
        ],
        f = (p, d, z, c, side) => q.cut(S.poly(p, 0.04), d, { z, c, side, bevel: 0.012, curve: 3 });
      f(t, 0.085, -0.1, 0xfbe3b8, 0xd3934f);
      f(t, 0.085, 0.1, 0xfbe3b8, 0xd3934f);
      f(b, 0.035, -0.036, C.lime, 0x7cc24a);
      f(t, 0.035, 0, C.red, C.red);
      f(b, 0.035, 0.036, C.lemon, C.yellow);
    });
  const juice = (k, o) =>
    k.at(o, q => {
      q.turn(
        [
          [0, 0],
          [0.1, 0],
          [0.122, 0.02],
          [0.16, 0.36],
          [0.15, 0.37],
          [0, 0.37]
        ],
        { c: 0xffa62b, surf: GLOSS, seg: 16 }
      );
      q.turn(
        [
          [0.158, 0.34],
          [0.168, 0.44],
          [0.158, 0.448],
          [0.146, 0.44],
          [0.14, 0.36]
        ],
        { c: 0xdff3fb, surf: GLOSS, seg: 16 }
      );
      rod(
        q,
        [
          [-0.03, 0.3, 0],
          [0.05, 0.62, 0],
          [0.16, 0.68, 0]
        ],
        0.021,
        { c: C.red, seg: 7, rad: 6 }
      );
    });
  const rocketShip = (k, o = {}) =>
    k.at(o, q => {
      const w = C.white,
        r = C.red;
      q.at({ y: 0.42 }, p =>
        bands(
          p,
          0.82,
          0.27,
          [
            [0.32, 0.44, r],
            [0.44, 0.74, w],
            [0.74, 1, r]
          ],
          { rx: 0 }
        )
      );
      q.turn(
        [
          [0, -0.05],
          [0.15, -0.05],
          [0.2, -0.02],
          [0.21, 0.05],
          [0, 0.05]
        ],
        { c: C.dark, seg: 14 }
      );
      q.ring(0.247, 0.02, { y: 0.3, rx: PI / 2, c: C.yellow, seg: 20, rad: 5 });
      [0, 1, 2].forEach(i =>
        q.at({ ry: (i * PI * 2) / 3 + PI / 3 }, p =>
          p.cut(
            S.poly(
              [
                [0.17, 0.36],
                [0.3, 0.3],
                [0.44, -0.02],
                [0.42, -0.14],
                [0.3, -0.02],
                [0.17, 0.05]
              ],
              0.04
            ),
            0.08,
            { c: r, side: 0xc5371f, bevel: 0.02, curve: 3 }
          )
        )
      );
      q.at({ y: 0.62, z: 0.255, rx: -0.13 }, p => {
        p.cut(round(0.105, 14), 0.06, { c: GLASS, side: w, surf: GLOSS, bevel: 0.012 });
        p.ring(0.108, 0.03, { z: 0.02, c: G1, surf: GOLD, seg: 18, rad: 6 });
      });
    });
  const flame = (k, o) =>
    k.at(o, q => {
      q.turn(
        [
          [0, -0.32],
          [0.05, -0.21],
          [0.12, -0.08],
          [0.14, 0],
          [0, 0.02]
        ],
        { c: C.orange, surf: SATIN, seg: 12 }
      );
      q.turn(
        [
          [0, -0.2],
          [0.04, -0.11],
          [0.08, -0.02],
          [0, 0.02]
        ],
        { z: 0.075, c: C.lemon, surf: SATIN, seg: 9 }
      );
    });
  const strap = (k, x) => {
    const g = new T.Shape();
    g.absarc(0, 0, 0.318, 0, PI, false);
    g.lineTo(-0.29, 0);
    g.absarc(0, 0, 0.29, PI, 0, true);
    g.closePath();
    k.cut(g, 0.1, { x, ry: PI / 2, c: G1, side: G1, surf: GOLD, bevel: 0.01, curve: 7 });
  };
  const chestBody = k => {
    k.box(0.96, 0.42, 0.6, { c: 0xb9743a, r: 0.035 });
    [0.13, 0.27].forEach(y =>
      k.cut(S.rect(0.968, 0.608, 0.036), 0.014, { rx: -PI / 2, y, c: 0x8a4f26, side: 0x8a4f26, bevel: 0, curve: 2 })
    );
    [-0.36, 0.36].forEach(x => k.box(0.1, 0.43, 0.625, { x, r: 0.02, c: G1, surf: GOLD }));
  };
  const lid = k => {
    const s = new T.Shape();
    s.absarc(0, 0, 0.3, 0, PI, false);
    s.closePath();
    k.cut(s, 0.96, { ry: PI / 2, c: 0xb9743a, side: 0xb9743a, bevel: 0.02, curve: 9 });
    [-0.36, 0.36].forEach(x => strap(k, x));
  };
  const carBody = (k, c) => {
    k.box(1.0, 0.3, 0.56, { y: 0.14, r: 0.11, seg: 2, c });
    k.box(0.56, 0.3, 0.48, { x: -0.05, y: 0.38, r: 0.11, seg: 2, c });
    k.box(0.44, 0.17, 0.5, { x: -0.05, y: 0.43, r: 0.05, c: 0xbfe8f7, surf: GLOSS });
    k.box(0.58, 0.17, 0.38, { x: -0.05, y: 0.43, r: 0.05, c: 0xbfe8f7, surf: GLOSS });
    [-0.16, 0.16].forEach(z => k.ball(0.055, { x: 0.49, y: 0.32, z, sx: 0.5, c: 0xfff2b8, surf: GLOSS, seg: 9 }));
  };
  const tyre = (k, o, c = C.yellow, r = 0.17) =>
    k.at({ rx: PI / 2, ...o }, q => {
      q.turn(
        [
          [0, -0.06],
          [r * 0.7, -0.06],
          [r * 0.9, -0.05],
          [r, -0.02],
          [r, 0.02],
          [r * 0.9, 0.05],
          [r * 0.7, 0.06],
          [0, 0.06]
        ],
        { c: C.dark, seg: 16 }
      );
      disc(q, r * 0.62, 0.15, { y: -0.075, c: C.cream });
      disc(q, r * 0.26, 0.18, { y: -0.09, c, seg: 9 });
    });
  const wave = (k, w, n, h, base, o) => k.cut(wavy(w, n, h, base), 0.11, { bevel: 0.018, curve: 4, ...o });
  const puffs = (k, list, c = C.white) => list.forEach(([x, y, z, r]) => k.ball(r, { x, y, z, c, seg: 10 }));
  const cloudBalls = (k, o, c, seg = 13) =>
    k.at(o, q =>
      [
        [0, 0.27, 0, 0.27],
        [-0.27, 0.19, 0.02, 0.19],
        [0.28, 0.2, 0.02, 0.2],
        [-0.12, 0.16, 0.13, 0.16],
        [0.13, 0.15, 0.14, 0.15],
        [-0.43, 0.12, 0, 0.12],
        [0.45, 0.13, 0, 0.13]
      ].forEach(([x, y, z, r]) => q.ball(r, { x, y, z, sz: 0.9, c, seg: r > 0.2 ? seg + 3 : seg }))
    );

  const M = {
    /* ---------- animals ---------- */
    fish(k) {
      const a = 0xf5832a,
        w = 0xfffaf0,
        e = 0xe0661c,
        E = [0.28, 0.4, 0.48],
        f = (p, o) => k.cut(S.poly(p, 0.07), 0.11, { ry: -PI / 2, c: a, side: e, bevel: 0.025, curve: 4, ...o });
      k.at({ y: 0.46, ry: PI / 2 - 0.5 }, q => {
        q.at({ sx: 0.7 }, p =>
          bands(p, 0.48, 0.4, [
            [0, 0.3, a],
            [0.3, 0.385, w],
            [0.385, 0.6, a],
            [0.6, 0.685, w],
            [0.685, 1, a]
          ])
        );
        f(
          [
            [0.05, -0.08],
            [0.05, 0.08],
            [-0.28, 0.34],
            [-0.2, 0],
            [-0.28, -0.34]
          ],
          { z: -0.42 }
        );
        f(
          [
            [-0.22, -0.05],
            [0.18, -0.05],
            [0.03, 0.2],
            [-0.24, 0.2]
          ],
          { y: 0.36, z: -0.02 }
        );
        f(
          [
            [-0.12, 0.05],
            [0.1, 0.05],
            [-0.08, -0.13]
          ],
          { y: -0.36, z: -0.02 }
        );
        [-1, 1].forEach(d => {
          q.ball(0.13, { x: d * 0.29, y: -0.09, z: -0.03, ry: d * 0.5, sx: 0.3, sy: 0.72, sz: 1.15, c: e, seg: 11 });
          eye(q, on(0, 0, 0, E, d * 0.72, 0.2, -0.005), 0.08);
          cheek(q, on(0, 0, 0, E, d * 0.78, -0.2, -0.004), 0.06);
        });
        smile(q, on(0, 0, 0, E, 0, -0.24, 0.004), 0.07, 0.015);
      });
    },
    duck(k) {
      const a = 0xffcb2e,
        b = 0xf4ae1c,
        o = 0xf2801d,
        H = [0.3, 0.29, 0.3];
      k.at({ ry: 0.62 }, q => {
        [-1, 1].forEach(d => q.ball(0.13, { x: d * 0.15, y: 0.05, z: 0.2, sy: 0.36, sz: 1.35, c: o, seg: 10 }));
        turn(
          q,
          [
            [0, 0.03],
            [0.22, 0.05],
            [0.38, 0.19],
            [0.38, 0.36],
            [0.27, 0.54],
            [0.2, 0.66]
          ],
          { sz: 1.14, c: a, seg: 24 },
          9
        );
        rod(
          q,
          [
            [0, 0.3, -0.36],
            [0, 0.42, -0.5],
            [0, 0.56, -0.53]
          ],
          0.15,
          { c: a, seg: 6, rad: 9, w: t => 1.05 - t * 0.7 }
        );
        q.ball(0.3, { y: 0.8, z: 0.1, sy: 0.97, c: a, seg: 20 });
        rod(
          q,
          [
            [0, 1.05, 0.08],
            [0.02, 1.13, 0.02],
            [0, 1.16, -0.07]
          ],
          0.032,
          { c: a, seg: 5, rad: 6, w: t => 1.1 - t * 0.6 }
        );
        q.ball(0.135, { y: 0.74, z: 0.41, sx: 1.2, sy: 0.4, sz: 1.05, c: o, seg: 12 });
        q.ball(0.1, { y: 0.695, z: 0.385, sx: 1.1, sy: 0.4, c: 0xd9651a, seg: 10 });
        [-1, 1].forEach(d => {
          q.ball(0.2, { x: d * 0.365, y: 0.31, z: -0.05, sx: 0.4, sy: 0.78, sz: 1.2, rx: 0.2, c: b, seg: 13 });
          eye(q, on(0, 0.8, 0.1, H, d * 0.5, 0.22, -0.008), 0.066);
          cheek(q, on(0, 0.8, 0.1, H, d * 0.84, -0.14, -0.005), 0.06);
        });
      });
    },
    bee(k) {
      const y = 0xffc52a,
        b = 0x3a2a2e,
        E = [0.36, 0.36, 0.45];
      k.at({ y: 0.4, ry: 0.58 }, q => {
        bands(q, 0.45, 0.36, [
          [0, 0.22, b],
          [0.22, 0.36, y],
          [0.36, 0.5, b],
          [0.5, 1, y]
        ]);
        q.turn(
          [
            [0, 0],
            [0.055, 0],
            [0, 0.15]
          ],
          { rx: -PI / 2, z: -0.42, c: b, seg: 9 }
        );
        [-1, 1].forEach(d => {
          q.ball(0.28, {
            x: d * 0.25,
            y: 0.47,
            z: -0.12,
            rz: d * -0.6,
            rx: -0.2,
            sx: 0.64,
            sy: 1.12,
            sz: 0.2,
            c: 0xeef9ff,
            surf: GLOSS,
            seg: 14
          });
          q.tube(
            [
              [d * 0.1, 0.3, 0.24],
              [d * 0.13, 0.46, 0.3],
              [d * 0.22, 0.54, 0.4]
            ],
            0.019,
            { c: b, seg: 5, rad: 6 }
          );
          q.ball(0.05, { x: d * 0.22, y: 0.55, z: 0.41, c: b, seg: 9 });
          q.ball(0.07, { x: d * 0.16, y: -0.35, z: 0.12, sy: 0.7, c: b, seg: 9 });
          eye(q, on(0, 0, 0, E, d * 0.5, 0.16, -0.006), 0.072);
          cheek(q, on(0, 0, 0, E, d * 0.86, -0.16, -0.004), 0.06);
        });
        smile(q, on(0, 0, 0, E, 0, -0.17, 0.004), 0.062, 0.014);
      });
    },
    whale(k) {
      const b = 0x4da3e0,
        E = [0.37, 0.32, 0.5],
        top = 1.86; // blue above, cream below
      k.at({ y: 0.33, ry: PI / 2 - 0.55 }, q => {
        q.add(new T.SphereGeometry(1, 26, 11, 0, PI * 2, 0, top), { sx: E[0], sy: E[1], sz: E[2], c: b });
        q.add(new T.SphereGeometry(1, 26, 6, 0, PI * 2, top, PI - top), { sx: E[0], sy: E[1], sz: E[2], c: C.white });
        q.tube(
          [
            [0, 0.02, -0.36],
            [0, 0.1, -0.58],
            [0, 0.32, -0.7]
          ],
          0.17,
          { c: b, seg: 8, rad: 11, w: t => 1.15 - t * 0.7 }
        );
        [-1, 1].forEach(d => {
          q.ball(0.17, { x: d * 0.13, y: 0.4, z: -0.74, ry: d * 0.75, rx: -0.2, rz: d * 0.3, sx: 1.05, sy: 0.3, sz: 0.62, c: b, seg: 11 });
          q.ball(0.15, { x: d * 0.36, y: -0.13, z: 0.02, rz: d * -0.7, ry: d * 0.35, sx: 1.0, sy: 0.26, sz: 0.62, c: b, seg: 11 });
          eye(q, on(0, 0, 0, E, d * 0.66, 0.14, -0.006), 0.066);
          cheek(q, on(0, 0, 0, E, d * 0.72, -0.17, -0.002), 0.058);
        });
        smile(q, on(0, 0, 0, E, 0, -0.1, 0.006), 0.085, 0.015);
        [-0.75, 0, 0.75].forEach(a =>
          rod(
            q,
            [
              [0, 0.3, 0.02],
              [sin(a) * 0.1, 0.46, 0.02],
              [sin(a) * 0.3, 0.56 - Math.abs(a) * 0.09, 0.02],
              [sin(a) * 0.4, 0.46 + (a ? 0 : 0.16), 0.02]
            ],
            0.036,
            { c: 0xe2f3fd, seg: 6, rad: 5, w: t => 0.8 + t * 0.5 }
          )
        );
      });
    },
    turtle(k) {
      const g = 0x7cc35a,
        s = 0x3f9a48,
        l = 0x66bb5c,
        H = [0.22, 0.21, 0.23];
      k.at({ ry: 0.7 }, q => {
        [
          [-1, 0.26],
          [1, 0.26],
          [-1, -0.26],
          [1, -0.26]
        ].forEach(([d, z]) =>
          rod(
            q,
            [
              [d * 0.24, 0.18, z * 0.8],
              [d * 0.35, 0.12, z * 1.15],
              [d * 0.39, 0.1, z * 1.25]
            ],
            0.1,
            { c: g, seg: 3, rad: 7 }
          )
        );
        q.turn(
          [
            [0, 0.07],
            [0.4, 0.07],
            [0.45, 0.11],
            [0.45, 0.15],
            [0.4, 0.18],
            [0, 0.18]
          ],
          { sz: 1.12, c: C.sand, seg: 22 }
        );
        turn(
          q,
          [
            [0.43, 0.15],
            [0.42, 0.28],
            [0.32, 0.48],
            [0.16, 0.59],
            [0, 0.62]
          ],
          { sz: 1.12, c: s, seg: 22 },
          7
        );
        q.ball(0.17, { y: 0.575, sy: 0.4, c: l, seg: 10 });
        times(6, i => {
          const a = (i * PI) / 3 + 0.52;
          q.ball(0.13, { x: sin(a) * 0.372, y: 0.38, z: cos(a) * 0.415, ry: a, rx: -0.42, sx: 1.05, sz: 0.28, c: l, seg: 9 });
        });
        q.ball(0.06, { y: 0.13, z: -0.5, sz: 1.5, sy: 0.7, c: g, seg: 7 });
        q.tube(
          [
            [0, 0.2, 0.4],
            [0, 0.32, 0.52],
            [0, 0.42, 0.58]
          ],
          0.13,
          { c: g, seg: 3, rad: 8 }
        );
        q.ball(0.23, { y: 0.5, z: 0.64, sy: 0.94, c: g, seg: 17 });
        [-1, 1].forEach(d => {
          eye(q, on(0, 0.5, 0.64, H, d * 0.55, 0.18, -0.004), 0.058);
          cheek(q, on(0, 0.5, 0.64, H, d * 0.85, -0.2, -0.004), 0.048);
        });
        smile(q, on(0, 0.5, 0.64, H, 0, -0.26, 0.008), 0.062, 0.013);
      });
    },
    hare(k) {
      const a = 0xc58a52,
        l = 0xfbe6c6,
        H = [0.21, 0.2, 0.22]; // running, ears blown back
      k.at({ y: 0.04, ry: PI / 2 - 0.42 }, q => {
        q.ball(0.27, { y: 0.42, z: -0.12, rx: -0.22, sx: 0.86, sy: 0.92, sz: 1.5, c: a, seg: 17 });
        q.ball(0.2, { y: 0.34, z: 0.06, sx: 0.8, sy: 0.7, sz: 1.3, c: l, seg: 10 });
        q.ball(0.11, { y: 0.5, z: -0.52, c: l, seg: 9 });
        [-1, 1].forEach(d => {
          rod(
            q,
            [
              [d * 0.11, 0.36, 0.14],
              [d * 0.12, 0.22, 0.36],
              [d * 0.12, 0.2, 0.54]
            ],
            0.068,
            { c: a, seg: 3, rad: 7 }
          );
          rod(
            q,
            [
              [d * 0.13, 0.36, -0.3],
              [d * 0.15, 0.16, -0.44],
              [d * 0.14, 0.05, -0.66]
            ],
            0.088,
            { c: a, seg: 4, rad: 7 }
          );
          rod(
            q,
            [
              [d * 0.09, 0.84, 0.2],
              [d * 0.13, 1.0, -0.04],
              [d * 0.16, 1.02, -0.32]
            ],
            0.078,
            { c: a, seg: 6, rad: 7, w: t => 0.72 + sin(t * PI) * 0.45 }
          );
          q.tube(
            [
              [d * 0.105, 0.9, 0.2],
              [d * 0.15, 1.045, -0.02],
              [d * 0.175, 1.06, -0.24]
            ],
            0.04,
            { c: 0xf0a0a8, seg: 4, rad: 5, w: t => 0.7 + sin(t * PI) * 0.4 }
          );
        });
        q.ball(0.225, { y: 0.7, z: 0.28, sy: 0.95, c: a, seg: 17 });
        [-1, 1].forEach(d => {
          eye(q, on(0, 0.7, 0.28, H, d * 0.62, 0.14, 0.002), 0.056);
          cheek(q, on(0, 0.7, 0.28, H, d * 0.9, -0.2, 0.002), 0.046);
          q.ball(0.065, { x: d * 0.04, y: 0.63, z: 0.47, c: l, seg: 8 });
        });
        q.ball(0.032, { y: 0.69, z: 0.5, sx: 1.2, c: 0xe45f84, seg: 6 });
      });
    },
    /* ---------- food ---------- */
    apple(k) {
      turn(
        k,
        [
          [0, 0.09],
          [0.1, 0.02],
          [0.27, 0.03],
          [0.42, 0.2],
          [0.48, 0.45],
          [0.42, 0.7],
          [0.27, 0.83],
          [0.13, 0.82],
          [0, 0.73]
        ],
        { c: 0xdf3a2b, surf: SATIN, seg: 28 },
        18
      );
      rod(
        k,
        [
          [0, 0.74, 0],
          [0.02, 0.9, 0],
          [0.09, 1.0, 0]
        ],
        0.032,
        { c: C.dark, seg: 5, rad: 6 }
      );
      leaf(k, { x: 0.23, y: 0.97, z: 0.02, rz: 0.4, rx: 0.35 }, 0.17);
    },
    banana(k) {
      const one = o =>
        k.at(o, q => {
          q.tube(
            [
              [-0.5, 0.46, 0],
              [-0.38, 0.16, 0],
              [-0.04, 0, 0],
              [0.3, 0.1, 0],
              [0.47, 0.4, 0]
            ],
            0.145,
            { c: 0xffd02f, seg: 16, rad: 9, w: t => 0.42 + 0.66 * sin(PI * (0.08 + t * 0.84)) }
          );
          q.ball(0.055, { x: -0.505, y: 0.5, c: 0x7a4a20, seg: 8 });
          q.tube(
            [
              [0.46, 0.38, 0],
              [0.5, 0.52, 0],
              [0.5, 0.62, 0]
            ],
            0.05,
            { c: 0xb79a35, seg: 4, rad: 7 }
          );
        });
      one({ x: -0.03, y: 0.17, z: -0.12, ry: -0.22, rz: 0.16, s: 0.96 });
      one({ y: 0.15, z: 0.07 });
      k.ball(0.065, { x: 0.5, y: 0.79, c: 0x7a4a20, sy: 0.8, seg: 8 });
    },
    melon(k) {
      k.at({ y: 0.63, rz: -0.1 }, q => {
        [
          [0.62, 0.22, 0x2f8a45, 0, 0.025],
          [0.555, 0.24, 0xeaf4c6, 0.008, 0.012],
          [0.5, 0.258, 0xee4b45, 0.016, 0.018]
        ].forEach(([r, d, c, y, bevel]) => q.cut(half(r), d, { y, c, side: c, bevel, curve: 13 }));
        [
          [-0.29, -0.12],
          [-0.1, -0.13],
          [0.1, -0.13],
          [0.29, -0.12],
          [-0.19, -0.27],
          [0, -0.29],
          [0.19, -0.27]
        ].forEach(([x, y]) => [-1, 1].forEach(d => q.ball(0.028, { x, y, z: d * 0.128, sy: 1.5, sz: 0.5, c: C.black, seg: 6 })));
      });
    },
    lemon(k) {
      k.at({ y: 0.36, rz: 0.14, x: -0.1, z: -0.08 }, q => {
        q.ball(0.36, { sx: 1.2, c: 0xffdb3d, surf: SATIN, seg: 22 });
        [-1, 1].forEach(d => q.ball(0.1, { x: d * 0.43, sx: 1.25, c: 0xffdb3d, surf: SATIN, seg: 9 }));
      });
      leaf(k, { x: -0.52, y: 0.6, z: -0.08, rz: -0.5 }, 0.15);
      k.at({ x: 0.24, y: 0.25, z: 0.32, rx: -0.22, ry: 0.12 }, q => {
        q.cut(round(0.25, 26), 0.1, { c: 0xffdb3d, side: 0xffdb3d, bevel: 0.02 });
        q.cut(round(0.215, 24), 0.108, { c: 0xfffbe8, side: 0xfffbe8, bevel: 0 });
        times(8, i =>
          q.at({ rz: (i * PI) / 4 }, p =>
            p.cut(
              S.poly(
                [
                  [-0.062, 0.185],
                  [0.062, 0.185],
                  [0, 0.03]
                ],
                0.025
              ),
              0.118,
              { c: 0xffe25a, side: 0xffe25a, bevel: 0, curve: 2 }
            )
          )
        );
      });
    },
    carrot(k) {
      k.at({ x: -0.3, y: 0.03, rz: -0.6, s: 1.02 }, q => {
        turn(
          q,
          [
            [0, 0],
            [0.05, 0.03],
            [0.14, 0.36],
            [0.21, 0.72],
            [0.19, 0.86],
            [0.1, 0.92],
            [0, 0.92]
          ],
          { c: 0xf5822a, seg: 20 },
          12
        );
        [
          [0.26, 0.2, 0.108],
          [0.44, 1.1, 0.158],
          [0.6, -0.2, 0.192],
          [0.72, 0.9, 0.212]
        ].forEach(([y, a, r]) => q.ring(r, 0.012, { y, rx: PI / 2, rz: a - 0.7, arc: 1.4, c: 0xd2611a, seg: 7, rad: 4 }));
        [
          [-0.5, 0.3],
          [-0.18, 0.4],
          [0.16, 0.4],
          [0.48, 0.3]
        ].forEach(([a, h], i) =>
          rod(
            q,
            [
              [sin(a) * 0.04, 0.86, 0],
              [sin(a) * 0.16, 0.88 + h * 0.5, (i % 2) * 0.06],
              [sin(a) * 0.42, 0.88 + h, (i % 2) * 0.1]
            ],
            0.055,
            { c: i % 2 ? 0x57b257 : 0x3f9a48, seg: 6, rad: 7, w: t => 0.6 + sin(PI * t) * 0.7 }
          )
        );
      });
    },
    mango(k) {
      k.at({ y: 0.5, rz: -0.32 }, q => {
        q.ball(0.45, {
          sx: 0.87,
          sy: 1.04,
          sz: 0.84,
          surf: SATIN,
          seg: 26,
          by: (x, y) => blend(0xffc42e, 0xee5a35, 0.42 + y * 1.0 - x * 0.55)
        });
        q.ball(0.13, { x: 0.17, y: -0.36, sy: 0.9, c: 0xffc42e, surf: SATIN, seg: 11 });
        rod(
          q,
          [
            [0, 0.44, 0],
            [0.01, 0.54, 0],
            [0.05, 0.6, 0]
          ],
          0.03,
          { c: C.dark, seg: 4, rad: 6 }
        );
        leaf(q, { x: 0.25, y: 0.54, rz: -0.12, rx: 0.4 }, 0.19);
      });
    },
    cake(k) {
      cakeBody(k);
      times(6, i => {
        const a = (i * PI) / 3 + 0.52;
        k.ball(0.072, { x: sin(a) * 0.33, y: 0.6, z: cos(a) * 0.33, c: C.white, sy: 0.9, seg: 8 });
      });
      cherry(k, { y: 0.65 }, 0.1);
    },
    burger(k) {
      const b = 0xe9a24c;
      k.at({ s: 0.82 }, q => {
        q.turn(
          [
            [0, 0],
            [0.46, 0],
            [0.56, 0.03],
            [0.62, 0.11],
            [0.6, 0.2],
            [0, 0.2]
          ],
          { c: 0xe39a45, seg: 26 }
        );
        q.cut(S.star(0.7, 0.58, 13, 0.1), 0.07, { rx: -PI / 2, y: 0.25, c: 0x86cc4d, side: 0x6fb53d, bevel: 0.018, curve: 2 });
        q.turn(
          [
            [0, 0.27],
            [0.55, 0.28],
            [0.6, 0.32],
            [0.6, 0.38],
            [0.55, 0.43],
            [0, 0.43]
          ],
          { c: 0x6b3a22, seg: 24 }
        );
        q.box(0.96, 0.045, 0.96, { y: 0.43, ry: 0.62, r: 0.02, c: C.yellow });
        q.turn(
          [
            [0, 0.47],
            [0.54, 0.47],
            [0.56, 0.51],
            [0.54, 0.56],
            [0, 0.56]
          ],
          { c: C.red, seg: 22 }
        );
        turn(
          q,
          [
            [0, 0.55],
            [0.56, 0.56],
            [0.625, 0.66],
            [0.57, 0.84],
            [0.36, 1.01],
            [0, 1.07]
          ],
          { c: b, seg: 26 },
          12
        );
        times(13, i => {
          const a = i * 2.4,
            r = 0.1 + i * 0.032;
          q.ball(0.034, { x: sin(a) * r, y: 1.062 - r * r * 0.56, z: cos(a) * r, sx: 0.7, sy: 0.5, ry: a, sz: 1.25, c: 0xfff3cf, seg: 5 });
        });
      });
    },
    icecream(k) {
      k.at({ s: 0.92 }, q => {
        q.turn(
          [
            [0, 0],
            [0.19, 0],
            [0.2, 0.03],
            [0.19, 0.05],
            [0.12, 0.06],
            [0.13, 0.14],
            [0.1, 0.15],
            [0.08, 0.06]
          ],
          { seg: 16 }
        );
        cone(q, { y: 0.04, s: 1.06 });
        q.ball(0.275, { y: 0.73, sy: 0.9, c: C.pink, seg: 18 });
        times(7, i => {
          const a = (i / 7) * PI * 2;
          q.ball(0.07, { x: sin(a) * 0.215, y: 0.6 - (i % 3) * 0.022, z: cos(a) * 0.215, sy: 1.1 + (i % 3) * 0.3, c: C.pink, seg: 7 });
        });
        q.ball(0.225, { y: 1.0, sy: 0.92, c: 0x8a5230, seg: 18 });
        cherry(q, { y: 1.24 }, 0.075);
      });
    },
    lunch(k) {
      k.turn(
        [
          [0, 0],
          [0.38, 0],
          [0.56, 0.06],
          [0.58, 0.08],
          [0.55, 0.092],
          [0.38, 0.05],
          [0, 0.046]
        ],
        { c: C.sky, seg: 26 }
      );
      sandwich(k, { x: -0.17, y: 0.06, z: -0.08, ry: 0.32, s: 1.12 });
      k.at({ x: 0.08, y: 0.05, z: 0.3, s: 0.22 }, M.apple);
      juice(k, { x: 0.27, y: 0.05, z: -0.1, s: 1.12 });
    },
    snack(k) {
      sandwich(k, { x: -0.2, y: 0.03, ry: 0.3, s: 1.5 });
      juice(k, { x: 0.32, s: 1.25, z: 0.06 });
    },
    /* ---------- things ---------- */
    ball(k) {
      k.at({ y: 0.5, rz: -0.38, rx: 0.32 }, q => {
        [C.red, C.white, C.blue, C.white, C.yellow, C.white].forEach((c, i) =>
          q.add(new T.SphereGeometry(0.5, 5, 14, (i * PI) / 3, PI / 3), { c, surf: SATIN })
        );
        [-1, 1].forEach(d => q.ball(0.1, { y: d * 0.465, sy: 0.5, c: C.white, surf: SATIN, seg: 12 }));
      });
    },
    balloon(k, c = C.red) {
      k.tube(
        [
          [0.03, 0.015, 0],
          [0.09, 0.13, 0],
          [-0.05, 0.27, 0],
          [0, 0.42, 0]
        ],
        0.014,
        { c: 0x9a6236, seg: 14, rad: 5 }
      );
      k.ball(0.33, { y: 0.77, sy: 1.14, c, surf: SATIN, seg: 24 });
      k.turn(
        [
          [0, 0],
          [0.055, 0],
          [0.02, 0.07],
          [0, 0.07]
        ],
        { y: 0.345, c, seg: 10 }
      );
      bow(k, { y: 0.33, z: 0.02 });
    },
    book(k) {
      const top = x => 0.085 + 0.36 * x * Math.exp(-x * 2.6),
        pg = new T.Shape();
      pg.moveTo(0, 0);
      pg.lineTo(0.56, 0);
      times(9, i => pg.lineTo(0.56 - i * 0.07, top(0.56 - i * 0.07)));
      pg.closePath();
      k.at({ y: 0.43, rx: 0.82, z: 0.06 }, q => {
        q.box(1.22, 0.055, 0.92, { y: -0.055, r: 0.025, c: C.blue });
        [-1, 1].forEach(d => {
          q.cut(pg, 0.84, { sx: d, c: 0xe9d6ae, side: 0xfffaf0, bevel: 0.008 });
        });
        times(4, i =>
          q.tube(
            [0.12, 0.28, 0.46].map(x => [-x, top(x) + 0.008, -0.24 + i * 0.15]),
            0.016,
            { c: 0x6f86b5, seg: 5, rad: 5 }
          )
        );
        q.at({ x: 0.3, y: top(0.3) + 0.006, z: 0.02, rx: -PI / 2 }, p =>
          p.cut(S.heart(0.4), 0.05, { c: C.red, side: 0xc5371f, bevel: 0.014, curve: 6 })
        );
        rod(
          q,
          [
            [0, 0.09, -0.42],
            [0, 0.1, 0.1],
            [0.02, 0.11, 0.47],
            [0.05, 0.01, 0.56]
          ],
          0.02,
          { c: C.yellow, seg: 8, rad: 5 }
        );
      });
    },
    umbrella(k, a = C.red, b = C.white) {
      k.at({ rz: -0.2, x: -0.08, y: 0.03 }, q => {
        const f = [
          ...soft(
            [
              [0, 1.02],
              [0.2, 0.99],
              [0.42, 0.87],
              [0.61, 0.63]
            ],
            6
          ),
          [0.56, 0.62],
          [0.38, 0.8],
          [0, 0.94]
        ];
        times(8, i => {
          q.turn(f, { a: (i * PI) / 4, len: PI / 4, seg: 3, c: i % 2 ? b : a, surf: CLOTH });
          q.ball(0.026, { x: sin((i * PI) / 4) * 0.605, y: 0.635, z: cos((i * PI) / 4) * 0.605, seg: 6 });
        });
        q.tube(
          [
            [0, 0.16, 0],
            [0, 0.98, 0]
          ],
          0.026,
          { seg: 2, rad: 7 }
        );
        rod(
          q,
          [
            [0, 0.22, 0],
            [0, 0.09, 0],
            [0.05, 0.03, 0],
            [0.12, 0.035, 0],
            [0.15, 0.11, 0]
          ],
          0.042,
          { c: C.yellow, seg: 9, rad: 8 }
        );
        q.ball(0.045, { y: 1.04, c: C.yellow, seg: 9 });
      });
    },
    clock(k) {
      k.at({ y: 0.49 }, q => {
        q.turn(
          [
            [0, -0.13],
            [0.33, -0.13],
            [0.38, -0.11],
            [0.4, -0.05],
            [0.4, 0.05],
            [0.38, 0.11],
            [0.33, 0.13],
            [0, 0.13]
          ],
          { rx: PI / 2, c: C.red, seg: 28 }
        );
        plate(q, 0.325, 0.06, { rx: PI / 2, z: 0.085, c: C.white, seg: 26 });
        q.ring(0.335, 0.032, { z: 0.135, c: C.yellow, seg: 28, rad: 6 });
        times(12, i =>
          q.at({ rz: (i * PI) / 6 }, p =>
            tiny(p, i % 3 ? 0.02 : 0.036, i % 3 ? 0.035 : 0.07, 0.02, { y: i % 3 ? 0.235 : 0.205, z: 0.15, c: C.navy })
          )
        );
        q.at({ rz: PI / 3, z: 0.16 }, p => p.box(0.05, 0.17, 0.02, { y: -0.02, r: 0.01, c: C.navy }));
        q.at({ rz: -PI / 3, z: 0.175 }, p => p.box(0.04, 0.24, 0.02, { y: -0.02, r: 0.01, c: C.navy }));
        q.ball(0.04, { z: 0.18, c: C.red, seg: 9 });
        [-1, 1].forEach(d => {
          q.at({ x: d * 0.215, y: 0.42, rz: d * -0.48 }, p => {
            p.peg(0.02, 0.07, { y: -0.06, seg: 6, e: 0 });
            turn(
              p,
              [
                [0, 0.135],
                [0.09, 0.11],
                [0.14, 0.02],
                [0.13, 0],
                [0, 0]
              ],
              { c: C.yellow, surf: GOLD, seg: 18 },
              8
            );
            p.ball(0.028, { y: 0.14, c: C.yellow, surf: GOLD, seg: 7 });
          });
          rod(
            q,
            [
              [d * 0.24, -0.33, 0],
              [d * 0.33, -0.44, 0]
            ],
            0.05,
            { c: C.yellow, seg: 3, rad: 8 }
          );
        });
        q.tube(
          [
            [0, 0.38, 0],
            [0, 0.52, 0]
          ],
          0.018,
          { seg: 2, rad: 6 }
        );
        q.ball(0.045, { y: 0.54, c: C.dark, seg: 10 });
      });
    },
    sun(k) {
      k.at({ y: 0.53 }, q => {
        times(10, i =>
          q.at({ rz: (i * PI) / 5 }, p =>
            p.cut(
              S.poly(
                [
                  [-0.12, 0.28],
                  [0.12, 0.28],
                  [0, 0.55]
                ],
                0.05
              ),
              0.15,
              { c: 0xf5962a, side: 0xdf7c17, bevel: 0.03, curve: 3 }
            )
          )
        );
        turn(
          q,
          [
            [0, -0.1],
            [0.3, -0.1],
            [0.35, -0.02],
            [0.31, 0.09],
            [0.18, 0.16],
            [0, 0.18]
          ],
          { rx: PI / 2, c: 0xffc92e, seg: 28 },
          13
        );
        [-1, 1].forEach(d => {
          eye(q, { x: d * 0.125, y: 0.05, z: 0.162, ry: d * 0.15 }, 0.05);
          cheek(q, { x: d * 0.205, y: -0.05, z: 0.145, ry: d * 0.3 }, 0.05);
        });
        smile(q, { y: -0.035, z: 0.178 }, 0.065, 0.014);
      });
    },
    moon(k) {
      k.at({ y: 0.52 }, q => {
        q.cut(round(0.52, 40), 0.14, { c: 0x3a55a0, side: 0xe3b67e, bevel: 0.03 });
        q.cut(crescent(0.35, 0.3, 0.19), 0.12, { x: -0.03, z: 0.1, rz: 0.3, c: 0xffe695, side: 0xf3c04a, bevel: 0.03 });
        [
          [0.17, 0.2, 0.085],
          [0.3, -0.05, 0.06],
          [0.12, -0.02, 0.045]
        ].forEach(([x, y, r]) => starlet(q, r, { x, y, z: 0.085, c: 0xfff0bd }));
      });
    },
    crayon(k, c = C.blue) {
      const d = blend(c, 0x000000, 0.5);
      k.at({ x: -0.18, y: 0.03, rz: -0.5 }, q => {
        q.turn(
          [
            [0, 0],
            [0.03, 0.01],
            [0.1, 0.2],
            [0.142, 0.22],
            [0.146, 0.25],
            [0.146, 0.97],
            [0.13, 1.0],
            [0, 1.0]
          ],
          { c, seg: 18 }
        );
        q.turn(
          [
            [0.143, 0.32],
            [0.154, 0.325],
            [0.154, 0.895],
            [0.143, 0.9]
          ],
          { c: blend(c, 0xffffff, 0.28), seg: 18 }
        );
        [0.38, 0.43, 0.79, 0.84].forEach(y => q.ring(0.154, 0.009, { y, rx: PI / 2, c: d, seg: 18, rad: 4 }));
        q.at({ y: 0.61, z: 0.15 }, p => p.cut(S.star(0.075, 0.038, 5, 0.01), 0.02, { c: C.white, side: C.white, bevel: 0, curve: 1 }));
      });
      rod(
        k,
        [
          [-0.18, 0, 0],
          [-0.3, 0, 0.12],
          [-0.4, 0, -0.04],
          [-0.52, 0, 0.12],
          [-0.62, 0, -0.02]
        ],
        0.03,
        { y: 0.02, sy: 0.6, c, seg: 18, rad: 6 }
      );
    },
    cloud: k => cloudBalls(k, { s: 1.0 }, 0xffffff),
    tree(k) {
      k.at({ s: 0.8 }, q => {
        q.tube(
          [
            [0, 0.1, 0],
            [0.02, 0.35, 0],
            [0, 0.62, 0]
          ],
          0.1,
          { c: 0x9a6236, seg: 6, rad: 10, w: t => 1.25 - t * 0.35 }
        );
        [
          [0, 0.92, -0.02, 0.4, 0x3f9a48],
          [-0.27, 0.74, 0.06, 0.27, 0x4fae52],
          [0.28, 0.76, 0.05, 0.28, 0x4fae52],
          [0, 0.78, 0.24, 0.26, 0x5fbb5a],
          [0.12, 1.12, 0.1, 0.24, 0x57b257]
        ].forEach(([x, y, z, r, c]) => q.ball(r, { x, y, z, sy: 0.92, c, seg: 16 }));
      });
    },
    flower(k, c = C.rose) {
      k.tube(
        [
          [0, 0.035, 0],
          [0.03, 0.2, 0],
          [0, 0.52, 0]
        ],
        0.038,
        { c: STEM, seg: 8, rad: 8 }
      );
      [-1, 1].forEach(d =>
        k.ball(0.16, { x: d * 0.15, y: 0.2 + (d > 0 ? 0.06 : 0), rz: d * 0.6, sx: 1.15, sy: 0.32, sz: 0.6, c: STEM, seg: 11 })
      );
      k.at({ y: 0.7, z: 0.04, rx: -0.16 }, q => {
        times(7, i => {
          const a = (i / 7) * PI * 2;
          q.ball(0.155, { x: sin(a) * 0.215, y: cos(a) * 0.215, sz: 0.42, c, seg: 13 });
        });
        q.ball(0.15, { z: 0.05, sz: 0.62, c: C.yellow, seg: 14 });
      });
    },
    house(k, c = C.red) {
      k.box(1.0, 0.06, 0.84, { r: 0.025 });
      k.box(0.86, 0.52, 0.68, { y: 0.05, r: 0.025, c: C.cream });
      k.at({ y: 0.56 }, q => {
        q.cut(
          S.poly(
            [
              [-0.43, 0],
              [0.43, 0],
              [0, 0.42]
            ],
            0.02
          ),
          0.66,
          { c: C.cream, side: C.cream, bevel: 0.01, curve: 2 }
        );
        [-1, 1].forEach(d => q.at({ x: d * 0.27, y: 0.225, rz: d * -0.77 }, p => p.box(0.74, 0.08, 0.86, { mid: 1, r: 0.03, c })));
        q.box(0.14, 0.34, 0.14, { x: 0.27, y: 0.14, z: -0.12, r: 0.02, c: 0xc9674a });
        q.box(0.18, 0.05, 0.18, { x: 0.27, y: 0.46, z: -0.12, r: 0.015, c: C.white });
      });
      k.at({ y: 0.06, z: 0.345 }, q => {
        q.cut(arch(0.28, 0.42), 0.05, { c: C.white, side: C.white, bevel: 0.01, curve: 6 });
        q.cut(arch(0.21, 0.37), 0.05, { z: 0.02, c: C.blue, side: C.blue, bevel: 0.01, curve: 6 });
        q.ball(0.02, { x: 0.06, y: 0.17, z: 0.05, c: G1, surf: GOLD, seg: 7 });
      });
      [-0.28, 0.28].forEach(x =>
        k.at({ x, y: 0.36, z: 0.345 }, q => {
          q.box(0.22, 0.22, 0.04, { mid: 1, r: 0.015, c: C.white });
          q.box(0.16, 0.16, 0.03, { mid: 1, z: 0.015, r: 0.01, c: GLASS, surf: GLOSS });
          tiny(q, 0.018, 0.16, 0.02, { mid: 1, z: 0.026, c: C.white });
          tiny(q, 0.16, 0.018, 0.02, { mid: 1, z: 0.026, c: C.white });
        })
      );
    },
    castle(k, c = C.lilac) {
      k.at({ s: 0.8 }, () => {
        const s = 0xf3e6cf,
          w = 0xe4d2b2,
          slit = (q, a, h, o) => q.at(o, p => p.cut(arch(a, h), 0.03, { c: C.navy, side: C.navy, bevel: 0, curve: 4 })),
          flag = (q, y, z, f) => {
            q.tube(
              [
                [0, y, z],
                [0, y + 0.22, z]
              ],
              0.012,
              { seg: 2, rad: 5 }
            );
            q.cut(
              S.poly(
                [
                  [0, 0],
                  [0.18, 0.065],
                  [0, 0.13]
                ],
                0.01
              ),
              0.025,
              { x: 0.01, y: y + 0.09, z, c: f, side: f, bevel: 0.006, curve: 1 }
            );
          };
        k.box(1.16, 0.07, 0.78, { r: 0.025 });
        k.box(0.8, 0.5, 0.46, { y: 0.05, z: -0.03, r: 0.02, c: w });
        times(4, i => k.box(0.11, 0.1, 0.09, { x: -0.27 + i * 0.18, y: 0.54, z: 0.16, r: 0.015, c: s }));
        k.box(0.42, 0.82, 0.34, { y: 0.05, z: -0.08, r: 0.02, c: s });
        const tower = (x, z, r, h) =>
          k.at({ x, z }, q => {
            q.turn(
              [
                [r * 1.06, 0],
                [r * 1.04, 0.05],
                [r, 0.08],
                [r, h],
                [r * 1.18, h + 0.03],
                [r * 1.22, h + 0.05],
                [r * 1.22, h + 0.11],
                [r * 1.15, h + 0.13],
                [0, h + 0.13]
              ],
              { c: s, seg: 18 }
            );
            q.turn(
              [
                [0, h + 0.5],
                [r * 1.06, h + 0.16],
                [r * 1.12, h + 0.13],
                [r, h + 0.11],
                [0, h + 0.11]
              ],
              { c, seg: 18 }
            );
            slit(q, 0.08, 0.16, { y: h * 0.58, z: r * 0.99 });
            flag(q, h + 0.46, 0, C.red);
          });
        tower(-0.44, 0.2, 0.15, 0.62);
        tower(0.44, 0.2, 0.15, 0.62);
        k.at({ y: 0.82, z: -0.08 }, q =>
          q.turn(
            [
              [0, 0.52],
              [0.3, 0.04],
              [0.3, 0],
              [0, 0]
            ],
            { c, seg: 4, a: PI / 4 }
          )
        );
        flag(k, 1.28, -0.08, C.yellow);
        k.at({ y: 0.06, z: 0.2 }, q => {
          q.cut(arch(0.3, 0.37), 0.05, { c: s, side: s, bevel: 0.01, curve: 6 });
          q.cut(arch(0.21, 0.31), 0.06, { c: 0x8a5230, side: 0x8a5230, bevel: 0.01, curve: 6 });
        });
        [-0.09, 0.09].forEach(x => slit(k, 0.09, 0.16, { x, y: 0.66, z: 0.1 }));
      });
    },
    tent: (k, c = C.orange) => k.at({ s: 0.6, y: 0.02, ry: -0.25 }, q => P.home1(q, c)),
    car: (k, c = C.red) => {
      carBody(k, c);
      [-0.3, 0.3].forEach(x => [-0.26, 0.26].forEach(z => tyre(k, { x, y: 0.17, z })));
    },
    boat(k, c = C.red) {
      k.at({ s: 0.84 }, () => {
        k.at({ s: 0.82, y: 0.02 }, q => P.boat(q, c));
        wave(k, 1.4, 6, 0.06, 0.13, { z: -0.34, c: 0x62b5ea, side: 0x3b93d3 });
        wave(k, 1.4, 6, 0.06, 0.1, { z: 0.36, x: 0.06, c: 0x4aa6e8, side: 0x3b93d3 });
      });
    },
    rocket(k) {
      k.at({ s: 0.8 }, () => {
        k.at({ y: 0.36 }, q => {
          rocketShip(q);
          flame(q, { y: -0.05 });
        });
        puffs(k, [
          [-0.26, 0.12, 0.12, 0.13],
          [0.26, 0.12, 0.14, 0.13],
          [0, 0.1, 0.24, 0.12],
          [-0.12, 0.12, -0.18, 0.13],
          [0.16, 0.12, -0.16, 0.12]
        ]);
      });
    },
    gift: (k, c = C.rose, r = C.white) => k.at({ s: 0.84 }, q => P.gift(q, c, r)),
    teddy(k) {
      const b = 0xb87a45,
        l = 0xf0cf9e,
        H = [0.31, 0.29, 0.28];
      k.ball(0.3, { y: 0.3, sy: 1.04, c: b, seg: 17 });
      k.add(cap(0.306, 0.66, 18), { y: 0.3, sy: 1.04, rx: PI / 2 - 0.05, c: l });
      k.ball(0.29, { y: 0.75, sx: 1.08, c: b, seg: 18 });
      [-1, 1].forEach(d => {
        k.ball(0.11, { x: d * 0.235, y: 0.98, sz: 0.62, c: b, seg: 10 });
        k.ball(0.062, { x: d * 0.235, y: 0.98, z: 0.05, sz: 0.5, c: l, seg: 7 });
        k.ball(0.125, { x: d * 0.23, y: 0.125, z: 0.25, sz: 1.3, c: b, seg: 11 });
        k.ball(0.075, { x: d * 0.235, y: 0.13, z: 0.4, sz: 0.4, c: l, seg: 7 });
        rod(
          k,
          [
            [d * 0.24, 0.48, 0.03],
            [d * 0.37, 0.38, 0.1],
            [d * 0.4, 0.26, 0.18]
          ],
          0.09,
          { c: b, seg: 4, rad: 7 }
        );
        eye(k, on(0, 0.75, 0, H, d * 0.42, 0.1, -0.008), 0.048);
      });
      k.ball(0.12, { y: 0.68, z: 0.23, sx: 1.15, sy: 0.85, c: l, seg: 11 });
      k.ball(0.045, { y: 0.725, z: 0.335, sx: 1.3, c: C.black, surf: GLOSS, seg: 8 });
      smile(k, { y: 0.672, z: 0.347, rx: 0.15 }, 0.045, 0.011);
      bow(k, { y: 0.5, z: 0.27, s: 1.05 }, C.red);
    },
    star: (k, c = G1) => k.add(puff(S.star(0.56, 0.31, 5, 0.13), 0.34, 4), { y: 0.455, c, surf: GOLD }),
    heart: (k, c = 0xe8402f) => k.add(puff(S.heart(1), 0.42, 13), { y: 0.5, c, surf: [0, 0.16, 0] }),
    coin: k => money(k, { y: 0.46, s: 1.15 }),
    dice(k) {
      const die = (c, o) =>
        k.at(o, q => {
          q.box(1, 1, 1, { mid: 1, r: 0.17, seg: 2, c, surf: [0, 0.28, 0] });
          const pip = (x, y, z, rx, rz) =>
              q.turn(
                [
                  [0, 0],
                  [0.1, 0],
                  [0.075, 0.014],
                  [0, 0.016]
                ],
                { x, y, z, rx, rz, c: C.white, seg: 11 }
              ),
            u = 0.26;
          [-u, 0, u].forEach(a => pip(a, 0.498, a, 0, 0));
          [
            [-u, -u],
            [u, u],
            [-u, u],
            [u, -u],
            [0, 0]
          ].forEach(([a, b]) => pip(a, b, 0.498, PI / 2, 0));
          [
            [-u, -u],
            [u, u]
          ].forEach(([a, b]) => {
            pip(0.498, a, b, 0, -PI / 2);
            pip(-0.498, a, b, 0, PI / 2);
          });
        });
      die(C.red, { x: -0.31, y: 0.27, ry: 0.32, s: 0.54 });
      die(C.blue, { x: 0.33, y: 0.27, z: 0.1, ry: -0.35, s: 0.54 });
    },
    /* ---------- surprise cards ---------- */
    birthday(k) {
      cakeBody(k);
      [
        [-0.17, 0.06, C.sky],
        [0.17, 0.06, C.yellow],
        [0, -0.14, C.leaf]
      ].forEach(([x, z, c]) =>
        k.at({ x, y: 0.56, z }, q => {
          q.turn(
            [
              [0.036, 0],
              [0.036, 0.24],
              [0, 0.245]
            ],
            { c, seg: 10 }
          );
          [0.06, 0.14].forEach(y => q.ring(0.037, 0.009, { y, rx: PI / 2, c: C.white, seg: 10, rad: 4 }));
          q.turn(
            [
              [0, 0],
              [0.045, 0.04],
              [0.045, 0.08],
              [0.015, 0.15],
              [0, 0.18]
            ],
            { y: 0.25, c: C.orange, surf: SATIN, seg: 9 }
          );
          q.ball(0.026, { y: 0.31, z: 0.03, sy: 1.4, c: C.lemon, seg: 6 });
        })
      );
    },
    pocket(k) {
      const b = 0x3f78bd,
        d = 0x2f5f9c;
      money(k, { x: 0.17, y: 0.78, z: -0.09, rz: -0.2, ry: 0.3, s: 0.66 });
      money(k, { x: -0.17, y: 0.72, z: -0.01, rz: 0.22, ry: -0.25, s: 0.66 });
      const o = [
        [-0.45, 0.7],
        [-0.45, 0.17],
        [0, 0],
        [0.45, 0.17],
        [0.45, 0.7]
      ];
      k.cut(S.poly(o, 0.06), 0.12, { z: -0.18, c: d, side: d, bevel: 0.02, surf: CLOTH, curve: 3 });
      k.cut(S.poly(o, 0.06), 0.14, { z: 0.09, c: b, side: d, bevel: 0.035, surf: CLOTH, curve: 3 });
      k.box(0.94, 0.15, 0.17, { y: 0.58, z: 0.09, r: 0.03, c: 0x5b93d4, surf: CLOTH });
      const st = [
        [-0.385, 0.56],
        [-0.385, 0.215],
        [0, 0.075],
        [0.385, 0.215],
        [0.385, 0.56]
      ];
      st.slice(1).forEach(([x, y], i) => {
        const [u, v] = st[i],
          L = Math.hypot(x - u, y - v),
          n = Math.round(L / 0.092);
        times(n, j => {
          const t = (j + 0.5) / n;
          tiny(k, 0.055, 0.022, 0.02, {
            mid: 1,
            x: u + (x - u) * t,
            y: v + (y - v) * t,
            z: 0.162,
            rz: Math.atan2(y - v, x - u),
            c: C.lemon
          });
        });
      });
      [-0.4, 0.4].forEach(x => k.ball(0.03, { x, y: 0.655, z: 0.18, sz: 0.5, c: G1, surf: GOLD, seg: 7 }));
    },
    race(k) {
      [
        [0, 0.46, C.red, '1'],
        [-0.37, 0.32, C.blue, '2'],
        [0.37, 0.24, C.leaf, '3']
      ].forEach(([x, h, c, n]) => {
        k.box(0.36, h, 0.42, { x, r: 0.03, c });
        sign(k, n, 0.28, 0.03, { x, y: h / 2 - 0.095, z: 0.218, c: C.white });
      });
      k.at({ y: 0.46, s: 0.62 }, M.trophy);
    },
    grandma(k) {
      const c = C.rose;
      [
        [-0.13, 0.74, 0.3],
        [0.14, 0.78, -0.25],
        [0, 0.84, 0.05]
      ].forEach(([x, y, rz], i) => smallCoin(k, { x, y, z: -0.02 + (i - 1) * 0.04, rz, ry: (i - 1) * 0.25 }, 0.17));
      turn(
        k,
        [
          [0, 0.0],
          [0.26, 0.02],
          [0.45, 0.16],
          [0.47, 0.32],
          [0.37, 0.52],
          [0.31, 0.66]
        ],
        { sz: 0.6, c, seg: 26, surf: CLOTH },
        10
      );
      k.turn(
        [
          [0.31, 0.66],
          [0, 0.6]
        ],
        { sz: 0.6, c: 0xa83a58, seg: 26 }
      );
      [
        [-0.24, 0.2],
        [0.02, 0.13],
        [0.27, 0.22],
        [-0.13, 0.36],
        [0.13, 0.37],
        [-0.36, 0.37],
        [0.37, 0.39]
      ].forEach(([x, y]) => {
        const r = 0.47 - Math.max(0, 0.24 - y) * 0.5 - Math.max(0, y - 0.3) * 0.4,
          z = Math.sqrt(Math.max(0.01, 1 - (x / r) ** 2)) * r * 0.6;
        k.ball(0.038, { x, y, z, ry: x * 1.6, sz: 0.4, c: C.cream, seg: 8 });
      });
      k.ring(0.33, 0.036, { y: 0.66, rx: PI / 2, sy: 0.62, c: G1, surf: GOLD, seg: 26, rad: 6 });
      [-0.055, 0.055].forEach(x => k.ball(0.06, { x, y: 0.735, z: 0.21, c: G1, surf: GOLD, seg: 9 }));
      k.tube(
        [
          [-0.33, 0.67, 0],
          [-0.42, 0.92, 0],
          [0, 1.1, -0.03],
          [0.42, 0.92, 0],
          [0.33, 0.67, 0]
        ],
        0.024,
        { c: G1, surf: GOLD, seg: 18, rad: 6 }
      );
    },
    chest(k) {
      chestBody(k);
      k.at({ y: 0.42 }, lid);
      k.box(0.17, 0.2, 0.05, { y: 0.33, z: 0.315, r: 0.025, c: G1, surf: GOLD });
      k.ball(0.026, { y: 0.45, z: 0.342, c: C.dark, seg: 7 });
      tiny(k, 0.022, 0.055, 0.02, { y: 0.375, z: 0.335, c: C.dark });
    },
    treasure(k) {
      k.at({ s: 0.88 }, () => {
        chestBody(k);
        tiny(k, 0.84, 0.03, 0.48, { y: 0.4, c: 0x5a2c17 });
        k.at({ y: 0.43, z: -0.28, rx: -1.2 }, q =>
          q.at({ z: 0.3 }, p => {
            lid(p);
            tiny(p, 0.82, 0.02, 0.44, { y: -0.02, c: 0x9c3347 });
          })
        );
        times(10, i => {
          const a = i * 2.4,
            r = 0.06 + i * 0.031,
            x = sin(a) * r * 1.05,
            z = cos(a) * r * 0.55;
          smallCoin(k, { x, y: 0.59 - r * 0.4, z, ry: a, rx: -PI / 2 + 0.35 + (i % 3) * 0.22 }, 0.13, 11);
        });
        smallCoin(k, { x: -0.2, y: 0.57, z: 0.17, rx: -0.3, rz: 0.2 }, 0.15);
        smallCoin(k, { x: 0.14, y: 0.6, z: 0.13, rx: -0.25, ry: 0.2 }, 0.16);
        k.at({ x: 0.32, y: 0.52, z: 0.16, rz: -0.3 }, q =>
          q.turn(
            [
              [0, 0],
              [0.09, 0.1],
              [0.055, 0.15],
              [0, 0.15]
            ],
            { c: 0xe23d57, surf: GLOSS, seg: 6 }
          )
        );
        k.at({ x: -0.36, y: 0.5, z: 0.12, rz: 0.4 }, q =>
          q.turn(
            [
              [0, 0],
              [0.08, 0.09],
              [0.05, 0.135],
              [0, 0.135]
            ],
            { c: 0x3fbf8f, surf: GLOSS, seg: 6 }
          )
        );
        smallCoin(k, { x: 0.54, y: 0.035, z: 0.34, rx: -PI / 2 }, 0.13);
      });
    },
    garden(k) {
      k.box(1.04, 0.3, 0.46, { r: 0.03 });
      [-0.44, 0.44].forEach(x => k.box(0.08, 0.33, 0.5, { x, r: 0.02, c: C.sky }));
      k.box(1.05, 0.05, 0.47, { y: 0.26, r: 0.02, c: C.sky });
      tiny(k, 0.92, 0.04, 0.36, { y: 0.28, c: 0x6b3f22 });
      [-0.3, 0.05].forEach(x =>
        k.at({ x, y: 0.25, z: 0.07 }, q => {
          q.turn(
            [
              [0, 0],
              [0.1, 0.02],
              [0.105, 0.08],
              [0.07, 0.13],
              [0, 0.15]
            ],
            { c: 0xf5822a, seg: 12 }
          );
          [-0.45, 0, 0.45].forEach((a, j) =>
            rod(
              q,
              [
                [sin(a) * 0.02, 0.12, 0],
                [sin(a) * 0.1, 0.27, (j % 2) * 0.04],
                [sin(a) * 0.3, 0.4 - Math.abs(a) * 0.12, 0]
              ],
              0.038,
              { c: j % 2 ? 0x57b257 : 0x3f9a48, seg: 4, rad: 6, w: t => 0.6 + sin(PI * t) * 0.6 }
            )
          );
        })
      );
      [
        [-0.12, 0.74, C.red, -0.06],
        [0.3, 0.86, C.rose, 0],
        [0.42, 0.6, C.lemon, 0.08]
      ].forEach(([x, y, c, z]) => {
        k.tube(
          [
            [x * 0.9, 0.3, z],
            [x, y, z]
          ],
          0.02,
          { c: STEM, seg: 2, rad: 6 }
        );
        bloom(k, { x, y, z, rx: -0.2, s: 0.5 }, c);
      });
    },
    party(k) {
      k.at({ s: 0.88 }, () => {
        k.at({ y: 0.02 }, q => {
          times(10, i =>
            q.turn(
              [
                [0.4, 0],
                [0.0, 0.84]
              ],
              { a: (i * PI) / 5, len: PI / 5, seg: 2, c: i % 2 ? C.lemon : C.rose, surf: CLOTH }
            )
          );
          q.ring(0.4, 0.036, { y: 0.02, rx: PI / 2, c: C.white, seg: 24, rad: 6 });
          times(7, i => {
            const a = i * 2.4;
            q.ball(0.075, { x: sin(a) * 0.06, y: 0.86 + (i % 3) * 0.035, z: cos(a) * 0.06, c: i % 2 ? C.white : C.sky, seg: 8 });
          });
        });
        [-0.66, 0.66].forEach(x => {
          k.peg(0.026, 0.98, { x, z: -0.16, seg: 8, e: 0 });
          k.ball(0.045, { x, y: 1.0, z: -0.16, c: G1, surf: GOLD, seg: 8 });
        });
        times(6, i => {
          const x = -0.55 + i * 0.22,
            y = 0.95 - (1 - (x / 0.62) ** 2) * 0.14,
            c = [C.red, C.sky, C.leaf, C.orange, C.lilac, C.blue][i];
          k.cut(
            S.poly(
              [
                [-0.095, 0],
                [0.095, 0],
                [0, -0.2]
              ],
              0.015
            ),
            0.03,
            { x, y, z: -0.16, rz: x * 0.35, c, side: c, bevel: 0.008, curve: 2 }
          );
        });
        k.tube(
          [
            [-0.66, 0.97, -0.16],
            [0, 0.815, -0.16],
            [0.66, 0.97, -0.16]
          ],
          0.012,
          { c: C.white, seg: 10, rad: 5 }
        );
        times(10, i => {
          const a = i * 2.4;
          tiny(k, 0.06, 0.02, 0.06, {
            x: sin(a) * (0.45 + (i % 3) * 0.07),
            z: 0.22 + cos(a) * 0.24,
            ry: i,
            c: [C.red, C.sky, C.leaf, C.orange, C.lilac][i % 5]
          });
        });
      });
    },
    'g.balloon'(k) {
      [
        [0, 0.98, 0.06, C.red],
        [-0.3, 0.84, 0.0, C.yellow],
        [0.3, 0.86, 0.02, C.sky],
        [-0.16, 1.12, -0.16, C.lilac],
        [0.18, 1.14, -0.14, C.leaf],
        [0.02, 0.74, 0.2, C.pink]
      ].forEach(([x, y, z, c]) => {
        k.at({ x, y, z, rz: -x * 0.55, rx: z * 0.4 }, q => {
          q.ball(0.2, { sy: 1.15, c, surf: SATIN, seg: 15 });
          q.turn(
            [
              [0.032, -0.27],
              [0.01, -0.22]
            ],
            { c, seg: 7 }
          );
        });
        k.tube(
          [
            [x * 0.95, y - 0.24, z * 0.95],
            [x * 0.35, 0.42, z * 0.4],
            [0, 0.2, 0]
          ],
          0.009,
          { c: 0x9a6236, seg: 6, rad: 4 }
        );
      });
      k.tube(
        [
          [0, 0.2, 0],
          [0.03, 0.1, 0],
          [0, 0.02, 0]
        ],
        0.02,
        { c: 0x9a6236, seg: 4, rad: 5 }
      );
      bow(k, { y: 0.2, z: 0.02, s: 1.1 }, C.rose);
    },
    ride(k) {
      k.at({ s: 0.88 }, () => {
        k.at({ x: 0.1, y: 0.42, rz: -0.62, s: 0.92 }, q => {
          rocketShip(q, {});
          flame(q, { y: -0.04, s: 1.2 });
        });
        puffs(k, [
          [-0.33, 0.2, 0.0, 0.13],
          [-0.46, 0.1, 0.08, 0.1],
          [-0.2, 0.11, 0.1, 0.1],
          [-0.56, 0.24, -0.05, 0.08]
        ]);
        [
          [-0.32, 0.82, 0.13],
          [0.52, 0.34, 0.1]
        ].forEach(([x, y, r]) => starlet(k, r, { x, y, z: 0.1 }));
      });
    },
    rolled(k) {
      money(k, { x: 0.06, y: 0.54, rz: -0.3, rx: -0.05 });
      wave(k, 1.36, 5, 0.09, 0.2, { z: -0.18, x: -0.05, c: 0x62b5ea, side: 0x3b93d3 });
      wave(k, 1.36, 5, 0.09, 0.14, { z: 0.2, c: 0x3f97e0, side: 0x2f7fd0 });
      [
        [-0.42, 0.5, -0.5],
        [0.54, 0.52, 0.5],
        [-0.5, 0.74, -0.2]
      ].forEach(([x, y, r]) => drop(k, { x, y, z: 0.12, rz: -r }, 0.055));
    },
    dropped(k) {
      k.cut(
        S.blobs(
          [
            [0, 0, 0.34],
            [-0.34, 0.04, 0.16],
            [0.36, -0.06, 0.15],
            [0.12, 0.26, 0.15],
            [-0.16, -0.26, 0.15],
            [0.24, 0.2, 0.12]
          ],
          56
        ),
        0.06,
        { rx: -PI / 2, y: 0.03, c: C.pink, side: 0xe8788f, bevel: 0.025 }
      );
      k.add(new T.SphereGeometry(0.29, 20, 9, 0, PI * 2, 0, 2.0), { y: 0.1, sy: 0.85, c: C.pink });
      k.at({ x: 0.02, y: 0.89, rx: PI, rz: 0.16, s: 1.12 }, q => cone(q, {}));
      cherry(k, { x: 0.4, y: 0.1, z: 0.26, rz: -0.5 });
      [
        [-0.42, 0.05, 0.24],
        [-0.5, 0.045, -0.1],
        [0.52, 0.045, -0.02]
      ].forEach(([x, y, z]) => k.ball(0.055, { x, y, z, sy: 0.7, c: C.pink, seg: 8 }));
    },
    rain(k) {
      k.at({ s: 0.8 }, () => {
        k.at({ x: 0.02, s: 0.8 }, M.umbrella);
        cloudBalls(k, { x: 0.02, y: 0.98, z: -0.05, s: 1.1 }, 0xb7c6d9, 11);
        [
          [-0.56, 0.66],
          [-0.46, 0.36],
          [0.62, 0.6],
          [0.56, 0.28],
          [-0.6, 0.1],
          [0.36, 0.06]
        ].forEach(([x, y]) => drop(k, { x, y, z: 0.1 }, 0.05));
      });
    },
    tyre(k) {
      k.at({ rz: -0.13, y: 0.1, x: -0.08 }, q => {
        carBody(q, C.blue);
        [
          [-0.3, 0.26],
          [-0.3, -0.26],
          [0.3, -0.26]
        ].forEach(([x, z]) => tyre(q, { x, y: 0.12, z }));
        disc(q, 0.1, 0.06, { x: 0.3, y: 0.16, z: 0.25, rx: PI / 2, c: C.dark });
      });
      k.box(0.2, 0.1, 0.3, { x: 0.3, z: 0.02, r: 0.02 });
      k.at({ x: 0.5, y: 0.23, z: 0.5, rx: -0.32, ry: 0.25 }, q => {
        tyre(q, {}, C.yellow, 0.22);
        [-0.7, 0.7].forEach(r =>
          q.at({ x: -0.13, y: 0.13, z: 0.075, rz: r }, p => p.box(0.2, 0.07, 0.03, { mid: 1, r: 0.02, c: 0xf6c79a }))
        );
      });
    },
    /* ---------- for the screen and the games ---------- */
    basket(k) {
      k.turn(
        [
          [0, 0],
          [0.27, 0],
          [0.31, 0.03],
          [0.42, 0.42],
          [0.375, 0.42],
          [0.28, 0.08],
          [0, 0.08]
        ],
        { c: 0xd79a57, seg: 22 }
      );
      [0.1, 0.22, 0.34].forEach((y, i) =>
        k.ring(0.332 + i * 0.034, 0.026, { y, rx: PI / 2, c: i % 2 ? 0xe8b878 : 0xbf7f3e, seg: 22, rad: 5 })
      );
      k.ring(0.405, 0.036, { y: 0.42, rx: PI / 2, c: 0xbf7f3e, seg: 24, rad: 6 });
      k.tube(
        [
          [-0.4, 0.4, 0],
          [-0.34, 0.78, 0],
          [0, 0.95, 0],
          [0.34, 0.78, 0],
          [0.4, 0.4, 0]
        ],
        0.034,
        { c: 0xbf7f3e, seg: 14, rad: 7 }
      );
      bow(k, { x: 0.4, y: 0.46, z: 0.06, s: 1.2, ry: 0.5 }, C.red);
    },
    sponge(k) {
      k.at({ ry: -0.22 }, q => {
        q.box(0.92, 0.4, 0.56, { r: 0.09, seg: 2, c: 0xffcf3f, surf: CLOTH });
        q.box(0.925, 0.1, 0.565, { r: 0.045, c: C.leaf, surf: CLOTH });
        [
          [-0.3, 0.28],
          [-0.1, 0.19],
          [0.12, 0.3],
          [0.32, 0.2],
          [-0.36, 0.16],
          [0.02, 0.31]
        ].forEach(([x, y], i) => q.ball(0.035 + (i % 3) * 0.01, { x, y, z: 0.268, sz: 0.4, c: 0xe0a01f, seg: 7 }));
      });
      [
        [-0.28, 0.5, 0.05, 0.15],
        [-0.06, 0.56, 0.0, 0.18],
        [0.16, 0.5, 0.08, 0.13],
        [-0.42, 0.44, 0.16, 0.09],
        [0.34, 0.47, 0.02, 0.09],
        [0.02, 0.76, 0.05, 0.09],
        [-0.5, 0.1, 0.34, 0.1],
        [0.44, 0.08, 0.36, 0.08]
      ].forEach(([x, y, z, r]) => k.ball(r, { x, y, z, c: 0xf2fbff, surf: [0, 0.05, 0.08], seg: 11 }));
    },
    cup(k, c = 0x8a63cf) {
      k.turn(
        [
          [0, 0],
          [0.4, 0],
          [0.42, 0.02],
          [0.42, 0.08],
          [0.4, 0.11],
          [0.37, 0.125],
          [0.28, 0.81],
          [0.25, 0.86],
          [0.2, 0.88],
          [0, 0.885]
        ],
        { c, seg: 28 }
      );
      k.ring(0.418, 0.03, { y: 0.05, rx: PI / 2, c: G1, surf: GOLD, seg: 28, rad: 6 });
      k.ring(0.292, 0.022, { y: 0.74, rx: PI / 2, c: G1, surf: GOLD, seg: 28, rad: 5 });
      starlet(k, 0.17, { y: 0.43, z: 0.335, rx: -0.13 });
    },
    hat(k) {
      const c = 0x35427a;
      k.turn(
        [
          [0, 0],
          [0.5, 0],
          [0.555, 0.025],
          [0.55, 0.055],
          [0.5, 0.06],
          [0.33, 0.07],
          [0.3, 0.1],
          [0.31, 0.4],
          [0.335, 0.7],
          [0.32, 0.73],
          [0, 0.74]
        ],
        { c, seg: 26 }
      );
      k.turn(
        [
          [0.3, 0.09],
          [0.32, 0.09],
          [0.325, 0.22],
          [0.305, 0.22]
        ],
        { c: C.rose, surf: CLOTH, seg: 26 }
      );
      starlet(k, 0.13, { y: 0.47, z: 0.32, rx: 0.08 });
      const a = [0.74, 0.035, 0.24],
        b = [0.362, 0.62, 0.1],
        w = (u, v, r, c) =>
          rod(
            k,
            [u, v].map(q => a.map((n, i) => n + (b[i] - n) * q)),
            r,
            { c, seg: 2, rad: 8 }
          );
      w(0, 1, 0.03, C.dark);
      w(0.8, 1, 0.035, C.white);
      w(0.12, 0, 0.035, C.white);
    },
    parcel(k) {
      k.at({ ry: -0.28 }, q => {
        q.box(0.86, 0.6, 0.7, { r: 0.035, c: C.card });
        q.box(0.87, 0.61, 0.13, { r: 0.015, c: C.sky });
        q.box(0.13, 0.61, 0.71, { r: 0.015, c: C.sky });
        bow(q, { y: 0.67, s: 1.9 }, C.sky);
        q.box(0.24, 0.18, 0.02, { x: 0.26, y: 0.34, z: 0.35, r: 0.008, c: C.white });
        q.cut(S.heart(0.1), 0.02, { x: 0.26, y: 0.432, z: 0.365, c: C.red, side: C.red, bevel: 0, curve: 4 });
      });
    },
    trophy(k) {
      k.box(0.46, 0.14, 0.4, { r: 0.025, c: 0x9a5a2e });
      k.box(0.24, 0.06, 0.02, { y: 0.04, z: 0.2, r: 0.008, c: G1, surf: GOLD });
      k.turn(
        [
          [0.17, 0.13],
          [0.165, 0.16],
          [0.08, 0.21],
          [0.05, 0.28],
          [0.055, 0.36],
          [0.14, 0.43],
          [0.24, 0.54],
          [0.31, 0.74],
          [0.34, 0.96],
          [0.335, 0.98],
          [0.31, 0.98],
          [0.26, 0.76],
          [0, 0.62]
        ],
        { c: G1, surf: GOLD, seg: 24 }
      );
      [-1, 1].forEach(d =>
        k.tube(
          [
            [d * 0.3, 0.88, 0],
            [d * 0.48, 0.87, 0],
            [d * 0.47, 0.66, 0],
            [d * 0.24, 0.55, 0]
          ],
          0.036,
          { c: G1, surf: GOLD, seg: 11, rad: 7 }
        )
      );
      starlet(k, 0.13, { y: 0.77, z: 0.3, rx: -0.2, c: 0xfff0b0 });
    },
    medal(k) {
      [-1, 1].forEach(d =>
        k.at({ x: d * 0.13, y: 0.86, z: d * 0.02, rz: d * -0.32 }, q => {
          q.box(0.2, 0.56, 0.035, { mid: 1, r: 0.01, c: C.red, surf: CLOTH });
          q.box(0.06, 0.565, 0.04, { mid: 1, r: 0.008, c: C.white, surf: CLOTH });
        })
      );
      k.at({ y: 0.36 }, q => {
        plate(q, 0.36, 0.12, { rx: PI / 2, z: -0.06, c: G1, surf: GOLD, seg: 28 });
        q.ring(0.29, 0.024, { z: 0.062, c: G2, surf: GOLD, seg: 28, rad: 5 });
        sign(q, '1', 0.52, 0.05, { x: -0.01, y: -0.17, z: 0.07, c: 0xfff2bd, side: 0xe89a1c });
      });
      k.box(0.17, 0.07, 0.07, { y: 0.69, r: 0.02, c: G1, surf: GOLD });
    },
    moonsleep(k) {
      const p = 0x86b2ee;
      k.at({ y: 0.19, rx: 0.12 }, q => {
        q.ball(0.5, { sx: 1.12, sy: 0.34, sz: 0.8, c: p, surf: CLOTH, seg: 22 });
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ].forEach(([a, b]) => q.ball(0.14, { x: a * 0.46, z: b * 0.3, sy: 0.8, c: p, surf: CLOTH, seg: 9 }));
      });
      k.at({ x: 0.06, y: 0.66, z: 0.02, rz: 0.5 }, q => {
        q.cut(crescent(0.42, 0.36, 0.23), 0.2, { c: 0xffdf7a, side: 0xf3c04a, bevel: 0.035 });
        smile(q, { x: -0.235, y: 0.1, z: 0.103 }, 0.05, 0.014, 2.3);
        cheek(q, { x: -0.22, y: -0.03, z: 0.098 }, 0.045);
        smile(q, { x: -0.16, y: -0.1, z: 0.103 }, 0.036, 0.012, 2);
      });
      starlet(k, 0.1, { x: 0.44, y: 0.94 });
      starlet(k, 0.065, { x: 0.58, y: 0.64 });
    },
    speaker(k) {
      k.at({ x: -0.2, y: 0.52, ry: 0.5 }, q => {
        q.turn(
          [
            [0, -0.2],
            [0.1, -0.2],
            [0.12, -0.17],
            [0.13, 0.06],
            [0.2, 0.24],
            [0.34, 0.44],
            [0.3, 0.44],
            [0.1, 0.1],
            [0, 0.1]
          ],
          { rx: PI / 2, c: C.yellow, seg: 24 }
        );
        q.ring(0.325, 0.035, { z: 0.435, c: C.red, seg: 24, rad: 6 });
        q.ball(0.1, { z: 0.14, c: C.dark, seg: 11 });
        q.turn(
          [
            [0, -0.3],
            [0.08, -0.3],
            [0.09, -0.28],
            [0.09, -0.18],
            [0, -0.18]
          ],
          { rx: PI / 2, c: C.red, seg: 14 }
        );
        rod(
          q,
          [
            [0, -0.1, -0.06],
            [0, -0.3, -0.08],
            [0, -0.43, -0.02]
          ],
          0.06,
          { c: C.red, seg: 5, rad: 8 }
        );
      });
      [0.17, 0.32, 0.47].forEach((r, i) => {
        const c = [C.sky, C.blue, C.navy][i];
        k.ring(r, 0.034, { x: 0.12, y: 0.54, z: 0.2, arc: 1.5, rz: -0.75, c, seg: 10, rad: 6 });
        [-0.75, 0.75].forEach(a => k.ball(0.034, { x: 0.12 + cos(a) * r, y: 0.54 + sin(a) * r, z: 0.2, c, seg: 7 }));
      });
    },
    voice(k, c = 0x35b3a6) {
      const Z = 0.11;
      k.cut(
        S.poly(
          [
            [-0.6, 0.2],
            [-0.08, 0.2],
            [-0.3, 0],
            [0.2, 0.2],
            [0.6, 0.2],
            [0.6, 1.04],
            [-0.6, 1.04]
          ],
          0.26
        ),
        Z * 2,
        { c, bevel: 0.035, curve: 5 }
      );
      [-1, 1].forEach(d => {
        eye(k, { x: d * 0.2, y: 0.77, z: Z }, 0.075);
        cheek(k, { x: d * 0.37, y: 0.6, z: Z }, 0.07);
      });
      k.cut(half(0.17), 0.05, { y: 0.61, z: Z, c: 0x7c2130, side: 0x7c2130, bevel: 0.012, curve: 9 });
      k.ball(0.085, { y: 0.5, z: Z + 0.012, sy: 0.6, sz: 0.3, c: C.pink, seg: 10 });
    }, // a speech bubble that talks
    note(k, c = C.rose) {
      [
        [-0.26, 0.12],
        [0.24, 0.2]
      ].forEach(([x, y]) => {
        k.ball(0.17, { x, y: y + 0.02, rz: 0.35, sx: 1.15, sy: 0.8, sz: 0.75, c, seg: 15 });
        k.tube(
          [
            [x + 0.15, y + 0.06, 0],
            [x + 0.15, y + 0.72, 0]
          ],
          0.036,
          { c, seg: 2, rad: 8 }
        );
      });
      k.at({ x: 0.14, y: 0.84, rz: 0.16 }, q => {
        q.box(0.57, 0.13, 0.11, { mid: 1, r: 0.03, c });
        q.box(0.52, 0.07, 0.09, { mid: 1, y: -0.17, r: 0.025, c });
      });
    },
    friends(k) {
      [
        [-0.29, C.red, 0.2, 0.56],
        [0.31, C.blue, -0.22, 0.5]
      ].forEach(([x, c, ry, s], i) =>
        k.at({ x, ry, z: i * 0.06 }, q => {
          q.box(s, s, s, { r: 0.09, seg: 2, c });
          [-1, 1].forEach(d => {
            eye(q, { x: d * s * 0.2, y: s * 0.58, z: s / 2 }, 0.05);
            cheek(q, { x: d * s * 0.33, y: s * 0.4, z: s / 2 }, 0.042);
            q.ball(0.055, { x: d * s * 0.24, y: 0.035, z: s * 0.4, sy: 0.7, sz: 1.3, c: C.dark, seg: 7 });
          });
          smile(q, { y: s * 0.46, z: s / 2 + 0.004 }, 0.055, 0.013);
          if (i) q.add(puff(S.heart(0.2), 0.08, 5, 6), { y: s + 0.1, c: C.rose });
          else {
            q.tube(
              [
                [0, s - 0.02, 0],
                [0, s + 0.12, 0]
              ],
              0.02,
              { seg: 2, rad: 6 }
            );
            q.ball(0.055, { y: s + 0.15, c: C.yellow, seg: 9 });
          }
        })
      );
    },
    globe(k) {
      k.turn(
        [
          [0, 0],
          [0.28, 0],
          [0.3, 0.02],
          [0.29, 0.05],
          [0.12, 0.08],
          [0.05, 0.12],
          [0.05, 0.22],
          [0, 0.22]
        ],
        { seg: 22 }
      );
      k.at({ y: 0.64, rz: -0.38 }, q => {
        q.ball(0.38, { c: 0x4aa6e8, surf: SATIN, seg: 24 });
        const E = [0.38, 0.38, 0.38],
          L = (az, el, r, a = 1, b = 1) => q.ball(r, { ...on(0, 0, 0, E, az, el, -0.02), sx: a, sy: b, sz: 0.28, c: C.leaf, seg: 10 });
        [
          [-0.3, 0.42, 0.18, 1.25, 0.85],
          [-0.2, 0.12, 0.09],
          [-0.02, -0.24, 0.14, 0.8, 1.35],
          [0.95, 0.35, 0.16, 1.1, 0.8],
          [1.0, -0.1, 0.13, 0.85, 1.2],
          [1.5, 0.4, 0.16, 1.3],
          [-1.5, -0.2, 0.17],
          [2.4, 0.3, 0.18, 1.4],
          [3.2, -0.3, 0.15]
        ].forEach(a => L(...a));
        q.add(cap(0.386, 0.36, 14), { c: C.white });
        q.add(cap(0.386, 0.3, 12), { rx: PI, c: C.white });
        q.ring(0.45, 0.03, { arc: PI, rz: -PI / 2, surf: WOOD, seg: 20, rad: 7 });
        [-1, 1].forEach(d => q.ball(0.045, { y: d * 0.44, c: G1, surf: GOLD, seg: 8 }));
      });
    },
    question: (k, c = C.yellow) => k.word('?', 1.32, 0.28, { c, side: 0xe08f1a, bevel: 0.03 }),
    hand(k, c = C.red) {
      const w = 0xfff6e4,
        s = 0xdcc096;
      k.box(0.42, 0.2, 0.2, { r: 0.05, c });
      k.box(0.44, 0.06, 0.22, { y: 0.15, r: 0.025, c: C.white });
      k.box(0.46, 0.4, 0.2, { y: 0.19, r: 0.1, seg: 2, c: w });
      rod(
        k,
        [
          [-0.13, 0.5, 0],
          [-0.135, 0.72, 0],
          [-0.13, 0.98, 0]
        ],
        0.09,
        { c: w, seg: 5, rad: 12 }
      );
      [
        [0.03, 0.56],
        [0.15, 0.52]
      ].forEach(([x, y]) => k.ball(0.092, { x, y, z: 0.035, sy: 1.05, c: w, seg: 13 }));
      k.ball(0.075, { x: 0.215, y: 0.43, z: 0.02, sy: 1.2, c: w, seg: 11 });
      rod(
        k,
        [
          [-0.19, 0.3, 0.02],
          [-0.31, 0.4, 0.05],
          [-0.345, 0.52, 0.06]
        ],
        0.075,
        { c: w, seg: 5, rad: 10 }
      );
      [-0.045, 0.09].forEach(x =>
        k.tube(
          [
            [x, 0.5, 0.115],
            [x + 0.005, 0.42, 0.108]
          ],
          0.009,
          { c: s, seg: 2, rad: 5 }
        )
      );
    }
  };
  Object.entries({ red: 0xe5402c, blue: 0x2f86e0, yellow: 0xffc928, green: 0x43ab52 }).forEach(
    ([n, c]) => (M['b.' + n] = k => k.ball(0.46, { y: 0.46, c, surf: [0, 0.14, 0], seg: 26 }))
  );
  Object.assign(M, {
    // thick painted plywood shapes with bare wooden sides
    's.circle': k => k.cut(round(0.48, 40), 0.2, { y: 0.48, c: C.red, bevel: 0.035 }),
    's.square': k => k.cut(S.rect(0.88, 0.88, 0.05), 0.2, { y: 0.44, c: C.blue, bevel: 0.035, curve: 4 }),
    's.triangle': k =>
      k.cut(
        S.poly(
          [
            [-0.54, 0],
            [0.54, 0],
            [0, 0.92]
          ],
          0.06
        ),
        0.2,
        { c: C.green, bevel: 0.035, curve: 5 }
      ),
    's.star': k => k.cut(S.star(0.56, 0.27, 5, 0.04), 0.2, { y: 0.455, c: C.yellow, bevel: 0.03, curve: 3 }),
    's.heart': k => k.cut(S.heart(1), 0.2, { y: 0.5, c: C.pink, bevel: 0.035, curve: 12 })
  });
  times(5, i => (M['home' + i] = (k, c = C.orange) => P['home' + i](k, c)));

  /* ---------- finding a picture by name ---------- */
  // adds finished toy meshes to a model, in the colours they already have (glossy white when they have none)
  const merge = (k, o) => {
    const v = new T.Vector3(),
      nm = new T.Matrix3();
    o.updateMatrixWorld(true);
    o.traverse(q => {
      const a = q.geometry?.attributes,
        x = q.geometry?.index?.array;
      if (!a) return;
      const m = k.stack[k.stack.length - 1].clone().multiply(q.matrixWorld),
        n = a.position.count,
        base = k.P.length / 3;
      nm.getNormalMatrix(m);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(m);
        k.P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
        k.N.push(v.x, v.y, v.z);
        a.color ? k.K.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)) : k.K.push(0.92, 0.98, 1);
        a.surf ? k.F.push(a.surf.getX(i), a.surf.getY(i), a.surf.getZ(i)) : k.F.push(0, 0.06, 0.06);
      }
      for (let i = 0; i < (x ? x.length : n); i++) k.I.push(base + (x ? x[i] : i));
    });
  };
  const animals = {},
    stops = {},
    same = { music: 'note', sound: 'speaker', ear: 'voice', online: 'globe', watermelon: 'melon' };
  [...Object.keys(Toys.ANIMALS), 'owl'].forEach(n => (animals[n] = Object.assign(() => Toys.animal(n).g, { group: true })));
  [
    'gate',
    'quiz',
    'wheel',
    'picnic',
    'lemonade',
    'carwash',
    'magic',
    'post',
    'toys',
    'mango',
    'balloon',
    'cake',
    'burger',
    'icecream',
    'rocket',
    'gift'
  ].forEach(
    n =>
      (stops[n] = P.live[n]
        ? k => {
            const l = P.live[n]();
            l.userData.tick(1);
            P[n](k);
            merge(k, l);
          }
        : P[n])
  );
  const pic = name => {
    const id = String(name);
    return (
      M[id] ||
      animals[id] ||
      stops[id] ||
      M[same[id]] ||
      (id.startsWith('at.') && stops[id.slice(3)]) ||
      (id.startsWith('g.') && M[id.slice(2)]) ||
      M.star
    );
  };
  const FRONT = { az: 0.26, el: 0.15 },
    LOW = { az: 0.36, el: 0.22 },
    VIEW = {
      hand: { az: 0.22, el: 0.1 },
      sponge: { az: 0.4, el: 0.5 },
      lunch: { az: 0.4, el: 0.5 },
      dropped: { az: 0.4, el: 0.3 },
      book: { az: 0.3, el: 0.5 }
    }; // the best side for a photo
  [
    's.circle',
    's.square',
    's.triangle',
    's.star',
    's.heart',
    'star',
    'heart',
    'coin',
    'sun',
    'moon',
    'question',
    'note',
    'medal',
    'voice',
    'rolled',
    'moonsleep'
  ].forEach(n => (VIEW[n] = FRONT));
  [
    'balloon',
    'g.balloon',
    'clock',
    'cloud',
    'umbrella',
    'rain',
    'flower',
    'pocket',
    'trophy',
    'race',
    'speaker',
    'teddy',
    'icecream',
    'cup',
    'hat',
    'rocket',
    'ride',
    'bee',
    'duck',
    'friends',
    'globe',
    'tree',
    'crayon',
    'carrot'
  ].forEach(n => (VIEW[n] = LOW));
  const make = (id, colour) => {
    const f = pic(id);
    return f.group ? f() : Toys.kit(k => f(k, colour), { ao: 0.3, low: 0.8 });
  };
  return { ...M, pic, make, VIEW, ids: Object.keys(M) };
})();
