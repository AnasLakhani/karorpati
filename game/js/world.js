// world.js: the renderer, the playroom, the town on its rug, the camera, and everything that moves in it.
const World = (() => {
  const T = THREE,
    { C, S, Kit, kit, PI, V3, animal, ANIMALS } = Toys,
    P = Places,
    times = P.times;
  const quiet = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- renderer and light ---------- */
  T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }', // keeps toy colours bright (Khronos neutral)
    `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float x = min(color.r, min(color.g, color.b)); float o = x < .08 ? x - 6.25 * x * x : .04; color -= o; float p = max(color.r, max(color.g, color.b)); if (p < .76) return color; float d = .24; float n = 1. - d * d / (p + d - .76); color *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(color, vec3(n), g); }`
  );
  let R,
    scene,
    cam,
    sun,
    hemi,
    env,
    W = 1,
    H = 1,
    dpr = 1, // dots of the canvas for each dot of the page
    sharp = 9; // as many as this device can draw in time
  function room() {
    // soft studio the shiny toys reflect
    const s = new T.Scene();
    s.background = new T.Color(0xcfc4b4);
    [
      [0xfff4e0, 7, -6, 7, 4, 7, 7],
      [0xdcecff, 2.4, 8, 4, 3, 6, 8],
      [0xffffff, 2.4, 0, 9, -3, 10, 5],
      [0xffffff, 1.4, 1, 3, 10, 9, 4],
      [0xb98a5e, 0.7, 0, -6, 0, 20, 20]
    ].forEach(([c, i, x, y, z, w, h]) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    });
    return new T.PMREMGenerator(R).fromScene(s, 0.03).texture;
  }
  const draw = (s, c) => {
    s.environment = env;
    R.render(s, c);
  };
  function lights(s, range = 9) {
    const h = new T.HemisphereLight(0xf6f9ff, 0xe3b88f, 0.8),
      d = new T.DirectionalLight(0xfff2de, 2.35);
    d.position.set(-6, 11, 6.5);
    d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    d.shadow.bias = -0.0004;
    d.shadow.normalBias = 0.025;
    d.shadow.radius = 5;
    const c = d.shadow.camera;
    c.left = c.bottom = -range;
    c.right = c.top = range;
    c.near = 1;
    c.far = 50;
    s.add(h, d, d.target);
    return { h, d };
  }

  /* ---------- the board ---------- */
  const N = Engine.N,
    TILE = { home: 0xfff0d2, job: C.yellow, shop: C.red, quiz: C.blue, gift: C.pink, food: C.leaf };
  const STOPS = Engine.STOPS,
    KIND = Engine.KIND;
  const flat = { rx: -PI / 2, y: 0.21, bevel: 0.006, curve: 12 },
    W_ = { ...flat, c: C.white, side: C.white };
  const SIGN = {
    // painted mark on each kind of stop
    job: k => k.cut(S.star(0.36, 0.19, 5, 0.07), 0.03, W_),
    food: k => k.cut(S.heart(0.62), 0.03, { ...W_, z: 0.02 }),
    quiz: k => k.at({ rx: -PI / 2, y: 0.21, z: 0.3 }, q => q.word('?', 0.84, 0.03, { c: C.white, side: C.white, bevel: 0.006 })),
    shop: k => k.at({ rx: -PI / 2, y: 0.21, z: 0.29 }, q => q.word('$', 0.72, 0.03, { c: C.white, side: C.white, bevel: 0.006 })),
    gift: k => k.at({ rx: -PI / 2, y: 0.21, z: 0.3 }, q => q.word('!', 0.84, 0.03, { c: C.white, side: C.white, bevel: 0.006 })),
    home: k => {
      k.cut(
        S.poly(
          [
            [-0.36, 0.02],
            [0.36, 0.02],
            [0, 0.36]
          ],
          0.05
        ),
        0.03,
        { ...flat, c: C.red, side: C.red }
      );
      k.cut(S.rect(0.44, 0.32, 0.04, -0.22, -0.28), 0.03, { ...flat, c: C.red, side: C.red });
      k.cut(S.rect(0.14, 0.2, 0.03, -0.07, -0.28), 0.034, { ...flat, c: C.cream, side: C.cream });
    }
  };
  const loop = (() => {
    // soft bean-shaped loop, sampled at equal steps; starts bottom middle and goes right
    const pts = times(400, i => {
      const a = PI / 2 - (i / 400) * PI * 2,
        k = 1 + 0.03 * Math.cos(a * 4 + 0.3),
        c = Math.cos(a),
        s = Math.sin(a),
        e = 0.72;
      return V3(Math.sign(c) * Math.abs(c) ** e * 9.9 * k, 0, Math.sign(s) * Math.abs(s) ** e * 5.45 * k);
    });
    const c = new T.CatmullRomCurve3(pts, true);
    c.arcLengthDivisions = 1200;
    return c;
  })();
  const tileAt = times(N, i => loop.getPointAt(i / N));
  // where each building stands. Found by search (nothing may hide a tile, a home or another building), then fixed here
  const seat = [
    [0, 0],
    [1.76, 3.73],
    [4.06, 3.67],
    [6.35, 3.02],
    [10.05, 4.18],
    [8.31, 0.92],
    [12.17, -0.49],
    [10.78, -3.75],
    [8.74, -5.52],
    [6.6, -6.26],
    [4.12, -6.86],
    [1.77, -7],
    [0.11, -7.26],
    [-1.98, -7.44],
    [-4.45, -7.29],
    [-6.77, -6.54],
    [-8.64, -5.17],
    [-10.57, -3.75],
    [-12.04, -0.58],
    [-11.67, 1.69],
    [-7.69, 1.95],
    [-5.98, 3.15],
    [-4.09, 3.69],
    [-2.08, 3.61]
  ].map(([x, z], i) =>
    i ? { x, z, ry: Math.max(-0.32, Math.min(0.32, (tileAt[i].x - x) * 0.16)) } : { x: tileAt[0].x, z: tileAt[0].z - 0.62, ry: 0 }
  );
  const PLOTS = [
    [-4.35, -0.35],
    [-1.45, -0.75],
    [1.45, -0.75],
    [4.35, -0.35]
  ];

  function canvasTex(w, h, draw, o = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    if (o.repeat) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(...o.repeat);
    }
    return t;
  }
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function floorTex() {
    return canvasTex(
      1024,
      1024,
      (x, w, h) => {
        const tones = ['#d9a066', '#d2975b', '#dca770', '#cf9358', '#e0ad78'];
        for (let r = 0; r < 6; r++) {
          const y = (r * h) / 6,
            off = ((r % 2) * w) / 2;
          for (let c = -1; c < 2; c++) {
            x.fillStyle = tones[Math.floor(rnd() * 5)];
            x.fillRect(((c * w) / 1) * 0.5 * 1 + off * 0.5 + c * w * 0.5, y, w, h / 6);
          }
        }
        for (let i = 0; i < 700; i++) {
          const y = rnd() * h,
            a = rnd() * w,
            l = 100 + rnd() * 400;
          x.strokeStyle = rnd() < 0.6 ? `rgba(120,70,30,${rnd() * 0.1})` : `rgba(255,225,180,${rnd() * 0.13})`;
          x.lineWidth = 0.8 + rnd() * 2.4;
          for (const o of [0, -w]) {
            x.beginPath();
            x.moveTo(a + o, y);
            x.bezierCurveTo(a + o + l * 0.3, y + rnd() * 6 - 3, a + o + l * 0.6, y + rnd() * 6 - 3, a + o + l, y);
            x.stroke();
          }
        }
        x.fillStyle = 'rgba(105,62,28,.55)';
        for (let r = 0; r < 6; r++) {
          x.fillRect(0, (r * h) / 6 - 1.5, w, 3);
          x.fillRect((r % 2 ? 0.22 : 0.7) * w, (r * h) / 6, 3, h / 6);
        }
      },
      { repeat: [6, 6] }
    );
  }
  function rugTex() {
    return canvasTex(2048, 1408, (x, w, h) => {
      // woven sea: rows of stitched waves, pale near the shore
      const g = x.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, w * 0.52);
      x.scale(1, 1);
      g.addColorStop(0, '#7fd3e6');
      g.addColorStop(0.42, '#55bcdc');
      g.addColorStop(1, '#2f97cb');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.lineCap = 'round';
      for (let y = 14; y < h; y += 46)
        for (let a = ((y / 46) % 2) * 60 - 60; a < w; a += 120) {
          x.strokeStyle = 'rgba(255,255,255,.34)';
          x.lineWidth = 7;
          x.beginPath();
          x.moveTo(a + 8, y);
          x.quadraticCurveTo(a + 34, y - 22, a + 60, y);
          x.quadraticCurveTo(a + 86, y - 22, a + 112, y);
          x.stroke();
        }
      const d = x.getImageData(0, 0, w, h),
        q = d.data;
      for (let i = 0; i < q.length; i += 4) {
        const p = i / 4,
          X = p % w,
          Y = (p / w) | 0,
          k = 1 + (((X >> 2) + (Y >> 2)) % 2 ? 0.035 : -0.035) + (rnd() - 0.5) * 0.05;
        q[i] *= k;
        q[i + 1] *= k;
        q[i + 2] *= k;
      }
      x.putImageData(d, 0, 0);
    });
  }

  const outline = (grow, wob = 0.5) => {
    const n = 72,
      p = times(n, i => {
        const a = (i / n) * PI * 2,
          q = loop.getPointAt((((0.25 - i / n) % 1) + 1) % 1),
          k = grow + Math.sin(a * 5 + 1) * wob * 0.4 + Math.sin(a * 3) * wob * 0.5,
          r = Math.hypot(q.x / 9.9, q.z / 5.45),
          nx = q.x / 9.9 / r,
          nz = q.z / 5.45 / r,
          l = Math.hypot(nx, nz);
        return [q.x + (nx / l) * k, -(q.z + (nz / l) * k)];
      });
    const s = new T.Shape();
    const c = new T.CatmullRomCurve3(
      p.map(([x, y]) => V3(x, y, 0)),
      true
    ).getPoints(260);
    c.forEach((v, i) => (i ? s.lineTo(v.x, v.y) : s.moveTo(v.x, v.y)));
    return s;
  };
  const ISLE = 0.42; // height of the grass
  const ground = [];
  function shadeTex(w, h, sx, sz) {
    return canvasTex(w, h, x => {
      x.clearRect(0, 0, w, h);
      x.translate(w / 2, h / 2);
      x.scale(w / sx, h / sz);
      ground.forEach(([a, b, rx, rz, k]) => {
        x.save();
        x.translate(a, b);
        x.scale(rx, rz);
        const g = x.createRadialGradient(0, 0, 0.35, 0, 0, 1);
        g.addColorStop(0, `rgba(28,60,30,${k})`);
        g.addColorStop(1, 'rgba(28,60,30,0)');
        x.fillStyle = g;
        x.fillRect(-1, -1, 2, 2);
        x.restore();
      });
    });
  }

  const ticks = [],
    town = {},
    homes = [],
    tiles = [];
  function addMesh(m, x, y, z, ry = 0, s = 1, to = scene) {
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.scale.setScalar(s);
    to.add(m);
    return m;
  }
  function buildTown() {
    const mat = o => new T.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.4, ...o });
    const fl = new T.Mesh(new T.PlaneGeometry(130, 130), mat({ map: (woodMap ||= floorTex()), roughness: 0.6 }));
    fl.rotation.x = -PI / 2;
    fl.position.y = -0.34;
    fl.receiveShadow = true;
    scene.add(fl);
    const wall = new T.Mesh(new T.PlaneGeometry(160, 40), mat({ color: 0xbfe3dc }));
    wall.position.set(0, 19, -34);
    scene.add(wall);
    const sk = kit(k => k.box(160, 3.2, 0.8, { r: 0.2, c: C.white }), { ao: 0 });
    sk.position.set(0, -0.34, -33.6);
    sk.castShadow = false;
    scene.add(sk);
    // rug
    const e = new T.Shape();
    e.absellipse(0, 0, 16.6, 11.4, 0, PI * 2);
    const rg = new T.ExtrudeGeometry(e, {
        depth: 0.18,
        bevelEnabled: true,
        bevelSize: 0.16,
        bevelThickness: 0.12,
        bevelSegments: 3,
        curveSegments: 90
      }),
      uv = rg.attributes.uv,
      ps = rg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 34 + 0.5, ps.getY(i) / 23.4 + 0.5);
    rg.rotateX(-PI / 2);
    const rug = new T.Mesh(rg, mat({ map: rugTex(), roughness: 1 }));
    rug.position.y = -0.36;
    rug.receiveShadow = true;
    scene.add(rug);
    const tuft = new T.BoxGeometry(0.2, 0.07, 0.62);
    tuft.groups.length = 0;
    addMesh(
      kit(
        k => {
          const n = 230;
          times(n, i => {
            const a = (i / n) * PI * 2,
              c = Math.cos(a),
              s = Math.sin(a);
            k.add(tuft, {
              x: c * 17.02,
              z: s * 11.82,
              y: -0.265,
              ry: Math.atan2(c / 11.4, s / 16.6),
              c: i % 2 ? 0xfff0d2 : 0xffe0ad,
              surf: Toys.CLOTH
            });
          });
        },
        { ao: 0 }
      ),
      0,
      0,
      0
    ).castShadow = false;
    addMesh(
      kit(
        k => {
          const s = new T.Shape();
          s.absellipse(0, 0, 16.35, 11.15, 0, PI * 2);
          const h = new T.Path();
          h.absellipse(0, 0, 15.75, 10.55, 0, PI * 2);
          s.holes.push(h);
          k.cut(s, 0.05, { rx: -PI / 2, y: -0.035, c: 0xfff0d2, side: 0xfff0d2, bevel: 0.012, curve: 80, surf: Toys.CLOTH });
        },
        { ao: 0 }
      ),
      0,
      0,
      0
    ).castShadow = false;
    // island: three sheets of plywood
    addMesh(
      kit(
        k => {
          k.cut(outline(3.5, 0.8), 0.16, { rx: -PI / 2, y: 0.06, c: C.sand, bevel: 0.035 });
          k.cut(outline(2.95, 0.7), 0.15, { rx: -PI / 2, y: 0.2, c: 0xf7e2b4, bevel: 0.035 });
        },
        { ao: 0 }
      ),
      0,
      0,
      0
    ).castShadow = false;
    const gr = addMesh(
      kit(k => k.cut(outline(2.45, 0.6), 0.16, { rx: -PI / 2, y: ISLE - 0.08, c: 0x74b356, bevel: 0.035 }), { ao: 0 }),
      0,
      0,
      0
    );
    // path: a cream ribbon with a stitched edge
    addMesh(
      kit(
        k => {
          const wide = (a, b) => {
            const o = [],
              i = [];
            loop.getSpacedPoints(180).forEach((p, j) => {
              const t = loop.getTangentAt((j / 180) % 1);
              o.push([p.x - t.z * a, -(p.z + t.x * a)]);
              i.push([p.x + t.z * b, -(p.z - t.x * b)]);
            });
            const s = Toys.S.poly(o),
              h = new T.Path();
            i.forEach(([x, y], n) => (n ? h.lineTo(x, y) : h.moveTo(x, y)));
            s.holes.push(h);
            return s;
          };
          k.cut(wide(0.46, 0.46), 0.1, { rx: -PI / 2, y: ISLE + 0.015, c: 0xffe9bd, bevel: 0.025 });
        },
        { ao: 0 }
      ),
      0,
      0,
      0
    ).castShadow = false;
    // stops
    let q = 0,
      gf = 0;
    const GC = [
        [C.rose, C.white],
        [C.sky, C.yellow],
        [C.lilac, C.lemon],
        [C.orange, C.white]
      ],
      QC = [C.blue, C.teal, C.rose, C.lilac];
    STOPS.forEach((n, i) => {
      const p = tileAt[i],
        s = seat[i],
        type = KIND(n),
        c = TILE[type];
      const t = addMesh(
        kit(
          k => {
            k.turn(
              [
                [0, 0],
                [0.8, 0, 0.04],
                [0.8, 0.2, 0.05],
                [0, 0.2]
              ],
              { seg: 40, by: (x, y) => (y > 0.17 && x * x < 9 ? c : 'wood') }
            );
            k.ring(0.62, 0.03, { y: 0.197, rx: PI / 2, sz: 0.5, c: type === 'home' ? C.red : C.white, seg: 40, rad: 6 });
            SIGN[type](k);
          },
          { ao: 0 }
        ),
        p.x,
        ISLE + 0.02,
        p.z
      );
      t.castShadow = false;
      tiles.push(t);
      const g = new T.Group();
      g.position.set(s.x, ISLE, s.z);
      g.rotation.y = s.ry;
      scene.add(g);
      town[i] = g;
      if (n === 'gift') {
        const [a, b] = GC[gf++];
        const box = kit(k => P.giftBox(k, a, b)),
          lid = kit(k => P.giftLid(k, a, b), { ao: 0 });
        lid.position.y = 0.62;
        g.add(box, lid);
        g.userData = { lid };
        const ph = i;
        ticks.push(t => {
          if (!g.userData.open) {
            const h = Math.max(0, Math.sin(t * 1.6 + ph)) ** 6;
            g.scale.set(1 - h * 0.03, 1 + h * 0.05, 1 - h * 0.03);
            lid.rotation.z = h * 0.05;
          }
        });
        ground.push([s.x, s.z, 0.95, 0.85, 0.5]);
        return;
      }
      const m = kit(n === 'quiz' ? k => P.quiz(k, QC[q++]) : P[n]);
      g.add(m);
      g.userData.mesh = m;
      if (P.live[n]) {
        const l = P.live[n]();
        g.add(l);
        ticks.push(l.userData.tick);
      }
      ground.push(n === 'gate' ? [s.x, s.z, 0.01, 0.01, 0] : [s.x, s.z + 0.1, 1.4, 1.1, 0.5]);
    });
    tileAt.forEach(p => ground.push([p.x + 0.06, p.z + 0.1, 1.08, 1.06, 0.42]));
    PLOTS.forEach(([x, z]) => {
      ground.push([x, z, 1.5, 1.2, 0.4]);
      const h = new T.Group();
      h.position.set(x, ISLE, z);
      scene.add(h);
      homes.push(h);
    });
    addMesh(
      kit(
        k =>
          PLOTS.forEach(([x, z]) =>
            k.cut(S.rect(2.35, 1.95, 0.3), 0.08, { x, y: ISLE + 0.01, z: z + 0.08, rx: -PI / 2, c: 0xf3d9a2, bevel: 0.02 })
          ),
        { ao: 0 }
      ),
      0,
      0,
      0
    ).castShadow = false;
    // greenery, kept off the path, the buildings and the plots
    const free = (x, z, r) => {
      for (let i = 0; i <= 120; i++) {
        const p = loop.getPointAt((i / 120) % 1);
        if (Math.hypot(p.x - x, p.z - z) < 1.0 + r) return false;
      }
      return (
        !seat.some((s, i) => STOPS[i] !== 'gate' && Math.hypot((s.x - x) * 0.9, s.z - z) < 1.05 + r) &&
        !PLOTS.some(([a, b]) => Math.abs(a - x) < 1.35 + r && Math.abs(b - z) < 1.15 + r) &&
        !tileAt.some(p => Math.abs(p.x - x) < 0.9 && z > p.z && z - p.z < 2.2 && r > 0.3)
      );
    };
    const edge = outline(2.0, 0.6).getPoints(1),
      inside = (x, z) => {
        let c = false;
        for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
          const a = edge[i],
            b = edge[j];
          if (a.y > -z !== b.y > -z && x < ((b.x - a.x) * (-z - a.y)) / (b.y - a.y) + a.x) c = !c;
        }
        return c;
      };
    const spots = [],
      chunk = {};
    const put = (fn, x, z, ry, s) => {
      const key = (x < -4 ? 0 : x < 4 ? 1 : 2) + (z < 0 ? 'n' : 's');
      (chunk[key] ||= new Kit()).at({ x, y: ISLE, z, ry, s }, fn);
    };
    for (let i = 0; i < 2600 && spots.length < 62; i++) {
      const x = rnd() * 25 - 12.5,
        z = rnd() * 17 - 8.5,
        big = i < 1500,
        r = big ? 0.36 : 0.14;
      if (!inside(x, z) || !free(x, z, r) || spots.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r + 0.16)) continue;
      spots.push([x, z, r]);
      const v = Math.floor(rnd() * 8),
        s = 0.82 + rnd() * 0.34,
        ry = rnd() * 6;
      if (big) {
        put(
          k => (z < -3.4 || Math.abs(x) > 9 ? (v < 4 ? P.pine(k, v) : P.tree(k, v % 4)) : v < 5 ? P.tree(k, v % 4) : P.bush(k, v % 4)),
          x,
          z,
          ry,
          s * (z > 5 ? 0.7 : 1)
        );
        ground.push([x + 0.1, z + 0.08, 0.62, 0.5, 0.42]);
      } else {
        const c = [C.red, C.pink, C.white, C.lilac][v % 4];
        put(
          k => {
            P.flower(k, c);
            k.at({ x: 0.16, z: 0.08, s: 0.8 }, q => P.flower(q, c));
            k.at({ x: 0.03, z: -0.15, s: 0.9 }, q => P.flower(q, c));
          },
          x,
          z,
          ry,
          1.15
        );
        ground.push([x, z, 0.28, 0.24, 0.3]);
      }
    }
    [
      [-12.2, 3.9, 0.4],
      [12.1, 3.6, -0.3],
      [-11.9, -4.9, 1.2]
    ].forEach(([x, z, r]) => {
      const k = (chunk.palm ||= new Kit());
      k.at({ x, y: 0.25, z, ry: r, s: 1.15 }, P.palm);
    });
    Object.values(chunk).forEach(k => {
      const m = k.mesh({ ao: 0 });
      scene.add(m);
    });
    // soft contact shade painted on the grass
    const sh = new T.Mesh(
      new T.PlaneGeometry(27, 19),
      new T.MeshBasicMaterial({ map: shadeTex(1080, 760, 27, 19), transparent: true, depthWrite: false, opacity: 0.62 })
    );
    sh.rotation.x = -PI / 2;
    sh.position.y = ISLE + 0.004;
    sh.renderOrder = 1;
    scene.add(sh);
    // toys out on the sea and around the rug
    const boat = addMesh(
        kit(k => P.boat(k)),
        -13.2,
        -0.08,
        6.1,
        0.5,
        1.1
      ),
      whale = addMesh(kit(P.whale), 13.4, -0.05, 5.2, 2.6, 1.15),
      boat2 = addMesh(
        kit(k => P.boat(k, C.teal)),
        12.7,
        -0.08,
        -7.0,
        2.8,
        0.95
      );
    ticks.push(t => {
      boat.rotation.z = Math.sin(t * 0.8) * 0.05;
      boat.rotation.x = Math.sin(t * 0.6) * 0.03;
      whale.position.y = -0.05 + Math.sin(t * 0.9) * 0.05;
      whale.rotation.z = Math.sin(t * 0.9 + 1) * 0.05;
      boat2.rotation.z = Math.sin(t * 0.7 + 2) * 0.05;
    });
    [
      [-9, 4.6, -9.6, 1.25],
      [8.4, 5.0, -10.2, 1.4],
      [1.2, 5.6, -11.5, 1.1]
    ].forEach(([x, y, z, s], i) => {
      const m = addMesh(kit(P.cloud, { ao: 0 }), x, y, z, 0, s);
      m.receiveShadow = m.castShadow = false;
      ticks.push(t => {
        m.position.x = x + Math.sin(t * 0.12 + i * 2) * 1.1;
      });
    });
    addMesh(
      kit(k => k.at({ y: 0.3 }, q => P.crayon(q, C.red))),
      -17.8,
      -0.34,
      9.2,
      0.5,
      1.25
    );
    addMesh(
      kit(k => k.at({ y: 0.3 }, q => P.crayon(q, C.green))),
      -16.3,
      -0.34,
      11.2,
      0.16,
      1.25
    );
    addMesh(
      kit(k => k.at({ y: 0.3 }, q => P.crayon(q, C.blue))),
      17.6,
      -0.34,
      9.9,
      2.5,
      1.25
    );
    addMesh(
      kit(k => P.block(k, 'A', C.red)),
      -18.6,
      -0.34,
      -4.6,
      0.4,
      1.7
    );
    addMesh(
      kit(k => P.block(k, 'B', C.blue)),
      -20.4,
      -0.34,
      -7.4,
      0.1,
      1.7
    );
    addMesh(
      kit(k => P.block(k, 'C', C.green)),
      -19.3,
      1.6,
      -6,
      0.7,
      1.7
    );
    addMesh(
      kit(k => P.block(k, '1', C.orange)),
      19.6,
      -0.34,
      -5.4,
      -0.4,
      1.7
    );
    addMesh(
      kit(k => P.block(k, '2', C.teal)),
      21.7,
      -0.34,
      -7.6,
      -0.1,
      1.7
    );
    [
      [18.2, 3.4, C.sky, 0.7],
      [19.6, 1.8, C.yellow, 0.55],
      [-18, 2.8, C.rose, 0.65]
    ].forEach(([x, z, c, r]) =>
      addMesh(
        kit(k => k.ball(r, { y: r, c, surf: [0, 0.06, 0.1], seg: 26 })),
        x,
        -0.34,
        z
      )
    );
  }

  /* ---------- time: everything that moves runs on the frame clock ---------- */
  let clock = 0;
  const tweens = new Set(),
    hooks = new Set();
  const EASE = {
    lin: k => k,
    io: k => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2),
    in: k => k * k,
    out: k => 1 - (1 - k) ** 2.4,
    back: k => 1 + 2.6 * (k - 1) ** 3 + 1.6 * (k - 1) ** 2,
    bounce: k => {
      const n = 7.5625,
        d = 2.75;
      return k < 1 / d
        ? n * k * k
        : k < 2 / d
          ? n * (k -= 1.5 / d) * k + 0.75
          : k < 2.5 / d
            ? n * (k -= 2.25 / d) * k + 0.9375
            : n * (k -= 2.625 / d) * k + 0.984375;
    }
  };
  const tween = (sec, fn, e = 'io') =>
      new Promise(done => tweens.add({ t: 0, d: Math.max(0.001, sec * api.pace), fn, e: EASE[e] || EASE.io, done })),
    wait = sec => tween(sec, () => 0, 'lin');
  const every = fn => {
    hooks.add(fn);
    return () => hooks.delete(fn);
  };
  const mix = (a, b, k) => a + (b - a) * k,
    near = (a, b) => {
      let d = (b - a) % (PI * 2);
      if (d > PI) d -= PI * 2;
      if (d < -PI) d += PI * 2;
      return a + d;
    };

  /* ---------- characters ---------- */
  const cast = new Set();
  class Actor {
    // an animal that breathes, blinks, looks around and can act
    constructor(kind) {
      this.kind = kind;
      this.a = animal(kind);
      this.g = this.a.g;
      this.mood = 'idle';
      this.t = Math.random() * 9;
      this.nextBlink = 1 + Math.random() * 3;
      this.shut = 0;
      this.sq = 0;
      this.lift = 0;
      this.up = [0, 0];
      this.nodX = 0;
      this.turnY = 0;
      this.look = 0;
      this.lookTo = 0;
      this.nextLook = 2;
      this.sway = 0;
      this.m = { arms: 0, droop: 0, nap: 0, hop: 0 };
      cast.add(this);
    }
    tick(dt) {
      const { rig, head, eyes, armL, armR } = this.a,
        m = this.m,
        t = (this.t += dt),
        to = (n, v) => (m[n] += (v - m[n]) * Math.min(1, dt * 6));
      to('arms', this.mood === 'happy' ? 0.75 : this.mood === 'carry' ? 1.02 : 0);
      to('droop', this.mood === 'sad' ? 1 : 0);
      to('nap', this.mood === 'sleep' ? 1 : 0);
      to('hop', this.mood === 'happy' ? 1 : 0);
      if ((this.nextBlink -= dt) < 0) {
        this.shut = 0.14;
        this.nextBlink = 1.8 + Math.random() * 3.6;
      }
      this.shut = Math.max(0, this.shut - dt);
      if ((this.nextLook -= dt) < 0) {
        this.lookTo = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 0.8;
        this.nextLook = 1.6 + Math.random() * 3;
      }
      this.look += ((m.nap > 0.5 || m.droop > 0.5 ? 0 : this.lookTo) - this.look) * Math.min(1, dt * 3.5);
      const br = Math.sin(t * (m.nap > 0.5 ? 1.3 : 2.3)) * (0.011 + m.nap * 0.022),
        b = m.hop * Math.abs(Math.sin(t * 5.2)),
        sq = this.sq + br + m.hop * (b < 0.25 ? -0.09 * (1 - b * 4) : 0.03);
      rig.scale.set(1 - sq * 0.55, 1 + sq, 1 - sq * 0.55);
      rig.position.set(m.nap * 0.84, this.lift + b * 0.16 + m.nap * 0.56, 0);
      rig.rotation.z = this.sway + Math.sin(t * 1.15) * 0.012 * (1 - m.nap) + m.nap * 1.5;
      head.rotation.set(
        this.nodX + m.droop * 0.36 + Math.sin(t * 0.9) * 0.015,
        this.look + this.turnY + m.nap * 0.62,
        Math.sin(t * 0.83) * 0.035 * (1 - m.nap) - m.nap * 0.1
      );
      eyes.scale.y = this.shut > 0 || m.nap > 0.5 ? 0.07 : 1 - m.droop * 0.22;
      const s = Math.sin(t * 2.1) * 0.05,
        L = Math.max(this.up[0], m.arms),
        R_ = Math.max(this.up[1], m.arms);
      armL.rotation.z = -(0.5 + s - m.droop * 0.22 + L * 2.15);
      armR.rotation.z = 0.5 + s - m.droop * 0.22 + R_ * 2.15;
    }
    at(x, y, z, ry) {
      this.g.position.set(x, y, z);
      if (ry != null) this.g.rotation.y = ry;
      return this;
    }
    face(a, sec = 0.3) {
      const f = this.g.rotation.y,
        e = near(f, a);
      return tween(sec, k => (this.g.rotation.y = mix(f, e, k)));
    }
    hop(x, y, z, { h = 0.7, sec = 0.5, turn = true } = {}) {
      // squash, jump along an arc, land softly
      const p = this.g.position.clone(),
        a = Math.atan2(x - p.x, z - p.z);
      if (turn && Math.hypot(x - p.x, z - p.z) > 0.05) this.face(a, sec * 0.45);
      return tween(
        sec,
        k => {
          const c = 0.2,
            d = 0.82;
          if (k < c) {
            this.sq = -0.17 * Math.sin(((k / c) * PI) / 2);
            return;
          }
          const q = Math.min(1, (k - c) / (d - c));
          this.g.position.set(mix(p.x, x, q), mix(p.y, y, q) + Math.sin(PI * q) * h, mix(p.z, z, q));
          const w = Math.max(0, (k - d) / (1 - d));
          this.sq = q < 1 ? -0.17 * (1 - Math.min(1, q * 5)) + 0.12 * Math.sin(PI * q) : -0.18 * Math.sin(PI * w) * (1 - w * 0.3);
          this.up[0] = this.up[1] = 0.55 * Math.sin(PI * q) * (q < 1 ? 1 : 0);
        },
        'lin'
      ).then(() => {
        this.sq = 0;
        this.up = [0, 0];
      });
    }
    async cheer(n = 2) {
      for (let i = 0; i < n; i++)
        await tween(
          0.46,
          k => {
            const s = Math.sin(PI * k);
            this.lift = s * 0.42;
            this.sq = k < 0.12 || k > 0.9 ? -0.14 : 0.09 * s;
            this.up[0] = this.up[1] = Math.min(1, s * 1.6);
          },
          'lin'
        );
      this.lift = this.sq = 0;
      this.up = [0, 0];
    }
    async sad() {
      await tween(0.35, k => {
        this.nodX = 0.42 * k;
        this.sq = -0.07 * k;
      });
      await wait(0.55);
      await tween(0.35, k => {
        this.nodX = 0.42 * (1 - k);
        this.sq = -0.07 * (1 - k);
      });
    }
    async wave() {
      await tween(
        1.3,
        k => {
          const e = Math.min(1, k * 6, (1 - k) * 6);
          this.up[1] = e * (0.86 + Math.sin(k * PI * 7) * 0.16);
          this.sway = e * 0.05;
        },
        'lin'
      );
      this.up[1] = this.sway = 0;
    }
    async nod() {
      await tween(
        0.7,
        k => {
          this.nodX = Math.sin(k * PI * 4) * 0.2;
        },
        'lin'
      );
      this.nodX = 0;
    }
    async shake() {
      await tween(
        0.8,
        k => {
          this.turnY = Math.sin(k * PI * 4) * 0.38 * (1 - k * 0.4);
        },
        'lin'
      );
      this.turnY = 0;
    }
    nap(colour) {
      // lies down on a mat with a pillow and a blanket; without a colour it gets up again
      this.mood = colour == null ? 'idle' : 'sleep';
      if (this.mat) {
        this.mat.removeFromParent();
        this.mat.traverse(o => o.geometry?.dispose());
        this.mat = null;
      }
      if (colour == null) return;
      const { CLOTH } = Toys;
      this.mat = kit(
        k => {
          k.box(2.7, 0.17, 1.5, { x: 0.04, r: 0.08, c: C.cream, surf: CLOTH });
          [-0.5, 0.5].forEach(z => k.box(2.72, 0.05, 0.1, { x: 0.04, y: 0.13, z, r: 0.02, c: colour, surf: CLOTH }));
          k.box(0.9, 0.3, 1.22, { x: -0.76, y: 0.15, r: 0.14, c: C.white, surf: CLOTH });
          k.ball(0.76, { x: 0.6, y: 0.3, sx: 1.06, sy: 0.98, sz: 0.98, c: colour, surf: CLOTH, seg: 30 });
          k.ring(0.68, 0.1, { x: 0.06, y: 0.36, ry: Math.PI / 2, c: C.white, surf: CLOTH, seg: 30, rad: 8 });
          [
            [0.35, 0.5, 0.62],
            [0.75, 0.85, 0.5],
            [1.05, 0.45, 0.5],
            [0.62, 0.25, 0.76]
          ].forEach(([x, y, z]) => k.ball(0.09, { x, y: y + 0.1, z: z * 0.96, c: C.white, surf: CLOTH, seg: 10 }));
        },
        { ao: 0 }
      );
      this.g.add(this.mat);
    }
    remove() {
      cast.delete(this);
      this.nap();
      this.g.removeFromParent();
    }
  }

  /* ---------- cameras ---------- */
  // a set is a scene with a camera that looks at a point: x y z, pitch p, turn a, and at least w x h units in view inside the free part of the screen
  const pad = { l: 0, r: 0, t: 0, b: 0 },
    smooth = { l: 0, r: 0, t: 0, b: 0 };
  function makeView(o) {
    return {
      now: { x: 0, y: 0.4, z: 0, p: 0.85, a: 0, w: 10, h: 8, ...o },
      goal: { x: 0, y: 0.4, z: 0, p: 0.85, a: 0, w: 10, h: 8, ...o },
      ease: 2.4
    };
  }
  function look(set, o, now) {
    const v = set.view;
    Object.assign(v.goal, o);
    v.ease = o.ease || 2.4;
    delete v.goal.ease;
    if (now || quiet) Object.assign(v.now, v.goal);
  }
  function aim(set, dt) {
    const v = set.view,
      c = set.cam,
      n = v.now,
      k = 1 - Math.exp(-dt * v.ease);
    for (const q in n) n[q] += (v.goal[q] - n[q]) * k;
    if (Math.abs(c.aspect - W / H) > 0.001) {
      c.aspect = W / H;
    }
    const uw = Math.max(0.28, 1 - (smooth.l + smooth.r) / W),
      uh = Math.max(0.28, 1 - (smooth.t + smooth.b) / H),
      f = Math.tan((c.fov * PI) / 360) * 2,
      d = Math.max(n.w / (f * c.aspect * uw), n.h / (f * uh));
    const cp = Math.cos(n.p),
      sp = Math.sin(n.p);
    c.position.set(n.x + Math.sin(n.a) * cp * d, n.y + sp * d, n.z + Math.cos(n.a) * cp * d);
    c.lookAt(n.x, n.y, n.z);
    c.setViewOffset(W, H, (smooth.r - smooth.l) / 2, (smooth.b - smooth.t) / 2, W, H);
    c.updateMatrixWorld();
    if (set.sun) {
      const r = set.reach || Math.min(24, Math.max(6.5, Math.ceil(d * 0.36 * 2) / 2)),
        s = set.sun,
        q = r / 64,
        tx = Math.round(n.x / q) * q,
        tz = Math.round((n.z - r * 0.12) / q) * q;
      s.target.position.set(tx, 0, tz);
      s.position.set(tx - 9.6, 17.6, tz + 11.6);
      s.target.updateMatrixWorld();
      const u = s.shadow.camera;
      if (u.right !== r) {
        u.left = u.bottom = -r;
        u.right = u.top = r;
        u.updateProjectionMatrix();
      }
    }
  }

  /* ---------- other sets: mini-games, quiz show ---------- */
  function makeSet({ wall = 0xbfe3dc, floor = 'wood', reach = 8 } = {}) {
    const s = new T.Scene(),
      c = new T.PerspectiveCamera(28, W / H, 0.5, 140),
      L = lights(s, reach),
      own = [],
      actors = [];
    s.background = new T.Color(wall);
    let fl;
    const mat = o => {
      const m = new T.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.4, ...o });
      own.push(m);
      return m;
    };
    if (floor != null) {
      const g = new T.PlaneGeometry(90, 50);
      own.push(g);
      fl = new T.Mesh(g, floor === 'wood' ? mat({ map: (woodMap ||= floorTex()), roughness: 0.6 }) : mat({ color: floor }));
      fl.rotation.x = -PI / 2;
      fl.position.z = 12;
      fl.receiveShadow = true;
      s.add(fl);
      const b = kit(k => k.box(90, 1.1, 0.3, { r: 0.08, c: C.white }), { ao: 0 });
      own.push(b.geometry);
      b.position.z = -12.9;
      s.add(b);
      const wg = new T.PlaneGeometry(120, 60),
        w = new T.Mesh(wg, mat({ color: wall }));
      own.push(wg);
      w.position.set(0, 28, -13);
      s.add(w);
    }
    const set = {
      scene: s,
      cam: c,
      sun: L.d,
      hemi: L.h,
      reach,
      view: makeView({ p: 0.32, w: 7, h: 7, y: 2 }),
      actors,
      add(o, x = 0, y = 0, z = 0, ry = 0, sc = 1, opt) {
        const m = typeof o === 'function' ? kit(o, opt) : o;
        if (typeof o === 'function') own.push(m.geometry);
        return addMesh(m, x, y, z, ry, sc, s);
      },
      own: o => (own.push(o), o),
      mat,
      look: (o, now) => look(set, o, now),
      actor(kind, x = 0, y = 0, z = 0, ry = 0, sc = 1) {
        const a = new Actor(kind).at(x, y, z, ry);
        a.g.scale.setScalar(sc);
        s.add(a.g);
        actors.push(a);
        return a;
      },
      free() {
        actors.forEach(a => a.remove());
        own.forEach(o => {
          o.map && o.map !== woodMap && o.map.dispose();
          o.dispose?.();
        });
        L.d.shadow.map?.dispose();
      }
    };
    return set;
  }
  let woodMap,
    home,
    cur = null; // home: the town as a set; cur: what is on screen instead of it
  const stage = s => {
    cur = s || null;
    dirty = 3;
    if (cur) {
      Object.assign(smooth, pad);
      Object.assign(cur.view.now, cur.view.goal);
    }
  };

  /* ---------- pictures: small photos of the real models ---------- */
  let booth;
  const pics = {};
  function thumb(src, { az = 0.42, el = 0.38, size = 208, pad: m = 0.05, ao } = {}) {
    if (!booth) {
      booth = { s: new T.Scene(), c: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60) };
      const L = lights(booth.s, 3);
      L.d.shadow.mapSize.set(512, 512);
      L.d.position.set(-6, 11, 9);
      L.h.intensity = 1.05;
    }
    const made = typeof src === 'function',
      o = made ? kit(src, ao == null ? { ao: 0 } : { ao }) : src,
      g = new T.Group(),
      par = o.parent,
      keep = made ? null : [o.position.clone(), o.quaternion.clone(), o.scale.clone()];
    if (!made) {
      o.position.set(0, 0, 0);
      o.quaternion.identity();
      o.scale.setScalar(1);
    }
    g.add(o);
    booth.s.add(g);
    g.updateMatrixWorld(true);
    const dir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      c = booth.c;
    c.position.copy(dir).multiplyScalar(30);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld(true);
    const b = [1e9, -1e9, 1e9, -1e9],
      v = V3(),
      M = new T.Matrix4();
    g.traverse(q => {
      if (!q.isMesh || !q.visible) return;
      M.multiplyMatrices(c.matrixWorldInverse, q.matrixWorld);
      const p = q.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M);
        b[0] = Math.min(b[0], v.x);
        b[1] = Math.max(b[1], v.x);
        b[2] = Math.min(b[2], v.y);
        b[3] = Math.max(b[3], v.y);
      }
    });
    const h = (Math.max(b[1] - b[0], b[3] - b[2]) / 2) * (1 + m * 2),
      cx = (b[0] + b[1]) / 2,
      cy = (b[2] + b[3]) / 2;
    c.left = cx - h;
    c.right = cx + h;
    c.bottom = cy - h;
    c.top = cy + h;
    c.updateProjectionMatrix();
    const px = Math.min(size, R.domElement.width, R.domElement.height),
      pr = R.getPixelRatio();
    R.setScissorTest(true);
    R.setViewport(0, 0, px / pr, px / pr);
    R.setScissor(0, 0, px / pr, px / pr);
    R.setClearColor(0, 0);
    R.shadowMap.needsUpdate = true;
    draw(booth.s, c);
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    cv.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - px, px, px, 0, 0, px, px);
    R.setScissorTest(false);
    R.setViewport(0, 0, W, H);
    booth.s.remove(g);
    if (made) o.geometry.dispose();
    else {
      o.position.copy(keep[0]);
      o.quaternion.copy(keep[1]);
      o.scale.copy(keep[2]);
      par?.add(o);
    }
    if (running && !redraw) {
      redraw = true;
      queueMicrotask(() => {
        redraw = false;
        dirty = 3;
        frame(0);
      });
    }
    return cv.toDataURL();
  }
  let redraw = false;
  const VIEW = {
    coin: { az: 0.3, el: 0.18 },
    heart: { az: 0.25, el: 0.15 },
    star: { az: 0.25, el: 0.15 },
    hand: { az: 0, el: 1.2 },
    sponge: { az: 0.5, el: 0.6 }
  };
  function pic(id, colour) {
    const key = id + (colour ?? '');
    if (pics[key]) return pics[key];
    if (ANIMALS[id] || id === 'owl') {
      const a = animal(id);
      a.armL.rotation.z = -0.62;
      a.armR.rotation.z = 0.62;
      return (pics[key] = thumb(a.g, { az: 0.3, el: 0.16, size: 256 }));
    }
    const f = typeof Things === 'object' ? Things.pic(id) : P[id] || P.star;
    return (pics[key] = thumb(k => f(k, colour), { ...VIEW[id], ...(typeof Things === 'object' && Things.VIEW?.[id]) }));
  }
  function face(kind) {
    const key = 'face ' + kind;
    if (pics[key]) return pics[key];
    const a = animal(kind),
      h = a.head;
    h.removeFromParent();
    return (pics[key] = thumb(h, { az: 0.22, el: 0.12, size: 208 }));
  } // just the head, for small places

  /* ---------- screen and pointer ---------- */
  const now = () => (cur || home).cam,
    ray_ = new T.Raycaster(),
    V_ = V3();
  function toScreen(p) {
    V_.copy(p).project(now());
    return { x: ((V_.x + 1) / 2) * W, y: ((1 - V_.y) / 2) * H, front: V_.z < 1 };
  }
  function ray(x, y) {
    ray_.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, now());
    return ray_;
  }
  function onPlane(x, y, axis = 'y', value = 0) {
    const r = ray(x, y).ray,
      k = (value - r.origin[axis]) / r.direction[axis];
    return V3().copy(r.origin).addScaledVector(r.direction, k);
  }

  /* ---------- one frame ---------- */
  let dirty = 3,
    beat = 0,
    running = false,
    weak = false; // weak: a slow device, where shadows follow less often
  function frame(dt, blind) {
    // blind: move everything on without drawing (tests)
    clock += dt;
    for (const w of [...tweens]) {
      w.t += dt;
      const k = Math.min(1, w.t / w.d);
      w.fn(w.e(k));
      if (k === 1) {
        tweens.delete(w);
        w.done();
      }
    }
    hooks.forEach(f => f(dt, clock));
    const set = cur || home;
    if (!cur) ticks.forEach(f => f(clock));
    set.tick?.(dt, clock);
    for (const a of cast) {
      let r = a.g;
      while (r.parent) r = r.parent;
      if (r === set.scene) a.tick(dt);
    }
    for (const s in pad) smooth[s] += (pad[s] - smooth[s]) * Math.min(1, dt * 7);
    aim(set, dt);
    if (blind) return;
    if (!dt) dirty = 2;
    if (dirty || ++beat % (weak ? 8 : tweens.size || cur ? 2 : 4) === 0) R.shadowMap.needsUpdate = true;
    if (dirty) dirty--;
    draw(set.scene, set.cam);
    if (over.live) {
      R.autoClear = false;
      R.clearDepth();
      R.shadowMap.needsUpdate = false;
      draw(over.scene, over.cam);
      R.autoClear = true;
    }
  }
  function run() {
    // draws while the page is visible: smoothly while something happens, and at half the rate while the town only waits
    const gl = R.getContext(),
      queue = []; // pictures that the graphics chip has not finished yet
    let last = 0,
      done = 0,
      lost = 0,
      cost = 16, // how long a picture takes lately, in milliseconds
      count = 0,
      slow = 0,
      sum = 0,
      guess = false; // the sharpness was only estimated while the game was loading
    const took = ms => {
      cost += (Math.min(ms, cost * 3) - cost) / 4;
      sum += ms;
      if (ms > 40) slow++;
      if (++count === 60 || (count > 4 && sum > 2000)) {
        if (slow > count / 2) relieve(sum / count);
        else if (guess && sum < count * 25) relieve(0); // a fast device, which only had a lot to do while it was loading
        guess = false;
        count = slow = sum = 0;
      }
    };
    const step = t => {
      requestAnimationFrame(step);
      const pause = document.getElementById('veil'), // the menu is open: time stands still, and only a new size is drawn
        blank = gl.isContextLost(); // phones take the 3D memory away from apps that wait in the background
      if (!blank) lost = 0;
      else if (!document.hidden && t - (lost ||= t) > 5000) return location.reload(); // it does not come back: start again, the game is saved
      if (document.hidden || blank || (pause && !dirty)) {
        last = queue.length = 0;
        return;
      }
      while (queue.length) {
        const pic = queue[0],
          wait = pic.sign && t - pic.from < 3000 && gl.getSyncParameter(pic.sign, gl.SYNC_STATUS) !== gl.SIGNALED;
        if (wait || !pic.seen) pic.seen = t;
        if (wait) break;
        gl.deleteSync?.(pic.sign);
        took(pic.seen - Math.max(pic.from, done));
        done = t;
        queue.shift();
      }
      // a slow device gets one picture at a time, and a rest between two pictures of the waiting town. Otherwise they would queue up,
      // and the screen would answer a finger only much later
      if (queue.length > (cost > 50 ? 0 : 1)) return;
      const dt = last ? (t - last) / 1000 : 0.016,
        busy = cur || tweens.size || over.any;
      if (last && !dirty && dt < (busy ? 0.0125 : cost > 50 ? Math.min(1, cost * 0.002) : 0.028)) return;
      last = t;
      frame(pause ? 1e-4 : Math.min(0.1, dt));
      queue.push({ from: t, sign: gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
      gl.flush();
    };
    running = true;
    size();
    // still behind the loading screen: the first picture prepares everything, the second one shows how fast this device is
    const dot = new Uint8Array(4),
      time = () => {
        const from = performance.now();
        frame(0);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); // waits until the picture is finished
        return performance.now() - from;
      };
    time();
    for (let i = 0; i < 2; i++) {
      cost = time();
      if (cost > 90) {
        guess = true;
        relieve(cost);
      }
    }
    requestAnimationFrame(step);
  }
  function relieve(ms) {
    // a picture takes this long, which is too long: less sharp ones, then shadows that follow less often, and on the slowest
    // devices even less sharp ones. 0 takes all of that back
    if (!ms) {
      sharp = 9;
      weak = false;
    } else if (dpr > 1) sharp = Math.max(1, dpr - (ms > 90 ? 1 : 0.35));
    else {
      weak = true;
      if (ms > 90) sharp = 0.7;
    }
    size();
  }

  /* ---------- in front of everything: dice, confetti and the hanging sign ---------- */
  const over = { live: 0 },
    OH = 2 * Math.tan((14 * PI) / 180) * 20; // height of the overlay plane in units
  const overAt = (x, y) => V3(((x / W - 0.5) * OH * W) / H, (0.5 - y / H) * OH, 0),
    PARTY = [C.red, C.yellow, C.sky, C.leaf, C.rose, C.lilac, C.orange, C.white];
  function buildOver() {
    over.scene = new T.Scene();
    over.cam = new T.PerspectiveCamera(28, 1, 1, 60);
    over.cam.position.z = 20;
    const L = lights(over.scene, 5);
    L.d.castShadow = false;
    L.h.intensity = 1.05;
    const soft = canvasTex(128, 128, x => {
      const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
      g.addColorStop(0, 'rgba(40,20,8,.42)');
      g.addColorStop(1, 'rgba(40,20,8,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    });
    over.dice = [C.red, C.blue].map(c => {
      const g = new T.Group(),
        m = kit(k => P.die(k, c), { ao: 0 }),
        s = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
      s.rotation.x = -PI / 2;
      g.add(s, m);
      g.visible = false;
      g.userData = { m, s };
      return g;
    });
    over.table = new T.Group();
    over.table.rotation.x = (50 * PI) / 180;
    over.table.add(...over.dice);
    over.scene.add(over.table);
    const mk = (g, n) => {
      const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.5 }), n);
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.setColorAt(0, new T.Color());
      over.scene.add(m);
      return { m, n, list: [] };
    };
    over.bits = [
      mk(new T.CylinderGeometry(0.5, 0.5, 0.2, 12).rotateX(PI / 2), 150),
      mk(Toys.cut(S.star(0.6, 0.32, 5, 0.08), 0.24, 0.05), 70)
    ];
    hooks.add(flyBits);
  }
  const Q = new T.Quaternion(),
    M4 = new T.Matrix4(),
    AX = V3(),
    PP = V3(),
    SS = V3();
  function flyBits(dt) {
    let any = 0;
    over.bits.forEach(b => {
      b.list = b.list.filter(o => (o.t += dt) < o.life);
      b.m.count = b.list.length;
      if ((b.m.visible = !!b.list.length)) any = 1;
      b.list.forEach((o, i) => {
        const e = (1 - Math.exp(-o.drag * o.t)) / o.drag,
          f = Math.min(1, (o.life - o.t) * 3, 0.3 + o.t * 6);
        PP.set(o.x + o.vx * e + Math.sin(o.t * 3 + o.a) * o.flut, o.y + o.vy * e - (o.g * o.t * o.t) / (1 + o.t), o.z);
        Q.setFromAxisAngle(AX.set(o.ax, o.ay, 0.4).normalize(), o.a + o.w * o.t);
        b.m.setMatrixAt(i, M4.compose(PP, Q, SS.set(o.s * o.sx * f, o.s * f, o.s * f)));
        b.m.setColorAt(i, Toys.col(o.c));
      });
      b.m.instanceMatrix.needsUpdate = true;
      b.m.instanceColor.needsUpdate = true;
    });
    if (any !== over.any) {
      over.live += any - (over.any || 0);
      over.any = any;
    }
  }
  const bit = (k, o) => {
    const b = over.bits[k];
    if (b.list.length < b.n)
      b.list.push({
        t: 0,
        a: Math.random() * 6,
        ax: Math.random() - 0.5,
        ay: Math.random() - 0.5,
        w: 3 + Math.random() * 6,
        sx: 1,
        z: Math.random() * 2,
        flut: 0,
        drag: 1.4,
        g: 1,
        ...o
      });
  };
  function confetti(n = 110) {
    if (quiet) n = 24;
    const w = (OH * W) / H;
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1;
      bit(i % 4 === 3 ? 1 : 0, {
        x: d * w * 0.52,
        y: -OH * 0.42,
        vx: -d * (1 + Math.random() * 5.5) * Math.min(1.5, w / 7),
        vy: 9 + Math.random() * 9,
        g: 2.6 + Math.random(),
        flut: 0.25,
        life: 3 + Math.random() * 1.6,
        s: 0.16 + Math.random() * 0.13,
        sx: i % 3 ? 1 : 0.5,
        c: PARTY[i % 8]
      });
    }
  }
  function burst(v, colour, n = 16) {
    const s = toScreen(v),
      p = overAt(s.x, s.y);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + Math.random() * 0.3,
        q = 2.6 + Math.random() * 2.2;
      bit(1, {
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * q,
        vy: Math.sin(a) * q + 1,
        g: 1.4,
        life: 0.75 + Math.random() * 0.4,
        s: 0.15 + Math.random() * 0.1,
        c: colour ?? PARTY[i % 8]
      });
    }
  }
  const FACE = [null, [0, 0], [PI, 0], [-PI / 2, 0], [0, PI / 2], [0, -PI / 2], [PI / 2, 0]].map(
      a => a && new T.Quaternion().setFromEuler(new T.Euler(a[0], 0, a[1]))
    ),
    UP = [0, 1, 3, 4, 5, 6, 2].map(i => FACE[i]); // UP[n] turns the side with n dots upwards
  async function roll([a, b]) {
    // two dice tumble in, settle, then turn to show their dots
    over.live++;
    const w = ((OH * W) / H) * (1 - (pad.l + pad.r) / W),
      z = Math.min(1.55, w * 0.25);
    over.table.position.set(((pad.l - pad.r) / 2 / H) * OH, ((pad.b - pad.t) / 2 / H) * OH - z * 0.2, 0);
    over.table.rotation.x = (50 * PI) / 180;
    await Promise.all(
      over.dice.map((g, i) => {
        const d = i ? 1 : -1,
          m = g.userData.m,
          s = g.userData.s,
          yaw = new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), (Math.random() - 0.5) * 0.7),
          end = yaw.multiply(UP[i ? b : a]),
          ax = V3(Math.random() - 0.3, (Math.random() - 0.5) * 0.6, -1).normalize(),
          q = new T.Quaternion(),
          x0 = d * z * 0.2 - 5.5,
          z0 = -2.5 + i * 0.8;
        g.visible = true;
        g.scale.setScalar(z);
        over.table.updateMatrixWorld();
        return tween(
          1.45 + i * 0.18,
          k => {
            const o = 1 - (1 - k) ** 2.2,
              y = 4.2 * (1 - EASE.bounce(Math.min(1, k * 1.08))) * (1 - k * 0.5);
            g.position.set(mix(x0, d * z * 0.82, o), 0, mix(z0, 0, o));
            m.position.y = 0.5 + y;
            q.setFromAxisAngle(ax, (1 - o) * 13 * (i ? 1 : -1.15));
            m.quaternion.copy(end).premultiply(q);
            s.material.opacity = Math.max(0.15, 1 - y * 0.25);
          },
          'lin'
        );
      })
    );
    await wait(0.25);
    const up = new T.Quaternion(),
      from = over.dice.map(g => g.userData.m.quaternion.clone()),
      to = [UP[a], UP[b]].map(q => new T.Quaternion().setFromEuler(new T.Euler((40 * PI) / 180, 0, 0)).multiply(q));
    await tween(
      0.5,
      k =>
        over.dice.forEach((g, i) => {
          g.userData.m.quaternion.slerpQuaternions(from[i], to[i], Math.min(1, k));
          g.userData.m.position.y = 0.5 + k * 0.35;
          g.scale.setScalar(z * (1 + k * 0.12));
          g.userData.s.material.opacity = 1 - k * 0.75;
        }),
      'back'
    );
  }
  async function diceAway() {
    if (!over.dice[0].visible) return;
    const s = over.dice[0].scale.x;
    await tween(0.28, k => over.dice.forEach(g => g.scale.setScalar(Math.max(0.001, s * (1 - k)))), 'in');
    over.dice.forEach(g => (g.visible = false));
    over.live--;
  }
  function sign(on) {
    // the name of the game on a board that hangs from two ropes; one row on wide screens, two on tall ones
    const tall = W / H < 0.92;
    if (over.sign && (!on || over.sign.userData.tall !== tall)) {
      over.scene.remove(over.sign);
      over.sign.traverse(o => o.geometry?.dispose());
      over.sign = null;
      over.live--;
    }
    if (!on) return;
    if (!over.sign) {
      const cs = [C.red, C.yellow, C.blue, C.leaf, C.rose, C.orange, C.sky, C.red, C.green],
        g = new T.Group(),
        w = tall ? 3.45 : 5.5,
        h = tall ? 2.05 : 1.12;
      g.add(
        kit(
          k => {
            k.cut(S.rect(w + 0.22, h + 0.22, 0.3), 0.2, { z: -0.1 });
            k.cut(S.rect(w, h, 0.22), 0.1, { z: 0.03, c: C.cream, bevel: 0.02 });
            if (tall) {
              k.word('Karor', 1.12, 0.2, { y: 0.16, z: 0.16, c: cs.slice(0, 5), bevel: 0.022 });
              k.word('pati', 1.12, 0.2, { y: -0.76, z: 0.16, c: cs.slice(5), bevel: 0.022 });
            } else k.word('Karorpati', 1.06, 0.2, { y: -0.27, z: 0.16, c: cs, bevel: 0.022 });
            [-1, 1].forEach(d => {
              k.tube(
                [
                  [d * w * 0.36, h / 2 - 0.02, -0.05],
                  [d * w * 0.355, h / 2 + 5, -0.05]
                ],
                0.045,
                { c: 0xe9d2a4, seg: 4, rad: 8, surf: Toys.CLOTH }
              );
              k.ball(0.1, { x: d * w * 0.36, y: h / 2 - 0.02, z: 0.1, c: C.gold, surf: Toys.GOLD });
            });
          },
          { ao: 0 }
        )
      );
      g.userData = { tall, w, h };
      over.sign = g;
      over.scene.add(g);
      over.live++;
    }
    const u = over.sign.userData,
      vw = (OH * W) / H,
      s = Math.min((vw * 0.92) / (u.w + 0.22), (OH * (tall ? 0.3 : 0.27)) / u.h);
    over.sign.scale.setScalar(s);
    over.sign.userData.y = OH / 2 - (u.h / 2 + 0.32) * s - (pad.t / H) * OH * 0.6;
    over.sign.position.y = over.sign.userData.y;
  }
  hooks.add((dt, t) => {
    if (over.sign) {
      over.sign.rotation.z = Math.sin(t * 0.9) * 0.014;
      over.sign.rotation.y = Math.sin(t * 0.6) * 0.07;
    }
  });

  /* ---------- things that change in the town ---------- */
  let marks = [];
  const flags = {},
    homeNow = [];
  function mark(list) {
    // a coloured ring and the die, bobbing on a pointer, over each place the child may go to: [{ tile, c, n, busy }]
    clearMarks();
    marks = list.map(({ tile, c, n = 1, busy }, i) => {
      const p = tileAt[tile],
        g = new T.Group(),
        same = list.findIndex(q => q.tile === tile) !== i;
      g.position.set(p.x + (same ? 0.5 : 0), ISLE, p.z);
      const ringM = kit(k => k.ring(0.9, 0.085, { rx: PI / 2, y: 0.16, c, seg: 40 }), { ao: 0 }),
        ar = new T.Group(),
        tip = kit(
          k =>
            k.turn(
              [
                [0, 0],
                [0.3, 0.34, 0.05],
                [0, 0.34]
              ],
              { c, seg: 22 }
            ),
          { ao: 0 }
        ),
        face = new T.Group(),
        dm = kit(k => P.die(k, c), { ao: 0 });
      dm.quaternion.copy(UP[n]);
      face.add(dm);
      face.rotation.x = 0.8;
      face.position.y = 0.98;
      face.scale.setScalar(1.02);
      ar.add(tip, face);
      g.add(ringM, ar);
      scene.add(g);
      g.scale.setScalar(0.01);
      tween(0.4, k => g.scale.setScalar(k), 'back');
      const stop = every((dt, t) => {
        ar.position.y = (busy ? 1.75 : 0.62) + Math.sin(t * 3.4 + i) * 0.13;
        face.rotation.z = Math.sin(t * 1.7 + i) * 0.1;
        const s = 1 + Math.sin(t * 3.4 + i) * 0.035;
        ringM.scale.set(s, 1, s);
      });
      return { g, tile, stop, ar };
    });
    dirty = 3;
  }
  function clearMarks() {
    marks.forEach(m => {
      m.stop();
      scene.remove(m.g);
      m.g.traverse(o => o.geometry?.dispose());
    });
    marks = [];
  }
  function markAt(x, y) {
    let best = -1,
      d = 74;
    marks.forEach((m, i) => {
      for (const h of [0.2, 1.6]) {
        const s = toScreen(V3(m.g.position.x, ISLE + h, m.g.position.z)),
          q = Math.hypot(s.x - x, s.y - y);
        if (q < d) {
          d = q;
          best = i;
        }
      }
    });
    return best;
  }
  async function flag(tile, c, show) {
    // the owner's flag beside a shop
    if (flags[tile]) {
      scene.remove(flags[tile]);
      delete flags[tile];
    }
    if (c == null) return;
    const p = tileAt[tile],
      s = seat[tile],
      a = Math.atan2(s.x - p.x, s.z - p.z) - 0.85,
      m = addMesh(
        kit(k => P.flagPole(k, 0, 0, 0, 1.75, c, { s: 1.12 }), { ao: 0 }),
        p.x + Math.sin(a) * 0.84,
        ISLE,
        p.z + Math.cos(a) * 0.84
      );
    flags[tile] = m;
    dirty = 3;
    if (show) {
      const y = m.position.y;
      await tween(0.8, k => (m.position.y = y + (1 - k) * 6), 'bounce');
    }
  }
  async function setHome(i, level, c, show) {
    const h = homes[i],
      old = h.children[0];
    if (homeNow[i] === level + '/' + c) return;
    homeNow[i] = level + '/' + c;
    const m = level == null ? null : kit(k => P['home' + level](k, c));
    if (old && show) {
      await tween(0.32, k => old.scale.set(0.95 * (1 - k * 0.3), 0.95 * (1 - k) + 0.001, 0.95 * (1 - k * 0.3)), 'in');
    }
    if (old) {
      h.remove(old);
      old.geometry.dispose();
    }
    if (!m) return;
    h.add(m);
    m.scale.setScalar(0.95);
    dirty = 3;
    if (show) {
      burst(V3(h.position.x, ISLE + 0.8, h.position.z), null, 22);
      await tween(
        0.85,
        k => {
          m.scale.set(0.95 * mix(0.5, 1, k), 0.95 * Math.max(0.01, k), 0.95 * mix(0.5, 1, k));
        },
        'back'
      );
    }
  }
  async function openGift(tile, fn) {
    // the lid jumps off and the surprise rises out
    const g = town[tile],
      u = g.userData,
      y = u.lid.position.y;
    u.open = true;
    g.scale.setScalar(1);
    await tween(
      0.5,
      k => {
        const s = Math.sin(k * PI * 6) * 0.05 * (1 - k);
        g.rotation.z = s;
      },
      'lin'
    );
    g.rotation.z = 0;
    const m = (u.prop = kit(fn, { ao: 0 }));
    g.add(m);
    m.scale.setScalar(0.01);
    burst(V3(g.position.x, ISLE + 1, g.position.z), null, 20);
    tween(
      0.7,
      k => {
        u.lid.position.set(-0.95 * k, y + Math.sin(k * PI) * 1.1 - k * 0.5, 0.25 * k);
        u.lid.rotation.z = k * 1.15;
      },
      'lin'
    );
    u.stop = every((dt, t) => {
      m.rotation.y = Math.sin(t * 1.1) * 0.45;
      m.position.y = u.py + Math.sin(t * 2) * 0.05;
    });
    u.py = 0.5;
    await tween(
      0.95,
      k => {
        u.py = mix(0.3, 1.05, k);
        m.scale.setScalar(Math.max(0.01, k) * 1.15);
      },
      'back'
    );
  }
  async function closeGift(tile) {
    const g = town[tile],
      u = g.userData;
    if (!u.open || !u.prop) return;
    const m = u.prop,
      a = u.lid.position.clone(),
      r0 = u.lid.rotation.z;
    u.prop = null;
    await tween(0.4, k => {
      m.scale.setScalar(Math.max(0.01, 1.15 * (1 - k)));
      u.lid.position.set(a.x * (1 - k), mix(a.y, 0.62, k) + Math.sin(k * PI) * 0.4, a.z * (1 - k));
      u.lid.rotation.z = r0 * (1 - k);
    });
    u.stop();
    g.remove(m);
    m.geometry.dispose();
    u.open = false;
  }
  const SLOTS = [
    [],
    [[0, 0.06, 1]],
    [
      [-0.44, 0, 0.84],
      [0.44, 0.06, 0.84]
    ],
    [
      [-0.5, -0.2, 0.78],
      [0.5, -0.2, 0.78],
      [0, 0.36, 0.8]
    ],
    [
      [-0.5, -0.3, 0.72],
      [0.5, -0.3, 0.72],
      [-0.42, 0.36, 0.74],
      [0.42, 0.36, 0.74]
    ]
  ];
  // makes room on the discs: list of { actor, tile }, the one named by front stands closest to the camera
  function arrange(list, front, now) {
    const jobs = [];
    for (let i = 0; i < N; i++) {
      const on = list.filter(q => q.tile === i).sort((a, b) => (a.actor === front) - (b.actor === front));
      on.forEach((q, j) => {
        const [x, z, s] = SLOTS[on.length][j],
          p = tileAt[i],
          g = q.actor.g,
          a = g.position.clone(),
          s0 = g.scale.x,
          X = p.x + x,
          Z = p.z + z,
          Y = ISLE + 0.22;
        if (now) {
          g.position.set(X, Y, Z);
          g.scale.setScalar(s);
          g.rotation.y = 0;
        } else if (Math.hypot(a.x - X, a.z - Z) > 0.02 || Math.abs(s0 - s) > 0.01)
          jobs.push(
            tween(0.35, k => {
              g.position.set(mix(a.x, X, k), Y + Math.sin(k * PI) * 0.12, mix(a.z, Z, k));
              g.scale.setScalar(mix(s0, s, k));
            })
          );
      });
    }
    dirty = 3;
    return Promise.all(jobs);
  }
  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true;
    R.shadowMap.autoUpdate = false;
    R.shadowMap.type = T.PCFSoftShadowMap;
    R.toneMapping = T.CustomToneMapping;
    R.toneMappingExposure = 1.02;
    R.info.autoReset = true;
    scene = new T.Scene();
    scene.background = new T.Color(0xbfe3dc);
    cam = new T.PerspectiveCamera(28, 1, 0.5, 160);
    env = room();
    ({ h: hemi, d: sun } = lights(scene));
    home = { scene, cam, sun, view: makeView({ x: 0, z: -0.9, w: 27, h: 17.5, p: 0.86 }) };
    buildTown();
    buildOver();
    size();
    R.setPixelRatio(1);
    R.setSize(256, 256, false); // large enough for the small photos, which come first; run() makes it as large as the screen
    addEventListener('resize', () => size());
    document.addEventListener('visibilitychange', () => (dirty = 3));
    canvas.addEventListener('webglcontextrestored', () => {
      env = room(); // the light that the toys reflect was lost too
      dirty = 3;
    });
  }
  function size() {
    W = innerWidth;
    H = innerHeight;
    if (over.cam) {
      over.cam.aspect = W / H;
      over.cam.updateProjectionMatrix();
    }
    dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75, sharp);
    R.setPixelRatio(dpr);
    R.setSize(W, H, false);
    dirty = 3;
    if (over.sign) sign(true);
  }
  const api = {
    init,
    run,
    frame,
    size,
    pace: 1,
    tween,
    wait,
    every,
    EASE,
    Actor,
    stage,
    makeSet,
    look: (o, n) => look(home, o, n),
    toScreen,
    ray,
    onPlane,
    confetti,
    burst,
    roll,
    diceAway,
    sign,
    mark,
    clearMarks,
    markAt,
    flag,
    setHome,
    openGift,
    closeGift,
    arrange,
    thumb,
    pic,
    face,
    pad,
    lights,
    addMesh,
    canvasTex,
    quiet,
    mix,
    tileAt,
    seat,
    STOPS,
    KIND,
    TILE,
    PLOTS,
    ISLE,
    homes,
    town,
    tiles,
    ticks,
    N,
    get scene() {
      return scene;
    },
    get set() {
      return cur || home;
    },
    get R() {
      return R;
    },
    get canvas() {
      return R.domElement;
    },
    get W() {
      return W;
    },
    get H() {
      return H;
    }
  };
  return api;
})();
// mini-games register here: minis1.js and minis2.js
const Minis = {
  games: {},
  add(id, g) {
    this.games[id] = g;
  },
  open(id, who) {
    return this.games[id].open(who);
  }
};
