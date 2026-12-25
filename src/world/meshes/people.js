// People, assembled from jointed parts so the game can animate them:
// head · torso | dress · upper arm · forearm + hand · thigh · shin + boot.
// Body space at scale 1: hip .68, shoulder 1.06, neck 1.09, crown 1.42. tint 1 = cloth or hair, tint 2 = skin.
import { PAT } from '../../core/mesh.js';
import { Rng } from '../../core/rng.js';
import { TAU, PI, norm, sub, cross, add, mul, clamp, sstep } from '../../core/math.js';

const BRASS = 0xd9a83e, LEATHER = 0x6b4128;
const G2 = (x, y, x0, y0, sx, sy) => Math.exp(-(((x - x0) / sx) ** 2 + ((y - y0) / sy) ** 2));
const EYE = { x: .044, y: .150, r: .0205 }, CY = .165;               // head centre above the neck pivot

const SMILE = X => .011 * Math.min(1.6, (X / .03) ** 2);             // how far the corners of the mouth turn up
/** Skull and face as one smooth surface. a: azimuth from the nose, e: elevation; k = { jaw, nose, cheek } */
const skull = (a, e, k) => {
  const ce = Math.cos(e), se = Math.sin(e), low = clamp(-se), fr = Math.cos(a);
  let x = Math.sin(a) * ce * .122 * (1 - low * low * (.34 - k.jaw * .1)), y = se * (se > 0 ? .142 : .150), z = fr * ce * (fr > 0 ? .128 : .142) * (1 - low * .1);
  if (fr > 0) {
    const X = Math.abs(x), Y = y + CY, M = Y - SMILE(X); let d = 0;
    d += .021 * k.nose * G2(X, Y, 0, .118, .0125, .017) + .010 * k.nose * G2(X, Y, 0, .140, .0095, .03) + .006 * G2(X, Y, .0135, .112, .008, .008);  // nose, bridge, wings
    d += .006 * G2(X, Y, .042, .181, .03, .010) - .0135 * G2(X, Y, EYE.x, EYE.y, .023, .017);                                                        // brow and sockets
    d += .008 * k.cheek * G2(X, Y, .058, .108, .028, .024) + .007 * G2(X, M, 0, .0795, .028, .0062) + .006 * G2(X, M, 0, .0665, .023, .0065) - .005 * G2(X, M, 0, .0735, .034, .003) - .003 * G2(X, M, .034, .074, .006, .006); // cheeks, lips
    d += .011 * G2(X, Y, 0, .036, .03, .017);                                                                                                        // chin
    z += d * sstep(0, .5, fr);
  }
  return [x, y + CY, z];
};
const grid = (b, S, N, k, col, { e0 = -PI / 2, e1 = PI / 2, off = 0, fn } = {}) => {
  const P = (u, v) => { const w = u * 2 - 1, a = Math.sign(w) * Math.pow(Math.abs(w), 1.45) * PI, e = e0 + (e1 - e0) * v, p = skull(a, e, k); if (fn) return fn(p, a, e); if (!off) return p; const c = norm(sub(p, [0, CY, 0])); return add(p, mul(c, off)); };
  const id = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) {
    const u = i / S, v = clamp(j / N, .004, .996), h = .006, p = P(u, v), n = norm(cross(sub(P(Math.min(1, u + h), v), P(Math.max(0, u - h), v)), sub(P(u, Math.min(1, v + h)), P(u, Math.max(0, v - h)))));
    if (col) b.col = col(p); id.push(b.v(p, n));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const a = id[j * (S + 1) + i], c = a + S + 1; b.i.push(a, a + 1, c + 1, a, c + 1, c); }
};
const SKIN = (b, e) => b.paint([1, 1, 1], PAT.SKIN, 2, { snowMask: 0, ...e });
const face = (b, far, o = {}) => {
  const k = { jaw: .5, nose: 1, cheek: 1, ...o }, S = far ? 14 : 44, N = far ? 9 : 36;
  SKIN(b); b.at(0, -.05, -.012, q => q.lathe([[.056, 0], [.047, .05], [.05, .1]], far ? 7 : 14));
  grid(b, S, N, k, p => { const X = Math.abs(p[0]), front = p[2] > .04; if (!front) return [1, 1, 1]; const lip = clamp(G2(X, p[1] - SMILE(X), 0, .0735, .027, .0085) * 1.6 - .35), blush = .16 * G2(X, p[1], .064, .108, .026, .02) + .1 * G2(X, p[1], 0, .114, .014, .012); return [1 - lip * .12, 1 - lip * .42 - blush, 1 - lip * .36 - blush * .9]; });
  if (far) { for (const x of [-1, 1]) { b.paint(0x2a2020, PAT.NONE, 0, { snowMask: 0 }); b.at(x * EYE.x, EYE.y, .112, { s: [.013, .014, .006] }, q => q.sphere(1, 6, 4)); } return k; }
  for (const x of [-1, 1]) {
    SKIN(b); b.at(x * .124, .142, -.008, { yaw: x * -.35, s: [.011, .031, .02] }, q => q.sphere(1, 10, 8)); b.paint([.82, .62, .58], PAT.SKIN, 2, { snowMask: 0 }); b.at(x * .131, .143, -.004, { yaw: x * -.35, s: [.006, .019, .011] }, q => q.sphere(1, 8, 6));
    const z = skull(Math.asin(EYE.x / .12), -.1, k)[2] - .0085, r = o.kid ? EYE.r * 1.1 : EYE.r; // eyeball, iris, pupil, glint
    b.paint(0xf6f2ec, PAT.EYE, 0, { snowMask: 0 }); b.at(x * EYE.x, EYE.y, z, q => q.sphere(r, 16, 12));
    b.at(x * EYE.x, EYE.y - .0005, z, { pitch: PI / 2, yaw: 0 }, q => { const cap = (R, w, c, pat) => { q.paint(c, pat, 0, { snowMask: 0 }); const pr = []; for (let i = 0; i <= 4; i++) { const t = Math.asin(w / R) * (1 - i / 4); pr.push([Math.sin(t) * R, Math.cos(t) * R]); } q.lathe(pr, 16); }; cap(r + .0005, .0122, o.eye ?? 0x5b3b22, PAT.EYE); cap(r + .0009, .0066, 0x0c0908, PAT.EYE); });
    b.paint(0xffffff, PAT.GLOW, 0, { snowMask: 0, emi: .5 }); b.ball(x * EYE.x + .0055, EYE.y + .0068, z + r * .93, .0023, 6, 4);
    const lid = (t0, t1, R, up) => { const n = 10, m = 5; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const Q = (u, v) => { const a = (u / n * 2 - 1) * 1.28, e = (t0 + (t1 - t0) * v / m) * up - Math.abs(Math.sin(a)) * .16 * (1 - v / m) * up; return [x * EYE.x + Math.sin(a) * Math.cos(e) * R, EYE.y + Math.sin(e) * R, z + Math.cos(a) * Math.cos(e) * R]; }, A = Q(i, j), B = Q(i + 1, j), C = Q(i + 1, j + 1), D = Q(i, j + 1), c = v => norm(sub(v, [x * EYE.x, EYE.y, z])), q = b.v(A, c(A)); b.v(B, c(B)); b.v(C, c(C)); b.v(D, c(D)); b.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } };
    SKIN(b); lid(o.sleepy ? .1 : .54, 1.5, r + .0022, 1); lid(.50, 1.5, r + .0016, -1);
    b.paint(0x241712, PAT.HAIR, 0, { snowMask: 0 }); const L = []; for (let i = 0; i <= 8; i++) { const a = (i / 8 * 2 - 1) * 1.25, e = (o.sleepy ? .1 : .54) - Math.abs(Math.sin(a)) * .16, R = r + .0034; L.push([x * EYE.x + Math.sin(a) * Math.cos(e) * R, EYE.y + Math.sin(e) * R, z + Math.cos(a) * Math.cos(e) * R]); } b.tube(L, o.lash ? .0021 : .0013, 5);
    b.paint([.72, .72, .72], PAT.HAIR, 1, { snowMask: 0 }); const B = []; for (let i = 0; i <= 6; i++) { const u = i / 6, X = .022 + u * .046, p = skull(Math.asin(X / .124), .13 + Math.sin(u * PI * .85) * .055, k); B.push([x * p[0], p[1], p[2] + .0015]); } b.tube(B, [0, 1, 2, 3, 4, 5, 6].map(i => (o.lash ? .0026 : .0042) * (1 - Math.abs(i - 2) / 6)), 6);
  }
  return k;
};
const HAIR = (b, e) => b.paint([1, 1, 1], PAT.HAIR, 1, { snowMask: 0, ...e });
/** a flat tapered lock that hugs the skull from (a0,e0) to (a1,e1) and lifts off by `lift` at its tip */
const lock = (b, k, a0, e0, a1, e1, w, { r0 = .012, lift = .01, n = 6, drop = 0 } = {}) => {
  const pt = t => { const a = a0 + (a1 - a0) * t, e = e0 + (e1 - e0) * t, p = skull(a, e, k), c = norm(sub(p, [0, CY, 0])); return add(add(p, mul(c, r0 + lift * t * t + .006 * Math.sin(t * PI))), [0, -drop * t * t, 0]); };
  let last = null; for (let i = 0; i <= n; i++) {
    const t = i / n, p = pt(t), q = pt(Math.min(1, t + .02)), o = pt(Math.max(0, t - .02)), f = norm(sub(q, o)), c = norm(sub(p, [0, CY, 0])), s = norm(cross(f, c)), W = w * (t < .7 ? .75 + .25 * Math.sin(t / .7 * PI / 2) : Math.pow((1 - t) / .3, .7) + .02), T = W * .42;
    const row = [[-1, 0], [-.5, 1], [.5, 1], [1, 0]].map(([u, v]) => b.v(add(p, add(mul(s, u * W), mul(c, v * T))), norm(add(mul(s, u * .9), mul(c, .5 + v * .6)))));
    if (last) for (let j = 0; j < 3; j++) b.i.push(last[j], last[j + 1], row[j + 1], last[j], row[j + 1], row[j]); last = row;
  }
};
/** scalp shell so no skin shows between locks. line(a) = lowest elevation covered at azimuth a */
const scalp = (b, k, far, off, line) => { HAIR(b, { ao: .8 }); b.col = [.8, .8, .8]; const S = far ? 14 : 30, N = far ? 5 : 9; const P = (i, j) => { const a = (i / S * 2 - 1) * PI, e = line(a) + (PI / 2 - line(a)) * j / N, p = skull(a, e, k); return add(p, mul(norm(sub(p, [0, CY, 0])), off * sstep(0, .25, j / N))); }; for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1), n = v => norm(sub(v, [0, CY, 0])), q = b.v(A, n(A)); b.v(B, n(B)); b.v(C, n(C)); b.v(D, n(D)); b.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } };
const LINE = { short: a => { const f = Math.cos(a); return f > .55 ? .52 : f > -.1 ? .52 - (.55 - f) / .65 * .72 : -.42; }, long: a => { const f = Math.cos(a); return f > .5 ? .5 : f > 0 ? .5 - (.5 - f) / .5 * 1.05 : -.62; } };
const tousle = (b, k, seed, n, { fringe = true, len = 1, w = .02, messy = .5, hat = false } = {}) => { const T = hat ? .62 : 1.25; const r = new Rng(seed); HAIR(b); for (let i = 0; i < n; i++) { const a = (i / n * 2 - 1) * PI + r.range(-.1, .1), f = Math.cos(a), g = r.range(.82, 1.12), back = f < .45; b.col = [g, g, g]; if (hat && f > .62) continue; const e1 = back ? (f < -.2 ? -.45 : -.08) + r.range(-.1, .12) : fringe ? .36 + r.range(-.05, .16) : .62; lock(b, k, a * (hat ? .95 : .7) + r.range(-.4, .4) * (hat ? .3 : 1), T, a + r.range(-.25, .25) * messy, T + (e1 - T) * len, w * r.range(.8, 1.3), { lift: r.range(.004, .022) * messy * 1.6, r0: r.range(.008, .016) }); } if (!hat) for (let i = 0; i < n * .6; i++) { const a = r.range(-PI, PI), g = r.range(.9, 1.18); b.col = [g, g, g]; lock(b, k, a, 1.5, a + r.range(-.5, .5), r.range(.65, .95), w * 1.1, { r0: .017, lift: .016 * messy }); } };
const sweep = (b, k, seed, n, e1, { hat, ...o } = {}) => { const T = hat ? .55 : 1.3; const r = new Rng(seed); HAIR(b); for (let i = 0; i < n; i++) { const a = (i / n * 2 - 1) * PI, f = Math.cos(a), g = r.range(.84, 1.1); b.col = [g, g, g]; if (f > .35) { const s = Math.sign(a || 1); lock(b, k, hat ? s * (.5 + Math.abs(a) * .5) : .12 * s, hat ? .5 : 1.15 - Math.abs(a) * .25, s * (1.0 + Math.abs(a) * .45), .25 - Math.abs(a) * .35, .02, { r0: .012, lift: .008 }); } else lock(b, k, a * (hat ? 1 : .85), T, a, e1 + r.range(-.08, .08), .024, { r0: .013, lift: .012, ...o }); } };
const cap = (b, col, far) => { b.paint(col, PAT.CLOTH, 0, { snowMask: .4 }); b.at(0, CY + .052, -.004, { pitch: -.13 }, q => { const s = far ? 10 : 26; q.at(0, 0, 0, { s: [1, 1, 1.08] }, w => w.lathe([[.134, -.012], [.147, .012], [.150, .045], [.128, .082], [.07, .104], [0, .109]], s)); q.ball(0, .11, 0, .010, 8, 6); if (!far) { q.col = [q.col[0] * .8, q.col[1] * .8, q.col[2] * .8]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.tube([.0, .25, .5, .75, 1].map(t => { const R = .001 + .149 * Math.sin(t * PI / 2), y = .11 - .068 * (1 - Math.cos(t * PI / 2)) * 1.2; return [Math.cos(a) * R, y, Math.sin(a) * R * 1.08]; }), .0016, 4); } } q.paint(col, PAT.CLOTH, 0, { snowMask: .3 }); q.at(0, -.008, .128, { pitch: .2 }, w => { const n = far ? 6 : 12; for (let i = 0; i < n; i++) { const P = (t, r) => { const a = PI * t / n; return [Math.cos(a) * .112 * (.55 + .45 * r) * (r ? 1 : 1.18), -.012 * r * r - Math.cos(a) ** 2 * .012, Math.sin(a) * .088 * r]; }; const A = P(i, 0), B = P(i + 1, 0), C = P(i + 1, 1), D = P(i, 1); w.quad(A, B, C, D, [0, 1, .15]); const dn = v => [v[0], v[1] - .006, v[2]]; w.quad(dn(D), dn(C), dn(B), dn(A), [0, -1, 0]); w.quad(D, C, dn(C), dn(D), norm([C[0] + D[0], 0, C[2] + D[2]])); } }); }); };
const straw = (b, far, band = 0xb5483a) => { const s = far ? 12 : 34; b.paint(0xd9b871, PAT.STRAW, 0, { snowMask: .4 }); b.at(0, CY + .058, -.006, { pitch: -.14 }, q => { q.lathe([[.132, 0], [.2, -.012], [.262, -.004], [.266, .002], [.2, .000], [.142, .012], [.136, .075], [.112, .108], [.05, .116], [0, .114]], s); q.paint(band, PAT.CLOTH); q.lathe([[.1445, .010], [.1415, .034], [.139, .036]], s); }); };
const wool = (b, far, col = 0xb23a4a) => { const s = far ? 12 : 30; b.paint(col, PAT.KNIT, 0, { snowMask: .3 }); b.at(0, CY + .045, -.008, { pitch: -.1, s: [1, 1, 1.08] }, q => { q.lathe([[.137, .02], [.142, .06], [.12, .1], [.07, .13], [0, .14]], s); q.paint(0xeee6d8, PAT.KNIT); q.lathe([[.136, -.022], [.151, -.016], [.154, .012], [.148, .03], [.138, .032]], s); q.paint(0xf6f1e8, PAT.FUR); q.ball(0, .152, 0, .03, far ? 6 : 14, far ? 4 : 10); }); };
const plaits = (b, far) => { for (const x of [-1, 1]) { HAIR(b); for (let i = 0; i < 6; i++) { const t = i / 6, g = .9 + .2 * (i % 2); b.col = [g, g, g]; b.at(x * (.128 + t * .018), .09 - i * .03, -.03 + .012 * t, { roll: x * .1, s: [.021 - t * .006, .02, .02 - t * .006] }, q => q.sphere(1, far ? 6 : 10, far ? 4 : 7)); } b.paint(0xcf4a57, PAT.CLOTH, 0, { snowMask: 0 }); b.ball(x * .147, -.095, -.018, .012, 8, 6); HAIR(b); b.at(x * .15, -.12, -.018, { s: [.012, .022, .012] }, q => q.sphere(1, 8, 6)); } };

export function addPeople(lib) {
  const P = (n, f, d = 26) => lib.add(n, [b => f(b, false), b => f(b, true)], { d: [d], max: 260 });
  const H = (n, o, f) => P('head_' + n, (b, far) => { const k = face(b, far, o); f(b, far, k); });
  H('hero', { kid: 1, cheek: 1.5, nose: .8, eye: 0x4a6f86 }, (b, far, k) => { scalp(b, k, far, .012, LINE.short); if (!far) tousle(b, k, 4, 44, { messy: .8, hat: true }); cap(b, 0xb8322a, far); });
  H('boy', { kid: 1, cheek: 1.4, nose: .8 }, (b, far, k) => { scalp(b, k, far, far ? .034 : .016, LINE.short); if (!far) tousle(b, k, 9, 54, { messy: 1.1 }); });
  H('girl', { kid: 1, cheek: 1.4, nose: .75, lash: 1, eye: 0x4f6b3c }, (b, far, k) => { scalp(b, k, far, .016, LINE.long); if (!far) { sweep(b, k, 5, 46, -.5); } plaits(b, far); });
  H('bun', { cheek: .8, lash: 1, eye: 0x4a5f78 }, (b, far, k) => { scalp(b, k, far, .016, LINE.long); if (!far) sweep(b, k, 7, 46, -.35); HAIR(b); b.at(0, CY + .135, -.075, { s: [.05, .042, .05] }, q => q.sphere(1, far ? 7 : 18, far ? 5 : 12)); if (!far) { b.paint(BRASS, PAT.METAL, 0, { snowMask: 0 }); for (const x of [-1, 1]) { const z = .125; b.at(x * EYE.x, EYE.y, z, { pitch: PI / 2 }, q => q.lathe([[.0245, 0], [.0262, .0012], [.0245, .0024]], 22)); b.beam([x * .07, EYE.y + .003, z], [x * .126, EYE.y + .006, .0], .0025); } b.beam([-.02, EYE.y + .004, .131], [.02, EYE.y + .004, .131], .0025); } });
  H('beard', { jaw: 1.2, cheek: .5, nose: 1.2, eye: 0x55687a }, (b, far, k) => { scalp(b, k, far, .012, LINE.short); if (!far) tousle(b, k, 14, 46, { fringe: false, messy: .45 }); const r = new Rng(3); HAIR(b); const n = far ? 9 : 40; for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * 1.35, g = r.range(.86, 1.12); b.col = [g, g, g]; const e = -.42 + Math.abs(a) * .22; lock(b, k, a, e, a * .8, -1.05 + Math.abs(a) * .3, far ? .03 : .019, { r0: .004, lift: .022, drop: .03, n: far ? 3 : 6 }); if (!far && Math.abs(a) < 1.1) lock(b, k, a * .9, -.62, a * .55, -1.3, .021, { r0: .006, lift: .03, drop: .045 }); } for (const x of [-1, 1]) for (let i = 0; i < (far ? 1 : 6); i++) lock(b, k, x * .03, -.44 + i * .008, x * (.34 + i * .02), -.60 - i * .015, .010, { r0: .010, lift: .004, n: 5 }); });
  H('straw', { cheek: .9, lash: 1 }, (b, far, k) => { scalp(b, k, far, .014, LINE.long); if (!far) sweep(b, k, 11, 44, -.55, { hat: true }); straw(b, far); });
  H('farmer', { jaw: 1.1, nose: 1.1, cheek: .6 }, (b, far, k) => { scalp(b, k, far, .010, LINE.short); if (!far) tousle(b, k, 21, 40, { fringe: false, messy: .4, hat: true }); straw(b, far, 0x4a5a70); });
  H('cap', { jaw: 1, nose: 1.1, cheek: .6 }, (b, far, k) => { scalp(b, k, far, .010, LINE.short); if (!far) tousle(b, k, 17, 40, { fringe: false, messy: .35, hat: true }); cap(b, 0x2b4660, far); });
  H('wool', { cheek: 1.3, nose: .9 }, (b, far, k) => { scalp(b, k, far, .013, LINE.long); if (!far) sweep(b, k, 19, 44, -.5, { hat: true }); wool(b, far); });
  // ---- bodies: origin at the hip ----
  const cloth = (b, e) => b.paint([1, 1, 1], PAT.CLOTH, 1, { snowMask: 0, ...e }), seg = far => far ? 10 : 24, D = { s: [1, 1, .74] };
  const shoulders = [[.112, -.05], [.118, .0], [.114, .1], [.122, .22], [.134, .32], [.118, .372], [.07, .398], [.05, .41]];
  P('torso', (b, far) => { cloth(b); b.at(0, 0, 0, D, q => q.lathe(shoulders, seg(far))); b.paint(LEATHER, PAT.LEATHER, 0, { snowMask: 0 }); b.at(0, -.02, 0, D, q => q.lathe([[.1205, 0], [.1235, .004], [.1235, .026], [.1205, .03]], seg(far))); if (far) return; b.paint(BRASS, PAT.METAL); b.box(0, -.022, .091, .034, .034, .006); cloth(b); b.col = [1.12, 1.12, 1.12]; b.at(0, .392, 0, { s: [1, 1, .86] }, q => q.lathe([[.056, -.012], [.069, .006], [.066, .022], [.058, .02]], 20)); for (const x of [-1, 1]) b.tri([x * .008, .388, .058], [x * .062, .392, .052], [x * .04, .345, .088], [x * .3, .2, 1]); b.paint(0xe9dfc8, PAT.NONE, 0, { snowMask: 0 }); for (const y of [.06, .13, .2, .27]) b.ball(0, y, .0865 + (y > .2 ? .009 : 0), .0062, 7, 5); });
  P('torso_hero', (b, far) => {
    cloth(b); b.at(0, 0, 0, D, q => q.lathe([[.138, -.1], [.128, -.04], [.118, .03], [.116, .1], [.124, .22], [.136, .32], [.12, .372], [.07, .398], [.05, .41]], seg(far))); if (!far) { b.col = [.7, .7, .7]; b.box(0, -.09, .094, .006, .42, .006); b.paint(BRASS, PAT.METAL, 0, { snowMask: 0 }); for (const y of [-.02, .06, .14, .22]) b.ball(.018, y, .094 + (y > .2 ? .006 : 0), .0075, 8, 6); cloth(b); b.col = [.86, .86, .86]; for (const x of [-1, 1]) b.at(x * .07, -.03, .082, { yaw: x * .4 }, q => q.box(0, 0, 0, .056, .05, .008)); }
    b.paint(0xd99a2b, PAT.KNIT, 0, { snowMask: 0 }); b.at(0, .372, .004, { s: [1, 1, .92] }, q => q.lathe([[.066, -.012], [.092, .004], [.095, .03], [.08, .05], [.06, .05]], seg(far))); b.at(.05, .23, .096, { pitch: -.08, roll: .1 }, q => q.box(0, 0, 0, .046, .16, .015, .002)); b.at(.035, .27, .1, { pitch: -.08, roll: -.12 }, q => q.box(0, 0, 0, .04, .12, .014, .002));
    b.paint(LEATHER, PAT.LEATHER, 0, { snowMask: 0 }); const st = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = .372 - t * .36, x = -.105 + t * .235; st.push([x, y, Math.sqrt(Math.max(0, 1 - (x / .142) ** 2)) * .1 + .004]); } b.tube(st, .009, 6); b.tube(st.map(p => [p[0], p[1], -p[2]]), .009, 6); b.box(.158, -.13, 0, .052, .15, .19, .006); b.paint(0x7d4d30, PAT.LEATHER, 0, { snowMask: 0 }); b.box(.164, -.05, 0, .054, .075, .2, .003); b.paint(BRASS, PAT.METAL); b.box(.193, -.055, 0, .005, .026, .026); b.paint(0xf3ead6); b.at(.158, .012, .02, { roll: .1 }, q => q.box(0, 0, 0, .006, .05, .09));
  });
  P('dress', (b, far) => {
    cloth(b); const n = far ? 10 : 40, prof = [[.205, -.42], [.196, -.34], [.166, -.18], [.13, -.02], [.106, .07], [.112, .18], [.128, .31], [.114, .37], [.07, .398], [.05, .41]]; // skirt with real pleats
    const base = []; prof.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU, f = clamp((-y + .02) / .4), w = 1 + .055 * f * Math.sin(a * 11), c = Math.cos(a), s = Math.sin(a), [r1, y1] = prof[Math.min(prof.length - 1, j + 1)], [r0, y0] = prof[Math.max(0, j - 1)], l = Math.hypot(y1 - y0, r0 - r1) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l, t = -.5 * f * Math.cos(a * 11); base.push(b.v([c * r * w, y, s * r * w * .78], norm([c * nr - s * t, ny, s * nr + c * t]), .8 + .2 * (1 - f * (.5 - .5 * Math.sin(a * 11))))); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; b.i.push(base[o], base[o + n + 1], base[o + n + 2], base[o], base[o + n + 2], base[o + 1]); }
    b.paint(0xf1e8d8, PAT.CLOTH, 0, { snowMask: 0 }); b.at(0, 0, 0, { s: [1, 1, .78] }, q => { q.lathe([[.214, -.36], [.182, -.18], [.142, -.02], [.113, .07]], far ? 6 : 16, { a0: PI * .24, a1: PI * .76 }); q.lathe([[.110, .06], [.116, .066], [.116, .088], [.111, .094]], seg(far)); }); b.at(0, .385, 0, { s: [1, 1, .9] }, q => q.lathe([[.098, -.026], [.082, .002], [.058, .02]], seg(far))); if (!far) { b.at(0, .06, -.092, q => { for (const x of [-1, 1]) q.at(x * .034, .012, -.004, { roll: x * .5, s: [.036, .017, .011] }, w => w.sphere(1, 10, 7)); }); }
  });
  // ---- limbs: origin at the joint, hanging down ----
  P('uarm', (b, far) => { const s = far ? 6 : 14; cloth(b); b.at(0, 0, 0, { pitch: PI }, q => q.lathe([[0, -.043], [.028, -.036], [.043, -.012], [.044, .02], [.0385, .1], [.036, .175], [.02, .195], [0, .2]], s)); });
  P('farm', (b, far) => {
    const s = far ? 6 : 14; cloth(b); b.at(0, 0, 0, { pitch: PI }, q => { q.lathe([[0, -.03], [.028, -.02], [.0365, .0], [.0355, .06], [.032, .13], [.034, .135], [.035, .158], [.026, .16]], s); }); SKIN(b); b.at(0, -.148, 0, { pitch: PI }, q => q.lathe([[.021, 0], [.019, .02], [.022, .03]], s)); b.at(0, -.193, .001, { s: [.0155, .03, .025] }, q => q.sphere(1, far ? 6 : 12, far ? 4 : 9));
    if (far) { b.at(0, -.226, .005, { s: [.012, .024, .022] }, q => q.sphere(1, 5, 4)); return; } for (let i = 0; i < 4; i++) { const z = -.016 + i * .0108, l = [.034, .04, .042, .037][i]; b.tube([[0, -.21, z], [-.002, -.21 - l * .55, z + .002], [-.008, -.21 - l, z + .004]], [.0062, .0058, .0042], 7); b.ball(-.008, -.21 - l, z + .004, .0042, 6, 4); } b.tube([[-.004, -.178, .02], [-.008, -.196, .034], [-.012, -.214, .037]], [.0078, .0068, .005], 7);
  });
  P('thigh', (b, far) => { cloth(b); b.at(0, 0, 0, { pitch: PI }, q => q.lathe([[0, -.052], [.036, -.04], [.052, -.01], [.057, .04], [.055, .16], [.05, .27], [.049, .31], [.03, .338], [0, .342]], far ? 7 : 16)); });
  P('shin', (b, far) => {
    const s = far ? 7 : 16; cloth(b); b.at(0, 0, 0, { pitch: PI }, q => q.lathe([[0, -.04], [.034, -.028], [.0485, 0], [.05, .06], [.045, .13], [.047, .17]], s)); b.paint(0x5a3823, PAT.LEATHER, 0, { snowMask: .3 }); b.at(0, 0, 0, { pitch: PI }, q => { q.lathe([[.05, .135], [.0545, .14], [.0535, .165], [.046, .24], [.043, .28]], s); });
    b.at(0, -.302, .028, { s: [.043, .035, .088] }, q => q.sphere(1, far ? 7 : 16, far ? 5 : 11)); b.at(0, -.296, -.012, { s: [.044, .045, .05] }, q => q.sphere(1, far ? 6 : 14, far ? 5 : 10)); b.paint(0x2a1d16, PAT.LEATHER, 0, { snowMask: 0 }); b.at(0, -.336, .022, { s: [.046, .012, .094] }, q => q.sphere(1, far ? 7 : 16, 6)); if (!far) { b.paint(0xd8c7a2, PAT.CLOTH, 0, { snowMask: 0 }); for (let i = 0; i < 4; i++) b.beam([-.018, -.262 - i * .008, .036 + i * .012], [.018, -.265 - i * .008, .039 + i * .012], .004); }
  });
}
