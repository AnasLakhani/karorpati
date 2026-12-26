// show.js: the quiz show. A round stage with an arch of bulbs, the owl at its desk and the child's own animal in the hot seat.
// The question board is a painted plank in the page. What comes in from other devices is only ever shown as text.
const Show = (() => {
  const T = THREE,
    { C, S, PI, V3, CLOTH, GOLD, WOOD, ANIMALS } = Toys,
    { times, arch } = Places,
    { mix } = World,
    { el, esc, still } = UI;
  const TOP = 0.42,
    SEAT = 2.02,
    ABC = 'ABCD',
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    soft = t => t * t * (3 - 2 * t);

  /* ---------- the stage ---------- */
  const shades = (a, b) => times(9, i => new T.Color(a).lerp(new T.Color(b), i / 8).getHex()),
    RED = shades(0x861a14, 0xe0432f),
    BACK = shades(0x5d1220, 0xa92a2c);
  // hanging cloth with n round folds. at(u, v) gives x, y and the depth of the fold; u runs across, v from top to bottom
  function cloth(k, at, n, c, { deep = 0.2, rows = 10, back } = {}) {
    const P = [],
      I = [],
      w = n * 8;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= w; i++) {
        const u = i / w,
          [x, y, d = 1] = at(u, j / rows);
        P.push(x, y, Math.abs(Math.sin(u * PI * n)) ** 0.75 * deep * d);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < w; i++) {
        const a = j * (w + 1) + i,
          b = a + w + 1;
        back ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    k.add(g, { c: C.red, surf: CLOTH, by: (x, y, z) => c[Math.round(clamp((z / deep) * 1.15) * 8)] });
  }
  const bez = (a, b, c, t) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
  const HOLE = { r: 2.72, up: 1.95 },
    BOW = { r: 3.02, up: 1.95 }; // the opening of the arch, and the line its bulbs sit on
  function drape(k, d) {
    // one half of the stage curtain, gathered to the side
    const tie = TOP + 1.42;
    cloth(
      k,
      (u, v) => {
        const a = mix(PI / 2, 0.12, u),
          r = HOLE.r + 0.14,
          x0 = Math.cos(a) * r,
          y0 = TOP + HOLE.up + Math.sin(a) * r,
          xt = mix(2.02, 2.74, u),
          e = 0.66;
        if (v < e) {
          const t = v / e;
          return [d * bez(x0, mix(x0, xt, 0.3), xt, t), bez(y0, mix(y0, tie, 0.82), tie, t), 1 - t * 0.45];
        }
        const t = (v - e) / (1 - e);
        return [d * mix(xt, mix(1.66, 2.86, u), t ** 0.7), mix(tie, TOP, t), 0.55 + t * 0.5];
      },
      8,
      RED,
      { rows: 18, back: d < 0 }
    );
    k.tube(
      [
        [d * 1.98, tie + 0.08, 0.02],
        [d * 2.18, tie - 0.05, 0.24],
        [d * 2.5, tie - 0.03, 0.26],
        [d * 2.82, tie + 0.14, 0.06]
      ],
      0.062,
      { c: C.gold, surf: GOLD, seg: 14 }
    );
    k.turn(
      [
        [0, 0],
        [0.07, 0.02],
        [0.05, 0.2, 0.03],
        [0.075, 0.26, 0.03],
        [0, 0.32]
      ],
      { x: d * 2.1, y: tie - 0.36, z: 0.27, c: C.gold, surf: GOLD, seg: 12 }
    );
  }
  const spray = (set, w, h, f) =>
    set.own(
      World.canvasTex(w, h, (x, W, H) => {
        const d = x.createImageData(W, H);
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) {
            const q = (j * W + i) * 4;
            d.data[q] = d.data[q + 1] = d.data[q + 2] = f((i + 0.5) / W, (j + 0.5) / H) * 255;
            d.data[q + 3] = 255;
          }
        x.putImageData(d, 0, 0);
      })
    ); // a soft spot of light
  const glow = (set, map, o = {}) =>
    set.own(new T.MeshBasicMaterial({ map, blending: T.AdditiveBlending, transparent: true, depthWrite: false, ...o }));

  function build(kind) {
    const set = World.makeSet({ wall: 0x3a1018, floor: null, reach: 9 }),
      add = (fn, x, y, z, o = { ao: 0 }) => set.add(fn, x, y, z, 0, 1, o);
    const fl = new T.Mesh(set.own(new T.PlaneGeometry(80, 44)), set.mat({ color: 0x35539c, roughness: 0.75 }));
    fl.rotation.x = -PI / 2;
    fl.position.z = 10;
    fl.receiveShadow = true;
    set.scene.add(fl);
    add(
      k => {
        cloth(k, (u, v) => [mix(-17, 17, u), mix(13, 0, v)], 46, BACK, { deep: 0.34, rows: 3 });
      },
      0,
      0,
      -5.2
    );
    // the round stage with its painted sun
    add(
      k => {
        k.turn(
          [
            [0, 0],
            [4.75, 0, 0.04],
            [4.7, 0.2, 0.05],
            [0, 0.2]
          ],
          { seg: 72 }
        );
        k.turn(
          [
            [0, 0.2],
            [4.36, 0.2],
            [4.36, TOP, 0.05],
            [0, TOP]
          ],
          { c: C.cream, seg: 72 }
        );
        times(20, i =>
          k.turn(
            [
              [4.06, TOP + 0.004],
              [1.62, TOP + 0.004]
            ],
            { a: (i / 20) * PI * 2, len: PI / 10, seg: 4, c: i % 2 ? C.blue : 0x7cc0ee }
          )
        );
        k.turn(
          [
            [1.62, TOP + 0.004],
            [0, TOP + 0.004]
          ],
          { seg: 40, c: C.white }
        );
        k.cut(S.star(1.36, 0.68, 5, 0.1), 0.03, { rx: -PI / 2, y: TOP + 0.01, c: C.yellow, side: C.yellow, bevel: 0.008 });
      },
      0,
      0,
      0,
      { ao: 0.5, low: 0.72 }
    );
    // the arch, the night behind it and the curtain
    add(
      k => {
        k.at({ y: TOP }, q => {
          const s = arch(6.6, BOW.up + 3.3),
            h = arch(HOLE.r * 2, HOLE.up + HOLE.r);
          s.holes.push(new T.Path(h.getPoints(40)));
          q.cut(s, 0.5, { c: C.yellow, bevel: 0.05, curve: 40 });
          q.cut(arch(6, BOW.up + 3), 0.08, { z: -0.42, c: 0x27366f, side: 0x27366f, curve: 36 });
          [-1, 1].forEach(d => q.box(0.86, 0.34, 0.8, { x: d * 3.02, r: 0.06, c: C.white }));
          [
            [-1.5, 2.5, 0.17],
            [1.62, 2.7, 0.13],
            [-0.95, 3.7, 0.12],
            [1.12, 3.62, 0.18],
            [-1.75, 1.5, 0.11],
            [1.8, 1.6, 0.12],
            [-1.16, 0.95, 0.1],
            [1.24, 0.8, 0.1]
          ].forEach(([x, y, r]) =>
            q.cut(S.star(r, r * 0.5, 5, 0.03), 0.05, { x, y, z: -0.34, rz: x, c: C.lemon, side: C.lemon, bevel: 0.01 })
          );
        });
        [-1, 1].forEach(d => k.at({ z: -0.2 }, q => drape(q, d)));
      },
      0,
      0,
      -2.3
    );
    const mark = add(k => k.word('?', 3.7, 0.46, { c: C.yellow, bevel: 0.022 }), 0, TOP + 0.02, -1.7);
    // the owl's desk and the hot seat
    add(
      k => {
        k.at({ x: -SEAT, y: TOP, z: -0.12 }, q =>
          q.turn(
            [
              [0, 0],
              [0.62, 0, 0.03],
              [0.62, 0.34, 0.04],
              [0, 0.34]
            ],
            { seg: 32 }
          )
        );
        k.at({ x: -SEAT + 0.1, y: TOP, z: 1.0, ry: 0.16 }, q => {
          q.turn(
            [
              [0, 0],
              [0.8, 0, 0.03],
              [0.86, 0.62, 0.02],
              [0, 0.62]
            ],
            { c: C.teal, seg: 40 }
          );
          q.turn(
            [
              [0, 0.62],
              [1.02, 0.62, 0.04],
              [1.02, 0.74, 0.04],
              [0, 0.74]
            ],
            { seg: 40 }
          );
          q.cut(S.star(0.27, 0.135, 5, 0.04), 0.06, { y: 0.31, z: 0.85, rx: 0.09, c: C.yellow, side: C.yellow, bevel: 0.012 });
          [-1, 1].forEach(d =>
            q.cut(S.star(0.13, 0.065, 5, 0.02), 0.05, {
              x: d * 0.52,
              y: 0.33,
              z: 0.67,
              ry: d * 0.66,
              c: C.white,
              side: C.white,
              bevel: 0.01
            })
          );
          q.at({ x: 0.42, y: 0.74, z: 0.3 }, p => {
            p.peg(0.13, 0.03, { c: C.dark });
            p.turn(
              [
                [0, 0.03],
                [0.11, 0.03],
                [0.1, 0.09, 0.05],
                [0, 0.13]
              ],
              { c: C.gold, surf: GOLD, seg: 18 }
            );
            p.ball(0.024, { y: 0.14, c: C.gold, surf: GOLD, seg: 8 });
          });
          q.box(0.36, 0.045, 0.26, { x: -0.34, y: 0.74, z: 0.42, ry: 0.25, r: 0.015, c: C.white });
          q.box(0.36, 0.02, 0.26, { x: -0.32, y: 0.785, z: 0.43, ry: 0.1, r: 0.01, c: C.red });
        });
        k.at({ x: SEAT, y: TOP, z: 0.1 }, q => {
          q.turn(
            [
              [0, 0],
              [0.6, 0, 0.04],
              [0.54, 0.1, 0.04],
              [0.13, 0.17, 0.06],
              [0.1, 0.6, 0.04],
              [0.24, 0.7, 0.05],
              [0, 0.7]
            ],
            { seg: 32 }
          );
          q.ring(0.33, 0.036, { y: 0.36, rx: PI / 2, c: C.gold, surf: GOLD, seg: 30 });
          times(4, i =>
            q.tube(
              [
                [Math.sin((i * PI) / 2 + 0.8) * 0.1, 0.3, Math.cos((i * PI) / 2 + 0.8) * 0.1],
                [Math.sin((i * PI) / 2 + 0.8) * 0.33, 0.36, Math.cos((i * PI) / 2 + 0.8) * 0.33]
              ],
              0.024,
              { c: C.gold, surf: GOLD, seg: 3 }
            )
          );
          q.turn(
            [
              [0, 0.68],
              [0.52, 0.68, 0.03],
              [0.52, 0.76, 0.03],
              [0, 0.76]
            ],
            { c: C.gold, surf: GOLD, seg: 34 }
          );
          q.turn(
            [
              [0, 0.74],
              [0.54, 0.74, 0.05],
              [0.57, 0.87, 0.09],
              [0.46, 0.97, 0.1],
              [0, 0.98]
            ],
            { c: C.red, surf: CLOTH, seg: 34 }
          );
        });
      },
      0,
      0,
      0
    );
    const owl = set.actor('owl', -SEAT, TOP + 0.34, -0.12, 0.42, 1.2),
      guest = set.actor(kind, SEAT, TOP + 0.97, 0.1, -0.42, 1.2),
      crowd = [];
    // friends on two benches, for screens wide enough to see them
    if (innerWidth > 760) {
      const list = Object.keys(ANIMALS).filter(a => a !== kind);
      [-1, 1].forEach((d, i) => {
        set.add(
          k => {
            k.box(2.9, 0.5, 0.9, { r: 0.06 });
            k.box(3.1, 0.12, 1.02, { y: 0.5, r: 0.05, c: d < 0 ? C.teal : C.blue });
          },
          d * 6.3,
          0,
          -2.9,
          d * -0.34
        );
        [-1, 1].forEach((e, j) =>
          crowd.push(
            set.actor(list[i * 2 + j], d * 6.3 + e * 0.72 * Math.cos(0.34), 0.62, -2.9 + d * e * 0.72 * Math.sin(0.34), d * -0.5, 1.05)
          )
        );
      });
    }
    // wooden stars on strings; they sway a little
    const stars = [
      [-3.35, 5.05, 0.3],
      [3.4, 5.35, 0.24],
      [-4.75, 3.95, 0.36],
      [4.8, 3.5, 0.3],
      [-6.4, 4.5, 0.26],
      [6.5, 4.35, 0.38],
      [-7.9, 3.7, 0.34],
      [8.1, 3.9, 0.28]
    ].map(([x, y, r], i) => {
      const m = add(
        k => {
          k.box(0.02, 12 - y, 0.02, { y: y - 12 + r, r: 0.004, c: C.wood });
          k.cut(S.star(r, r * 0.5, 5, r * 0.2), 0.1, { y: y - 12, c: i % 3 ? C.yellow : C.white, side: C.wood, bevel: 0.02 });
        },
        x,
        12,
        -3.9 - (i % 2) * 0.4
      );
      return m;
    });
    // warm bulbs: a ball and a soft halo each, drawn in two calls; the arch first, then the rim of the stage
    const at = [],
      len = BOW.up * 2 + PI * BOW.r,
      n = 25,
      rim = 27;
    times(n, i => {
      const s = (i / (n - 1)) * len - BOW.up;
      at.push(
        s < 0
          ? [-BOW.r, TOP + 0.42 + (s + BOW.up) * 0.87, -1.99, 1]
          : s > PI * BOW.r
            ? [BOW.r, TOP + 0.42 + (len - BOW.up - s) * 0.87, -1.99, 1]
            : [-Math.cos(s / BOW.r) * BOW.r, TOP + BOW.up + Math.sin(s / BOW.r) * BOW.r, -1.99, 1]
      );
    });
    times(rim, i => {
      const x = (i / (rim - 1) - 0.5) * 8.5;
      at.push([x, 0.31, Math.sqrt(4.39 ** 2 - x * x), 0.4]);
    });
    const halo = spray(set, 64, 64, (u, v) => Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 2.2 * 0.75),
      ball = new T.InstancedMesh(set.own(new T.SphereGeometry(0.088, 14, 10)), set.own(new T.MeshBasicMaterial()), at.length),
      ring = new T.InstancedMesh(set.own(new T.PlaneGeometry(0.95, 0.95)), glow(set, halo), at.length),
      M = new T.Matrix4(),
      K = new T.Color(),
      OFF = new T.Color(0xa8641c),
      LIT = new T.Color(0xfff3c4),
      WARM = new T.Color(0xffb84a);
    at.forEach(([x, y, z], i) => {
      ball.setMatrixAt(i, M.makeTranslation(x, y, z));
      ring.setMatrixAt(i, M.makeTranslation(x, y, z + 0.1));
    });
    [ball, ring].forEach(m => {
      set.own(m);
      m.frustumCulled = false;
      set.scene.add(m);
    });
    ring.renderOrder = 3;
    const shine = f => {
      at.forEach(([, , , q], i) => {
        const b = f(i < n ? i / (n - 1) : (i - n) / (rim - 1), i);
        ball.setColorAt(i, K.copy(OFF).lerp(LIT, b));
        ring.setColorAt(i, K.copy(WARM).multiplyScalar(b * b * 0.8 * q));
      });
      ball.instanceColor.needsUpdate = ring.instanceColor.needsUpdate = true;
    };
    // two soft beams from above, and the lamps that light the owl and the guest
    const beam = spray(set, 128, 128, (u, v) => {
        const w = mix(0.07, 0.48, v),
          d = Math.abs(u - 0.5) / w;
        return d < 1 ? soft(1 - d) * (1 - v) ** 0.7 * soft(Math.min(1, v * 9)) : 0;
      }),
      rays = glow(set, beam, { color: 0xffe2a8 }),
      sheet = set.own(new T.PlaneGeometry(3.6, 7).translate(0, -3.5, 0));
    const spots = [-1, 1].map(d => {
      const b = new T.Mesh(sheet, rays);
      b.position.set(d * 0.9, 7.6, 0.75);
      b.rotation.z = d * 0.21;
      b.renderOrder = 4;
      set.scene.add(b);
      const s = new T.SpotLight(0xffe6b8, 1, 0, 0.3, 1, 0);
      s.position.set(d * 4, 8.5, 6);
      s.target.position.set(d * SEAT, 1.6, 0);
      set.scene.add(s, s.target);
      return s;
    });
    const dim = k => {
      set.sun.intensity = mix(2.15, 0.42, k);
      set.hemi.intensity = mix(0.78, 0.24, k);
      spots.forEach(s => (s.intensity = mix(0.45, 2.5, k)));
      rays.opacity = mix(0.3, 0.62, k);
    };
    // the bulbs glow, chase each other or are merry; never faster than about once a second
    const st = { mode: 'glow', dark: 0, to: 0, t: 0 };
    dim(0);
    shine(() => 0.8);
    set.tick = (dt, t) => {
      st.t += dt;
      const m = World.quiet ? '' : st.mode,
        a = st.t;
      shine((u, i) =>
        m === 'chase'
          ? 0.1 + 0.9 * Math.max(0, Math.cos((u * 3 - a * 0.95) * PI * 2)) ** 1.6
          : m === 'merry'
            ? 0.56 + 0.44 * Math.sin(a * 5.4 + (i % 2) * PI)
            : m === 'glow'
              ? 0.74 + 0.2 * Math.sin(a * 1.1 - u * 9)
              : 0.8
      );
      if (Math.abs(st.dark - st.to) > 0.002) dim((st.dark += (st.to - st.dark) * Math.min(1, dt * 4)));
      if (!World.quiet) stars.forEach((s, i) => (s.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.012));
    };
    return { set, owl, guest, crowd, mark, st };
  }

  /* ---------- pictures for the board ---------- */
  const D =
    'M6.9 -1.7Q6.6 .6 6.2 4.9Q5.8 9.2 5.3 14.8Q4.9 20.5 4.4 26.7Q3.9 32.9 3.5 39Q3 45.1 2.6 50.4Q2.3 55.7 2 59.6Q1.7 63.4 1.6 65Q4 65.2 7.5 65.5Q11 65.8 15 66Q18.9 66.3 22.6 66.3Q32 66.3 38.7 64.4Q45.3 62.6 49.4 58.6Q53.6 54.5 55.5 47.9Q57.4 41.3 57.4 31.8Q57.4 21 54.4 14.3Q51.4 7.7 45.2 4.2Q39 .7 29.4 -.5Q19.9 -1.7 6.9 -1.7M25.6 19.1Q30.1 19.1 32.5 20.4Q35 21.7 36 24.2Q37 26.7 37 30.1Q37 34.4 36 38.8Q35 43.1 32.7 46Q30.5 49 26.7 49Q25.9 49 25.1 49Q24.2 49 23.7 48.9Q24 44.8 24.3 39.5Q24.7 34.2 25 28.8Q25.4 23.4 25.6 19.1'; // from Grandstander Black, like the letters in toys.js
  const glyphD = () => {
    const [a, b] = D.split('M')
      .slice(1)
      .map((d, i) => {
        const p = i ? new T.Path() : new T.Shape();
        d.split('Q').forEach((s, j) => {
          const n = s
            .trim()
            .split(' ')
            .map(v => v / 100);
          j ? p.quadraticCurveTo(...n) : p.moveTo(...n);
        });
        return p;
      });
    a.holes.push(b);
    return { shapes: [a] };
  };
  let tiles;
  const letters = () =>
    (tiles ||= [...ABC].map(ch =>
      World.thumb(k => (ch === 'D' ? glyphD() : Toys.glyph(ch)).shapes.forEach(s => k.add(Toys.cut(s, 0.22, 0.03, 6))), {
        az: -0.24,
        el: 0.26,
        size: 128,
        pad: 0.03
      })
    )); // cut from beech
  const pic = id => {
    try {
      const s = World.pic(String(id));
      if (/^data:/.test(s)) return s;
    } catch {}
    return World.pic('star');
  };
  const ICON = {
    ear: 'M160,32.25V223.69a8.29,8.29,0,0,1-3.91,7.18,8,8,0,0,1-9-.56l-65.57-51A4,4,0,0,1,80,176.16V79.84a4,4,0,0,1,1.55-3.15l65.57-51a8,8,0,0,1,10,.16A8.27,8.27,0,0,1,160,32.25ZM60,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H60a4,4,0,0,0,4-4V84A4,4,0,0,0,60,80Zm126.77,20.84a8,8,0,0,0-.72,11.3,24,24,0,0,1,0,31.72,8,8,0,1,0,12,10.58,40,40,0,0,0,0-52.88A8,8,0,0,0,186.74,100.84Zm40.89-26.17a8,8,0,1,0-11.92,10.66,64,64,0,0,1,0,85.34,8,8,0,1,0,11.92,10.66,80,80,0,0,0,0-106.66Z',
    lock: 'M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96Z',
    go: 'M237.66,133.66l-96,96A8,8,0,0,1,128,224V184H48a16,16,0,0,1-16-16V88A16,16,0,0,1,48,72h80V32a8,8,0,0,1,13.66-5.66l96,96A8,8,0,0,1,237.66,133.66Z',
    tick: 'M243.31,90.91l-128.4,128.4a16,16,0,0,1-22.62,0l-71.62-72a16,16,0,0,1,0-22.61l20-20a16,16,0,0,1,22.58,0L104,144.22l96.76-95.57a16,16,0,0,1,22.59,0l19.95,19.54A16,16,0,0,1,243.31,90.91Z'
  }; // Phosphor icons, MIT
  const icon = n => `<svg class="ic" viewBox="0 0 256 256" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

  /* ---------- the board ---------- */
  let on = null; // everything that belongs to the show that is open
  const flat = matchMedia('(orientation: landscape) and (max-height: 540px)'),
    wide = matchMedia('(min-width: 900px) and (min-height: 541px)');
  const VIEW = { x: 0, y: 2.1, z: 0, w: 6.8, h: 4.4, p: 0.17, a: 0 },
    $ = s => on.root.querySelector(s),
    all = s => [...on.root.querySelectorAll(s)];
  const nameOf = (q, k) => (q.pics ? Quiz.name(q.a[k]) : q.a[k]),
    coins = n => (n === 1 ? '1 coin' : n + ' coins');
  function clean(q) {
    // only text and small numbers get through
    const a = (Array.isArray(q?.a) ? q.a : []).slice(0, 4).map(String),
      n = v => clamp(Math.round(v) || 0, 0, 10),
      s = Array.isArray(q?.show) ? q.show : 0;
    return {
      id: String(q?.id),
      t: String(q?.t ?? ''),
      a,
      k: clamp(q?.k | 0, 0, a.length - 1),
      pics: !!q?.pics,
      show: s && [String(s[0]), n(s[1]), n(s[2])],
      row: Array.isArray(q?.row) ? q.row.slice(0, 7).map(String) : 0
    };
  }
  const imgs = (id, n) => `<img src="${pic(id)}" alt="">`.repeat(n);
  const see = q =>
    q.show
      ? `<div class="see" role="img" aria-label="${esc(q.show.slice(1).filter(Boolean).join(' and '))}"><span class="tray" style="--n:${q.show[1]}">${imgs(q.show[0], q.show[1])}</span>${q.show[2] ? `<b>+</b><span class="tray" style="--n:${q.show[2]}">${imgs(q.show[0], q.show[2])}</span>` : ''}</div>`
      : q.row
        ? `<div class="see" role="img" aria-label="${esc(q.row.map(v => Quiz.name(v)).join(', '))}"><span class="tray" style="--n:${q.row.length + 1}">${q.row.map(v => imgs(v, 1)).join('')}<i>?</i></span></div>`
        : '';
  function ladder(me, done, step) {
    // three rungs with the prizes; the child's animal stands on one of them
    $('.lad').innerHTML = Engine.QUIZ.map(
      (c, i) =>
        `<li class="${i < done ? 'done' : i === me ? 'now' : ''}"${i === me ? ' aria-current="step"' : ''}>${i === me ? `<img class="me${step ? ' step' : ''}" src="${on.face}" alt="">` : ''}<img src="${pic('coin')}" alt=""><b>${c}</b>${i < done ? icon('tick') : ''}</li>`
    ).join('');
  }
  const pile = n => {
    const r = [];
    let left = clamp(n | 0, 0, 15),
      w = 1;
    while (left > 0) {
      r.push(Math.min(w, left));
      left -= w++;
    }
    return `<span class="pile">${r.map(k => `<span>${`<img src="${pic('coin')}" alt="">`.repeat(k)}</span>`).join('')}</span>`;
  }; // 3, 6 and 10 coins make neat heaps
  function foot(html) {
    $('.foot').innerHTML = html;
  }
  const line = (text, img, dots) =>
    `<p class="line">${img ? `<img src="${img}" alt="">` : ''}<span>${esc(text)}${dots ? '<i class="dots"><i></i><i></i><i></i></i>' : ''}</span></p>`;
  function says(text) {
    const b = $('.says');
    b.hidden = !text;
    b.firstElementChild.textContent = text;
    b.classList.remove('pop');
    hug();
    b.classList.add('pop');
  }
  function hug() {
    // a sentence in two lines: the bubble is only as wide as they are, so that it does not hide the child in the chair
    const p = $('.says p'),
      r = document.createRange();
    p.style.width = '';
    r.selectNodeContents(p);
    const k = p.offsetWidth / p.getBoundingClientRect().width || 1; // while it pops up it is still small
    p.style.width = Math.ceil(r.getBoundingClientRect().width * k) + 2 * parseFloat(getComputedStyle(p).paddingLeft) + 1 + 'px';
  }
  function controls() {
    // below the answers: help, and the button that locks the answer in
    foot(
      (on.hint ? `<button class="btn white help"><img src="${World.face('owl')}" alt=""><span>Ask the owl</span></button>` : '') +
        (on.pick < 0 ? line('Tap your answer') : `<button class="btn green big lock">${icon('lock')}<span>Lock it in</span></button>`)
    );
    if (on.hint) $('.help').onclick = help;
    if (on.pick >= 0) $('.lock').onclick = lock;
  }
  function fit() {
    // the largest letters that fit; nothing ever scrolls
    if (!on || !on.root.querySelector('h2')) return;
    if (!$('.says').hidden) hug();
    const b = $('.board'),
      h2 = $('h2'),
      tx = all('.tx'),
      big = innerWidth >= 600 && !flat.matches,
      tiny = on.q?.a.every(a => a.length < 5),
      top = flat.matches ? innerHeight : innerHeight * (wide.matches ? 0.54 : innerHeight < 700 ? 0.69 : 0.62),
      set = (k, v) => b.style.setProperty(k, v + 'px');
    const lines = (e, s) => Math.round(e.offsetHeight / s / 1.08),
      try_ = (list, max) =>
        list.some(a => {
          set('--a', a);
          return tx.every(e => e.scrollWidth <= e.clientWidth + 1 && lines(e, a) <= max);
        });
    const words = (max = 99) => {
      const upto = list => list.filter(a => a <= max);
      try_(upto([...(tiny ? [big ? 50 : 44, 40, 36, 32] : []), ...(big ? [32, 30, 28, 26, 24, 22] : [28, 26, 24, 22, 20, 19, 18])]), 2) ||
        try_(upto(big ? [26, 24, 22] : [25, 24, 22, 20, 19, 18]), 3); // two lines if possible, else three
    };
    b.style.removeProperty('--row');
    words();
    const body = $('.body'),
      ask = most =>
        (big ? [40, 38, 36, 34, 32, 30, 28, 26] : [32, 30, 28, 26, 25, 24, 23, 22, 21, 20]).some(s => {
          set('--q', s);
          return (
            s >= most &&
            h2.offsetHeight < s * 1.12 * 3.3 &&
            b.offsetHeight <= top &&
            b.scrollHeight <= b.clientHeight + 1 &&
            body.scrollHeight <= body.clientHeight + 1
          );
        });
    if (flat.matches)
      // on low screens the answers give way too, but they stay big enough for a finger
      [84, 74, 64, 56, 50, 46].some(r => {
        set('--row', r);
        return (r > 64 ? [99] : [99, 25, 22, 20, 18]).some(a => {
          words(a);
          return ask(r > 64 ? 28 : r > 50 ? 23 : 20);
        });
      });
    else ask(0);
    pads();
  }
  function pads() {
    // tells the camera which part of the screen is free
    if (!on) return;
    const b = $('.board'),
      s = b.hidden,
      m = !s && flat.matches && document.getElementById('menu')?.getBoundingClientRect(); // it hangs in the corner, beside the notch
    on.pad = {
      l: m ? m.left : 0,
      t: m ? m.bottom : 0, // room for what the owl says
      r: !s && flat.matches ? innerWidth - b.offsetLeft : 0,
      b: !s && !flat.matches ? innerHeight - b.offsetTop : 0
    };
  }
  function place() {
    // keeps the speech bubble over the owl
    Object.assign(World.pad, on.pad);
    const b = $('.says');
    if (b.hidden) return;
    const p = World.toScreen(V3(-SEAT, TOP + 2.36, 0)),
      w = b.offsetWidth,
      h = b.offsetHeight,
      m = document.getElementById('menu')?.getBoundingClientRect(),
      free = World.W - on.pad.r,
      y = Math.max(8, p.y - h - 12),
      beside = m?.width && m.left < free && y < m.bottom + 6, // the pause button is in the same row
      left = m?.width && m.left < free / 2,
      start = left ? (beside ? m.right + 8 : m.left) : 8,
      stop = beside && !left ? m.left - 8 : free - 8,
      x = clamp(p.x - w * 0.3, start, Math.max(start, stop - w));
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    b.style.setProperty('--tail', Math.round(clamp(p.x - x, 26, w - 26)) + 'px');
  }

  /* ---------- the show ---------- */
  function open(who = {}) {
    close();
    const kind = ANIMALS[who.kind] ? who.kind : 'tiger',
      root = el(
        `<section id="show" aria-label="Quiz show"><div class="says" role="status" hidden><p></p></div><div class="board" hidden><div class="bar"><ol class="lad" aria-label="Prizes"></ol><button class="ear" aria-label="Hear the question again">${icon('ear')}</button></div><div class="body"></div><div class="foot"></div></div></section>`
      );
    on = {
      ...build(kind),
      root,
      kind,
      lvl: who.lvl | 0,
      name: ANIMALS[kind].name,
      face: World.face(kind),
      q: null,
      n: 0,
      pick: -1,
      gone: [],
      hint: false,
      live: false,
      wait: null,
      voice: 0,
      pad: { l: 0, r: 0, t: 0, b: 0 },
      off: []
    };
    letters();
    World.face('owl');
    document.body.append(root);
    $('.ear').onclick = () => {
      Sound.unlock();
      Sound.play('tap');
      read();
    };
    on.off.push(World.every(place));
    addEventListener('keydown', key);
    addEventListener('resize', fit);
    on.off.push(() => {
      removeEventListener('keydown', key);
      removeEventListener('resize', fit);
    });
    on.set.look(VIEW, true);
    Object.assign(World.pad, on.pad);
    World.stage(on.set);
    Sound.music('quiz');
  }
  function close() {
    if (!on) return;
    const o = on;
    on = null;
    o.off.forEach(f => f());
    o.root.remove();
    Sound.hush();
    World.stage(null);
    o.set.free();
    UI.padding();
  }

  async function read() {
    // the owl reads the question, then the answers, while each plank lifts a little
    const o = on,
      me = ++o.voice,
      q = o.q,
      t0 = performance.now();
    if (!q && !o.offer) return;
    await Sound.say(o.offer || q.t);
    if (o.offer || q.pics || o.lvl > 1 || !o.live || performance.now() - t0 < 300) return;
    for (let i = 0; i < q.a.length; i++) {
      if (on !== o || o.voice !== me) return;
      if (o.gone.includes(i)) continue;
      const b = all('.a')[i];
      b.classList.add('said');
      await Sound.say(ABC[i] + '. ' + q.a[i] + '.');
      b.classList.remove('said');
    }
  }
  function ask(q, { n = 0, hint = false, live = false } = {}) {
    return new Promise(done => {
      if (!on) return;
      q = clean(q);
      const same = on.q && on.q.id === q.id && !on.offer;
      Object.assign(on, { hint: live && !!hint, live, wait: live ? done : null });
      if (!same) {
        Object.assign(on, { q, n: clamp(n | 0, 0, 2), pick: -1, gone: [], offer: '' });
        ladder(on.n, on.n, on.n > 0);
        const b = $('.board');
        b.className = `board n${q.a.length}${q.pics ? ' pics' : ''}${q.show || q.row ? ' has' : ''}`;
        b.hidden = false;
        void b.offsetWidth;
        b.classList.add('up');
        $('.body').innerHTML =
          `<h2>${esc(q.t)}</h2>${see(q)}<div class="ans">${q.a.map((a, i) => `<button class="a a${i}" aria-pressed="false" aria-label="${ABC[i]}: ${esc(nameOf(q, i))}"><span class="lt"><img src="${letters()[i]}" alt=""></span>${q.pics ? `<img class="p" src="${pic(a)}" alt="">` : `<span class="tx">${esc(a)}</span>`}</button>`).join('')}</div>`;
        all('.a').forEach((b, i) => (b.onclick = () => choose(i)));
        mood('glow');
        on.set.look({ ...VIEW, ease: 2.4 });
        says(
          [
            `Hello ${on.name}! For ${coins(Engine.QUIZ[0])}:`,
            `Now for ${coins(Engine.QUIZ[1])}!`,
            `The last one, for ${coins(Engine.QUIZ[2])}!`
          ][on.n]
        );
      }
      all('.a').forEach((b, i) => {
        b.disabled = !live || on.gone.includes(i);
      });
      live ? controls() : wait();
      fit();
      if (!same) read();
    });
  }
  function next() {
    // the question on the board is over. The new one follows at once, unless a quick friend on another device has answered it already
    if (on) Object.assign(on, { n: clamp(on.n + 1, 0, 2), q: null, offer: '', pick: -1, gone: [] });
  }
  const mood = m => {
    on.st.mode = m;
    on.st.to = m === 'chase' ? 1 : 0;
  };
  function light(k) {
    all('.a').forEach((b, i) => {
      b.classList.toggle('on', i === k);
      b.setAttribute('aria-pressed', i === k);
    });
    $('.ans')?.classList.toggle('some', k >= 0);
  }
  function choose(k) {
    if (!on?.wait || on.gone.includes(k)) return;
    Sound.unlock();
    Sound.play('tap');
    on.voice++;
    on.pick = k;
    light(k);
    controls();
    says('Shall I lock it in?');
    Sound.say(nameOf(on.q, k) + '. Shall I lock it in?');
  }
  function lock() {
    if (!on?.wait || on.pick < 0) return;
    const done = on.wait,
      k = on.pick;
    on.wait = null;
    on.voice++;
    Sound.hush();
    Sound.play('lock');
    all('.a').forEach(b => (b.disabled = true));
    foot(line(`${on.name} says ${ABC[k]}`, on.face));
    says('Locked in!');
    on.guest.nod();
    done({ t: 'ans', k });
  }
  function help() {
    if (!on?.wait || !on.hint) return;
    const done = on.wait;
    on.wait = null;
    on.hint = false;
    on.voice++;
    Sound.unlock();
    Sound.play('tap');
    Sound.hush();
    all('.a').forEach(b => (b.disabled = true));
    foot(line('The owl is thinking', World.face('owl'), true));
    done({ t: 'hint' });
  }
  function gone(list) {
    if (!on?.q) return;
    const l = [].concat(list || []).filter(k => k in on.q.a);
    on.gone = l;
    if (l.includes(on.pick)) {
      on.pick = -1;
      light(-1);
    }
    all('.a').forEach((b, i) => {
      if (l.includes(i)) {
        b.classList.add('gone');
        b.disabled = true;
      }
    });
    Sound.play('pop');
    on.owl.nod();
    says(l.length > 1 ? 'Not these two!' : 'Not this one!');
    on.voice++;
    Sound.say('It is not ' + l.map(k => nameOf(on.q, k)).join(', and not ') + '.');
  }
  async function reveal({ k = 0, ok } = {}) {
    const o = on,
      here = () => on === o;
    if (!o) return;
    const { q, owl, guest, set } = o,
      b = q ? all('.a') : [],
      right = ok ? k : q?.k;
    o.wait = null;
    o.voice++;
    b.forEach(e => (e.disabled = true));
    if (!q) {
      // the friend was faster than the pictures here: only the result is shown
      o.offer = `${o.name} was quick!`;
      ladder(o.n, o.n);
      const e = $('.board');
      e.className = 'board up';
      e.hidden = false;
      $('.body').innerHTML = `<h2>${esc(o.offer)}</h2>`;
      foot('');
      fit();
    } else if (o.pick !== k) {
      o.pick = k;
      light(k);
      Sound.play('tap');
      foot(line(`${o.name} says ${ABC[k]}`, o.face));
      await World.wait(1.1);
      if (!here()) return;
    } // a friend's answer lights up first
    mood('chase');
    set.look({ ...VIEW, w: VIEW.w * 0.93, h: VIEW.h * 0.92, ease: 1.3 });
    $('.ans')?.classList.add('hush');
    says('Let me see …');
    Sound.play('think');
    await World.wait(1.65);
    if (!here()) return;
    $('.ans')?.classList.remove('hush', 'some');
    $('.ans')?.classList.add('told');
    b[right]?.classList.add('yes');
    {
      const e = b[right]?.querySelector('.lt');
      if (e) {
        e.className = 'lt tk';
        e.innerHTML = icon('tick');
      }
    }
    set.look({ ...VIEW, ease: 2 });
    const last = ok && o.n === 2;
    let told;
    if (ok) {
      mood('merry');
      ladder(o.n, o.n + 1);
      Sound.play(last ? 'win' : 'good');
      World.confetti(last ? 150 : 90);
      const t = last ? `You did it, ${o.name}!` : ['Yes! That is right!', 'Right! Well done!'][o.n % 2];
      says(t);
      told = Sound.say(t);
      Sound.play('cheer');
      owl.cheer(last ? 4 : 2);
      guest.cheer(last ? 5 : 3);
      o.crowd.forEach((a, i) => World.wait(i * 0.12).then(() => a.cheer(2)));
    } else {
      mood('glow');
      b[k]?.classList.add('no');
      Sound.play('wrong');
      says(q ? `Good try! It is ${ABC[right]}.` : 'Good try!');
      told = Sound.say(q ? `Good try! The right answer is ${nameOf(q, right)}.` : 'Good try!');
      guest.sad().then(() => here() && guest.wave());
      owl.nod();
    }
    const won = ok ? Engine.QUIZ[o.n] : 1;
    if (!o.live) {
      foot(line(ok && !last ? `${o.name} is right!` : `${o.name} gets ${coins(won)}`, ok && !last ? o.face : pic('coin')));
      await Promise.all([World.wait(2.6), told]);
      return;
    }
    if (ok && !last) {
      foot(line(`You have ${coins(won)}`, pic('coin')));
      await Promise.all([World.wait(2), told]);
      return;
    }
    foot(
      line(last ? `${coins(won)} for you!` : 'You still get 1 coin', pic('coin')) +
        '<button class="btn green big next"><span>Next</span>' +
        icon('go') +
        '</button>'
    );
    await new Promise(done => {
      o.off.push(done);
      $('.next').onclick = () => {
        Sound.unlock();
        Sound.play('tap');
        $('.next').disabled = true;
        done();
      };
    });
  }
  function offer({ won = 3, next = 6, n = on?.n, live = on?.live } = {}) {
    return new Promise(done => {
      if (!on) return;
      on.n = clamp(n | 0, 0, 2);
      const text = live
        ? `You have ${coins(won)}. Take them, or play on for ${next}?`
        : `${on.name} has ${coins(won)}. Stop, or play on for ${next}?`;
      Object.assign(on, { wait: null, pick: -1, offer: text + ' A wrong answer leaves 1 coin.' });
      mood('glow');
      ladder(on.n, on.n + 1);
      const tag = live ? 'button' : 'div';
      $('.board').className = 'board deal up';
      $('.body').innerHTML =
        `<h2>${esc(text)}</h2><div class="two"><${tag} class="d take">${pile(won)}<b>Take ${won}</b></${tag}><${tag} class="d play">${pile(next)}<b>Play for ${next}</b></${tag}></div>`;
      live ? foot(line('A wrong answer leaves 1 coin', pic('coin'))) : wait();
      fit();
      says('What will it be?');
      read();
      if (!live) return;
      const born = performance.now(); // a tap that was meant for the answer before does not count
      all('.d').forEach(
        (b, i) =>
          (b.onclick = () => {
            if (performance.now() - born < 450) return;
            Sound.unlock();
            Sound.play(i ? 'tap' : 'coin');
            on.voice++;
            Sound.hush();
            all('.d').forEach((e, j) => {
              e.disabled = true;
              e.classList.toggle('on', i === j);
            });
            says(i ? 'Good luck!' : 'Good choice!');
            if (!i) {
              on.guest.cheer(2);
              on.owl.wave();
            }
            done(i ? 'more' : 'stop');
          })
      );
    });
  }
  function wait(text) {
    if (on) foot(line(text || `${on.name} is thinking`, on.face, true));
  }

  function key(e) {
    // letters choose, arrows move, enter chooses and then locks in
    if (!on || e.altKey || e.ctrlKey || e.metaKey || document.getElementById('veil')) return;
    const f = document.activeElement,
      mine = on.root.contains(f),
      i = ABC.indexOf(e.key.toUpperCase());
    if (!mine && f && f !== document.body && f.id !== 'c') return;
    if (e.key.length === 1 && i >= 0 && on.wait) {
      const b = all('.a')[i];
      if (b && !b.disabled) {
        b.focus();
        choose(i);
      }
      return;
    }
    if (e.key === 'Enter' && on.wait && on.pick >= 0 && (!mine || f === all('.a')[on.pick])) {
      e.preventDefault();
      if (!e.repeat) lock();
      return;
    }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const list = all('.body button, .foot button').filter(b => !b.disabled);
    if (!list.length) return;
    if (!mine || !list.includes(f)) return list[0].focus();
    const c = b => {
        const r = b.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      },
      [x, y] = c(f);
    let best,
      m = 1e9;
    list.forEach(b => {
      const [u, v] = c(b),
        a = (u - x) * d[0] + (v - y) * d[1],
        s = Math.abs((u - x) * d[1]) + Math.abs((v - y) * d[0]);
      if (b !== f && a > 6 && a + s * 2 < m) {
        m = a + s * 2;
        best = b;
      }
    });
    best?.focus();
  }
  return { open, close, ask, next, gone, reveal, offer, wait };
})();
