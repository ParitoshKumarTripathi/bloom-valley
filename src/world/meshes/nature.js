// Trees, crops, flowers, rocks.  tint 1 = instance colour A (foliage / petals), tint 2 = colour B.
import { PAT, CARD } from '../../core/mesh.js';
import { Rng, noise } from '../../core/rng.js';
import { TAU, PI, norm, add, mul, cross, sub, clamp, lerp } from '../../core/math.js';

const GA = 2.399963, golden = (i, n, turn) => { const t = 1 - 2 * (i + .5) / n, a = i * GA + turn, q = Math.sqrt(1 - t * t); return [q * Math.cos(a), t, q * Math.sin(a)]; };
/** Foliage: twig cards reaching out from inside each lobe (or, far away, whole clumps lying on it), shaded by how deep in the crown they sit. */
export function canopy(b, lobes, cards, size, seed, { pic = CARD.BEECH, clump = false, seg = 2, tint = 1, wind = .22, droop = .16, up = 1 } = {}) {
  const r = new Rng(seed); let y0 = 1e9, y1 = -1e9, area = 0; const mid = [0, 0, 0]; for (const [x, y, z, R] of lobes) { y0 = Math.min(y0, y - R); y1 = Math.max(y1, y + R); area += R * R; } for (const [x, y, z, R] of lobes) { mid[0] += x * R * R / area; mid[1] += y * R * R / area; mid[2] += z * R * R / area; }
  const deep = p => Math.max(...lobes.map(o => 1 - Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) / o[3])), reach = Math.max(...lobes.map(o => Math.hypot(o[0] - mid[0], o[1] - mid[1], o[2] - mid[2]) + o[3]));
  for (const [x, y, z, R] of lobes) { const n = Math.max(1, Math.round(cards * R * R / area));
    for (let i = 0; i < n; i++) {
      const d = golden(i, n, seed + x * 3), s = size * r.range(.78, 1.24), R1 = R * (r.next() < .28 ? r.range(.45, .8) : r.range(.92, 1.14)), J = k => [r.range(-k, k), r.range(-k, k), r.range(-k, k)];
      const tip = add([x, y, z], mul(d, R1)); if (deep(tip) > (clump ? .30 : .42)) continue; const e = clamp(1 - Math.max(0, deep(tip)) * 1.9), h = (tip[1] - y0) / (y1 - y0), out = mul(sub(tip, mid), 1 / reach), k = r.range(.86, 1.12);
      b.paint([k * r.range(.95, 1.06), k, k * r.range(.88, 1.05)], PAT.LEAF, tint, { wind, ao: (.22 + .78 * e) * (.58 + .42 * h) * r.range(.82, 1) }); const N = norm(add(add(mul(d, .7), mul(out, .8)), [0, .28, 0]));
      if (clump) { const f = norm(add(d, J(.55))), a = norm(cross(f, J(1))); b.card(add(tip, mul(a, -s * .5)), a, f, s, s, N, pic, { seg: 1, droop: 0 }); }
      else { const q = norm(cross(d, J(1))), a = norm(add(add(mul(d, .62), mul(q, .72)), add(J(.25), [0, .10 * up, 0]))), foot = add(tip, mul(a, -s * .78)); b.card(foot, a, norm(add(mul(d, .62), add(J(.55), [0, .48 * up, 0]))), s, s, N, pic, { seg, droop }); }
    } }
}
/** trunk, limbs to every lobe, and branches inside it */
function limbs(b, t, { seg = 9, sub = 6, thin = 1 } = {}) {
  const r = new Rng(17), H = t.h + .7, lean = [.05, -.04]; b.paint(t.bark ?? 0x84766a, PAT.BARK, 0, { ao: .85 }); const pts = [[0, -.8, 0], [0, -.02, 0], [0, .16, 0], [lean[0] * .4, H * .35, lean[1] * .4], [lean[0], H * .7, lean[1]], [lean[0] * 1.4, H * 1.12, lean[1] * .6], [lean[0], H * 1.5, 0]]; b.tube(pts, [.25, .215, .15, .122, .102, .07, .026].map(v => v * thin), seg); if (!sub) return;
  t.lobes.forEach(([x, y, z, R], i) => { const f = [lean[0], Math.min(H * (.72 + .09 * i), y - R * .25), lean[1]], to = [x * .96, y + R * .05, z * .96], m = add(mul(add(f, to), .5), [0, -.10 + r.range(-.05, .05), 0]); b.paint(t.bark ?? 0x84766a, PAT.BARK, 0, { ao: .6 }); b.tube([f, m, to], [.085, .058, .034].map(v => v * thin), Math.max(4, seg - 3));
    for (let j = 0; j < sub; j++) { const d = golden(j, sub, i * 2.1 + .6), e = add([x, y, z], mul([d[0], d[1] * .8 + .12, d[2]], R * .82)), s = add(m, mul(sub3(to, m), r.range(.35, 1))); b.tube([s, add(mul(add(s, e), .5), [r.range(-.08, .08), r.range(-.02, .12), r.range(-.08, .08)]), e], [.026, .016, .006].map(v => v * thin), 4); } });
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const trunk = (b, h, r0, r1, col = 0x7a6c60, seg = 7) => { b.paint(col, PAT.BARK, 0, { ao: .8 }); b.lathe([[r0 * 1.7, -1], [r0 * 1.35, 0], [r0, h * .22], [r1, h]], seg); };

const TREES = {
  round: { h: 1.7, pic: CARD.BEECH, lobes: [[0, 3.1, 0, 1.45], [.85, 2.55, .35, 1], [-.8, 2.7, -.3, 1.05], [.15, 2.45, -.85, .95], [-.2, 2.4, .85, .92], [.2, 4.15, .1, .95]] },
  wide: { h: 1.7, pic: CARD.MAPLE, bark: 0x7d7068, lobes: [[0, 3, 0, 1.3], [1.35, 2.75, .2, 1.05], [-1.3, 2.85, .1, 1.1], [.3, 2.75, 1.1, .95], [-.2, 2.8, -1.15, 1], [.5, 3.55, -.2, .9]] },
  tall: { h: 1.5, pic: CARD.BIRCH, bark: 0x9a9088, lobes: [[0, 2.5, 0, 1.05], [.15, 3.7, .05, 1], [-.1, 4.8, 0, .8], [.05, 5.6, 0, .5], [.4, 2.9, -.3, .8], [-.42, 3.3, .25, .8]] },
};
/** spruce: whorls of flat boughs, long and drooping below, short and raised at the top */
const pine = (b, seed, tiers, per, { seg = 2, twin = true, wide = 1 } = {}) => {
  const r = new Rng(seed), H = 6.3; b.paint(0x6a5a4e, PAT.BARK, 0, { ao: .55 }); b.tube([[0, -1, 0], [0, .1, 0], [0, 2.6, 0], [0, H - .25, 0]], [.27, .19, .12, .02], twin ? 7 : 4);
  for (let t = 0; t < tiers; t++) { const k = (t + .35) / tiers, y = .62 + (H - 1.1) * Math.pow(k, .94), R = (1.82 * Math.pow(1 - k, .82) + .24) * (wide > 1 ? 1.06 : 1), n = Math.max(4, Math.round(per * (1 - k * .45))), a0 = t * 1.9 + r.range(0, 1);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + r.range(-.16, .16), L = R * r.range(.84, 1.14), drop = lerp(-.34, .75, Math.pow(k, 1.5)) + r.range(-.10, .10), d = norm([Math.cos(a), drop, Math.sin(a)]), foot = [Math.cos(a) * .04, y + r.range(-.12, .12), Math.sin(a) * .04], c = r.range(.84, 1.14), W = L * (.86 + .1 * k) * wide, N = norm([Math.cos(a) * .9, .55 + .3 * k, Math.sin(a) * .9]), side = [-Math.sin(a), 0, Math.cos(a)];
      b.paint([c, c, c * r.range(.92, 1.06)], PAT.LEAF, 1, { wind: .10 + .10 * k, ao: .55 + .40 * k + .05 * (i % 2) }); for (const s of twin ? [-1, 1] : [r.sign() * 1.9]) b.card(foot, add(d, [0, (s < 0 ? .10 : 0), 0]), norm(add([0, 1, 0], mul(side, s * .42))), L, W, N, CARD.SPRUCE, { seg, droop: .10 + .12 * (1 - k) }); } }
  b.paint([1.05, 1.05, 1], PAT.LEAF, 1, { ao: 1, wind: .2 }); for (const a of [0, 1.05, 2.1]) b.card([0, H - .95, 0], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], 1.05, .46, [Math.cos(a) * .5, .8, Math.sin(a) * .5], CARD.SPRUCE, { seg: 1, droop: 0 });
};
/** upright cards round a small patch: crops, reeds, tall grass */
const stand = (pic, n, h, w, { R = .2, tint = 1, wind = .22, k = 1, seed = 5, lean = .12 } = {}) => b => { const r = new Rng(seed); for (let i = 0; i < n; i++) { const a = i * (n > 2 ? GA : PI / 2) + .4, q = n > 2 ? R * Math.sqrt((i + .3) / n) : 0, c = r.range(.86, 1.14) * k; b.paint([c, c, c * r.range(.94, 1.04)], PAT.LEAF, tint, { wind, ao: 1 }); b.card([Math.cos(a * 1.7) * q, -.02, Math.sin(a * 1.7) * q], [r.range(-lean, lean), 1, r.range(-lean, lean)], [Math.cos(a), 0, Math.sin(a)], h * r.range(.86, 1.14), w, norm([Math.cos(a) * .25, 1, Math.sin(a) * .25]), pic, { seg: n > 2 ? 2 : 1, droop: .06 }); } };
const bare = b => {
  const r = new Rng(4); b.paint(0x7d7068, PAT.BARK);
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
    b => { limbs(b, t); canopy(b, t.lobes, 820, .72, 3, { pic: t.pic }); },
    b => { limbs(b, t, { seg: 6, sub: 2 }); canopy(b, t.lobes, 380, .98, 3, { pic: t.pic, seg: 1, droop: 0 }); },
    b => { limbs(b, t, { seg: 4, sub: 0 }); canopy(b, t.lobes, 130, 1.22, 3, { pic: CARD.CLUMP, clump: true }); },
    b => { b.paint(0x7a6c60, 0); b.lathe([[.2, -.5], [.14, t.h + .6]], 3); canopy(b, t.lobes.slice(0, 4).map(([x, y, z, R]) => [x * .8, y, z * .8, R * 1.06]), 30, 1.72, 3, { pic: CARD.CLUMP, clump: true }); }], { ...T, d: [26, 85, 210], max: 1100 });
  lib.add('willow', [b => { const t = { h: 2.1, lobes: [[0, 3.4, 0, 1.5], [.8, 3.1, .3, 1.1], [-.8, 3.1, -.3, 1.1]] }; limbs(b, t); canopy(b, t.lobes, 200, .8, 9, { pic: CARD.BIRCH }); const r = new Rng(8);
    for (let i = 0; i < 210; i++) { const a = i * GA, R = r.range(1.0, 2.0), y = 4.05 - R * .42, l = r.range(1.3, 2.5), k = r.range(.85, 1.12); b.paint([k, k, k * .95], PAT.LEAF, 1, { wind: .5, ao: .6 + .2 * R }); b.card([Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a) * .16, -1, Math.sin(a) * .16], norm([Math.cos(a + r.range(-1, 1)), .1, Math.sin(a + r.range(-1, 1))]), l, .55, norm([Math.cos(a), .5, Math.sin(a)]), CARD.BIRCH, { droop: .04 }); } },
    b => { limbs(b, { h: 2.1, lobes: [] }, { seg: 4, sub: 0 }); canopy(b, [[0, 3.1, 0, 1.8], [0, 2, 0, 1.9]], 34, 1.7, 9, { pic: CARD.CLUMP, clump: true }); }], { ...T, d: [70], max: 900 });
  for (const [n, s] of [['pine', 1], ['pine2', 7]]) lib.add(n, [b => pine(b, s, 13, 9), b => pine(b, s, 12, 9, { seg: 1, twin: false, wide: 1.2 }), b => pine(b, s, 9, 7, { seg: 1, twin: false, wide: 1.5 }), b => pine(b, s, 6, 6, { seg: 1, twin: false, wide: 2 })], { ...T, d: [30, 95, 230], max: 1100 });
  lib.add('bare', [bare], { max: 420 });
  const bushL = [[0, .5, 0, .62], [.5, .4, .15, .48], [-.45, .42, -.1, .5], [.1, .4, .45, .42]];
  const twigsUp = b => { b.paint(0x6a5a4c, PAT.BARK, 0, { ao: .5 }); for (let i = 0; i < 7; i++) { const a = i * GA; b.tube([[Math.cos(a) * .05, -.1, Math.sin(a) * .05], [Math.cos(a) * .22, .3, Math.sin(a) * .22], [Math.cos(a) * .5, .62, Math.sin(a) * .5]], [.022, .015, .006], 4); } };
  lib.add('bush', [b => { twigsUp(b); canopy(b, bushL, 150, .46, 5, { pic: CARD.BIRCH }); }, b => canopy(b, bushL, 34, .68, 5, { pic: CARD.CLUMP, clump: true }), b => canopy(b, bushL.slice(0, 1).map(([x, y, z]) => [x, y, z, .75]), 7, 1.1, 5, { pic: CARD.CLUMP, clump: true })], { ...T, d: [24, 80], max: 620 });
  lib.add('bloombush', [b => { twigsUp(b); canopy(b, bushL, 110, .46, 5, { pic: CARD.BIRCH }); canopy(b, bushL.map(([x, y, z, R]) => [x, y, z, R * 1.1]), 30, .34, 11, { pic: CARD.BLOOMCLUMP, clump: true, tint: 2 }); }, b => { canopy(b, bushL, 18, .72, 5, { pic: CARD.CLUMP, clump: true }); canopy(b, bushL.map(([x, y, z, R]) => [x, y, z, R * 1.08]), 12, .4, 11, { pic: CARD.BLOOMCLUMP, clump: true, tint: 2 }); }], { ...T, d: [40], max: 400 });
  lib.add('reeds', [stand(CARD.GRASS, 9, 1.35, 1.15, { R: .6, k: .95 }), stand(CARD.GRASS, 3, 1.3, 1.4, { R: .4 })], { ...T, d: [55], max: 420 });
  lib.add('grass', [stand(CARD.GRASS, 4, .40, .52, { R: .3, wind: .14, k: .8 })], { ...T, max: 60, shadow: false });
  lib.add('wildflower', [stand(CARD.DAISY, 4, .36, .46, { R: .34, wind: .16 })], { ...T, max: 90, shadow: false });
  // ---- crops (about 0.8 m footprint) ----
  const F = (name, near, far, max = 520, d = 38) => lib.add('crop_' + name, [near, far], { ...T, d: [d], max });
  F('wheat', stand(CARD.WHEAT, 7, .86, .92, { R: .42 }), stand(CARD.WHEAT, 2, .84, 1.1));
  F('lavender', stand(CARD.LAVENDER, 6, .80, .86, { R: .3 }), stand(CARD.LAVENDER, 2, .8, 1)); F('tulip', stand(CARD.TULIP, 5, .60, .74, { R: .32 }), stand(CARD.TULIP, 2, .6, .95)); F('poppy', stand(CARD.TULIP, 5, .54, .74, { R: .34, wind: .3 }), stand(CARD.TULIP, 2, .56, .95));
  F('cabbage', b => { const r = new Rng(9); for (let i = 0; i < 20; i++) { const a = i * GA, k = i / 20, R = .12 + .3 * k, h = .34 * (1 - k * .7), c = .8 + .28 * (1 - k); b.paint([c, c, c], 0, 1); const d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], w = .1 + .1 * k; b.quad(add(mul(s, -w * .5), [d[0] * .05, .02, d[2] * .05]), add(mul(s, w * .5), [d[0] * .05, .02, d[2] * .05]), add(add(mul(d, R), mul(s, w)), [0, h, 0]), add(add(mul(d, R), mul(s, -w)), [0, h, 0]), norm([d[0] * .7, 1, d[2] * .7])); } b.paint([1.05, 1.05, .95], 0, 1); b.ball(0, .2, 0, .17, 8, 5); }, b => { b.paint([1, 1, .96], PAT.LEAF, 1); b.ball(0, .16, 0, [.36, .24, .36], 6, 4); });
  F('sunflower', b => { const r = new Rng(2); for (let i = 0; i < 2; i++) { const x = i * .36 - .18, z = (i % 2) * .3 - .15, h = 1.35 + i * .25; b.paint(0x5b8f3a, 0, 0, { wind: .15 }); b.tube([[x, 0, z], [x + .03, h * .6, z], [x, h, z + .05]], .03, 4); for (let j = 0; j < 4; j++) { const a = j * 1.8 + i, y = h * (.3 + j * .13); b.quad([x, y, z], [x + Math.cos(a) * .2 - Math.sin(a) * .1, y + .1, z + Math.sin(a) * .2 + Math.cos(a) * .1], [x + Math.cos(a) * .4, y, z + Math.sin(a) * .4], [x + Math.cos(a) * .2 + Math.sin(a) * .1, y + .1, z + Math.sin(a) * .2 - Math.cos(a) * .1], [0, 1, 0]); } b.at(x, h, z + .05, { pitch: 1.1, s: 1 }, q => { for (let p = 0; p < 14; p++) { const a = p / 14 * TAU, k = r.range(.9, 1.1); q.paint([k, k, k], 0, 1, { wind: .3 }); q.quad([Math.cos(a - .15) * .12, 0, Math.sin(a - .15) * .12], [Math.cos(a - .1) * .24, .03, Math.sin(a - .1) * .24], [Math.cos(a) * .33, 0, Math.sin(a) * .33], [Math.cos(a + .2) * .2, .03, Math.sin(a + .2) * .2], [0, 1, 0]); } q.paint(0x5a3719, 0, 0, { wind: .3 }); q.lathe([[.15, -.02], [.14, .04], [0, .06]], 9); }); } }, b => { b.paint(0x5b8f3a, 0, 0, { wind: .1 }); b.tri([-.2, 0, 0], [.2, 0, 0], [0, 1.4, 0], [0, .5, .8]); b.paint([1, 1, 1], 0, 1); b.at(0, 1.4, 0, { pitch: 1.1 }, q => { q.lathe([[.32, 0], [0, .05]], 7); q.paint(0x5a3719); q.lathe([[.14, .05], [0, .09]], 6); }); });
  F('vine', b => { b.paint(0x7a5236, PAT.WOOD); b.box(0, 0, 0, .07, .9, .07); const L = [[-.28, .72, 0, .3], [.05, .78, .04, .33], [.35, .7, 0, .3]]; canopy(b, L, 64, .42, 4, { pic: CARD.MAPLE, seg: 1 }); const r = new Rng(3); for (let i = 0; i < 7; i++) { b.paint([.62, .62, .62], 0, 2); const x = r.range(-.5, .5), y = r.range(.48, .85), z = r.sign() * r.range(.24, .33); for (let k = 0; k < 9; k++) { const q = (1 - k / 9) * .05 + .008; b.ball(x + Math.cos(k * GA) * q, y - k * .017, z + Math.sin(k * GA) * q, .021, 5, 3); } } }, b => canopy(b, [[0, .62, 0, .46]], 7, .82, 4, { pic: CARD.CLUMP, clump: true }), 620, 26);
  F('corn', b => { stand(CARD.GRASS, 7, 1.5, .95, { R: .34, wind: .16 })(b); b.paint([1.15, 1, .75], 0, 1); for (const [x, z] of [[.1, .08], [-.12, -.05]]) b.at(x, .72, z, { roll: x * 2 }, q => q.lathe([[.0, -.1], [.032, -.07], [.036, .05], [.012, .13], [0, .14]], 7)); }, stand(CARD.GRASS, 2, 1.42, 1.15));
  F('pumpkin', b => { b.paint(0x4d7d36, 0, 0); for (let i = 0; i < 7; i++) { const a = i * GA, R = .5; b.paint([1, 1, 1], PAT.LEAF, 0, { wind: .1 }); b.col = [.20, .36, .13]; b.card([Math.cos(a) * .1, .05, Math.sin(a) * .1], [Math.cos(a), .35, Math.sin(a)], [0, 1, 0], .62, .62, [0, 1, 0], CARD.MAPLE, { droop: .3 }); } const P = 8; for (let i = 0; i < P; i++) { const a = i / P * TAU; b.paint([1, 1, 1], 0, 1); b.at(Math.cos(a) * .15, .24, Math.sin(a) * .15, { yaw: -a, s: [.17, .24, .15] }, q => q.sphere(1, 10, 9, t => .55 + .45 * t)); } b.paint(0x5d6f2e); b.tube([[0, .42, 0], [.02, .52, 0], [.08, .6, 0]], [.045, .035, .03], 5); }, b => { b.paint([1, 1, 1], 0, 1); b.ball(0, .23, 0, [.33, .25, .33], 8, 5); }, 520, 70);
  // straw & props of the fields
  lib.add('bale', [b => b.at(0, .62, -.55, { pitch: PI / 2 }, q => { q.paint(0xe3c25a, PAT.WICKER); q.lathe([[0, 0], [.62, 0], [.62, 1.15], [0, 1.15]], 16); q.paint(0xb8913a); q.lathe([[.3, 1.155], [.34, 1.165], [.36, 1.155]], 14); })], { max: 700 });
  lib.add('haystack', [b => { b.paint(0xe0bf62, PAT.WICKER); b.lathe([[1, 0], [1.15, .5], [.95, 1.3], [.45, 2.1], [0, 2.5]], 14); b.paint(0x8a6238, PAT.WOOD); b.lathe([[.04, 2.3], [.04, 2.9]], 5); }], { max: 700 });
  lib.add('scarecrow', b => { b.paint(0x7a5236, PAT.WOOD); b.box(0, 0, 0, .1, 1.7, .1); b.beam([-.75, 1.35, 0], [.75, 1.35, 0], .08); b.paint(0x3f7fb5, PAT.SPOTS); b.box(0, .8, 0, .55, .65, .3, .04); b.beam([-.7, 1.35, 0], [.7, 1.35, 0], .19); b.paint(0xe9c98a); b.ball(0, 1.72, 0, .22); b.paint(0xc98f35, PAT.WICKER); b.at(0, 1.84, 0, q => q.lathe([[.42, 0], [.24, .06], [.18, .3], [0, .34]], 12)); }, { max: 260 });
  const rock = (seed, s, n = 20, m = 13) => b => { b.paint([1, 1, 1], PAT.ROCK, 1); const P = (i, j) => { const a = i / n * TAU, t = -PI / 2 + PI * j / m, d = [Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)]; let R = 1; for (let k = 0; k < 7; k++) { const g = golden(k, 7, seed * 1.7), c = d[0] * g[0] + d[1] * g[1] + d[2] * g[2], cut = .80 + .11 * Math.sin(seed * 3.1 + k * 2.3); if (c > .01) R = Math.min(R, cut / c + Math.max(0, .95 - c) * .10); } R *= .93 + .16 * (noise3(d[0] * 2.1 + seed * 5 + 20, d[1] * 2.1 + 20, d[2] * 2.1 + 20) - .5) * 2 + .05 * (noise3(d[0] * 6 + 40, d[1] * 6 + 40, d[2] * 6 + seed + 40) - .5) * 2; return [d[0] * R * s, d[1] * R * s * .74 + s * .3, d[2] * R * s]; }; const o = b.p.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = P(i, j), u = sub(P(i + 1, j), P(i - 1, j)), v = sub(P(i, Math.min(m, j + 1)), P(i, Math.max(0, j - 1))), N = j === 0 ? [0, -1, 0] : j === m ? [0, 1, 0] : norm(cross(v, u)); b.v(p, N, clamp(.55 + p[1] / s * .5)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; b.i.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); } };
  const noise3 = (x, y, z) => { const i = Math.floor(z), f = z - i, k = f * f * (3 - 2 * f); return noise(x, y, i) * (1 - k) + noise(x, y, i + 1) * k; };
  lib.add('rock', [rock(1, .5), rock(1, .5, 9, 6)], { d: [45], max: 420 }); lib.add('rock2', [rock(5, .5), rock(5, .5, 9, 6)], { d: [45], max: 420 });
  lib.add('drystone', [b => { const r = new Rng(3); for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const k = r.range(.82, 1.12); b.paint([k, k, k], PAT.ROCK, 1, { ao: .7 + row * .15 }); b.at((i - 1.5) * .52 + (row % 2) * .2, row * .24 + .1, r.range(-.05, .05), { yaw: r.range(-.4, .4), roll: r.range(-.2, .2), s: [.34, .2, .27] }, q => q.sphere(1, 6, 4)); } }, b => { b.paint([.95, .95, .95], PAT.ROCK, 1); b.at(0, .3, 0, { s: [1.05, .42, .28] }, q => q.sphere(1, 6, 4)); }], { d: [90], max: 600 });
  lib.add('mushroom', b => { for (const [x, z, s] of [[0, 0, 1], [.2, .1, .7], [-.12, .18, .55]]) b.at(x, 0, z, { s }, q => { q.paint(0xf4ead6); q.lathe([[.06, 0], [.045, .16]], 7); q.paint(0xffffff, PAT.SPOTS, 1); q.at(0, .14, 0, w => w.lathe([[.16, 0], [.15, .06], [.08, .13], [0, .15]], 10)); }); }, { max: 60, shadow: false });
}
