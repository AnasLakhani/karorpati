// toys.js: every object in the game is modelled here from simple toy parts: blocks, pegs, turned shapes and cut-outs.
// A Kit collects parts into one mesh. Colour, wood grain, roughness and metal are stored per vertex,
// so a single material draws the whole town.
const Toys = (() => {
  const T = THREE,
    PI = Math.PI,
    V2 = (x, y) => new T.Vector2(x, y),
    V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  /* ---------- paint pots ---------- */
  const C = {
    red: 0xe0432f,
    orange: 0xf28a1e,
    yellow: 0xfbbf2d,
    lemon: 0xffd94a,
    green: 0x3f9f52,
    leaf: 0x5cb85a,
    lime: 0xa3cf4c,
    teal: 0x1f9c93,
    sky: 0x62b5ea,
    blue: 0x2f7fd0,
    navy: 0x2b3a67,
    lilac: 0xa585dc,
    pink: 0xf58fab,
    rose: 0xea5b7c,
    cream: 0xfff0d2,
    white: 0xfffaf0,
    wood: 0xe3b67e,
    dark: 0x4a2b1b,
    black: 0x2a2026,
    card: 0xc99257,
    grey: 0xb9c0c9,
    sand: 0xf3d9a2,
    choc: 0x7a452a,
    gold: 0xffc02e
  };
  const PAINT = [0, 0.46, 0],
    WOOD = [1, 0.7, 0],
    GLOSS = [0, 0.12, 0],
    GOLD = [0, 0.3, 0.3],
    CLOTH = [0, 0.95, 0],
    CHROME = [0, 0.18, 0.85];
  const colours = new Map(),
    col = h => colours.get(h) || (colours.set(h, new T.Color(h)), colours.get(h));

  /* ---------- the one material ---------- */
  function grainTexture() {
    // long soft streaks, like planed beech
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#c8c8c8';
    x.fillRect(0, 0, 256, 256);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const y = r() * 256,
        l = 60 + r() * 200,
        a = r() * 256;
      x.strokeStyle = r() < 0.55 ? `rgba(70,70,70,${0.05 + r() * 0.16})` : `rgba(255,255,255,${0.05 + r() * 0.2})`;
      x.lineWidth = 0.6 + r() * 2.4;
      for (const o of [0, -256]) {
        x.beginPath();
        x.moveTo(a + o, y);
        x.bezierCurveTo(a + o + l * 0.3, y + r() * 5 - 2.5, a + o + l * 0.7, y + r() * 5 - 2.5, a + o + l, y);
        x.stroke();
      }
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  const grain = { value: grainTexture() };
  function toyMaterial(extra = {}) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, envMapIntensity: 0.42, ...extra });
    m.onBeforeCompile = s => {
      s.uniforms.grain = grain;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying vec3 vObj; varying vec3 vObN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vObj = position; vObN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D grain; varying vec3 vSurf; varying vec3 vObj; varying vec3 vObN;'
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 an = abs(vObN); vec2 guv = an.y > .6 ? vec2(vObj.x * .35, vObj.z * 1.1) : vec2((vObj.x + vObj.z) * .35, vObj.y * 1.3);
        float gr = texture2D(grain, guv).r; diffuseColor.rgb *= mix(.965 + .045 * gr, .52 + .62 * gr, vSurf.x);`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.y + (gr - .78) * .18, .05, 1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;');
    };
    m.customProgramCacheKey = () => 'toy';
    return m;
  }
  const material = toyMaterial();

  /* ---------- shapes ---------- */
  function chip(w, h, d, r) {
    // the same block for little parts: 44 triangles, shaded so that its edges still look round
    const H = [w / 2, h / 2, d / 2],
      P = [],
      N = [],
      I = [],
      id = (a, s, u, v) => (a * 2 + (s > 0)) * 4 + (u > 0) * 2 + (v > 0),
      tri = (...q) => {
        const [a, b, c] = q.map(i => V3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])),
          n = b.clone().sub(a).cross(c.clone().sub(a));
        n.dot(a.clone().add(b).add(c)) > 0 ? I.push(q[0], q[1], q[2]) : I.push(q[0], q[2], q[1]);
      },
      sg = [-1, 1];
    for (let a = 0; a < 3; a++)
      for (const s of sg) {
        for (const u of sg)
          for (const v of sg) {
            const p = [0, 0, 0],
              n = [0, 0, 0],
              b = (a + 1) % 3,
              c = (a + 2) % 3;
            p[a] = s * H[a];
            p[b] = u * (H[b] - r);
            p[c] = v * (H[c] - r);
            n[a] = s;
            P.push(...p);
            N.push(...n);
          }
      }
    for (let a = 0; a < 3; a++)
      for (const s of sg) {
        tri(id(a, s, -1, -1), id(a, s, 1, -1), id(a, s, 1, 1));
        tri(id(a, s, -1, -1), id(a, s, 1, 1), id(a, s, -1, 1));
        for (const u of sg) {
          const A = [id(a, s, u, -1), id(a, s, u, 1)],
            B = [id((a + 1) % 3, u, -1, s), id((a + 1) % 3, u, 1, s)];
          tri(A[0], A[1], B[1]);
          tri(A[0], B[1], B[0]);
        }
      } // along each edge
    for (const x of sg) for (const y of sg) for (const z of sg) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    return g;
  }
  function rbox(w, h, d, r = 0.05, seg = 1) {
    // block with rounded, smoothly shaded edges
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    if (seg === 1 && (Math.min(w, h, d) < 0.13 || Math.max(w, h, d) < 0.4)) return chip(w, h, d, r);
    const n = seg * 2 + 1,
      g = new T.BoxGeometry(1, 1, 1, n, n, n),
      P = g.attributes.position,
      N = g.attributes.normal,
      b = [w / 2 - r, h / 2 - r, d / 2 - r],
      v = V3(),
      edge = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      const c = [P.getX(i), P.getY(i), P.getZ(i)],
        t = c.map(a => Math.max(0, (Math.abs(a) - 0.5 / n) / (0.5 - 0.5 / n))),
        s = c.map(a => (a < 0 ? -1 : 1));
      v.set(...t.map((a, k) => s[k] * Math.tan((a * PI) / 4))).normalize();
      P.setXYZ(i, s[0] * b[0] + v.x * r, s[1] * b[1] + v.y * r, s[2] * b[2] + v.z * r);
      N.setXYZ(i, v.x, v.y, v.z);
      edge[i] = [...t].sort()[1];
    }
    g.setAttribute('edge', new T.BufferAttribute(edge, 1));
    return g;
  }
  function prof(list) {
    // outline for a turned shape: [radius, height, rounding]
    const o = [],
      n = list.length;
    list.forEach(([x, y, r], i) => {
      if (!r || !i || i === n - 1) return o.push(V2(x, y));
      const p = V2(x, y),
        a = V2(...list[i - 1]).sub(p),
        b = V2(...list[i + 1]).sub(p),
        la = a.length(),
        lb = b.length();
      r = Math.min(r, la * 0.48, lb * 0.48);
      a.divideScalar(la);
      b.divideScalar(lb);
      const A = p.clone().addScaledVector(a, r),
        B = p.clone().addScaledVector(b, r);
      o.push(p.clone().addScaledVector(a, Math.min(r * 1.25, la * 0.5)));
      for (const t of r < 0.035 ? [0.08, 0.92] : r < 0.07 ? [0, 0.5, 1] : [0, 0.33, 0.67, 1])
        o.push(V2((1 - t) ** 2 * A.x + 2 * t * (1 - t) * p.x + t * t * B.x, (1 - t) ** 2 * A.y + 2 * t * (1 - t) * p.y + t * t * B.y));
      o.push(p.clone().addScaledVector(b, Math.min(r * 1.25, lb * 0.5)));
    });
    return o;
  }
  const fine = (n, r, min) => Math.max(min, Math.round(n * (r < 0.04 ? 0.5 : r < 0.08 ? 0.62 : r < 0.16 ? 0.76 : r < 0.3 ? 0.88 : 1))); // small parts need fewer corners
  function lathe(list, seg = 24, a = 0, len = PI * 2) {
    // turned on the y axis; the outline may be given in either direction
    seg = fine(seg, Math.max(...list.map(p => p[0])), 8);
    let k = 0;
    list.forEach(([x, y], i) => {
      const [u, v] = list[(i + 1) % list.length];
      k += x * v - u * y;
    });
    if (list[0][0] || list[list.length - 1][0]) k = list[list.length - 1][1] - list[0][1];
    return new T.LatheGeometry(prof(k < 0 ? [...list].reverse() : list), seg, a, len);
  }
  const peg = (r, h, e = 0.03, seg = 20, r2 = r) =>
    lathe(
      [
        [0, 0],
        [r, 0, e],
        [r2, h, e],
        [0, h]
      ],
      seg
    );
  const ball = (r = 1, seg = 18) => {
    seg = fine(seg, r, 7);
    return new T.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.66)));
  };
  const ring = (R, r, arc = PI * 2, s = 24, q = 8) => new T.TorusGeometry(R, r, fine(q, r * 2, 5), fine(s, R, 8), arc);
  function crease(g, ang = 0.9) {
    // smooth curved sides, keep flat faces flat and corners crisp
    const P = g.attributes.position,
      n = P.count,
      cos = Math.cos(ang),
      map = new Map(),
      F = [],
      U = [],
      N = new Float32Array(n * 3),
      a = V3(),
      b = V3(),
      c = V3(),
      cap = new Uint8Array(n / 3),
      keys = [];
    g.groups.forEach(q => {
      if (q.materialIndex === 0) for (let i = q.start; i < q.start + q.count; i += 3) cap[i / 3] = 1;
    });
    for (let i = 0; i < n; i++)
      keys.push(Math.round(P.getX(i) * 2e3) + ',' + Math.round(P.getY(i) * 2e3) + ',' + Math.round(P.getZ(i) * 2e3));
    for (let f = 0; f < n / 3; f++) {
      a.fromBufferAttribute(P, f * 3);
      b.fromBufferAttribute(P, f * 3 + 1);
      c.fromBufferAttribute(P, f * 3 + 2);
      b.sub(a);
      c.sub(a);
      const k = b.clone().cross(c);
      F.push(k);
      U.push(k.clone().normalize());
      if (!cap[f])
        for (let j = 0; j < 3; j++) {
          const q = keys[f * 3 + j];
          map.has(q) ? map.get(q).push(f) : map.set(q, [f]);
        }
    }
    for (let i = 0; i < n; i++) {
      const f = Math.floor(i / 3);
      if (cap[f]) a.copy(U[f]);
      else {
        a.set(0, 0, 0);
        for (const k of map.get(keys[i])) if (U[k].dot(U[f]) > cos) a.add(F[k]);
        a.normalize();
      }
      N.set([a.x, a.y, a.z], i * 3);
    }
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    return g;
  }
  function cut(shape, depth = 0.12, bevel = 0.02, curve = 10) {
    // plywood cut-out
    const g = new T.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: depth > 0.15 && bevel > 0.015 ? 2 : 1,
      curveSegments: curve
    });
    g.translate(0, 0, bevel - depth / 2);
    return crease(g);
  }
  function tube(pts, r = 0.05, { seg = 14, rad = 9, w = () => 1 } = {}) {
    // bent round rod with rounded ends; w(t) changes its thickness
    rad = fine(rad, r * 2, 5);
    const c = new T.CatmullRomCurve3(
        pts.map(p => V3(...p)),
        false,
        'centripetal'
      ),
      fr = c.computeFrenetFrames(seg, false),
      P = [],
      N = [],
      I = [],
      len = c.getLength(),
      rows = [];
    for (let i = 0; i <= seg; i++) rows.push([i / seg, w(i / seg), 0]);
    const cap = q =>
      [
        [0.98, 0.2],
        [0.75, 0.66],
        [0.35, 0.94]
      ].map(([o, k]) => [q, w(q) * k, (q ? 1 : -1) * o * Math.min(r * w(q), len * 0.5)]);
    rows.unshift(...cap(0).map((x, i, a) => x));
    rows.push(...cap(1).reverse());
    rows.forEach(([t, k, off]) => {
      const i = Math.round(t * seg),
        p = c.getPoint(t).addScaledVector(fr.tangents[i], off),
        nn = fr.normals[i],
        bn = fr.binormals[i],
        slope = off / (r * w(t) || 1);
      for (let j = 0; j <= rad; j++) {
        const a = (j / rad) * PI * 2,
          n = nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(bn, Math.sin(a));
        P.push(
          ...p
            .clone()
            .addScaledVector(n, r * k)
            .toArray()
        );
        N.push(
          ...n
            .multiplyScalar(Math.sqrt(Math.max(0.02, 1 - slope * slope)))
            .addScaledVector(fr.tangents[i], slope)
            .normalize()
            .toArray()
        );
      }
    });
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rad; j++) {
        const a = i * (rad + 1) + j,
          b = a + rad + 1;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    return g;
  }
  /* flat outlines */
  const S = {
    rect(w, h, r = 0.1, x = -w / 2, y = -h / 2) {
      const s = new T.Shape();
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r);
      s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h);
      s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r);
      s.quadraticCurveTo(x, y, x + r, y);
      return s;
    },
    circle(r) {
      const s = new T.Shape();
      s.absarc(0, 0, r, 0, PI * 2);
      return s;
    },
    poly(p, r = 0) {
      const s = new T.Shape(),
        n = p.length;
      if (!r) {
        p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
        s.closePath();
        return s;
      }
      p.forEach((q, i) => {
        const a = V2(...p[(i + n - 1) % n]).sub(V2(...q)),
          b = V2(...p[(i + 1) % n]).sub(V2(...q)),
          k = Math.min(r, a.length() * 0.45, b.length() * 0.45),
          A = V2(...q).addScaledVector(a.normalize(), k),
          B = V2(...q).addScaledVector(b.normalize(), k);
        i ? s.lineTo(A.x, A.y) : s.moveTo(A.x, A.y);
        s.quadraticCurveTo(q[0], q[1], B.x, B.y);
      });
      s.closePath();
      return s;
    },
    blobs(list, n = 110) {
      // outline around a bunch of overlapping circles [x, y, r]; all must reach the origin's view
      const p = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2,
          X = Math.cos(a),
          Y = Math.sin(a);
        let m = 0;
        for (const [x, y, r] of list) {
          const b = X * x + Y * y,
            d = b * b - (x * x + y * y - r * r);
          if (d >= 0) m = Math.max(m, b + Math.sqrt(d));
        }
        p.push([X * m, Y * m]);
      }
      return S.poly(p);
    },
    half(r) {
      const s = new T.Shape();
      s.moveTo(-r, 0.02);
      s.absarc(0, 0, r, PI, PI * 2);
      s.lineTo(r, 0.02);
      s.closePath();
      return s;
    },
    star(R, r = R * 0.5, n = 5, k = 0.05) {
      return S.poly(
        Array.from({ length: n * 2 }, (_, i) => {
          const a = PI / 2 + (i * PI) / n,
            q = i % 2 ? r : R;
          return [Math.cos(a) * q, Math.sin(a) * q];
        }),
        k
      );
    },
    heart(s = 1) {
      const h = new T.Shape();
      h.moveTo(0, -0.5 * s);
      h.bezierCurveTo(-0.2 * s, -0.3 * s, -0.56 * s, -0.05 * s, -0.56 * s, 0.2 * s);
      h.bezierCurveTo(-0.56 * s, 0.52 * s, -0.14 * s, 0.58 * s, 0, 0.28 * s);
      h.bezierCurveTo(0.14 * s, 0.58 * s, 0.56 * s, 0.52 * s, 0.56 * s, 0.2 * s);
      h.bezierCurveTo(0.56 * s, -0.05 * s, 0.2 * s, -0.3 * s, 0, -0.5 * s);
      return h;
    }
  };
  /* letters, cut from Grandstander Black (SIL Open Font License) */
  const GLYPHS = {
    1: [
      40.5,
      'M27.8 15.9L27.8 15.9Q29.4 15.9 30.8 15.8Q32.1 15.7 33.3 15.5Q34.4 15.4 35.3 15.2L35.3 15.2Q35.3 14.4 35.2 12.4Q35.2 10.4 35 8Q34.9 5.6 34.7 3.5Q34.6 1.5 34.4 0.5L34.4 0.5Q33 0.5 29.8 0.4Q26.6 0.3 22.6 0.2Q18.6 0.1 14.6 0Q10.6 -0.2 7.6 -0.3Q4.6 -0.4 3.5 -0.6L3.5 -0.6Q3.5 1.1 3.5 3.9Q3.5 6.7 3.6 9.5Q3.6 12.3 3.7 13.9L3.7 13.9Q4.5 14.1 5.6 14.3Q6.7 14.5 7.8 14.6Q8.9 14.8 9.9 15Q10.9 15.1 11.6 15.2L11.6 15.2Q11.6 16.5 11.6 18.7Q11.7 20.9 11.8 23.7Q11.9 26.6 12 29.6Q12.2 32.6 12.3 35.4Q12.5 38.2 12.6 40.4Q12.8 42.7 12.9 44L12.9 44Q12.3 43.6 11.6 42.8Q11 42.1 10.3 41.3Q9.7 40.5 9.1 39.8Q8.6 39.2 8.3 38.8L8.3 38.8Q6.5 40.9 4 44.7Q1.6 48.5 -0.2 51.8L-0.2 51.8Q0.7 52.7 2.3 54.3Q4 56 6.1 58Q8.2 60.1 10.4 62.1Q12.5 64.1 14.2 65.6L14.2 65.6Q15.9 65.6 18.4 65.5Q21 65.4 23.5 65.2Q26.1 65 27.7 64.7L27.7 64.7Q27.8 63.7 28 61.5Q28.1 59.3 28.2 56Q28.4 52.7 28.4 48.3Q28.5 43.9 28.5 38.3L28.5 38.3Q28.5 33.2 28.4 27.5Q28.2 21.8 27.8 15.9Z'
    ],
    2: [
      49.8,
      'M43.7 20.7L43.7 20.7Q44.3 19.3 44.6 16.5Q45 13.7 45.1 10.5Q45.3 7.3 45.4 4.7Q45.5 2.2 45.5 1.4L45.5 1.4L5.2 -0.8Q5.1 -0.4 4.7 1.5Q4.3 3.5 3.7 6.3Q3.2 9 2.8 11.9Q2.4 14.7 2.3 16.9L2.3 16.9Q4 18.3 6 20.2Q8.1 22.1 10.6 24.8Q13.2 27.5 16.4 31.4L16.4 31.4Q19 34.4 20.9 37Q22.8 39.6 24.1 41.7Q25.4 43.8 26 45.5Q26.7 47.2 26.7 48.5L26.7 48.5Q26.7 49.3 26.2 49.7Q25.7 50 25 50L25 50Q23.4 50 21.5 48.8Q19.6 47.6 17.9 45.7Q16.2 43.8 15.1 41.8L15.1 41.8Q13.1 42.8 10.3 44.6Q7.5 46.4 5 48.3Q2.4 50.3 1.1 51.6L1.1 51.6Q3.6 56.3 7.7 60Q11.9 63.8 17 66Q22.1 68.2 27.2 68.2L27.2 68.2Q35.3 68.2 39.8 63.5Q44.4 58.9 44.4 50.8L44.4 50.8Q44.4 46 42.5 40.5Q40.6 34.9 36 29.3L36 29.3Q33.7 26.4 32.1 24.6Q30.6 22.8 29.6 21.8Q28.7 20.7 28 20.1Q27.3 19.4 26.7 18.8L26.7 18.8Q27.9 19 29.4 19.2Q30.9 19.4 32.6 19.6Q34.4 19.8 36.2 20Q38.1 20.2 40 20.4Q41.9 20.6 43.7 20.7Z'
    ],
    3: [
      51.6,
      'M23.9 -0.2L23.9 -0.2Q18.4 -0.2 14.1 1.2Q9.8 2.5 6.9 5.2Q3.9 8 2.2 12.2L2.2 12.2Q4.2 13.5 6.9 14.9Q9.7 16.4 12.6 17.6Q15.6 18.9 17.8 19.6L17.8 19.6Q18.9 17.5 20.2 16.1Q21.5 14.6 24.4 14.6L24.4 14.6Q26.7 14.6 28.1 15.6Q29.5 16.7 29.5 19L29.5 19Q29.5 21.6 27.6 23.5Q25.7 25.3 22.2 26.3Q18.8 27.2 14 27.2L14 27.2Q13.5 28.8 13 32.3Q12.5 35.9 12.5 40.1L12.5 40.1Q15.6 40.1 18.6 41.2Q21.6 42.3 23.6 44.1Q25.7 45.9 25.7 48L25.7 48Q25.7 49.5 24.9 50.3Q24.1 51.2 22.5 51.2L22.5 51.2Q20.8 51.2 18.7 50.3Q16.7 49.4 15.1 48.2Q13.4 47 12.8 46.3L12.8 46.3Q10 48.5 7.4 50.9Q4.9 53.2 3.2 54.9Q1.5 56.6 1.3 56.9L1.3 56.9Q2.3 58.2 5.2 60.6Q8.1 62.9 13 64.8Q17.9 66.8 24.7 66.8L24.7 66.8Q29.7 66.8 34 64.8Q38.4 62.9 41.1 59.2Q43.8 55.5 43.8 50.3L43.8 50.3Q43.8 47.6 42.5 44.9Q41.2 42.2 38.8 40Q36.5 37.8 33.5 36.8L33.5 36.8Q37.2 35.9 40.3 33.6Q43.4 31.3 45.2 27.9Q47 24.4 47 19.9L47 19.9Q47 13.6 43.8 9.1Q40.5 4.6 35.2 2.2Q30 -0.2 23.9 -0.2Z'
    ],
    K: [
      55.8,
      'M3.8 -1.6L3.8 -1.6Q3.8 1.8 3.7 6.8Q3.6 11.7 3.4 17.7Q3.2 23.6 2.9 30Q2.7 36.4 2.4 42.7Q2.1 49 1.8 54.6Q1.6 60.3 1.3 64.8L1.3 64.8Q3.5 65.2 6.3 65.4Q9.2 65.6 11.6 65.6L11.6 65.6Q14.6 65.6 17.2 65.3Q19.8 65.1 21.2 64.9L21.2 64.9Q21.2 63.5 21.3 60.7Q21.4 57.8 21.4 54.2Q21.5 50.6 21.6 47Q21.8 43.3 21.9 40.5L21.9 40.5Q23.5 42 25.2 44.6Q26.9 47.3 28.7 50.7Q30.6 54.1 32.5 58Q34.5 62 36.5 66.3L36.5 66.3Q41.5 62.5 46.3 59.7Q51 57 53 55.9L53 55.9Q52.6 54.5 51 51.8Q49.4 49.1 47.2 45.8Q45 42.5 42.5 39.4Q40.1 36.3 37.9 34.2L37.9 34.2Q40.2 31.4 42.5 28.3Q44.8 25.2 46.8 22.1Q48.9 19 50.6 16.2Q52.3 13.5 53.5 11.3Q54.6 9.2 55.1 8.1L55.1 8.1Q53.5 7.1 50.4 5.5Q47.4 3.8 43.9 2.2Q40.4 0.7 37.5 -0.2L37.5 -0.2Q36.9 1.4 35.7 3.7Q34.6 6 33.2 8.7Q31.9 11.3 30.5 13.9Q29.1 16.5 27.9 18.7Q26.7 20.9 25.8 22.2L25.8 22.2Q25 21.5 24.4 21.2Q23.9 20.9 23.2 20.5L23.2 20.5Q23.4 17.9 23.6 14.8Q23.9 11.7 24.1 8.8Q24.3 5.8 24.4 3.6Q24.6 1.4 24.6 0.5L24.6 0.5Q23.5 0.5 20.1 0.2Q16.8 -0.2 12.5 -0.6Q8.1 -1.1 3.8 -1.6Z'
    ],
    a: [
      64.8,
      'M24.9 -0.7L24.9 -0.7Q18.7 -0.7 13.6 0.9Q8.5 2.6 5.5 6.4Q2.4 10.2 2.4 16.5L2.4 16.5Q2.4 23 6.1 26.7Q9.7 30.5 15.5 32.1Q21.3 33.8 27.7 33.8L27.7 33.8Q29.8 33.8 31.7 33.4Q33.7 33.1 35.2 32.6Q36.7 32.1 37.5 31.5L37.5 31.5Q37.5 32.5 37 33.8Q36.5 35.1 35.6 35.9L35.6 35.9Q34.3 37.1 32.5 37.9Q30.6 38.8 27.2 38.8L27.2 38.8Q24 38.8 21.2 37.2Q18.5 35.7 17 33.9L17 33.9L2.1 43.5Q4.4 46.6 8.3 48.9Q12.3 51.2 17.3 52.5Q22.3 53.8 27.6 53.8L27.6 53.8Q36.8 53.8 42.2 51.1Q47.7 48.5 50.5 43.2L50.5 43.2Q51.7 40.9 52.5 38Q53.3 35.1 53.7 31.7L53.7 31.7Q54 29.4 54.1 26.8Q54.2 24.3 54.2 21.6L54.2 21.6Q54.2 17.4 55 16.1Q55.8 14.9 57.1 14.9L57.1 14.9Q58.3 14.9 59.2 15.1Q60.2 15.4 60.6 15.8L60.6 15.8L66.1 2.8Q65.3 1.7 62.9 0.6Q60.4 -0.5 56.3 -0.5L56.3 -0.5Q53.3 -0.5 50.5 0.4Q47.7 1.3 45.7 2.9Q43.8 4.6 43.5 7L43.5 7Q42.9 5 40.5 3.2Q38.2 1.5 34.3 0.4Q30.4 -0.7 24.9 -0.7ZM29.2 13.6L29.2 13.6Q31 13.6 33 14.2Q35.1 14.7 36.7 15.5Q38.4 16.2 39 16.8L39 16.8Q38.9 17.3 38.7 18.4Q38.6 19.6 38.6 20.1L38.6 20.1Q37.7 20.5 35.3 20.8Q33 21.2 30.8 21.2L30.8 21.2Q28.7 21.2 26.7 20.9Q24.7 20.6 23.3 19.8Q22 19 22 17.5L22 17.5Q22 16.2 22.8 15.3Q23.7 14.5 25.3 14Q26.9 13.6 29.2 13.6Z'
    ],
    r: [
      42.7,
      'M20.6 45.1L20.6 45.1Q21.5 47.2 23.6 49.2Q25.6 51.3 28.6 52.6Q31.7 53.9 35.4 53.9L35.4 53.9Q37.6 53.9 39.8 53.4Q42 52.9 42.9 52.2L42.9 52.2L39.1 32.4Q38 32.8 36.4 33.3Q34.7 33.9 32.8 33.9L32.8 33.9Q30.9 33.9 29.2 33.3Q27.6 32.7 26.1 31.6Q24.7 30.5 23.4 28.9L23.4 28.9Q23.8 26.4 24.4 22.3Q25 18.2 25.5 13.8Q26.1 9.4 26.4 5.8Q26.8 2.2 26.8 0.6L26.8 0.6Q22.4 0 16.8 -0.2Q11.2 -0.4 5.8 -0.4L5.8 -0.4Q5.8 3.5 5.6 9Q5.4 14.5 5 20.6Q4.6 26.7 4 32.5Q3.5 38.4 2.9 43.1Q2.3 47.8 1.7 50.5L1.7 50.5Q4.8 51.3 8.4 52Q12.1 52.8 14.9 53.2Q17.8 53.7 18.5 53.7L18.5 53.7Q19.1 52.5 19.9 49.7Q20.6 47 20.6 45.1Z'
    ],
    o: [
      58.5,
      'M30 -0.8L30 -0.8Q16.7 -0.8 9.6 6Q2.6 12.9 2.6 26.1L2.6 26.1Q2.6 35.2 6.2 41.1Q9.8 47.1 16.2 50Q22.5 52.9 30.8 52.9L30.8 52.9Q39 52.9 44.5 49.2Q50.1 45.5 52.9 38.9Q55.7 32.4 55.7 23.9L55.7 23.9Q55.7 16.4 52.7 10.9Q49.8 5.3 44 2.2Q38.3 -0.8 30 -0.8ZM29.4 17.1L29.4 17.1Q31.2 17.1 32.8 17.7Q34.5 18.4 35.7 19.6Q36.9 20.9 37.6 22.8Q38.3 24.7 38.3 27.3L38.3 27.3Q38.3 30.7 37.3 33.2Q36.2 35.8 34.3 37.2Q32.4 38.7 29.8 38.7L29.8 38.7Q26.7 38.7 24.8 37Q22.9 35.3 22.1 32.8Q21.3 30.3 21.3 27.9L21.3 27.9Q21.3 23.3 23.4 20.2Q25.4 17.1 29.4 17.1Z'
    ],
    p: [
      61.5,
      'M1.9 -22.7L1.9 -22.7Q2.4 -14.1 2.8 -4.8Q3.1 4.6 3.3 13.6Q3.6 22.6 3.7 30.3Q3.9 38.1 3.9 43.5Q4 49 4 51.1L4 51.1Q7.8 52.4 12.8 52.9Q17.7 53.4 22.4 53.4L22.4 53.4Q22.6 51.6 22.8 49.5Q22.9 47.4 22.9 45.6L22.9 45.6Q23.7 46.8 25.9 48.7Q28.1 50.5 31.6 52Q35.1 53.4 39.8 53.4L39.8 53.4Q50.1 53.4 54.8 46.9Q59.5 40.4 59.5 28.7L59.5 28.7Q59.5 20.6 56.2 14.7Q52.9 8.9 47.5 5.8Q42 2.7 35.5 2.7L35.5 2.7Q32.6 2.7 29.8 3.3Q27 4 24.8 5.1Q22.7 6.1 21.9 7.2L21.9 7.2Q21.9 5.9 21.8 3.2Q21.7 0.5 21.6 -3Q21.5 -6.4 21.4 -9.9Q21.2 -13.4 21.1 -16.4Q20.9 -19.3 20.8 -21.1L20.8 -21.1Q17.5 -21.7 13.8 -22.1Q10.2 -22.5 7 -22.6Q3.9 -22.7 1.9 -22.7ZM32.4 22L32.4 22Q34.8 22 36.7 22.9Q38.6 23.9 39.7 25.7Q40.8 27.5 40.8 30.1L40.8 30.1Q40.8 33.7 39.2 35.6Q37.5 37.5 33.4 37.5L33.4 37.5Q30.8 37.5 28.8 36.8Q26.8 36.2 25.4 35.1Q24 34.1 23.1 33L23.1 33Q23.1 32.3 23.1 31.3Q23.1 30.4 23 29.3Q23 28.3 23 27.4Q23 26.5 22.9 26L22.9 26Q23.7 25.1 24.8 24.2Q26 23.3 27.8 22.6Q29.6 22 32.4 22Z'
    ],
    i: [
      30.5,
      'M23.3 0.2L23.3 0.2Q22.4 0.1 19.4 -0.1Q16.4 -0.3 13.1 -0.3L13.1 -0.3Q10.8 -0.3 8.3 -0.2Q5.9 0 3.5 0.3L3.5 0.3Q3.7 1.6 4.1 5.5Q4.4 9.5 4.8 14.8Q5.2 20.2 5.5 26Q5.9 31.7 6.1 36.8Q6.3 41.8 6.3 44.9L6.3 44.9Q7.6 45 10 45.1Q12.4 45.2 15.2 45.3Q18 45.4 20.6 45.5Q23.1 45.6 24.6 45.6L24.6 45.6Q25 43.9 25.2 40Q25.4 36.1 25.4 31.4L25.4 31.4Q25.4 26.9 25.2 22Q25.1 17.2 24.8 12.8Q24.5 8.4 24.1 5Q23.7 1.7 23.3 0.2ZM16 51.1L16 51.1Q10.7 51.1 7 54.1Q3.3 57.1 3.3 62.2L3.3 62.2Q3.3 65.6 5 68.1Q6.8 70.5 9.5 71.8Q12.3 73.2 15.4 73.2L15.4 73.2Q20.3 73.2 23.6 70.1Q26.9 67 26.9 62L26.9 62Q26.9 57.4 23.7 54.2Q20.6 51.1 16 51.1Z'
    ],
    t: [
      48.2,
      'M47.5 4.7L47.5 4.7Q46.4 3.3 44 1.5Q41.7 -0.2 38.2 -1.4Q34.6 -2.7 29.9 -2.7L29.9 -2.7Q23.5 -2.7 19.3 0Q15.1 2.6 13 7Q10.9 11.4 10.9 16.7L10.9 16.7Q10.9 19.7 10.9 22.6Q11 25.6 11.1 28.3Q11.2 31 11.3 33.4Q11.5 35.8 11.6 37.6Q11.7 39.4 11.8 40.5L11.8 40.5Q8.5 40.1 5.3 39.7Q2.1 39.3 0.6 39L0.6 39Q0 42.6 -0.4 46.2Q-0.7 49.9 -0.8 52.5Q-0.9 55.1 -0.9 55.7L-0.9 55.7Q2 56 5 56.2Q8.1 56.5 11.7 56.6L11.7 56.6Q11.6 57.3 11.5 59.6Q11.4 62 11.3 63.7L11.3 63.7Q11.2 65.4 11.1 67.1Q10.9 68.9 10.8 69.9L10.8 69.9L29.2 71.7Q29.1 71.2 29.1 69.4Q29.1 67.6 29.1 65.1L29.1 65.1Q29.1 63.6 29.1 61.6Q29.2 59.7 29.3 57.5L29.3 57.5Q31 57.6 33.2 57.7Q35.5 57.8 36.7 57.9L36.7 57.9Q38.7 58 40 58.1Q41.4 58.1 42.3 58.1Q43.2 58.1 43.5 58.1L43.5 58.1Q43.9 55.1 44 50.6Q44.2 46.2 44.2 42.6L44.2 42.6Q43.7 42.6 41 42.5Q38.4 42.3 35.9 42.2L35.9 42.2Q34.2 42.1 32 41.9Q29.9 41.7 28.9 41.6L28.9 41.6Q28.9 40.7 28.8 39.4Q28.7 38 28.7 36.3Q28.6 34.7 28.6 32.8Q28.5 30.9 28.5 29Q28.5 27.2 28.5 25.4L28.5 25.4Q28.5 22 28.7 19.6Q29 17.1 29.9 15.8Q30.8 14.5 32.7 14.5L32.7 14.5Q33.9 14.5 34.9 15Q35.8 15.5 36.6 16.2Q37.3 16.9 37.9 17.7L37.9 17.7Q38.7 16.5 40.1 14.6Q41.5 12.7 43 10.6Q44.6 8.6 45.8 6.9Q47 5.3 47.5 4.7Z'
    ],
    H: [
      54.7,
      'M4.6 0.3L4.6 0.3Q4.3 2.4 4 6.7Q3.7 11 3.4 16.7Q3.2 22.4 3 28.7Q2.8 35 2.6 41.1Q2.5 47.3 2.5 52.6L2.5 52.6Q2.5 56.2 2.6 59.2Q2.7 62.1 2.8 64.1L2.8 64.1Q3.3 64.2 5.7 64.3Q8 64.4 11.2 64.5Q14.4 64.7 17.4 64.8Q20.4 64.9 22.3 64.9L22.3 64.9Q22.3 62.3 22.3 59Q22.3 55.8 22.3 53L22.3 53Q22.3 49.8 22.4 45.9Q22.6 42 22.7 40.1L22.7 40.1Q23.8 40.2 24.7 40.3Q25.7 40.4 26.6 40.5Q27.5 40.5 28.3 40.5Q29.1 40.6 29.9 40.6Q30.7 40.6 31.5 40.6L31.5 40.6Q31.5 41.8 31.6 44.8Q31.7 47.8 31.7 51.6Q31.8 55.4 31.9 59.1Q32 62.8 32.1 65.2L32.1 65.2Q33.6 65.3 35.7 65.3Q37.8 65.4 39.8 65.4L39.8 65.4Q43.6 65.4 47 65.3Q50.4 65.2 52.2 65L52.2 65Q52 64 51.8 61.8Q51.7 59.5 51.4 56.3Q51.2 53.1 51 49.1Q50.8 45.2 50.6 40.9Q50.4 36.5 50.2 32L50.2 32Q50 25.7 49.8 19.6Q49.6 13.5 49.5 8.5Q49.4 3.6 49.3 0.6L49.3 0.6Q48 0.5 45.1 0.4Q42.2 0.3 38.6 0.2Q35 0.1 31.4 0.1L31.4 0.1Q31.4 3.7 31.4 6.7Q31.4 9.8 31.4 12.5Q31.4 15.2 31.4 17.8Q31.4 20.5 31.4 23.5L31.4 23.5Q30.4 23.5 29.5 23.5Q28.7 23.5 27.9 23.4Q27.2 23.4 26.5 23.4Q25.8 23.4 25 23.4Q24.3 23.4 23.4 23.4L23.4 23.4Q23.5 21.4 23.6 18.1Q23.7 14.9 23.8 11.4Q23.9 8 24 5.2Q24.1 2.4 24.1 1.1L24.1 1.1Q22.6 0.9 20 0.8Q17.3 0.6 14.3 0.5Q11.3 0.4 8.7 0.3Q6 0.3 4.6 0.3Z'
    ],
    O: [
      67.7,
      'M33.4 -2.6L33.4 -2.6Q22.4 -2.6 15.5 2Q8.6 6.5 5.3 14.3Q2.1 22.1 2.1 32L2.1 32Q2.1 41.8 5.8 49.5Q9.6 57.2 16.6 61.6Q23.6 66 33.4 66L33.4 66Q41.6 66 47.5 63.5Q53.4 61 57.2 56.4Q61.1 51.9 62.9 45.7Q64.8 39.6 64.8 32.3L64.8 32.3Q64.8 25.5 63 19.3Q61.2 13 57.4 8.1Q53.6 3.2 47.7 0.3Q41.7 -2.6 33.4 -2.6ZM33.8 17.5L33.8 17.5Q37.8 17.5 40.7 19.9Q43.7 22.4 45.2 26.3Q46.8 30.2 46.8 34.5L46.8 34.5Q46.8 37.6 46.1 40.4Q45.5 43.2 44.1 45.3Q42.7 47.4 40.3 48.6Q38 49.8 34.6 49.8L34.6 49.8Q31.2 49.8 28.3 47.4Q25.4 45.1 23.6 41.1Q21.9 37.2 21.9 32.5L21.9 32.5Q21.9 28.1 22.9 24.7Q24 21.4 26.6 19.4Q29.2 17.5 33.8 17.5Z'
    ],
    M: [
      74.6,
      'M4.1 0.4L4.1 0.4Q4.1 3.6 4.1 8.8Q4.2 14 4.2 20.5Q4.3 27 4.5 34.2Q4.6 41.4 4.8 48.5Q5.1 55.7 5.4 62.2L5.4 62.2Q8.4 62.5 12.5 62.7Q16.5 62.9 20.4 63Q24.4 63.1 27.1 63.1Q29.8 63.1 30 63.1L30 63.1Q30.1 62.9 30.6 61Q31.1 59.1 31.9 56.1Q32.7 53.1 33.6 49.5Q34.5 45.9 35.4 42.2Q36.3 38.5 37.1 35.2Q38 31.9 38.5 29.5Q39.1 27.1 39.3 26.1L39.3 26.1L37.1 25.8Q37.5 27 38.3 29.7Q39.1 32.5 40.1 36.1Q41.2 39.7 42.2 43.7Q43.3 47.7 44.3 51.5Q45.3 55.3 46.1 58.2Q46.8 61.2 47.1 62.8L47.1 62.8Q49.7 62.8 53.7 62.7Q57.7 62.6 61.8 62.3Q66 62.1 68.8 61.6L68.8 61.6Q69.8 57.2 70.2 50.5Q70.6 43.8 70.6 36.3L70.6 36.3Q70.6 29.8 70.4 23.2Q70.2 16.5 69.8 10.6Q69.5 4.7 69.1 0.5L69.1 0.5Q66.1 0.5 62.5 0.6Q59 0.7 55.8 0.9Q52.7 1.1 50.9 1.2L50.9 1.2Q51 3.3 51.2 7.6Q51.5 11.8 51.7 16.5L51.7 16.5Q51.8 19.3 51.9 22Q52.1 24.7 52.2 26.9Q52.3 29.1 52.4 30.3L52.4 30.3Q52 28.7 51.2 26.2Q50.4 23.7 49.4 20.8Q48.4 17.9 47.4 14.9Q46.3 11.9 45.3 9.1Q44.4 6.4 43.6 4.4Q42.9 2.3 42.4 1.3L42.4 1.3Q41.6 1.3 39.9 1.2Q38.2 1.2 37.3 1.2L37.3 1.2Q35.8 1.2 34.1 1.4Q32.5 1.5 30.4 1.7L30.4 1.7Q30.2 2.6 29.8 4.4Q29.5 6.2 28.9 8.7Q28.4 11.2 27.8 14.1Q27.2 17.1 26.6 20.1Q26 23.1 25.3 26Q24.7 28.9 24.2 31.3Q23.6 33.7 23.2 35.4L23.2 35.4Q23.3 30.8 23.3 26Q23.4 21.2 23.4 16.8Q23.4 12.4 23.4 8.8Q23.5 5.3 23.5 3.1Q23.5 0.9 23.5 0.6L23.5 0.6Q21.3 0.6 18 0.5Q14.7 0.4 11 0.4Q7.4 0.4 4.1 0.4Z'
    ],
    E: [
      47.9,
      'M40.8 -0.7L40.8 -0.7Q36.2 -0.4 31.6 -0.2Q27.1 0.2 22.5 0.4L22.5 0.4Q17.9 0.7 13.3 1Q8.7 1.3 4.1 1.6L4.1 1.6Q3.8 10.4 3.6 18.4Q3.5 26.5 3.5 33.5L3.5 33.5Q3.5 43.8 3.7 51.4Q3.9 58.9 4.1 62.6L4.1 62.6Q13.9 64.5 22.2 65.3Q30.6 66.2 36.2 66.3Q41.8 66.5 43.1 66.5L43.1 66.5Q43.1 62.6 42.9 58.7Q42.6 54.8 42.2 50.5L42.2 50.5L23.6 48.9Q23.5 48.6 23.5 47.8Q23.5 46.9 23.4 45.9Q23.4 44.9 23.4 44Q23.4 43.1 23.4 42.8L23.4 42.8Q24.6 42.8 26.2 42.8Q27.7 42.8 29.5 42.8Q31.2 42.9 33 42.9Q34.8 42.9 36.4 42.9Q38 43 39.3 43L39.3 43L39 26Q38.3 26.1 36.7 26.2Q35 26.3 32.9 26.4Q30.8 26.5 28.7 26.6Q26.6 26.7 25.1 26.8Q23.5 26.9 23 26.9L23 26.9Q22.9 26.5 22.9 25.8Q22.9 25.1 22.8 24.4Q22.8 23.6 22.8 22.8Q22.8 22.1 22.7 21.5Q22.7 20.9 22.7 20.5L22.7 20.5Q23.1 20.5 26 20.5Q28.9 20.5 32.2 20.5L32.2 20.5Q34.2 20.5 36.2 20.4Q38.1 20.4 39.8 20.2Q41.5 20.1 42.7 20L42.7 20Q42.7 17.5 42.5 14.3Q42.3 11 42 7.8Q41.7 4.7 41.3 2.3Q41 0 40.8 -0.7Z'
    ],
    '?': [
      51.8,
      'M35 23.4L35 23.4Q30.6 23.4 27.3 23.5Q23.9 23.6 20.9 23.8Q17.8 24 14.2 24.4L14.2 24.4Q14.2 31.2 17 36.1Q19.9 41 24.6 45.4L24.6 45.4Q26.9 47.6 28.5 49.4Q30.1 51.2 30.1 52.9L30.1 52.9Q30.1 54.5 28.8 55.4Q27.5 56.2 25.7 56.2L25.7 56.2Q24.2 56.2 22.7 55.7Q21.3 55.2 19.9 54Q18.5 52.9 17.2 51.1Q15.9 49.2 14.8 46.5L14.8 46.5L-0.8 55.8Q0.6 61.4 4.5 65.4Q8.5 69.4 14.1 71.5Q19.7 73.6 26 73.6L26 73.6Q32.7 73.6 38.3 71.6Q43.9 69.7 47.2 65.6Q50.6 61.6 50.6 55.4L50.6 55.4Q50.6 50.9 49.5 47.9Q48.4 44.9 46.6 42.7Q44.7 40.6 42.5 38.6L42.5 38.6Q40.6 36.9 38.9 34.5Q37.3 32.1 36.2 29.3Q35.1 26.5 35 23.4ZM25.8 -0.5L25.8 -0.5Q21 -0.5 17.4 2.2Q13.7 4.9 13.7 9.8L13.7 9.8Q13.7 12.5 15.4 14.8Q17 17.2 19.7 18.7Q22.4 20.2 25.4 20.2L25.4 20.2Q30.7 20.2 34.3 17.5Q37.9 14.8 37.9 10.5L37.9 10.5Q37.9 7.4 36.2 4.9Q34.5 2.4 31.8 1Q29.1 -0.5 25.8 -0.5Z'
    ],
    '!': [
      35.4,
      'M24.4 23.5L24.4 23.5Q22.5 23.5 19.3 23.6Q16.1 23.7 12.9 23.9Q9.6 24.1 7.5 24.3L7.5 24.3Q7.1 29 6.7 33.8Q6.4 38.6 6.1 43.5Q5.8 48.4 5.6 53.4Q5.4 58.4 5.3 63.4Q5.2 68.5 5.2 73.7L5.2 73.7L28.5 72.7Q28.3 71.1 27.8 66.7Q27.4 62.3 26.9 56.5Q26.4 50.6 25.8 44.4Q25.3 38.1 24.9 32.6Q24.5 27.1 24.4 23.5ZM16.6 -1.3L16.6 -1.3Q11.5 -1.3 7.9 1.9Q4.3 5.2 4.3 10.2L4.3 10.2Q4.3 15.1 7.8 17.9Q11.4 20.8 16.4 20.8L16.4 20.8Q21.4 20.8 24.9 17.8Q28.5 14.9 28.5 10.4L28.5 10.4Q28.5 5 25.1 1.9Q21.7 -1.3 16.6 -1.3Z'
    ],
    A: [
      60.6,
      'M21.1 -0.7L21.1 -0.7Q19.7 -0.7 17 -0.7Q14.3 -0.6 11.1 -0.5Q7.9 -0.4 4.9 -0.3Q1.9 -0.2 -0.2 -0.1L-0.2 -0.1Q0.5 3.3 1.5 8.2Q2.5 13.1 3.8 18.9Q5.1 24.7 6.5 30.9Q8 37.1 9.6 43.3Q11.1 49.5 12.6 55.1Q14.1 60.8 15.4 65.3L15.4 65.3Q21.8 66.1 27.1 66.5Q32.4 66.9 37.2 66.9L37.2 66.9Q40.3 66.9 43.3 66.7Q46.3 66.6 49.3 66.2L49.3 66.2Q50.3 61.8 51.3 56.3Q52.4 50.9 53.4 43.4Q54.5 35.9 55.6 25.4Q56.7 14.9 57.9 0.4L57.9 0.4Q55.9 0.1 52 -0.2Q48.2 -0.4 44 -0.6Q39.8 -0.7 36.6 -0.7L36.6 -0.7Q36.5 0.7 36.5 2.2Q36.4 3.7 36.4 5.3Q36.3 6.9 36.3 8.6Q36.3 10.2 36.3 11.9Q36.3 13.7 36.3 15.4L36.3 15.4Q34.7 15.4 33.1 15.3Q31.6 15.3 30.1 15.2Q28.7 15.1 27.5 15Q26.3 14.9 25.4 14.8Q24.4 14.7 23.9 14.6L23.9 14.6Q23.2 11.8 22.7 8.9Q22.1 6.1 21.7 3.6Q21.3 1.1 21.1 -0.7ZM26.4 32L26.4 32Q27.1 32.1 29 32.2Q30.9 32.4 32.9 32.5Q34.9 32.6 35.9 32.6L35.9 32.6Q35.8 33.3 35.7 35.9Q35.7 38.5 35.6 41.6Q35.5 44.7 35.4 47.2Q35.4 49.6 35.4 50.1L35.4 50.1Q34.8 50.1 33.5 50Q32.2 50 31 49.9Q29.9 49.8 29.4 49.8L29.4 49.8Q29.1 48.2 28.6 45.6Q28.2 43.1 27.7 40.3Q27.2 37.5 26.8 35.2Q26.5 33 26.4 32Z'
    ],
    B: [
      58.7,
      'M3.8 1.4L3.8 1.4Q3.8 3.3 3.8 7.6Q3.9 11.9 4.1 17.5Q4.2 23.2 4.4 29.5Q4.6 35.8 4.7 41.8Q4.9 47.8 5 52.8Q5.2 57.8 5.2 60.9Q5.3 64 5.3 64.3L5.3 64.3Q8.5 64.5 12.8 64.7Q17 65 21.6 65.1Q26.1 65.3 30.1 65.3L30.1 65.3Q36.3 65.3 41 63.8Q45.7 62.3 48.3 58.9Q51 55.6 51 50L51 50Q51 45.9 49 43.1Q47.1 40.3 44.3 38.8Q41.6 37.3 39.3 36.9L39.3 36.9Q39.6 36.9 39.9 36.9Q40.2 36.9 40.6 36.8L40.6 36.8Q45.2 36.5 48.5 34.5Q51.8 32.6 53.5 29.5Q55.3 26.3 55.3 22.2L55.3 22.2Q55.3 15.3 52.8 11Q50.2 6.7 45.4 4.3Q40.6 1.9 33.8 1Q27.1 0.1 18.6 0.1L18.6 0.1Q14.3 0.1 10.4 0.4Q6.4 0.7 3.8 1.4ZM23.8 27.2L24.2 18.7Q24.7 18.6 25.4 18.6Q26.1 18.6 26.9 18.6L26.9 18.6Q28.5 18.6 30.2 18.9Q31.9 19.2 33.4 19.7Q35 20.3 35.9 21.2Q36.9 22.1 36.9 23.3L36.9 23.3Q36.9 24.1 36.6 24.8Q36.4 25.6 35.7 26.2Q35 26.8 33.4 27.2Q31.9 27.5 29.3 27.5L29.3 27.5Q28.5 27.5 27.6 27.5Q26.8 27.5 25.8 27.4Q24.9 27.3 23.8 27.2L23.8 27.2ZM23.2 50.6L23.5 42.9Q24.3 42.9 24.9 42.9Q25.6 42.9 26.3 42.9L26.3 42.9Q29.2 42.9 31.8 43.9Q34.5 44.9 34.5 47.3L34.5 47.3Q34.5 49 33 50.1Q31.6 51.2 29.5 51.2L29.5 51.2Q28.3 51.2 26.5 51Q24.7 50.8 23.2 50.6L23.2 50.6Z'
    ],
    C: [
      56.9,
      'M55.9 10.8L55.9 10.8Q53.4 8 49.7 5.3Q46 2.7 41.4 1Q36.7 -0.7 31.4 -0.7L31.4 -0.7Q24 -0.7 18.3 1.7Q12.7 4.1 8.9 8.6Q5.1 13 3.2 19.2Q1.3 25.4 1.3 33L1.3 33Q1.3 42.7 4.7 50.2Q8.2 57.8 14.7 62Q21.3 66.3 30.6 66.3L30.6 66.3Q38.2 66.3 44.7 63.2Q51.2 60.1 55.1 53.5L55.1 53.5Q53.4 51.7 50.6 49.4Q47.9 47.1 45 45.1Q42.2 43 40.2 41.7L40.2 41.7Q40.1 42.1 39.4 43.3Q38.8 44.5 37.6 45.8Q36.5 47.2 34.9 48.1Q33.4 49.1 31.4 49.1L31.4 49.1Q29 49.1 27.4 47.9Q25.7 46.7 24.7 44.6Q23.7 42.5 23.2 40Q22.7 37.4 22.7 34.8L22.7 34.8Q22.7 31.8 23.1 29Q23.4 26.3 24.3 24.1Q25.2 22 26.8 20.7Q28.5 19.5 31 19.5L31 19.5Q32.8 19.5 34.6 20.1Q36.5 20.7 38.3 21.9Q40.2 23.2 42 25L42 25Q44.3 23.4 47 20.9Q49.7 18.5 52.1 15.8Q54.6 13.1 55.9 10.8Z'
    ],
    $: [
      51.4,
      'M34.6 -4.1L34.6 -4.1L16.3 -4.5Q16.3 -3.9 16.5 -2.1Q16.6 -0.2 16.8 2.2Q17.1 4.6 17.3 6.5Q17.5 8.4 17.6 9.1L17.6 9.1L34.4 8.1Q34.4 7 34.5 4.8Q34.5 2.6 34.6 0.2Q34.6 -2.3 34.6 -4.1ZM33.4 60L18.3 59.9Q18.4 61.1 18.5 63.2Q18.6 65.4 18.7 67.5Q18.8 69.6 18.9 70.5L18.9 70.5L33.3 71.1Q33.3 70.1 33.3 68Q33.4 65.9 33.4 63.7Q33.4 61.5 33.4 60L33.4 60ZM27 2.5L27 2.5Q20.3 2.5 15.2 4Q10.2 5.5 7.1 7.2Q4 9 3 9.9L3 9.9Q3.3 10.9 4.3 13.2Q5.3 15.5 6.7 18.2Q8.2 20.9 9.6 23.2Q11.1 25.5 12.2 26.6L12.2 26.6Q14.7 24.8 17.4 23Q20.1 21.2 22.7 20Q25.3 18.9 27.3 18.9L27.3 18.9Q28.4 18.9 29.3 19.1Q30.2 19.3 30.6 19.8Q31.1 20.3 31.1 21.2L31.1 21.2Q31.1 22.2 29.5 23.5Q27.9 24.9 25.5 26.2Q23.2 27.6 20.9 28.7L20.9 28.7Q17.2 30.3 13.9 32.6Q10.7 35 8.6 38.4Q6.5 41.9 6.5 46.9L6.5 46.9Q6.5 52 9.6 55.5Q12.7 59.1 17.7 60.9Q22.7 62.7 28.2 62.7L28.2 62.7Q33 62.7 38.5 61.3Q44.1 59.9 48 56.9L48 56.9Q47.7 55.8 46.5 53.5Q45.3 51.1 43.5 48.4Q41.8 45.6 39.8 43.3L39.8 43.3Q38 45.2 35.1 46.9Q32.2 48.6 29.3 48.6L29.3 48.6Q28.2 48.6 27.1 48.4Q26 48.2 25.3 47.6Q24.5 47.1 24.5 46.2L24.5 46.2Q24.5 45.2 25.4 44.3Q26.3 43.5 28.2 42.5Q30.1 41.6 32.9 40.4L32.9 40.4Q35.1 39.4 38 37.8Q40.8 36.2 43.4 33.9Q46.1 31.7 47.8 28.6Q49.5 25.6 49.5 21.6L49.5 21.6Q49.5 15.1 46.4 10.9Q43.2 6.6 38.1 4.6Q33 2.5 27 2.5Z'
    ]
  };
  function glyph(ch) {
    // -> { w, shapes } in units where a capital is about .7 high
    const [w, d] = GLYPHS[ch],
      paths = [];
    let p;
    for (const [, k, a] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const n = a
        .trim()
        .split(/ /)
        .map(v => v / 100);
      if (k === 'M') {
        p = new T.Path();
        p.moveTo(n[0], n[1]);
        paths.push(p);
      } else if (k === 'L') p.lineTo(n[0], n[1]);
      else if (k === 'Q') p.quadraticCurveTo(...n);
      else if (k === 'C') p.bezierCurveTo(...n);
    }
    const A = paths.map(q => T.ShapeUtils.area(q.getPoints(6))),
      big = Math.sign(A.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0)),
      shapes = [];
    paths.forEach((q, i) => {
      if (Math.sign(A[i]) === big) {
        const s = new T.Shape();
        s.curves = q.curves;
        shapes.push(s);
      }
    });
    paths.forEach((q, i) => {
      if (Math.sign(A[i]) !== big) shapes[0].holes.push(q);
    });
    return { w: w / 100, shapes };
  }

  /* ---------- Kit ---------- */
  const place = (o = {}) => {
    const s = o.s ?? 1,
      m = new T.Matrix4().compose(
        V3(o.x || 0, o.y || 0, o.z || 0),
        new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')),
        V3(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? 1))
      );
    return o.m ? o.m.clone().multiply(m) : m;
  };
  class Kit {
    constructor() {
      this.P = [];
      this.N = [];
      this.K = [];
      this.F = [];
      this.I = [];
      this.stack = [new T.Matrix4()];
    }
    at(o, fn) {
      this.stack.push(this.stack[this.stack.length - 1].clone().multiply(place(o)));
      fn(this);
      this.stack.pop();
      return this;
    }
    // o: position x y z, turn rx ry rz, scale s sx sy sz, c colour (bare wood when missing), side colour for cut-outs, surf, by(x,y,z,nx,ny,nz) -> colour
    add(g, o = {}) {
      const m = this.stack[this.stack.length - 1].clone().multiply(place(o)),
        nm = new T.Matrix3().getNormalMatrix(m),
        P = g.attributes.position,
        N = g.attributes.normal,
        E = g.attributes.edge,
        base = this.P.length / 3,
        v = V3();
      const bare = o.c === undefined,
        c = col(bare ? C.wood : o.c),
        surf = o.surf || (bare ? WOOD : PAINT),
        sc = o.side === undefined ? (g.groups.length && !g.index ? col(C.wood) : c) : col(o.side),
        ss = o.side === undefined && g.groups.length && !g.index ? WOOD : surf;
      let side = null;
      if (!g.index && g.groups.length) {
        side = new Uint8Array(P.count);
        g.groups.forEach(q => q.materialIndex === 1 && side.fill(1, q.start, q.start + q.count));
      }
      for (let i = 0; i < P.count; i++) {
        let k = side && side[i] ? sc : c,
          f = side && side[i] ? ss : surf;
        if (o.by) {
          const r = o.by(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i));
          if (r === 'wood') {
            k = col(C.wood);
            f = WOOD;
          } else if (r != null) {
            k = col(r);
            f = o.surf || PAINT;
          }
        }
        v.fromBufferAttribute(P, i).applyMatrix4(m);
        this.P.push(v.x, v.y, v.z);
        const e = E ? E.getX(i) * 0.16 : 0;
        this.K.push(k.r + (1 - k.r) * e, k.g + (1 - k.g) * e, k.b + (1 - k.b) * e);
        this.F.push(f[0], f[1], f[2]);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        this.N.push(v.x, v.y, v.z);
      }
      const idx = g.index ? g.index.array : null,
        n = idx ? idx.length : P.count,
        flip = m.determinant() < 0;
      for (let i = 0; i < n; i += 3) {
        const a = idx ? idx[i] : i,
          b = idx ? idx[i + 1] : i + 1,
          d = idx ? idx[i + 2] : i + 2;
        flip ? this.I.push(base + a, base + d, base + b) : this.I.push(base + a, base + b, base + d);
      }
      return this;
    }
    box(w, h, d, o = {}) {
      return this.add(rbox(w, h, d, o.r ?? 0.04, o.seg || 1), { ...o, y: (o.y || 0) + (o.mid ? 0 : h / 2) });
    } // stands on y unless mid
    peg(r, h, o = {}) {
      return this.add(peg(r, h, o.e ?? 0.03, o.seg || 18, o.r2 ?? r), o);
    }
    ball(r, o = {}) {
      return this.add(ball(r, o.seg || 16), o);
    }
    turn(list, o = {}) {
      return this.add(lathe(list, o.seg || 24, o.a || 0, o.len || PI * 2), o);
    }
    ring(R, r, o = {}) {
      return this.add(ring(R, r, o.arc || PI * 2, o.seg || 24, o.rad || 8), o);
    }
    cut(shape, depth, o = {}) {
      return this.add(cut(shape, depth, o.bevel ?? 0.02, o.curve || 10), o);
    }
    tube(pts, r, o = {}) {
      return this.add(tube(pts, r, { seg: o.seg || 12, rad: o.rad || 8, w: o.w }), o);
    }
    word(text, size, depth, o = {}) {
      // cut-out letters standing on y, centred on x
      const g = [...text].map(ch => (ch === ' ' ? { w: 0.3, shapes: [] } : glyph(ch))),
        gap = o.gap ?? 0.02,
        W = g.reduce((a, q) => a + q.w + gap, -gap);
      let x = -W / 2;
      this.at(o, k =>
        g.forEach((q, i) => {
          const c = Array.isArray(o.c) ? o.c[i % o.c.length] : o.c;
          q.shapes.forEach(s => k.add(cut(s, depth / size, o.bevel ?? 0.018, 5), { x: x * size, s: size, c, side: o.side }));
          x += q.w + gap;
        })
      );
      return this;
    }
    build({ ao = 0.55, low = 0.62 } = {}) {
      // ao: height over which colours darken towards the ground
      const g = new T.BufferGeometry(),
        n = this.P.length / 3;
      if (ao)
        for (let i = 0; i < n; i++) {
          const t = Math.min(1, Math.max(0, this.P[i * 3 + 1] / ao)),
            f = low + (1 - low) * t * (2 - t);
          this.K[i * 3] *= f;
          this.K[i * 3 + 1] *= f;
          this.K[i * 3 + 2] *= f;
        }
      g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.K, 3));
      g.setAttribute('surf', new T.Float32BufferAttribute(this.F, 3));
      g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(this.I, 1) : new T.Uint16BufferAttribute(this.I, 1));
      return g;
    }
    mesh(o = {}) {
      const m = new T.Mesh(this.build(o), o.material || material);
      m.castShadow = m.receiveShadow = true;
      return m;
    }
  }
  const kit = (fn, o) => {
    const k = new Kit();
    fn(k);
    return k.mesh(o);
  };

  /* ---------- animals ---------- */
  const HEAD = [0.44, 0.405, 0.41];
  // a spot on the head: az turns right, el tilts up; z points out of the face
  function spot(az, el, lift = 0, R = HEAD) {
    const d = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      p = V3(d.x * R[0], d.y * R[1], d.z * R[2]),
      n = V3(d.x / R[0], d.y / R[1], d.z / R[2]).normalize();
    const x = V3(0, 1, 0).cross(n).normalize(),
      y = n.clone().cross(x);
    return new T.Matrix4().makeBasis(x, y, n).setPosition(p.addScaledVector(n, lift));
  }
  // painted stripe lying on the head
  const stripe = (k, a, b, r, c, R = HEAD, lift = -0.006) => {
    const p = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5,
        q = V3().setFromMatrixPosition(spot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, lift, R));
      p.push([q.x, q.y, q.z]);
    }
    k.tube(p, r, { c, seg: 8, rad: 7, w: t => 0.35 + 0.65 * Math.sin(PI * (0.12 + t * 0.82)) });
  };
  // painted patch that follows a curved surface: at(u,v) -> [point, normal], u and v from -1 to 1
  function patch(at, lift = 0.02, rings = 5, seg = 30) {
    const P = [],
      N = [],
      I = [],
      p0 = V3();
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= seg; j++) {
        const u = i / rings,
          a = (j / seg) * PI * 2,
          [p, n] = at(Math.cos(a) * u, Math.sin(a) * u);
        const h = lift * (1 - u ** 4) - (i === rings ? 0.006 : 0);
        p.addScaledVector(n, h);
        P.push(p.x, p.y, p.z);
        const [q] = at(Math.cos(a), Math.sin(a)),
          tilt = u ** 3 * 0.75;
        p0.copy(q).sub(at(0, 0)[0]).normalize();
        const m = n
          .clone()
          .addScaledVector(p0, tilt * Math.min(1, lift * 30))
          .normalize();
        N.push(m.x, m.y, m.z);
      }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j,
          b = a + seg + 1;
        I.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    return g;
  }
  const headPatch = (az, el, w, h, turn = 0, lift = 0.02) => {
    const m = spot(az, el),
      e = m.elements,
      X = V3(e[0], e[1], e[2]),
      Y = V3(e[4], e[5], e[6]),
      O = V3(e[12], e[13], e[14]),
      c = Math.cos(turn),
      s = Math.sin(turn);
    return patch((u, v) => {
      const p = O.clone()
          .addScaledVector(X, u * c * w - v * s * h)
          .addScaledVector(Y, u * s * w + v * c * h),
        k = 1 / Math.hypot(p.x / HEAD[0], p.y / HEAD[1], p.z / HEAD[2]);
      p.multiplyScalar(k);
      return [p, V3(p.x / HEAD[0] ** 2, p.y / HEAD[1] ** 2, p.z / HEAD[2] ** 2).normalize()];
    }, lift);
  };
  const BODY = [
      [0, 0.04],
      [0.3, 0.04, 0.12],
      [0.375, 0.26, 0.16],
      [0.3, 0.62, 0.2],
      [0.2, 0.76]
    ],
    BODYP = prof(BODY);
  const bodyR = y => {
    for (let i = 1; i < BODYP.length; i++)
      if (BODYP[i].y >= y && BODYP[i].y > BODYP[i - 1].y) {
        const a = BODYP[i - 1],
          b = BODYP[i];
        return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      }
    return 0.2;
  };
  const bodyPatch = (y, w, h, az = 0, lift = 0.02) =>
    patch((u, v) => {
      const Y = y + v * h,
        R = bodyR(Y),
        a = az + (u * w) / R,
        s = (bodyR(Y + 0.02) - bodyR(Y - 0.02)) / 0.04,
        n = V3(Math.sin(a), -s, Math.cos(a)).normalize();
      return [V3(Math.sin(a) * R, Y, Math.cos(a) * R), n];
    }, lift);
  const bodyStripe = (k, y, a, b, r, c) => {
    const p = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        A = a + (b - a) * t,
        Y = y - Math.sin(t * PI) * 0.02,
        R = bodyR(Y) - 0.004;
      p.push([Math.sin(A) * R, Y, Math.cos(A) * R]);
    }
    k.tube(p, r, { c, seg: 9, rad: 7, w: t => 0.3 + 0.7 * Math.sin(PI * (0.08 + 0.86 * t)) });
  };
  const smile = (k, o, c = C.dark, r = 0.062, t = 0.0125, arc = 2) =>
    k.ring(r, t, { ...o, arc, rz: -PI / 2 - arc / 2, c, seg: 10, rad: 6 });
  const catMouth = (k, m, c = C.dark) =>
    [-1, 1].forEach(s =>
      k.at({ m, x: s * 0.042, y: 0.005 }, q => q.ring(0.042, 0.0115, { arc: PI * 0.95, rz: PI * 1.02, c, seg: 9, rad: 6 }))
    );

  const ANIMALS = {
    tiger: { name: 'Sheru', c: 0xf28a1e, says: 'tiger' },
    elephant: { name: 'Appu', c: 0x4da3e0, says: 'elephant' },
    parrot: { name: 'Mithu', c: 0x3da653, says: 'parrot' },
    rabbit: { name: 'Bunny', c: 0xf0719a, says: 'rabbit' },
    panda: { name: 'Pandu', c: 0xe0432f, says: 'panda' },
    cat: { name: 'Mano', c: 0x9470d6, says: 'cat' }
  };
  const LOOK = {
    // skin, light parts, and what makes each animal itself
    tiger: {
      skin: 0xf4902a,
      light: 0xfff0d6,
      arm: 0xf4902a,
      foot: 0xfff0d6,
      head(k) {
        const s = 0x5a2c17;
        [-1, 1].forEach(d => {
          k.ball(0.135, { x: d * 0.315, y: 0.315, z: -0.03, sz: 0.62, c: 0xf4902a });
          k.ball(0.085, { x: d * 0.315, y: 0.32, z: 0.035, sz: 0.5, c: 0xffd9b0 });
          stripe(k, [d * 0.1, 0.98], [d * 0.16, 0.5], 0.026, s);
          stripe(k, [d * 1.02, 0.3], [d * 1.52, 0.36], 0.024, s);
          stripe(k, [d * 1.1, 0.02], [d * 1.55, 0.02], 0.024, s);
          stripe(k, [d * 1.08, -0.27], [d * 1.45, -0.33], 0.02, s);
          k.ball(0.1, { m: spot(d * 0.2, -0.33, -0.045), sx: 1.12, sy: 0.95, c: 0xfff0d6, seg: 24 });
        });
        stripe(k, [0, 1.12], [0, 0.56], 0.028, s);
        [0.75, 0.35, -0.05].forEach((e, i) => stripe(k, [PI - 0.55 + i * 0.08, e], [PI + 0.55 - i * 0.08, e], 0.028, s));
        k.ball(0.05, { m: spot(0, -0.2, 0.02), sx: 1.25, sy: 0.85, c: 0xc5503f });
        catMouth(k, spot(0, -0.38, 0.032));
      },
      tail: k =>
        k.tube(
          [
            [0, 0.16, -0.3],
            [0, 0.14, -0.5],
            [0.03, 0.3, -0.62],
            [0.05, 0.5, -0.58]
          ],
          0.052,
          {
            seg: 22,
            by: (x, y, z) => {
              const t = Math.floor((y - z) * 9);
              return t % 3 === 0 ? 0x5a2c17 : 0xf4902a;
            }
          }
        ),
      body: k => {
        [-1, 1].forEach(d => [0.56, 0.42, 0.28].forEach(y => bodyStripe(k, y, d * 0.98, d * 1.75, 0.03, 0x5a2c17)));
        [0.6, 0.46, 0.32].forEach(y => bodyStripe(k, y, PI - 0.6, PI + 0.6, 0.03, 0x5a2c17));
      }
    },
    elephant: {
      skin: 0x6fb4e6,
      light: 0xd8ecfa,
      arm: 0x6fb4e6,
      foot: 0x6fb4e6,
      eyeAz: 0.5,
      eyeEl: 0.06,
      head(k) {
        [-1, 1].forEach(d => {
          k.at({ x: d * 0.4, y: 0.02, z: -0.05, ry: d * -0.42, rz: d * -0.1 }, q => {
            q.ball(0.31, { x: d * 0.16, sx: 0.92, sy: 1.08, sz: 0.22, c: 0x6fb4e6, seg: 20 });
            q.ball(0.235, { x: d * 0.165, y: -0.01, z: 0.028, sx: 0.92, sy: 1.08, sz: 0.22, c: 0xf7b3c2, seg: 18 });
          });
          k.tube(
            [
              [d * 0.13, -0.2, 0.33],
              [d * 0.165, -0.27, 0.43],
              [d * 0.175, -0.27, 0.5]
            ],
            0.034,
            { c: 0xfffaf0, w: t => 1 - t * 0.5, seg: 6 }
          );
        });
        k.tube(
          [
            [0, -0.05, 0.33],
            [0, -0.12, 0.47],
            [0, -0.3, 0.55],
            [0, -0.45, 0.61],
            [0.0, -0.47, 0.73],
            [0, -0.38, 0.8]
          ],
          0.11,
          { c: 0x6fb4e6, seg: 20, rad: 12, w: t => 1.05 - t * 0.45 }
        );
        [0, 1, 2].forEach(i =>
          k.ring(0.098 - i * 0.012, 0.009, {
            x: 0,
            y: [-0.17, -0.27, -0.37][i],
            z: [0.505, 0.54, 0.575][i],
            rx: [1, 0.75, 0.7][i] + PI / 2 - 0.6,
            c: 0x4a92c9,
            seg: 16,
            rad: 5
          })
        );
        [
          [-0.05, 0.42, 0, 0.3],
          [0.03, 0.43, 0.02, -0.1],
          [0.09, 0.41, 0, -0.45]
        ].forEach(([x, y, z, r]) =>
          k.tube(
            [
              [x * 0.4, 0.36, z],
              [x, y, z],
              [x + Math.sin(-r) * 0.09, y + 0.07, z]
            ],
            0.02,
            { c: 0x3f7fb3, w: t => 1 - t * 0.6, seg: 6, rad: 6 }
          )
        );
      },
      tail: k => {
        k.tube(
          [
            [0, 0.3, -0.3],
            [0, 0.3, -0.42],
            [0, 0.16, -0.47]
          ],
          0.024,
          { c: 0x6fb4e6 }
        );
        k.ball(0.045, { y: 0.13, z: -0.475, sy: 1.5, c: 0x3f7fb3 });
      }
    },
    parrot: {
      skin: 0x43ad57,
      light: 0xd3ea8a,
      arm: null,
      foot: 0xf6a13a,
      eyeAz: 0.43,
      eyeEl: 0.02,
      noCheek: true,
      head(k) {
        [-1, 1].forEach(d => k.add(headPatch(d * 0.43, 0.01, 0.125, 0.14, 0, 0.016), { c: 0xfffaf0 }));
        k.tube(
          [
            [0, 0.06, 0.37],
            [0, 0.03, 0.5],
            [0, -0.07, 0.565],
            [0, -0.18, 0.54]
          ],
          0.098,
          { c: 0xe8412f, seg: 14, rad: 12, w: t => 1.12 - t * 0.86 }
        );
        k.ball(0.075, { y: -0.12, z: 0.4, sy: 0.8, c: 0xb92f22 });
        [
          [-0.32, 0.3, C.blue],
          [0, 0.4, 0xe8412f],
          [0.32, 0.3, C.yellow]
        ].forEach(([r, h, c]) =>
          k.tube(
            [
              [Math.sin(r) * 0.08, 0.34, -0.02],
              [Math.sin(r) * 0.2, 0.34 + h * 0.55, -0.05],
              [Math.sin(r) * 0.36, 0.32 + h, -0.13]
            ],
            0.052,
            { c, seg: 10, w: t => 0.55 + Math.sin(t * PI) * 0.7 }
          )
        );
      },
      tail: k =>
        [
          [-0.09, C.blue],
          [0.09, C.yellow],
          [0, 0xe8412f]
        ].forEach(([x, c], i) =>
          k.tube(
            [
              [x * 0.4, 0.22, -0.27],
              [x, 0.1, -0.45],
              [x * 1.7, 0.05, -0.66 - (i === 2 ? 0.08 : 0)]
            ],
            0.055,
            { c, w: t => 0.7 + t * 0.5 }
          )
        ),
      wing: k => {
        k.ball(0.2, { y: -0.17, sx: 0.32, sy: 1.18, sz: 0.82, c: 0x2f8f45 });
        k.ball(0.13, { x: 0.012, y: -0.27, z: -0.02, sx: 0.42, sy: 1.12, sz: 0.8, c: C.blue });
        k.ball(0.085, { x: 0.02, y: -0.34, z: -0.03, sx: 0.5, sy: 1.1, sz: 0.8, c: C.yellow });
      }
    },
    rabbit: {
      skin: 0xfbb6c8,
      light: 0xfffaf0,
      arm: 0xfbb6c8,
      foot: 0xfffaf0,
      head(k) {
        k.tube(
          [
            [-0.17, 0.3, -0.02],
            [-0.21, 0.56, -0.05],
            [-0.25, 0.86, -0.08]
          ],
          0.1,
          { c: 0xfbb6c8, sz: 1, w: t => 0.72 + Math.sin(t * PI) * 0.42, rad: 10 }
        );
        k.tube(
          [
            [-0.172, 0.36, 0.055],
            [-0.208, 0.58, 0.035],
            [-0.24, 0.8, 0.0]
          ],
          0.052,
          { c: 0xef7fa0, w: t => 0.7 + Math.sin(t * PI) * 0.4 }
        );
        k.tube(
          [
            [0.17, 0.3, -0.02],
            [0.24, 0.58, -0.04],
            [0.38, 0.74, 0.02],
            [0.52, 0.64, 0.08]
          ],
          0.1,
          { c: 0xfbb6c8, w: t => 0.72 + Math.sin(t * PI) * 0.42, rad: 10, seg: 18 }
        );
        k.tube(
          [
            [0.185, 0.38, 0.06],
            [0.245, 0.58, 0.055],
            [0.37, 0.685, 0.1]
          ],
          0.048,
          { c: 0xef7fa0, w: t => 0.75 + Math.sin(t * PI) * 0.3 }
        );
        [-1, 1].forEach(d => k.ball(0.1, { m: spot(d * 0.2, -0.33, -0.045), sx: 1.1, sy: 0.9, c: 0xfffaf0, seg: 24 }));
        k.box(0.075, 0.085, 0.03, { m: spot(0, -0.52, 0.02), mid: 1, r: 0.012, c: 0xffffff });
        k.box(0.008, 0.08, 0.033, { m: spot(0, -0.52, 0.021), mid: 1, r: 0.002, c: 0xd9c9c0 });
        k.ball(0.042, { m: spot(0, -0.2, 0.025), sx: 1.25, sy: 0.85, c: 0xe45f84 });
        catMouth(k, spot(0, -0.38, 0.032));
      },
      tail: k => k.ball(0.12, { y: 0.24, z: -0.36, c: 0xfffaf0 })
    },
    panda: {
      skin: 0xfffaf0,
      light: 0xfffaf0,
      arm: 0x35303a,
      foot: 0x35303a,
      eyeAz: 0.4,
      eyeEl: -0.02,
      head(k) {
        [-1, 1].forEach(d => {
          k.ball(0.145, { x: d * 0.315, y: 0.31, z: -0.03, sz: 0.7, c: 0x35303a });
          k.add(headPatch(d * 0.43, -0.04, 0.098, 0.135, d * 0.55, 0.014), { c: 0x35303a });
        });
        k.ball(0.125, { m: spot(0, -0.33, -0.06), sx: 1.2, sy: 0.9, c: 0xffffff, seg: 24 });
        k.ball(0.05, { m: spot(0, -0.23, 0.035), sx: 1.35, sy: 0.85, c: 0x35303a });
        catMouth(k, spot(0, -0.4, 0.043));
      },
      body: k => {
        k.turn(
          [
            [0.2, 0.6],
            [0.315, 0.6, 0.05],
            [0.3, 0.74, 0.06],
            [0.16, 0.74]
          ],
          { c: 0xe0432f, surf: CLOTH }
        );
        k.box(0.13, 0.3, 0.06, { x: 0.15, y: 0.37, z: 0.315, rx: -0.1, rz: 0.1, r: 0.025, c: 0xe0432f, surf: CLOTH });
        k.box(0.135, 0.045, 0.064, { x: 0.147, y: 0.42, z: 0.322, rx: -0.1, rz: 0.1, r: 0.012, c: 0xffd94a, surf: CLOTH });
        k.turn(
          [
            [0, 0.5],
            [0.27, 0.5],
            [0.335, 0.56, 0.05],
            [0.27, 0.68, 0.05],
            [0, 0.68]
          ],
          { c: 0x35303a, y: -0.02 }
        );
      },
      tail: k => k.ball(0.075, { y: 0.2, z: -0.35, c: 0xfffaf0 })
    },
    cat: {
      skin: 0xa98ae2,
      light: 0xf1e7ff,
      arm: 0xa98ae2,
      foot: 0xf1e7ff,
      head(k) {
        [-1, 1].forEach(d => {
          k.at({ x: d * 0.27, y: 0.28, z: -0.02, rz: d * -0.36 }, q => {
            q.turn(
              [
                [0.165, 0],
                [0.13, 0.13, 0.05],
                [0.02, 0.31, 0.03],
                [0, 0.315]
              ],
              { sz: 0.55, c: 0xa98ae2 }
            );
            q.turn(
              [
                [0.105, 0.03],
                [0.08, 0.12, 0.04],
                [0.012, 0.235, 0.02],
                [0, 0.24]
              ],
              { z: 0.045, sz: 0.4, c: 0xf5a3bd }
            );
          });
          k.ball(0.1, { m: spot(d * 0.2, -0.33, -0.045), sx: 1.12, sy: 0.92, c: 0xf1e7ff, seg: 24 });
          [0.0, 0.13].forEach(e => {
            const a = V3().setFromMatrixPosition(spot(d * 0.62, -0.3 - e, 0.0)),
              b = V3().setFromMatrixPosition(spot(d * 0.95, -0.24 - e * 1.6, 0.2));
            k.tube([a.toArray(), b.toArray()], 0.0085, { c: 0x6a4fa3, seg: 3, rad: 5 });
          });
          stripe(k, [d * 0.13, 1], [d * 0.19, 0.62], 0.022, 0x7f5fc4);
        });
        stripe(k, [0, 1.15], [0, 0.66], 0.024, 0x7f5fc4);
        k.ball(0.04, { m: spot(0, -0.2, 0.028), sx: 1.25, sy: 0.85, c: 0xe45f84 });
        catMouth(k, spot(0, -0.38, 0.032));
      },
      tail: k =>
        k.tube(
          [
            [0, 0.14, -0.28],
            [0.02, 0.1, -0.5],
            [0.05, 0.3, -0.66],
            [0.02, 0.55, -0.62],
            [-0.06, 0.68, -0.52]
          ],
          0.055,
          { seg: 24, by: (x, y) => (y > 0.57 ? 0xf1e7ff : 0xa98ae2) }
        )
    },
    owl: {
      skin: 0xb9804f,
      light: 0xffe3b3,
      arm: null,
      foot: 0xf6a13a,
      eyeAz: 0.4,
      eyeEl: 0.05,
      eyeR: 0.078,
      noCheek: true,
      head(k) {
        [-1, 1].forEach(d => {
          k.add(headPatch(d * 0.4, 0.03, 0.19, 0.2, 0, 0.016), { c: 0xffe9c4 });
          k.ring(0.165, 0.016, { m: spot(d * 0.42, 0.03, 0.03), c: C.navy, seg: 26 });
          k.at({ x: d * 0.3, y: 0.27, z: 0.02, rz: d * -0.62 }, q =>
            q.turn(
              [
                [0.1, 0],
                [0.07, 0.12, 0.04],
                [0.01, 0.27, 0.02],
                [0, 0.275]
              ],
              { sz: 0.6, c: 0x8a5a34 }
            )
          );
        });
        k.tube(
          [
            [-0.05, 0.035, 0.432],
            [0, 0.055, 0.44],
            [0.05, 0.035, 0.432]
          ],
          0.014,
          { c: C.navy, seg: 5, rad: 6 }
        );
        k.tube(
          [
            [0, -0.02, 0.4],
            [0, -0.09, 0.49],
            [0, -0.17, 0.47]
          ],
          0.055,
          { c: 0xf6a13a, w: t => 1.1 - t * 0.8 }
        );
        k.at({ y: 0.36, z: -0.04, rx: -0.1 }, q => {
          q.peg(0.25, 0.13, { r2: 0.23, c: C.navy });
          q.box(0.74, 0.045, 0.74, { y: 0.12, ry: PI / 4, r: 0.02, c: C.navy });
          q.ball(0.035, { y: 0.175, c: C.yellow });
          q.tube(
            [
              [0, 0.17, 0],
              [0.22, 0.175, 0.14],
              [0.36, 0.15, 0.2],
              [0.38, -0.02, 0.21]
            ],
            0.014,
            { c: C.yellow, seg: 14, rad: 6 }
          );
          q.peg(0.034, 0.11, { x: 0.38, y: -0.12, z: 0.21, r2: 0.02, c: C.yellow });
        });
      },
      tail: k => k.ball(0.14, { y: 0.14, z: -0.3, sx: 1, sy: 0.5, sz: 1.3, c: 0x8a5a34 }),
      wing: k => k.ball(0.2, { y: -0.17, sx: 0.32, sy: 1.2, sz: 0.85, c: 0x8a5a34 }),
      body: k => {
        [
          [-0.08, 0.5],
          [0.08, 0.5],
          [0, 0.42],
          [-0.1, 0.34],
          [0.1, 0.34],
          [0, 0.26]
        ].forEach(([x, y]) =>
          k.ring(0.045, 0.011, {
            x,
            y,
            z: Math.sqrt(bodyR(y) ** 2 - x * x) + 0.02,
            ry: x * 2.2,
            rx: y > 0.42 ? -0.25 : 0,
            arc: PI,
            rz: PI,
            c: 0xc98f55,
            seg: 8,
            rad: 5
          })
        );
        [-1, 1].forEach(d =>
          k.at({ x: d * 0.075, y: 0.665, z: 0.27, rz: d * 0.1 }, q =>
            q.turn(
              [
                [0.018, 0],
                [0.07, 0.11, 0.03],
                [0, 0.12]
              ],
              { rz: (d * -PI) / 2, sz: 0.6, c: C.red }
            )
          )
        );
        k.ball(0.035, { y: 0.665, z: 0.285, c: 0xb92f22 });
      }
    }
  };
  const geoCache = {};
  function animal(kind) {
    const L = LOOK[kind],
      cache = geoCache[kind] || (geoCache[kind] = {}),
      part = (n, fn, ao) => {
        if (!(n in cache)) {
          const k = new Kit();
          fn(k);
          cache[n] = k.build(ao || { ao: 0 });
        }
        const m = new T.Mesh(cache[n], material);
        m.castShadow = m.receiveShadow = true;
        return m;
      };
    const g = new T.Group(),
      rig = new T.Group(),
      head = new T.Group(),
      armL = new T.Group(),
      armR = new T.Group();
    g.add(rig);
    rig.add(
      part(
        'body',
        k => {
          [-1, 1].forEach(d => k.ball(0.135, { x: d * 0.16, y: 0.075, z: 0.09, sy: 0.58, sz: 1.35, c: L.foot }));
          k.turn(BODY, { c: L.skin, seg: 32 });
          k.add(bodyPatch(0.35, 0.235, 0.235, 0, 0.022), { c: L.light });
          L.tail?.(k);
          L.body?.(k);
        },
        { ao: 0.34, low: 0.7 }
      )
    );
    head.position.y = 0.72;
    rig.add(head);
    head.add(
      part('head', k =>
        k.at({ y: 0.335 }, q => {
          q.add(ball(1, 40), { sx: HEAD[0], sy: HEAD[1], sz: HEAD[2], c: L.skin });
          if (!L.noCheek) [-1, 1].forEach(d => q.add(headPatch(d * 0.82, -0.27, 0.07, 0.055, 0, 0.008), { c: 0xf98d86 }));
          L.head(q);
        })
      )
    );
    const eyes = new T.Group();
    eyes.position.y = 0.335;
    head.add(eyes);
    const ea = L.eyeAz ?? 0.45,
      ee = L.eyeEl ?? 0.0,
      er = L.eyeR ?? 0.062;
    eyes.position.y += Math.sin(ee) * HEAD[1];
    eyes.add(
      part('eyes', k =>
        k.at({ y: -Math.sin(ee) * HEAD[1] }, q =>
          [-1, 1].forEach(d => {
            q.ball(er, { m: spot(d * ea, ee, 0.012), sy: 1.22, sz: 0.62, c: 0x201418, surf: GLOSS, seg: 14 });
            q.ball(er * 0.34, {
              m: spot(d * ea, ee, 0.012),
              x: 0.018,
              y: er * 0.5,
              z: er * 0.5,
              sz: 0.5,
              c: 0xffffff,
              surf: [0, 0.4, 0],
              seg: 8
            });
            q.ball(er * 0.16, {
              m: spot(d * ea, ee, 0.012),
              x: -0.02,
              y: -er * 0.42,
              z: er * 0.5,
              sz: 0.5,
              c: 0xffffff,
              surf: [0, 0.4, 0],
              seg: 6
            });
          })
        )
      )
    );
    [
      [armL, -1],
      [armR, 1]
    ].forEach(([a, d]) => {
      a.position.set(d * 0.265, 0.6, 0.02);
      a.rotation.z = d * 0.5;
      const m = part(
        'arm',
        L.wing ||
          (k => {
            k.tube(
              [
                [0, 0, 0],
                [0.02, -0.14, 0.03],
                [0.01, -0.27, 0.08]
              ],
              0.083,
              { c: L.arm, seg: 8, rad: 10, w: t => 0.82 + t * 0.25 }
            );
            k.ball(0.091, { x: 0.01, y: -0.27, z: 0.08, c: L.arm, seg: 12 }); // a round paw closes the tube
          })
      );
      if (d < 0) m.scale.x = -1;
      a.add(m);
      rig.add(a);
    });
    return { kind, g, rig, head, eyes, armL, armR };
  }

  return {
    C,
    col,
    headPatch,
    bodyR,
    PAINT,
    WOOD,
    GLOSS,
    GOLD,
    CLOTH,
    CHROME,
    S,
    Kit,
    kit,
    material,
    toyMaterial,
    animal,
    ANIMALS,
    V3,
    V2,
    PI,
    spot,
    glyph,
    lathe,
    ball,
    rbox,
    tube,
    cut,
    grain
  };
})();
