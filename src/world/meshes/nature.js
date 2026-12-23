// Trees, crops, flowers, rocks.  tint 1 = instance colour A (foliage / petals), tint 2 = colour B.
import { PAT } from '../../core/mesh.js';
import { Rng } from '../../core/rng.js';
import { TAU, PI, norm, add, mul, cross } from '../../core/math.js';

const GA = 2.399963;
/** leafy blob: many small leaf cards on the surface of several lobes, over a dark core */
function canopy(b, lobes, cards, size, seed, { lite = false } = {}) {
  const r = new Rng(seed);
  let y0 = 1e9, y1 = -1e9, area = 0;
  for (const l of lobes) { y0 = Math.min(y0, l[1] - l[3]); y1 = Math.max(y1, l[1] + l[3]); area += l[3] * l[3]; }
  for (const [x, y, z, R] of lobes) {
    b.paint(lite ? [.80, .82, .76] : [.52, .56, .5], PAT.LEAF, 1, { wind: .12, ao: lite ? .9 : .5 }); b.ball(x, y, z, R * (lite ? .92 : .84), lite ? 6 : 8, lite ? 4 : 5);
    const n = Math.round(cards * R * R / area);
    for (let i = 0; i < n; i++) {
      const t = 1 - 2 * (i + .5) / n, a = i * GA + seed, q = Math.sqrt(1 - t * t);
      let d = [q * Math.cos(a), t, q * Math.sin(a)];
      const p = add([x, y, z], mul(d, R * r.range(.86, 1.1)));
      if (lobes.some(o => o[0] !== x && Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) < o[3] * .8)) continue;
      const h = (p[1] - y0) / (y1 - y0), s = size * r.range(.75, 1.25);
      const f = norm(add(d, [r.range(-.75, .75), r.range(-.5, .75), r.range(-.75, .75)]));
      const u = norm(cross(f, [r.range(-1, 1), r.range(-.3, 1), r.range(-1, 1)])), w = cross(f, u);
      const k = r.range(.8, 1.16) * (.76 + .3 * h); b.col = [k, k, k * r.range(.85, 1)]; b.ao = .55 + .45 * h; b.wind = .25;
      const nn = norm(add(mul(d, 1.5), f)), U = mul(u, s * .98), X = mul(w, s * .72), o0 = b.p.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], q) => { b.emi = (q + 1.01) / 255; b.v(add(p, add(mul(U, i), mul(X, j))), nn); }); b.emi = 0; b.i.push(o0, o0 + 1, o0 + 2, o0, o0 + 2, o0 + 3);
    }
  }
}
const trunk = (b, h, r0, r1, col = 0x7a5236, seg = 7) => { b.paint(col, PAT.WOOD, 0, { ao: .8 }); b.lathe([[r0 * 1.7, -1], [r0 * 1.35, 0], [r0, h * .22], [r1, h]], seg); };

const TREES = {
  round: { h: 1.7, lobes: [[0, 3.1, 0, 1.45], [.85, 2.55, .35, 1], [-.8, 2.7, -.3, 1.05], [.15, 2.45, -.85, .95], [-.2, 2.4, .85, .92], [.2, 4.15, .1, .95]] },
  wide: { h: 1.7, lobes: [[0, 3, 0, 1.3], [1.35, 2.75, .2, 1.05], [-1.3, 2.85, .1, 1.1], [.3, 2.75, 1.1, .95], [-.2, 2.8, -1.15, 1], [.5, 3.55, -.2, .9]] },
  tall: { h: 1.5, lobes: [[0, 2.5, 0, 1.05], [.15, 3.7, .05, 1], [-.1, 4.8, 0, .8], [.05, 5.6, 0, .5], [.4, 2.9, -.3, .8], [-.42, 3.3, .25, .8]] },
};
const pine = (b, seed, tiers, spikes, detail) => {
  const r = new Rng(seed), H = 6.4; trunk(b, 1.6, .2, .16, 0x6b4a34, 6);
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers, y = .75 + (H - 1.9) * Math.pow(k, .92), R = 1.75 * (1 - k * .84), drop = .55 + .35 * (1 - k), top = y + 1.35 - k * .25;
    const n = Math.max(5, Math.round(spikes * (1 - k * .45))), a0 = r.range(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU, w = PI / n * 1.25, rr = R * r.range(.84, 1.1), c = r.range(.8, 1.12) * (.78 + .25 * k);
      const tip = [Math.cos(a) * rr, y - drop * .35, Math.sin(a) * rr], ap = [Math.cos(a) * .08, top, Math.sin(a) * .08];
      const L = [Math.cos(a - w) * rr * .74, y - .02, Math.sin(a - w) * rr * .74], Rr = [Math.cos(a + w) * rr * .74, y - .02, Math.sin(a + w) * rr * .74];
      b.paint([c, c, c], PAT.LEAF, 1, { wind: .14 * (.4 + k), ao: .95 });
      const nL = norm([Math.cos(a - w * .8), .75, Math.sin(a - w * .8)]), nR = norm([Math.cos(a + w * .8), .75, Math.sin(a + w * .8)]);
      const ridge = [Math.cos(a) * rr * .55, y + (top - y) * .5 + .08, Math.sin(a) * rr * .55];
      { const P = (V, N) => { const o = b.p.length / 3; for (const [q, c] of V) { b.emi = (c + .01) / 255; b.v(q, N); } b.emi = 0; b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }; P([[ap, 5], [L, 6], [tip, 7], [ridge, 8]], nL); P([[ap, 5], [ridge, 8], [tip, 7], [Rr, 9]], nR); }
      if (detail) { b.ao = .35; b.tri(L, [0, y + .35, 0], tip, [0, -1, 0]); b.tri(tip, [0, y + .35, 0], Rr, [0, -1, 0]); }
    }
  }
};
const bare = b => {
  const r = new Rng(4); b.paint(0x7d6656, PAT.WOOD);
  const grow = (p, d, L, R, k) => {
    const q = add(p, mul(d, L)); b.tube([p, q], [R, R * .62], k > 2 ? 5 : 4); if (!k) return;
    for (let i = 0; i < (k > 2 ? 4 : 3); i++) { const a = i * GA + k * 1.7 + r.range(-.4, .4); grow(add(p, mul(d, L * r.range(.6, 1))), norm(add(d, [Math.cos(a) * .85, r.range(.05, .5), Math.sin(a) * .85])), L * r.range(.6, .78), R * .56, k - 1); }
  };
  b.lathe([[.28, -1], [.16, .3]], 6); grow([0, 0, 0], [0, 1, 0], 1.5, .15, 3);
};
const blade = (b, x, z, h, w, a, lean, n = [0, 1, 0]) => {
  const c = Math.cos(a), s = Math.sin(a), lx = Math.cos(a + 1.3) * lean, lz = Math.sin(a + 1.3) * lean;
  const i = b.v([x - c * w, 0, z - s * w], n, .55); b.v([x + c * w, 0, z + s * w], n, .55);
  const sv = b.wind; b.wind = Math.min(1, sv * 3 + .15); b.v([x + lx, h, z + lz], n, 1); b.wind = sv; b.i.push(i, i + 1, i + 2);
};

export function addNature(lib) {
  const T = { foliage: true };
  for (const [k, t] of Object.entries(TREES)) lib.add('tree_' + k, [
    b => { trunk(b, t.h + .7, .2, .13); canopy(b, t.lobes, 860, .27, 3); },
    b => { trunk(b, t.h + .7, .2, .13, 0x7a5236, 5); canopy(b, t.lobes, 330, .38, 3); },
    b => { trunk(b, t.h + .7, .2, .13, 0x7a5236, 3); canopy(b, t.lobes, 34, .55, 3, { lite: true }); },
    b => { b.paint(0x7a5236, 0); b.lathe([[.2, -.5], [.16, t.h + .6]], 3); b.paint([.92, .93, .86], PAT.LEAF, 1, { ao: .95 }); for (const [x, y, z, R] of t.lobes.slice(0, 3)) b.ball(x * .8, y, z * .8, R * 1.12, 6, 3); }], { ...T, d: [38, 130, 250], max: 1100 });
  lib.add('willow', [b => {
    trunk(b, 2.6, .28, .2); canopy(b, [[0, 3.4, 0, 1.6], [.8, 3.1, .3, 1.1], [-.8, 3.1, -.3, 1.1]], 200, .34, 9);
    const r = new Rng(8);
    for (let i = 0; i < 90; i++) { const a = i * GA, R = r.range(1.2, 2.1), x = Math.cos(a) * R, z = Math.sin(a) * R, y = 3.7 - R * .3, l = r.range(1.6, 2.7), k = r.range(.75, 1.1); b.paint([k, k, k * .9], PAT.LEAF, 1, { wind: .3 }); b.quad([x - .1, y, z], [x + .1, y, z], [x * 1.12 + .07, y - l, z * 1.12], [x * 1.12 - .07, y - l, z * 1.12], [Math.cos(a), .4, Math.sin(a)]); }
  }, b => { trunk(b, 2.6, .28, .2); canopy(b, [[0, 3.1, 0, 1.8], [0, 2, 0, 1.9]], 60, .6, 9, { lite: true }); }], { ...T, d: [140], max: 900 });
  for (const [n, s] of [['pine', 1], ['pine2', 7]]) lib.add(n, [b => pine(b, s, 8, 13, true), b => pine(b, s, 6, 9, false), b => pine(b, s, 4, 6, false), b => { b.paint([.95, .95, .95], PAT.LEAF, 1, { ao: .95 }); for (const [r, y, h] of [[1.6, .8, 2.6], [1.15, 2.5, 2.2], [.75, 4.1, 2.4]]) b.lathe([[r, y], [0, y + h]], 6); }], { ...T, d: [55, 190, 300], max: 1100 });
  lib.add('bare', [bare], { max: 420 });
  const bushL = [[0, .5, 0, .62], [.5, .4, .15, .48], [-.45, .42, -.1, .5], [.1, .4, .45, .42]];
  lib.add('bush', [b => canopy(b, bushL, 300, .17, 5), b => canopy(b, bushL, 40, .36, 5, { lite: true }), b => { b.paint([.8, .82, .76], PAT.LEAF, 1, { ao: .85 }); b.ball(0, .45, 0, [.85, .62, .75], 6, 3); }], { ...T, d: [40, 120], max: 620 });
  lib.add('bloombush', [b => { canopy(b, bushL, 130, .2, 5); const r = new Rng(3); for (let i = 0; i < 26; i++) { const a = i * GA, h = r.range(.2, 1.05), R = .95 * Math.sqrt(Math.max(.1, 1 - (h / 1.25) ** 2)); b.paint(0xffffff, 0, 2); b.ball(Math.cos(a) * R, h, Math.sin(a) * R, .09, 5, 3); } }, b => canopy(b, bushL, 40, .36, 5, { lite: true })], { ...T, d: [60], max: 400 });
  lib.add('reeds', [b => { const r = new Rng(2); b.paint([1, 1, 1], PAT.LEAF, 1, { wind: .15 }); for (let i = 0; i < 74; i++) { const a = r.range(0, TAU), R = Math.sqrt(r.next()) * .8; const k = r.range(.75, 1.15); b.col = [k, k, k]; blade(b, Math.cos(a) * R, Math.sin(a) * R, r.range(.6, 1.5), .02, r.range(0, TAU), .35); } },
    b => { const r = new Rng(2); b.paint([1, 1, 1], PAT.LEAF, 1); for (let i = 0; i < 14; i++) { const a = r.range(0, TAU), R = Math.sqrt(r.next()) * .7; blade(b, Math.cos(a) * R, Math.sin(a) * R, r.range(.7, 1.3), .14, r.range(0, TAU), .3); } }], { ...T, d: [70], max: 420 });
  lib.add('grass', [b => { const r = new Rng(6); b.paint([1, 1, 1], 0, 1, { wind: .14 }); for (let i = 0; i < 16; i++) { const a = r.range(0, TAU), R = Math.sqrt(r.next()) * .42; const k = r.range(.82, 1.18); b.col = [k, k, k]; blade(b, Math.cos(a) * R, Math.sin(a) * R, r.range(.14, .36), .028, r.range(0, TAU), .14); } }], { ...T, max: 46, shadow: false });
  const wild = (b, n, h) => { const r = new Rng(12); for (let i = 0; i < n; i++) { const a = r.range(0, TAU), R = Math.sqrt(r.next()) * .5, x = Math.cos(a) * R, z = Math.sin(a) * R, H = h * r.range(.7, 1.2); b.paint(0x5f9a3c, 0, 0, { wind: .1 }); blade(b, x, z, H, .02, a, 0); b.paint(0xffffff, 0, 1, { wind: .3 }); for (let p = 0; p < 5; p++) { const q = p / 5 * TAU; b.tri([x, H, z], [x + Math.cos(q) * .085, H + .025, z + Math.sin(q) * .085], [x + Math.cos(q + .95) * .085, H + .025, z + Math.sin(q + .95) * .085], [0, 1, 0]); } b.paint(0xffcf3f, 0, 0, { wind: .3 }); b.ball(x, H + .015, z, .028, 5, 3); } };
  lib.add('wildflower', [b => wild(b, 6, .3)], { ...T, max: 75, shadow: false });
  // ---- crops (about 0.8 m footprint) ----
  const F = (name, near, far, max = 520, d = 38) => lib.add('crop_' + name, [near, far], { ...T, d: [d], max });
  F('wheat', b => { const r = new Rng(3); for (let i = 0; i < 22; i++) { const a = r.range(0, TAU), R = Math.sqrt(r.next()) * .5, x = Math.cos(a) * R, z = Math.sin(a) * R, h = r.range(.6, .85), k = r.range(.8, 1.12); b.paint([k, k * .97, k * .8], 0, 1, { wind: .2 }); blade(b, x, z, h, .03, a, .1); b.wind = .45; b.at(x + .02, h * .82, z, { roll: r.range(-.3, .3) }, q => q.lathe([[0, 0], [.05, .07], [.04, .17], [0, .27]], 4)); } },
    b => { b.paint([.95, .93, .8], PAT.LEAF, 1, { wind: .2 }); const r = new Rng(3); for (let i = 0; i < 7; i++) { const a = r.range(0, TAU), R = .3; blade(b, Math.cos(a) * R, Math.sin(a) * R, r.range(.65, .95), .22, r.range(0, TAU), .1, [.2, .95, .2]); } });
  const clump = (k0, h, w) => b => { b.paint([k0, k0, k0], PAT.LEAF, 1, { wind: .15 }); b.at(0, h * .45, 0, { s: [w, h * .58, w] }, q => q.sphere(1, 5, 3)); };
  /** stems with whorls of little florets */
  const florets = (n, h) => b => { const r = new Rng(5); b.paint(0x7fa066, 0, 0, { wind: .1 }); for (let i = 0; i < 16; i++) blade(b, r.range(-.32, .32), r.range(-.32, .32), r.range(.2, .42), .018, r.range(0, TAU), .16); for (let i = 0; i < n; i++) { const a = i * GA, R = Math.sqrt((i + .4) / n) * .42, H = h * r.range(.78, 1.12), x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, x1 = x0 * 1.22 + r.range(-.03, .03), z1 = z0 * 1.22 + r.range(-.03, .03); b.paint(0x6f9a58, 0, 0, { wind: .12 }); blade(b, x0, z0, H * .8, .008, a, 0); for (let w = 0; w < 7; w++) { const t = .48 + w * .085, y = H * t, x = x0 + (x1 - x0) * t * t, z = z0 + (z1 - z0) * t * t, s = .034 * (1 - Math.abs(w - 2.2) * .13), k = r.range(.72, 1.12) * (.86 + w * .045); b.paint([k, k, k * 1.03], PAT.FUR, 1, { wind: .12 + .2 * t }); for (let p = 0; p < 3; p++) { const q = p / 3 * TAU + w * 1.9 + i, c = Math.cos(q), d = Math.sin(q); b.tri([x - d * s * .55, y, z + c * s * .55], [x + d * s * .55, y - .004, z - c * s * .55], [x + c * s, y + s * 1.5, z + d * s], norm([c, .5, d])); } } } };
  F('lavender', florets(30, .74), clump(.95, .72, .42));
  const tulip = (n, petals, sz, h) => b => { const r = new Rng(7); for (let i = 0; i < n; i++) { const a = i * GA, R = Math.sqrt((i + .3) / n) * .44, x = Math.cos(a) * R, z = Math.sin(a) * R, H = h * r.range(.8, 1.15), k = r.range(.85, 1.12); b.paint(0x4f8f3e, 0, 0, { wind: .1 }); blade(b, x, z, H, .025, a, 0); blade(b, x, z, H * .75, .05, a + 1, .16); b.paint([k, k, k], 0, 1, { wind: .3 }); b.at(x, H - .03, z, q => q.lathe([[0, 0], [sz, sz * .7], [sz * 1.05, sz * 1.5], [sz * .55, sz * 2.3], [0, sz * 1.7]], petals)); } };
  F('tulip', tulip(8, 6, .075, .5), clump(1, .55, .42)); F('poppy', tulip(10, 5, .085, .45), clump(1.02, .5, .44));
  F('cabbage', b => { const r = new Rng(9); for (let i = 0; i < 20; i++) { const a = i * GA, k = i / 20, R = .12 + .3 * k, h = .34 * (1 - k * .7), c = .8 + .28 * (1 - k); b.paint([c, c, c], 0, 1); const d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], w = .1 + .1 * k; b.quad(add(mul(s, -w * .5), [d[0] * .05, .02, d[2] * .05]), add(mul(s, w * .5), [d[0] * .05, .02, d[2] * .05]), add(add(mul(d, R), mul(s, w)), [0, h, 0]), add(add(mul(d, R), mul(s, -w)), [0, h, 0]), norm([d[0] * .7, 1, d[2] * .7])); } b.paint([1.05, 1.05, .95], 0, 1); b.ball(0, .2, 0, .17, 8, 5); }, b => { b.paint([1, 1, .96], PAT.LEAF, 1); b.ball(0, .16, 0, [.36, .24, .36], 6, 4); });
  F('sunflower', b => { const r = new Rng(2); for (let i = 0; i < 2; i++) { const x = i * .36 - .18, z = (i % 2) * .3 - .15, h = 1.35 + i * .25; b.paint(0x5b8f3a, 0, 0, { wind: .15 }); b.tube([[x, 0, z], [x + .03, h * .6, z], [x, h, z + .05]], .03, 4); for (let j = 0; j < 4; j++) { const a = j * 1.8 + i, y = h * (.3 + j * .13); b.quad([x, y, z], [x + Math.cos(a) * .2 - Math.sin(a) * .1, y + .1, z + Math.sin(a) * .2 + Math.cos(a) * .1], [x + Math.cos(a) * .4, y, z + Math.sin(a) * .4], [x + Math.cos(a) * .2 + Math.sin(a) * .1, y + .1, z + Math.sin(a) * .2 - Math.cos(a) * .1], [0, 1, 0]); } b.at(x, h, z + .05, { pitch: 1.1, s: 1 }, q => { for (let p = 0; p < 14; p++) { const a = p / 14 * TAU, k = r.range(.9, 1.1); q.paint([k, k, k], 0, 1, { wind: .3 }); q.quad([Math.cos(a - .15) * .12, 0, Math.sin(a - .15) * .12], [Math.cos(a - .1) * .24, .03, Math.sin(a - .1) * .24], [Math.cos(a) * .33, 0, Math.sin(a) * .33], [Math.cos(a + .2) * .2, .03, Math.sin(a + .2) * .2], [0, 1, 0]); } q.paint(0x5a3719, 0, 0, { wind: .3 }); q.lathe([[.15, -.02], [.14, .04], [0, .06]], 9); }); } }, b => { b.paint(0x5b8f3a, 0, 0, { wind: .1 }); b.tri([-.2, 0, 0], [.2, 0, 0], [0, 1.4, 0], [0, .5, .8]); b.paint([1, 1, 1], 0, 1); b.at(0, 1.4, 0, { pitch: 1.1 }, q => { q.lathe([[.32, 0], [0, .05]], 7); q.paint(0x5a3719); q.lathe([[.14, .05], [0, .09]], 6); }); });
  F('vine', b => { b.paint(0x7a5236, PAT.WOOD); b.box(0, 0, 0, .07, .9, .07); const L = [[-.28, .72, 0, .3], [.05, .78, .04, .33], [.35, .7, 0, .3]]; canopy(b, L, 64, .17, 4); const r = new Rng(3); for (let i = 0; i < 12; i++) { b.paint(0xffffff, 0, 2); b.ball(r.range(-.5, .5), r.range(.4, .85), r.sign() * r.range(.24, .33), .055, 5, 3); } }, b => { b.paint([.86, .86, .82], PAT.LEAF, 1, { ao: .85 }); b.ball(0, .62, 0, [.62, .38, .34], 6, 4); }, 620, 45);
  F('corn', b => { const r = new Rng(4); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, k = r.range(.75, 1.15); b.paint([k, k * .96, k * .8], PAT.LEAF, 1, { wind: .12 }); b.at(Math.cos(a) * .27, 0, Math.sin(a) * .27, { roll: Math.cos(a) * .22, pitch: -Math.sin(a) * .22 }, q => { blade(q, 0, 0, r.range(1, 1.45), .06, r.range(0, TAU), .1, norm([Math.cos(a), .5, Math.sin(a)])); blade(q, 0, 0, r.range(.7, 1), .05, r.range(0, TAU), .4, norm([Math.cos(a), .5, Math.sin(a)])); }); } b.paint([1.1, .9, .6], 0, 1); b.at(0, .72, 0, q => q.lathe([[.1, -.05], [.12, 0], [.09, .07]], 7)); }, b => { b.paint([.95, .92, .8], PAT.LEAF, 1, { wind: .1 }); b.lathe([[.36, 0], [.18, .7], [.24, 1.25], [0, 1.2]], 6); });
  F('pumpkin', b => { b.paint(0x4d7d36, 0, 0); for (let i = 0; i < 7; i++) { const a = i * GA, R = .5; b.at(Math.cos(a) * R, .1, Math.sin(a) * R, { yaw: a, pitch: .2 }, q => q.lathe([[.17, 0], [0, .05]], 6)); } const P = 8; for (let i = 0; i < P; i++) { const a = i / P * TAU; b.paint([1, 1, 1], 0, 1); b.at(Math.cos(a) * .15, .24, Math.sin(a) * .15, { yaw: -a, s: [.17, .24, .15] }, q => q.sphere(1, 7, 6, t => .6 + .4 * t)); } b.paint(0x5d6f2e); b.tube([[0, .42, 0], [.02, .52, 0], [.08, .6, 0]], [.045, .035, .03], 5); }, b => { b.paint([1, 1, 1], 0, 1); b.ball(0, .23, 0, [.33, .25, .33], 8, 5); }, 520, 70);
  // straw & props of the fields
  lib.add('bale', [b => b.at(0, .62, -.55, { pitch: PI / 2 }, q => { q.paint(0xe3c25a, PAT.WICKER); q.lathe([[0, 0], [.62, 0], [.62, 1.15], [0, 1.15]], 16); q.paint(0xb8913a); q.lathe([[.3, 1.155], [.34, 1.165], [.36, 1.155]], 14); })], { max: 700 });
  lib.add('haystack', [b => { b.paint(0xe0bf62, PAT.WICKER); b.lathe([[1, 0], [1.15, .5], [.95, 1.3], [.45, 2.1], [0, 2.5]], 14); b.paint(0x8a6238, PAT.WOOD); b.lathe([[.04, 2.3], [.04, 2.9]], 5); }], { max: 700 });
  lib.add('scarecrow', b => { b.paint(0x7a5236, PAT.WOOD); b.box(0, 0, 0, .1, 1.7, .1); b.beam([-.75, 1.35, 0], [.75, 1.35, 0], .08); b.paint(0x3f7fb5, PAT.SPOTS); b.box(0, .8, 0, .55, .65, .3, .04); b.beam([-.7, 1.35, 0], [.7, 1.35, 0], .19); b.paint(0xe9c98a); b.ball(0, 1.72, 0, .22); b.paint(0xc98f35, PAT.WICKER); b.at(0, 1.84, 0, q => q.lathe([[.42, 0], [.24, .06], [.18, .3], [0, .34]], 12)); }, { max: 260 });
  const rock = (seed, s) => b => { const r = new Rng(seed); b.paint([1, 1, 1], PAT.ROCK, 1); const n = 8, m = 5, pt = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * TAU + j * .3, t = -PI / 2 + PI * j / m, R = s * r.range(.8, 1.12); pt.push([Math.cos(a) * Math.cos(t) * R, Math.sin(t) * R * .72 + s * .3, Math.sin(a) * Math.cos(t) * R]); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = pt[j * n + i], c = pt[j * n + (i + 1) % n], d = pt[(j + 1) * n + (i + 1) % n], e = pt[(j + 1) * n + i], k = r.range(.88, 1.1); b.col = [k, k, k]; b.quad(a, e, d, c); } };
  lib.add('rock', [rock(1, .5)], { max: 420 }); lib.add('rock2', [rock(5, .5)], { max: 420 });
  lib.add('drystone', [b => { const r = new Rng(3); for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const k = r.range(.82, 1.12); b.paint([k, k, k], PAT.ROCK, 1, { ao: .7 + row * .15 }); b.at((i - 1.5) * .52 + (row % 2) * .2, row * .24 + .1, r.range(-.05, .05), { yaw: r.range(-.4, .4), roll: r.range(-.2, .2), s: [.34, .2, .27] }, q => q.sphere(1, 6, 4)); } }, b => { b.paint([.95, .95, .95], PAT.ROCK, 1); b.at(0, .3, 0, { s: [1.05, .42, .28] }, q => q.sphere(1, 6, 4)); }], { d: [90], max: 600 });
  lib.add('mushroom', b => { for (const [x, z, s] of [[0, 0, 1], [.2, .1, .7], [-.12, .18, .55]]) b.at(x, 0, z, { s }, q => { q.paint(0xf4ead6); q.lathe([[.06, 0], [.045, .16]], 7); q.paint(0xffffff, PAT.SPOTS, 1); q.at(0, .14, 0, w => w.lathe([[.16, 0], [.15, .06], [.08, .13], [0, .15]], 10)); }); }, { max: 60, shadow: false });
}
