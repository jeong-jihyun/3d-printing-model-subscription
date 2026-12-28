// 앱에 들어 있는 예시 모양. 길이 단위는 mm, y가 위쪽이다.
import * as T3 from 'three';
const V2 = (x, y) => new T3.Vector2(x, y),
  pi = Math.PI;
const rr = (w, h, r) => {
  r = Math.min(r, w / 2 - 0.05, h / 2 - 0.05);
  const s = new T3.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -pi / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, pi / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, pi / 2, pi);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, pi, 1.5 * pi);
  return s;
};
const cln = (P) =>
    P.filter((q, i) => {
      const r = P[(i + P.length - 1) % P.length];
      return Math.hypot(q.x - r.x, q.y - r.y) > 0.02;
    }),
  tidy = (s) => {
    const e = s.extractPoints(28),
      n = new T3.Shape(cln(e.shape));
    n.holes = e.holes.map((h) => new T3.Path(cln(h)));
    return n;
  };
/* 두께 주기: 모서리를 둥글게 깎은 윤곽마다 뚜껑을 따로 채워 틈이 생기지 않게 한다 */
const ext = (s, d, b = 0) => {
  const t = tidy(s).extractPoints(28),
    SU = T3.ShapeUtils,
    o = SU.isClockWise(t.shape) ? t.shape.slice().reverse() : t.shape,
    hs = t.holes.map((h) => (SU.isClockWise(h) ? h : h.slice().reverse())),
    C = [o, ...hs],
    K = b ? 6 : 0,
    p = [],
    L = [];
  for (let i = 0; i <= K; i++) {
    const a = K ? ((i / K) * pi) / 2 : pi / 2;
    L.push([b * (1 - Math.sin(a)), b * (1 - Math.cos(a))]);
  }
  const lv = [
    ...L.map(([q, z]) => [q, b ? z : 0]),
    ...L.slice()
      .reverse()
      .map(([q, z]) => [q, d - (b ? z : 0)]),
  ];
  const inset = (P, q) =>
    P.map((c, i) => {
      const n = P.length,
        u = P[(i + n - 1) % n],
        w = P[(i + 1) % n],
        e = (x, y) => {
          const l = Math.hypot(y.x - x.x, y.y - x.y) || 1;
          return [(y.y - x.y) / l, -(y.x - x.x) / l];
        },
        a = e(u, c),
        g = e(c, w),
        k = 1 + a[0] * g[0] + a[1] * g[1],
        m = k > 0.35 ? q / k : q / 0.35;
      return V2(c.x - (a[0] + g[0]) * m, c.y - (a[1] + g[1]) * m);
    });
  for (const P of C) {
    const R = lv.map(([q]) => inset(P, q)),
      n = P.length;
    for (let i = 0; i < lv.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n,
          A = R[i][j],
          B = R[i][k],
          D = R[i + 1][j],
          F = R[i + 1][k],
          y = lv[i][1],
          z = lv[i + 1][1];
        p.push(A.x, A.y, y, B.x, B.y, y, F.x, F.y, z, A.x, A.y, y, F.x, F.y, z, D.x, D.y, z);
      }
  }
  const I0 = C.map((P) => inset(P, lv[0][0])),
    fl = I0.flat();
  for (const [x, y, z] of SU.triangulateShape(I0[0], I0.slice(1)))
    for (const [q, w] of [
      [[z, y, x], 0],
      [[x, y, z], d],
    ])
      for (const i of q) p.push(fl[i].x, fl[i].y, w);
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  return g;
};
const rb = (w, h, d, r = 3, b = 1.2) => ext(rr(w, h, r), d, b).translate(0, h / 2, -d / 2); /* 바닥 y=0 */
const at = (g, x, y, z) => g.translate(x, y, z),
  col = (g, c) => {
    g.userData.c = c;
    return g;
  },
  cyl = (a, b, h, n = 40) => new T3.CylinderGeometry(a, b, h, n);
/* 회전체: 높이마다 반지름이 매끄럽게 변하고 세로 골이 비틀려 올라간다 */
const spl = (P, t) => {
  const x = t * (P.length - 1),
    i = Math.min(P.length - 2, Math.floor(x)),
    f = x - i,
    g = (k) => P[Math.max(0, Math.min(P.length - 1, k))],
    [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
};
function turned(R, H, wall, { rib = 22, amp = 1.3, tw = 1, nu = 220, nv = 96 } = {}) {
  const p = [],
    tri = (a, b, c) => p.push(...a, ...b, ...c),
    sk = (nu, nv, f, flip) => {
      const P = (i, j) => f((i / nu) * 2 * pi, j / nv);
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = P(i, j),
            b = P(i, j + 1),
            c = P(i + 1, j + 1),
            d = P(i + 1, j);
          flip ? (tri(a, d, b), tri(d, c, b)) : (tri(a, b, d), tri(b, c, d));
        }
    };
  const pol = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)],
    out = (a, t) => {
      const e = Math.min(1, t * 9) * Math.min(1, (1 - t) * 12);
      return pol(spl(R, t) + amp * e * Math.abs(Math.sin(((a + tw * t) * rib) / 2)) * 2 - amp * e, a, t * H);
    },
    inn = (a, t) => pol(Math.max(1, spl(R, t) - wall - amp * Math.min(1, (1 - t) * 12) * Math.min(1, t * 9)), a, wall + t * (H - wall));
  sk(nu, nv, out, 0);
  sk(nu, 28, inn, 1);
  sk(nu, 1, (a, t) => (t ? inn(a, 1) : out(a, 1)), 0);
  sk(nu, 1, (a, t) => (t ? out(a, 0) : [0, 0, 0]), 0);
  sk(nu, 1, (a, t) => (t ? inn(a, 0) : [0, wall, 0]), 1);
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  return g;
}
const SH = {
  vase(v) {
    const w = v === 'v3' ? 1.8 : 1.2,
      k = v === 'v3' ? 1.1 : 1,
      q = v === 'v1' ? 12.5 : 15.5;
    return [turned([25 * k, 31 * k, 37.5 * k, 40 * k, 38 * k, 32 * k, 24, q + 1.5, q, q + 2.5, q + 9], 130, w)];
  },
  gear(v) {
    const h = v === 'v1' ? 7 : 8.5,
      s = new T3.Shape(),
      n = 20,
      r1 = 43,
      r2 = r1 + h;
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * pi) / n,
        p = (2 * pi) / n;
      [
        [r1, -0.3],
        [r1 + h * 0.45, -0.235],
        [r2 - 0.8, -0.125],
        [r2, -0.1],
        [r2, 0.1],
        [r2 - 0.8, 0.125],
        [r1 + h * 0.45, 0.235],
        [r1, 0.3],
      ].forEach(([r, o], j) => {
        const x = r * Math.cos(a + o * p),
          y = r * Math.sin(a + o * p);
        i || j ? s.lineTo(x, y) : s.moveTo(x, y);
      });
      s.absarc(0, 0, r1, a + 0.3 * p, a + 0.7 * p);
    }
    const hole = (s, x, y, r) => {
        const p = new T3.Path();
        p.absarc(x, y, r, 0, 2 * pi, true);
        s.holes.push(p);
        return s;
      },
      d = (r) => {
        const s = new T3.Shape();
        s.absarc(0, 0, r, 0, 2 * pi);
        return s;
      },
      web = hole(d(36.5), 0, 0, 10);
    for (let i = 0; i < 6; i++) hole(web, 25.5 * Math.cos((i * pi) / 3), 25.5 * Math.sin((i * pi) / 3), 6.6);
    const hub = d(15.5),
      kw = new T3.Path();
    kw.absarc(0, 0, 8, 0.28, 2 * pi - 0.28, false);
    kw.lineTo(10.4, -2.2);
    kw.lineTo(10.4, 2.2);
    hub.holes.push(new T3.Path(kw.getPoints(48).reverse()));
    return [ext(hole(s, 0, 0, 36), 18, 1), at(ext(web, 9, 0.5), 0, 0, 4.5), ext(hub, 22, 1)].map((g) => g.rotateX(-pi / 2));
  },
  robot() {
    const B = '#D9DEE8',
      D = '#23283A',
      L = '#8FE3FF',
      K = '#3F69DE',
      ball = (r, x, y, z, c) => col(new T3.SphereGeometry(r, 36, 24).translate(x, y, z), c),
      rod = (r, h, x, y, z, c, rx = 0, rz = 0) => col(cyl(r, r, h, 48).rotateX(rx).rotateZ(rz).translate(x, y, z), c),
      S = [-1, 1];
    return [
      col(at(rb(54, 42, 42, 15, 6), 0, 57, 0), B),
      col(at(rb(42, 25, 7, 10, 3), 0, 65, 19), D),
      ...S.map((s) => rod(4.3, 2, s * 9.5, 78.5, 22.6, L, pi / 2)),
      col(at(rb(12, 1.6, 2, 0.7, 0.4), 0, 69.5, 21.8), L),
      ...S.flatMap((s) => [rod(9.5, 5, s * 28.5, 78, 0, K, 0, pi / 2), rod(6, 8, s * 29.5, 78, 0, D, 0, pi / 2)]),
      rod(5, 3, 0, 100, 0, K),
      rod(1.4, 11, 0, 105, 0, D),
      ball(3.6, 0, 111, 0, K),
      rod(9, 5, 0, 55.5, 0, D),
      rod(11, 2, 0, 53, 0, K),
      col(at(rb(42, 31, 31, 11, 5), 0, 21, 0), B),
      col(at(rb(24, 14, 3, 4, 1.2), 0, 30, 14.8), D),
      ...[-6, 0, 6].map((x, i) => rod(1.8, 1.6, x, 37, 17.2, i ? L : '#FF9A86', pi / 2)),
      rod(12, 4, 0, 20.5, 0, D),
      ...S.flatMap((s) => [
        ball(6.8, s * 24, 44, 0, D),
        rod(4, 13, s * 27, 35, 1, D, 0, s * 0.18),
        col(at(rb(11, 15, 13, 5, 3), s * 28.5, 17, 2), B),
        ...S.map((q) => col(at(rb(3.2, 8, 5, 1.4, 1), s * 28.5 + q * 3.4, 11, 3), D)),
        rod(4.6, 9, s * 10.5, 15, 0, D),
        col(at(rb(14, 7, 15, 5, 2.5), s * 10.5, 8, 0), B),
        col(at(rb(18, 9, 27, 6, 3), s * 10.5, 0, 4), K),
      ]),
    ];
  },
  stand(v) {
    const H = v === 'v1' ? 86 : 100,
      t = v === 'v1' ? 10 : 15,
      b = rr(74, H, 11),
      n = (x, y, r) => {
        const p = new T3.Path();
        for (let i = 0; i <= 6; i++) {
          const a = (-i * pi) / 3 + pi / 6,
            X = x + r * Math.cos(a),
            Y = y + r * Math.sin(a);
          i ? p.lineTo(X, Y) : p.moveTo(X, Y);
        }
        b.holes.push(p);
      };
    for (let r = 0; r < 4; r++) for (let c = 0; c < (r % 2 ? 3 : 4); c++) n((c - (r % 2 ? 1 : 1.5)) * 13, -H / 2 + 36 + r * 11.3, 5.6);
    const base = rr(78, 92, 9),
      sl = new T3.Path(
        rr(14, 26, 6)
          .getPoints(12)
          .reverse()
          .map((q) => V2(q.x, q.y - 20)),
      );
    base.holes.push(sl);
    const lip = (S) => at(rb(26, t + 7, 9, 5, 2.5), S * 26, 1, 39),
      g = new T3.Shape();
    g.moveTo(0, 0);
    g.lineTo(46, 0);
    g.quadraticCurveTo(36, 30, 34, 52);
    g.lineTo(29, 52);
    return [
      ext(base, 8, 1.5).rotateX(-pi / 2),
      lip(-1),
      lip(1),
      ext(b, 7, 1.5)
        .translate(0, H / 2, -3.5)
        .rotateX(-0.42)
        .translate(0, 5, 2),
      ...[-1, 1].map((q) =>
        ext(g, 5, 1)
          .translate(0, 0, -2.5)
          .rotateY(pi / 2)
          .translate(q * 30, 6, -1),
      ),
    ];
  },
  box() {
    const s = rr(96, 68, 11),
      h = rr(90.4, 62.4, 8.5);
    s.holes.push(new T3.Path(h.getPoints(16).reverse()));
    return [
      ext(s, 42, 1).rotateX(-pi / 2),
      ext(rr(92, 64, 9), 2.4)
        .rotateX(-pi / 2)
        .translate(0, 0.1, 0),
      at(rb(2, 32, 63, 0.9, 0.5), -13, 2, 0),
      at(rb(58, 32, 2, 0.9, 0.5), 16.5, 2, 4),
      at(rb(2, 32, 26, 0.9, 0.5), 16, 2, 17.5),
      at(ext(rr(34, 9, 2.5), 1.2, 0.4), 0, 21, 33.6),
    ];
  },
  clip(v) {
    const w = v === 'v1' ? 2.8 : 3.5,
      a = [rb(74, 4, 19, 2, 1.2)];
    for (const x of [-23.5, 0, 23.5]) {
      const s = new T3.Shape(),
        q = 0.62,
        c = pi / 2,
        r = 7.5,
        R = r + w;
      s.absarc(0, 0, R, c + q, c + 2 * pi - q, false);
      s.absarc((r + w / 2) * Math.cos(c - q), (r + w / 2) * Math.sin(c - q), w / 2, c - q, c - q + pi, false);
      s.absarc(0, 0, r, c + 2 * pi - q, c + q, true);
      s.absarc((r + w / 2) * Math.cos(c + q), (r + w / 2) * Math.sin(c + q), w / 2, c + q + pi, c + q + 2 * pi, false);
      a.push(ext(s, 17, 0.8).translate(x, 10.5 + w, -8.5));
    }
    return a;
  },
};

/** 예시 모양의 삼각형 좌표(와 부품 색)를 돌려준다. id 예: vase-v3 */
export function sampleSoup(key) {
  const [id, v] = key.split('-');
  if (!SH[id]) throw new Error('sample');
  const p = [],
    c = [];
  for (const g0 of SH[id](v)) {
    const g = g0.index ? g0.toNonIndexed() : g0,
      a = g.attributes.position.array;
    for (let i = 0; i < a.length; i++) p.push(a[i]);
    if (g0.userData.c) {
      const k = new T3.Color(g0.userData.c);
      for (let i = 0; i < a.length; i += 3) c.push(k.r, k.g, k.b);
    }
  }
  return { p, col: c.length === p.length ? new Float32Array(c) : undefined };
}
