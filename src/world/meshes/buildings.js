// Village architecture. tint 1 = roof colour, tint 2 = wall colour.
import { PAT, CARD } from '../../core/mesh.js';
import { Rng } from '../../core/rng.js';
import { TAU, PI, norm, add, mul, lerp } from '../../core/math.js';
import { trackPoint, DECK_Y, BRIDGE, bridgeY } from '../terrain.js';

const OAK = 0x6d452b, OAKL = 0x8a5a36, STONE = 0xd9bf94, GREY = 0xb8ae9f;

/** a framed glowing window on the +z face at (x,y,z) */
function win(b, x, y, z, w = .62, h = .8, shutters = true) {
  b.paint(0xfdf6e6, PAT.NONE); b.box(x, y - .06, z, w + .16, h + .12, .1);
  b.paint(0x8fc1d8, PAT.GLASS, 0, { emi: 1 }); b.quad([x - w / 2, y, z + .056], [x + w / 2, y, z + .056], [x + w / 2, y + h, z + .056], [x - w / 2, y + h, z + .056], [0, 0, 1]);
  b.paint(0xfdf6e6); b.box(x, y, z + .05, .05, h, .04); b.box(x, y + h * .5 - .025, z + .05, w, .05, .04); b.box(x, y - .12, z + .04, w + .3, .08, .2);
  if (shutters) { b.paint([.86, .86, .86], PAT.PLANK, 1); b.box(x - w / 2 - .2, y - .04, z + .02, .24, h + .08, .07); b.box(x + w / 2 + .2, y - .04, z + .02, .24, h + .08, .07); }
}
function flowerbox(b, x, y, z, w = .7) {
  b.paint(OAKL, PAT.WOOD); b.box(x, y, z + .12, w, .16, .2); const r = new Rng(x * 91 + y * 17 | 0);
  const hue = r.pick([0xd8364e, 0xe86a92, 0xf2f0ea, 0xc05ab0, 0xe8a030]); b.paint(0x3a2a1e, PAT.SOIL); b.box(x, y + .155, z + .12, w - .06, .02, .15);
  for (let i = 0; i < 7; i++) { const u = x + (i / 6 - .5) * (w - .1), k = r.range(.85, 1.1), t = r.range(-.5, .5); b.paint([.36 * k, .54 * k, .22 * k], PAT.LEAF, 0, { wind: .06 }); b.card([u, y + .15, z + .12], [t, .55, r.range(.5, 1.1)], [r.range(-.4, .4), .8, .6], .30, .28, [0, .6, .8], CARD.BIRCH, { droop: .5 }); b.paint(hue, PAT.LEAF, 0, { wind: .06 }); b.card([u + .02, y + .13, z + .12 + r.range(-.03, .05)], [t * .5, 1, r.range(.1, .5)], [r.range(-.5, .5), .2, 1], .30, .26, [0, .5, .85], CARD.BLOSSOM, { droop: .1 }); }
}
function door(b, x, z, h = 1.65, w = .95) {
  b.paint(GREY, PAT.STONE); b.box(x, -.25, z + .28, w + .5, .32, .6); b.box(x, -.4, z + .5, w + .8, .3, .8);
  b.paint(OAK, PAT.WOOD); b.box(x - w / 2 - .06, 0, z, .14, h + .1, .18); b.box(x + w / 2 + .06, 0, z, .14, h + .1, .18); b.box(x, h, z, w + .3, .16, .2);
  b.paint([.8, .8, .8], PAT.PLANK, 1); b.box(x, .07, z, w, h - .07, .1); b.paint(0xf2c14b, PAT.METAL); b.ball(x + w * .33, h * .48, z + .08, .05, 6, 4);
  b.paint(0xffd98a, PAT.GLASS, 0, { emi: 1 }); b.quad([x - .2, h * .62, z + .06], [x + .2, h * .62, z + .06], [x + .2, h * .86, z + .06], [x - .2, h * .86, z + .06], [0, 0, 1]);
}
function lantern(b, x, y, z) { b.paint(0x3a3a40, PAT.METAL); b.beam([x, y + .3, z - .2], [x, y + .3, z], .04); b.box(x, y + .2, z, .2, .06, .2); b.paint(0xffd27a, PAT.GLOW, 0, { emi: 1 }); b.box(x, y, z, .14, .2, .14); }
/** gabled roof along x: length L, half-depth D, rise R, with overlapping tile courses */
function gable(b, L, D, R, y, { over = .42, end = .38, thick = .13 } = {}) {
  const k = R / D, W = D + over, l = L / 2 + end, nx = Math.max(2, Math.round(l * 1.4)), sag = u => -.05 * (1 - (2 * u - 1) ** 2) * Math.min(1, L / 6) + .012 * Math.sin(u * 17 + L * 5);   // old roofs sag a little
  for (const s of [1, -1]) {
    const n = norm([0, D, R * s]), P = (i, t) => { const u = i / nx, z = W * (1 - t) * s; return [lerp(-l, l, u), y + R - Math.abs(z) * k + thick + sag(u) * (.4 + .6 * t), z]; }; b.paint([1, 1, 1], PAT.TILE, 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { b.ao = j ? 1 : .94; b.quad(P(i, j / 2), P(i + 1, j / 2), P(i + 1, (j + 1) / 2), P(i, (j + 1) / 2), n); }
    b.paint([.45, .42, .40], PAT.TILE, 1); for (let i = 0; i < nx; i++) { const A = P(i, 0), B = P(i + 1, 0); b.quad([A[0], A[1] - .045, A[2]], [B[0], B[1] - .045, B[2]], B, A, [0, 0, s]); }
    b.paint(OAK, PAT.WOOD, 0, { ao: .7 }); b.beam([-l, y + R - W * k + thick - .10, W * s - .03 * s], [l, y + R - W * k + thick - .10, W * s - .03 * s], .05, .14); for (const e of [-1, 1]) { b.beam([e * l, y + R + .01, 0], [e * l, y + R - W * k + .01, W * s], .07, .24); b.quad([e * l, y + R + thick, 0], [e * l, y + R - W * k + thick, W * s], [e * l, y + R - W * k, W * s], [e * l, y + R, 0], [e, 0, 0]); }
    b.paint(OAK, PAT.WOOD, 0, { ao: .55 }); b.quad([-l, y + R - .02, 0], [l, y + R - .02, 0], [l, y + R - W * k - .02, W * s], [-l, y + R - W * k - .02, W * s], norm([0, -D, -R * s]));
  }
  const m = Math.max(3, Math.round(l * 2 / .36)); for (let i = 0; i < m; i++) { const a = lerp(-l, l, i / m), c = lerp(-l, l, (i + 1.08) / m), v = .86 + .2 * ((i * 37 % 11) / 10); b.paint([v, v, v], PAT.TILE, 1); b.tube([[a, y + R + thick - .035 + sag(i / m), 0], [c, y + R + thick - .02 + sag((i + 1) / m), 0]], [.115, .10], 8); }   // ridge tiles
}
function chimney(b, x, y, z, h) { b.paint(0xb9694a, PAT.BRICK); b.box(x, y, z, .62, h, .62); b.paint(GREY, PAT.STONE); b.box(x, y + h, z, .76, .14, .76); b.paint(0xc9714b); b.at(x, y + h + .14, z, q => q.lathe([[.17, 0], [.13, .32], [.09, .32]], 8)); }

function house(b, { w = 6.2, d = 4.6, h = 3, rise = 2.9, cross = 0, timber = true, dorm = false, two = false, brick = false, seed = 1 }) {
  const W = w / 2, D = d / 2, wall = brick ? [0xc08a5e, PAT.BRICK, 0] : [0xffffff, PAT.PLASTER, 2];
  b.paint(GREY, PAT.STONE); b.boxMM(-W - .08, -2.4, -D - .08, W + .08, .28, D + .08);
  b.paint(...wall); b.boxMM(-W, .2, -D, W, h, D, 0, 'tb');
  for (const e of [-1, 1]) { b.quad([e * W, h, -D], [e * W, h, D], [e * W, h + rise, 0], [e * W, h + rise, 0], [e, 0, 0]); }
  gable(b, w, D, rise, h);
  const T = (a, c, s = .17) => { b.paint(OAK, PAT.WOOD); b.beam(a, c, s, s); };
  if (timber) for (const e of [-1, 1]) {
    const x = e * (W + .02);
    T([x, h, -D], [x, h, D]); T([x, .3, 0], [x, h + rise - .2, 0]); T([x, h + rise * .45, -D * .52], [x, h + rise * .45, D * .52], .14); T([x, h, -D * .8], [x, h + rise * .45, -D * .1], .12); T([x, h, D * .8], [x, h + rise * .45, D * .1], .12); T([x, h * .5, -D], [x, h * .5, D], .13); T([x, .3, -D], [x, h * .5, -D * .5], .12); T([x, .3, D], [x, h * .5, D * .5], .12);
    for (const s of [-1, 1]) { const z = s * (D + .02); T([-W, h - .2, z], [W, h - .2, z]); T([e * W, .3, z], [e * W, h, z], .2); if (two) T([-W, h * .52, z], [W, h * .52, z], .14); T([e * W * .98, h * .55, z], [e * W * .62, h - .1, z], .12); }
  }
  const y0 = two ? h * .56 : .95;
  for (const s of [0, PI]) b.at(0, 0, 0, { yaw: s }, q => {
    const front = s === 0, xs = w > 5.5 ? [-W * .62, W * .62] : [-W * .55, W * .55];
    for (const x of xs) { if (front && cross && Math.sign(x) === Math.sign(cross)) continue; win(q, x, .95, D); if (front) flowerbox(q, x, .74, D); if (two) win(q, x, h * .58, D, .6, .74); }
    if (front) { const x = cross ? -Math.sign(cross) * .1 : 0; door(q, x, D); lantern(q, x + .8, 1.45, D + .22); if (two) win(q, 0, h * .58, D, .6, .74); } else win(q, 0, .95, D);
  });
  for (const e of [-1, 1]) b.at(0, 0, 0, { yaw: e * PI / 2 }, q => { win(q, 0, h + rise * .13, W + .02, .55, .62); if (!cross || 1) win(q, D * .5, .95, W, .55, .75, false); });
  if (cross) b.at(Math.sign(cross) * W * .46, 0, D * .55, { yaw: -PI / 2 }, q => {
    const cw = 2.5, cd = 1.25, ch = h * .86, cr = 1.75; q.paint(GREY, PAT.STONE); q.boxMM(-.2, -2.4, -cd - .06, cw + .06, .28, cd + .06); q.paint(...wall); q.boxMM(-.4, .2, -cd, cw, ch, cd, 0, 'tb'); q.quad([cw, ch, -cd], [cw, ch, cd], [cw, ch + cr, 0], [cw, ch + cr, 0], [1, 0, 0]);
    q.at(cw * .25, 0, 0, z => gable(z, cw * 1.5, cd, cr, ch, { courses: 5, over: .34, end: .3 }));
    if (timber) { const x = cw + .02; T([x, ch, -cd], [x, ch, cd]); T([x, ch, 0], [x, ch + cr - .15, 0], .13); for (const s of [-1, 1]) T([x, .3, s * cd], [x, ch, s * cd], .18); T([x, ch, -cd * .7], [x, ch + cr * .45, 0], .11); T([x, ch, cd * .7], [x, ch + cr * .45, 0], .11); }
    q.at(0, 0, 0, { yaw: PI / 2 }, z => { win(z, 0, .95, cw); flowerbox(z, 0, .74, cw); });
  });
  if (dorm) for (const x of [-W * .45, W * .45]) b.at(x, h + rise * .22, D * .72, { yaw: -PI / 2 }, q => { q.paint(...wall); q.boxMM(-1.3, -.2, -.5, .1, .8, .5, 0, 'tb'); q.quad([.1, .8, -.5], [.1, .8, .5], [.1, 1.35, 0], [.1, 1.35, 0], [1, 0, 0]); q.at(-.5, 0, 0, z => gable(z, 1.2, .5, .55, .8, { courses: 3, over: .16, end: .16, thick: .08 })); q.at(0, 0, 0, { yaw: PI / 2 }, z => win(z, 0, .05, .1, .5, .6, false)); });
  chimney(b, -W * .55, h + rise * .35, -D * .35, rise * .95);
}
const crown = (b, r, h, n, y, courses = 8) => { const p = [[r * .97, y - .07], [r + .03, y]]; for (let i = 1; i <= courses; i++) p.push([r * Math.pow(1 - i / courses, .92) + .02, y + i / courses * h]); b.paint([1, 1, 1], PAT.TILE, 1); b.lathe(p, n); };

/** wall with an arched opening; f maps (along, up, across) → world-ish coordinates */
function archWall(b, f, u0, u1, y0, y1, spring, rad, hw, { seg = 12, sides = true } = {}) {
  const mid = (u0 + u1) / 2, pts = []; for (let i = 0; i <= seg; i++) { const a = PI - PI * i / seg; pts.push([mid + Math.cos(a) * rad, spring + Math.sin(a) * rad]); }
  const fn = (u, s) => { const a = f(u, 0, 0), c = f(u, 0, s); return norm([c[0] - a[0], 0, c[2] - a[2]]); };
  const face = (P, s) => b.quad(f(P[0][0], P[0][1], s * hw), f(P[1][0], P[1][1], s * hw), f(P[2][0], P[2][1], s * hw), f(P[3][0], P[3][1], s * hw), fn(mid, s));
  for (const s of [-1, 1]) {
    b.ao = 1; face([[u0, y0], [mid - rad, y0], [mid - rad, spring], [u0, spring]], s); face([[mid + rad, y0], [u1, y0], [u1, spring], [mid + rad, spring]], s);
    face([[u0, spring], [mid - rad, spring], [mid - rad, y1], [u0, y1]], s); face([[mid + rad, spring], [u1, spring], [u1, y1], [mid + rad, y1]], s);
    for (let i = 0; i < seg; i++) face([[pts[i][0], pts[i][1]], [pts[i + 1][0], pts[i + 1][1]], [pts[i + 1][0], y1], [pts[i][0], y1]], s);
    // proud ring of voussoirs
    const c0 = b.col; for (let i = 0; i < seg; i++) { const a0 = PI - PI * i / seg, a1 = PI - PI * (i + 1) / seg, R = rad + .62, o = s * (hw + .1), k = i % 2 ? 1.06 : .96; b.col = c0.map(c => c * k); const P = (a, r, w) => f(mid + Math.cos(a) * r, spring + Math.sin(a) * r, w); b.emi = 1.01 / 255; b.quad(P(a0, rad, o), P(a1, rad, o), P(a1, R, o), P(a0, R, o), fn(mid, s), true); b.emi = 0; const up = f(mid + Math.cos(a0), spring + Math.sin(a0), 0), z = f(mid, spring, 0); b.quad(P(a0, R, o), P(a1, R, o), P(a1, R, s * hw), P(a0, R, s * hw), norm([up[0] - z[0], up[1] - z[1], up[2] - z[2]])); } b.col = c0;
  }
  b.ao = .72; // intrados & jambs
  for (let i = 0; i < seg; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2 - mid, (pts[i][1] + pts[i + 1][1]) / 2 - spring], z = f(mid, spring, 0), q = f(mid - m[0], spring - m[1], 0); b.quad(f(pts[i][0], pts[i][1], -hw), f(pts[i + 1][0], pts[i + 1][1], -hw), f(pts[i + 1][0], pts[i + 1][1], hw), f(pts[i][0], pts[i][1], hw), norm([q[0] - z[0], q[1] - z[1], q[2] - z[2]])); }
  for (const e of [-1, 1]) { const u = mid + e * rad, z = f(mid, 0, 0), q = f(u, 0, 0); b.quad(f(u, y0, -hw), f(u, y0, hw), f(u, spring, hw), f(u, spring, -hw), norm([z[0] - q[0], 0, z[2] - q[2]])); }
  b.ao = 1;
}
const slab = (b, f, u0, u1, y0, y1, w0, w1) => { // little oriented block in arch space
  const P = (u, y, w) => f(u, y, w), c = [P(u0, y0, w0), P(u1, y0, w0), P(u1, y0, w1), P(u0, y0, w1), P(u0, y1, w0), P(u1, y1, w0), P(u1, y1, w1), P(u0, y1, w1)];
  const ctr = mul(c.reduce(add), 1 / 8), q = (i, j, k, l) => { const m = mul(add(add(c[i], c[j]), add(c[k], c[l])), .25); b.quad(c[i], c[j], c[k], c[l], norm([m[0] - ctr[0], m[1] - ctr[1], m[2] - ctr[2]].map((v, a, A) => { const M = Math.max(...A.map(Math.abs)); return Math.abs(v) < M * .02 ? 0 : v; }))); };
  // face normals come from the frame so long thin slabs light properly
  const ax = (a, d) => norm([d[0] - a[0], d[1] - a[1], d[2] - a[2]]), U = ax(c[0], c[1]), V = [0, 1, 0], W = ax(c[0], c[3]);
  b.quad(c[0], c[1], c[5], c[4], mul(W, -1)); b.quad(c[3], c[2], c[6], c[7], W); b.quad(c[4], c[5], c[6], c[7], V); b.quad(c[0], c[1], c[2], c[3], [0, -1, 0]); b.quad(c[1], c[2], c[6], c[5], U); b.quad(c[0], c[3], c[7], c[4], mul(U, -1));
};

export const BAY = 10.4, BAYS = 15;
function viaduct(b) {
  const f = (s, y, w) => { const p = trackPoint(s, w); return [p[0], y, p[2]]; };
  const S = o => b.paint(STONE, PAT.STONE, 0, o);
  const tier = 9.2;                                       // top of the lower arcade
  for (let i = 0; i < BAYS; i++) {
    const c = (i - (BAYS - 1) / 2) * BAY, u0 = c - BAY / 2, u1 = c + BAY / 2;
    S(); archWall(b, f, u0, u1, tier, DECK_Y - .9, 16.2, 3.55, 2.3);
    if (Math.abs(c) < 58) { S({ ao: .96 }); archWall(b, f, u0, u1, -3.5, tier - .5, 4.7, 3.45, 2.7); S({ snowMask: 1 }); slab(b, f, u0, u1, tier - .5, tier, -3, 3); }
    else { S(); }
  }
  for (let i = 0; i <= BAYS; i++) { // pilasters
    const u = (i - BAYS / 2) * BAY; S(); slab(b, f, u - .85, u + .85, -4, tier - .5, -3.15, 3.15); slab(b, f, u - .72, u + .72, tier, 16, -2.65, 2.65); slab(b, f, u - .95, u + .95, 15.7, 16.1, -2.85, 2.85); slab(b, f, u - .6, u + .6, 16.1, DECK_Y - .9, -2.55, 2.55); slab(b, f, u - 1.05, u + 1.05, tier - .9, tier + .15, -3.3, 3.3);
  }
  const n = 104, L = 83;
  for (let i = 0; i < n; i++) {
    const u0 = -L + 2 * L * i / n, u1 = -L + 2 * L * (i + 1) / n; S(); slab(b, f, u0, u1, DECK_Y - .95, DECK_Y - .55, -2.9, 2.9); slab(b, f, u0, u1, DECK_Y - .55, DECK_Y - .12, -2.65, 2.65);
    if (Math.abs(u0) < 76) { const gap = s => Math.abs(u0) > 61 && Math.abs(u0) < 74 && s > 0; for (const s of [-1, 1]) if (!gap(s)) { S(); slab(b, f, u0 + .04, u1 - .04, DECK_Y - .12, DECK_Y + .55, s * 2.62 - .16, s * 2.62 + .16); slab(b, f, u0, u1, DECK_Y + .55, DECK_Y + .7, s * 2.62 - .24, s * 2.62 + .24); } }
    b.paint(0x8f7f6c, PAT.NONE, 0, { snowMask: .4 }); slab(b, f, u0, u1, DECK_Y - .14, DECK_Y - .02, -1.7, 1.7);
    for (let k = 0; k < 2; k++) { const u = u0 + (k + .3) * (u1 - u0) / 2; b.paint(0x5d432f, PAT.WOOD, 0, { snowMask: .2 }); slab(b, f, u, u + .3, DECK_Y - .03, DECK_Y + .05, -1.25, 1.25); }
    for (const s of [-1, 1]) { b.paint(0x8d8f98, PAT.METAL, 0, { snowMask: 0 }); slab(b, f, u0, u1, DECK_Y + .05, DECK_Y + .16, s * .8 - .05, s * .8 + .05); }
  }
}
function bridge(b) { // local space: x along the bridge, y absolute
  const H = BRIDGE.half, W = BRIDGE.width, E = BRIDGE.foot, n = 24, S = o => b.paint(0xdcc49c, PAT.STONE, 0, o);
  const yT = u => bridgeY(Math.max(-H, Math.min(H, u))), arches = [[-3.3, 3.1, -.6], [4.1, 2.2, -.5]];
  const under = u => { let y = -3; for (const [c, r, s] of arches) if (Math.abs(u - c) < r) y = Math.max(y, s + Math.sqrt(r * r - (u - c) ** 2)); return y; };
  const cuts = new Set(); for (let i = 0; i <= n; i++) cuts.add(-H + 2 * H * i / n); for (const [c, r] of arches) for (let i = 0; i <= 14; i++) cuts.add(c - r * Math.cos(PI * i / 14)); const us = [...cuts].sort((a, c) => a - c);
  for (let i = 0; i < us.length - 1; i++) {
    const a = us[i], c = us[i + 1]; if (c - a < 1e-4) continue; const e = 1e-4, ua = under(a + e), uc = under(c - e), ya = yT(a), yc = yT(c);
    for (const s of [-1, 1]) { S(); b.quad([a, ua, s * W], [c, uc, s * W], [c, yc, s * W], [a, ya, s * W], [0, 0, s]); }
    S(); b.quad([a, ya, -W], [c, yc, -W], [c, yc, W], [a, ya, W], [0, 1, 0]); if (ua > -3 || uc > -3) { b.ao = .6; b.quad([a, ua, -W], [c, uc, -W], [c, uc, W], [a, ua, W], [0, -1, 0]); b.ao = 1; }
    for (const s of [-1, 1]) { S(); const z = s * (W - .12); b.quad([a, ya - .1, z + .2], [c, yc - .1, z + .2], [c, yc + .62, z + .2], [a, ya + .62, z + .2], [0, 0, 1]); b.quad([a, ya - .1, z - .2], [c, yc - .1, z - .2], [c, yc + .62, z - .2], [a, ya + .62, z - .2], [0, 0, -1]); b.quad([a, ya + .62, z - .26], [c, yc + .62, z - .26], [c, yc + .62, z + .26], [a, ya + .62, z + .26], [0, 1, 0]); }
  }
  for (const e of [-1, 1]) { S(); const a = e * H, c = e * (H + E), ya = yT(H), yc = bridgeY(H + E); b.quad([a, ya, -W], [c, yc, -W], [c, yc, W], [a, ya, W], [0, 1, 0]); for (const s of [-1, 1]) b.quad([a, -1, s * W], [c, -1, s * W], [c, yc, s * W], [a, ya, s * W], [0, 0, s]); }   // the road comes down to the lane
  S(); for (const [c, r, sp] of arches) for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const a0 = PI * i / 13, a1 = PI * (i + 1) / 13, k = i % 2 ? 1.05 : .94; b.col = [.86 * k, .77 * k, .61 * k]; const P = (a, R) => [c + Math.cos(a) * R, sp + Math.sin(a) * R, s * (W + .08)]; b.emi = 1.01 / 255; b.quad(P(a0, r), P(a1, r), P(a1, r + .5), P(a0, r + .5), [0, 0, s], true); b.emi = 0; }
  S(); b.boxMM(.0, -3, -W - .7, 1.7, .5, W + .7, .3); for (const e of [-1, 1]) for (const s of [-1, 1]) { b.box(e * H, yT(H) - 1.5, s * (W - .1), .8, 2.5, .7); b.box(e * H, yT(H) + 1, s * (W - .1), .95, .16, .85); }
}

// 4×5 pixel lettering for signboards
const FONT = { A: '0110100111111001', B: 0, H: '10011001111110011001', L: '10001000100010001111', O: '01101001100110010110', S: '01111000011000011110', M: '10011111111110011001', N: '10011101101110011001', W: '10011001111111110110', D: '11101001100110011110', R: '11101001111010101001', P: '11101001111010001000', T: '11100100010001000100' };
FONT.A = '01101001111110011001'; FONT.B = '11101001111010011110';
function write(b, text, k) { const w = text.length * 5 - 1; [...text].forEach((c, i) => { const g = FONT[c]; if (g) for (let r = 0; r < 5; r++) for (let x = 0; x < 4; x++) if (g[r * 4 + x] === '1') { let n = 1; while (x + n < 4 && g[r * 4 + x + n] === '1') n++; b.box((i * 5 + x + n / 2 - w / 2) * k, (4 - r) * k, 0, n * k, k, .006); x += n; } }); }

export function addBuildings(lib) {
  const H = (n, o) => lib.add('house_' + n, b => house(b, o), { max: 1100, foliage: true });
  H('a', { cross: 1 }); H('b', { cross: -1, w: 5.6, d: 4.4, rise: 2.7, dorm: false }); H('c', { w: 4.9, d: 4.3, h: 4.4, two: true, rise: 2.9 }); H('d', { w: 7.4, d: 4.8, dorm: true }); H('e', { w: 5.6, d: 4.3, h: 4.2, two: true, brick: true, timber: false }); H('f', { w: 5.4, d: 4.4, timber: false });
  lib.add('barn', b => { house(b, { w: 8, d: 5.4, h: 3.1, rise: 2.8, brick: false }); }, { max: 1100, foliage: true });
  lib.add('rotunda', b => { // red-roof village hall with stacked conical roofs
    b.paint(STONE, PAT.STONE); b.lathe([[4.6, -2], [4.5, .3], [4.1, .4], [4, 4.2]], 28); b.paint([.7, .7, .7], PAT.TILE, 1); b.lathe([[4, 4.05], [5.2, 3.7]], 28); crown(b, 5.2, 4.6, 28, 3.85, 9);
    for (let i = 0; i < 9; i++) b.at(0, 0, 0, { yaw: i / 9 * TAU }, q => { if (i) win(q, 0, 1.5, 4.03, .7, 1.1); else door(q, 0, 4.1, 2.2, 1.3); }); for (let i = 0; i < 4; i++) b.at(0, 5.1, 0, { yaw: i / 4 * TAU + .4 }, q => { q.paint(0xffffff, PAT.PLASTER, 2); q.boxMM(-.55, -.3, 2.2, .55, .7, 3.5, 0, 'tb'); q.tri([-.55, .7, 3.5], [.55, .7, 3.5], [0, 1.3, 3.5], [0, 0, 1]); q.at(0, 0, 2.7, { yaw: PI / 2 }, z => gable(z, 1.7, .55, .6, .7, { courses: 3, over: .18, end: .12, thick: .08 })); win(q, 0, -.05, 3.5, .5, .6, false); });
    b.paint(0xfff4e0, PAT.PLASTER); b.at(0, 7.9, 0, q => { q.lathe([[.85, 0], [.85, 1.3]], 14); }); for (let i = 0; i < 6; i++) b.at(0, 8.2, 0, { yaw: i / 6 * TAU }, q => { q.paint(0xffd98a, PAT.GLASS, 0, { emi: 1 }); q.quad([-.2, 0, .87], [.2, 0, .87], [.2, .7, .87], [-.2, .7, .87], [0, 0, 1]); }); crown(b, 1.25, 1.9, 16, 9.1, 5); b.paint(0xf2c14b, PAT.METAL); b.at(0, 10.9, 0, q => { q.cyl(.05, .04, .9, 6); q.ball(0, .9, 0, .14); });
  }, { max: 1200 });
  lib.add('belltower', b => { // yellow village
    b.paint(0xe9d9ae, PAT.STONE); b.lathe([[2.5, -2], [2.45, .5], [2.15, .7], [1.95, 7]], 22); b.paint(STONE, PAT.STONE); b.lathe([[2.35, 6.9], [2.4, 7.3], [2.4, 7.5], [0, 7.5]], 22); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.paint(0xf1e4c2, PAT.STONE); b.at(Math.cos(a) * 1.85, 7.5, Math.sin(a) * 1.85, { yaw: -a }, q => q.box(0, 0, 0, .34, 2.1, .34)); }
    b.paint(0xd9a93a, PAT.METAL); b.at(0, 7.9, 0, q => q.lathe([[.85, 0], [.62, .35], [.5, .95], [.2, 1.2], [0, 1.25]], 14)); b.paint(OAK, PAT.WOOD); b.beam([-1.8, 9.2, 0], [1.8, 9.2, 0], .2); b.paint(STONE, PAT.STONE); b.lathe([[2.15, 9.5], [2.2, 9.8], [0, 9.8]], 22); crown(b, 2.95, 4.4, 24, 9.65, 9); b.paint(0xf2c14b, PAT.METAL); b.at(0, 14, 0, q => { q.cyl(.05, .04, .8, 6); q.ball(0, .8, 0, .13); });
    for (let i = 0; i < 5; i++) b.at(0, 1.4 + i * 1.1, 0, { yaw: i * 1.35 }, q => win(q, 0, 0, 2.2 - i * .05, .5, .75, false)); door(b, 0, 2.38, 1.9);
  }, { max: 1200 });
  lib.add('lighthouse', b => { const R = y => 1.9 - y * .075, N = 7; for (let i = 0; i < N; i++) { b.paint(i % 2 ? 0x2f7fd0 : 0xffffff, PAT.PLASTER, i % 2 ? 1 : 0); b.lathe([[R(i * 1.6), i ? i * 1.6 : -2], [R(i * 1.6 + 1.6), i * 1.6 + 1.6]], 24); } const y = 11.2; b.paint(0xf4efe4); b.lathe([[1.1, y - .3], [1.75, y], [1.75, y + .18], [0, y + .18]], 24); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.paint(0xffffff, PAT.METAL); b.box(Math.cos(a) * 1.62, y + .18, Math.sin(a) * 1.62, .06, .75, .06); } b.at(0, y + .93, 0, q => q.lathe([[1.56, 0], [1.68, 0], [1.68, .07], [1.56, .07]], 24)); b.paint(0xffe9a8, PAT.GLOW, 0, { emi: 1 }); b.at(0, y + .2, 0, q => q.lathe([[.85, 0], [.85, 1.5]], 14)); b.paint(0x44506a, PAT.METAL); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.box(Math.cos(a) * .87, y + .2, Math.sin(a) * .87, .08, 1.5, .08); } b.paint(0xe2553a, PAT.TILE); b.lathe([[1.25, y + 1.65], [1.2, y + 1.8], [.5, y + 2.6], [0, y + 2.9]], 20); b.paint(0xf2c14b, PAT.METAL); b.ball(0, y + 3, 0, .17); door(b, 0, 1.88, 1.8); for (let i = 1; i < 4; i++) b.at(0, i * 2.7, 0, { yaw: i * 1.1 - 1 }, q => win(q, 0, 0, R(i * 2.7 + .3) + .02, .42, .7, false)); }, { max: 1200 });
  lib.add('snowlight', b => { // red-capped lookout on the winter hill
    b.paint(0xfbf7f0, PAT.PLASTER); b.lathe([[1.6, -2], [1.15, 7]], 18); for (const y of [2.2, 4.6]) { b.paint(0xd42a36, PAT.PLASTER); b.lathe([[1.6 - y * .05, y], [1.56 - y * .05, y + 1]], 18); } b.paint(0xd42a36, PAT.TILE); b.lathe([[1.9, 6.7], [1.25, 7.4]], 18); b.paint(0xfbf7f0, PAT.PLASTER); b.lathe([[1.1, 7.3], [1.05, 8.9]], 16); for (let i = 0; i < 6; i++) b.at(0, 7.6, 0, { yaw: i / 6 * TAU }, q => { q.paint(0xffd98a, PAT.GLASS, 0, { emi: 1 }); q.quad([-.24, 0, 1.13], [.24, 0, 1.13], [.24, .8, 1.13], [-.24, .8, 1.13], [0, 0, 1]); }); b.paint(0xd42a36, PAT.TILE); b.lathe([[1.6, 8.8], [.9, 9.9], [0, 12]], 18); b.paint(0xf2c14b, PAT.METAL); b.ball(0, 12.05, 0, .16); door(b, 0, 1.62, 1.8); }, { max: 1200 });
  lib.add('observatory', b => { b.paint(0xfdf8ec, PAT.PLASTER); b.lathe([[4.1, -2], [4, .4], [3.7, .5], [3.7, 5.2]], 28); b.paint(STONE, PAT.STONE); b.lathe([[3.7, 5], [4.05, 5.2], [4.05, 5.5], [3.6, 5.5]], 28); b.paint(0x4fc7a6, PAT.METAL, 1); const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; p.push([Math.cos(a) * 3.65, 5.5 + Math.sin(a) * 3.5]); } b.lathe(p, 28); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = []; for (let k = 0; k <= 8; k++) { const t = k / 8 * PI / 2; q.push([Math.cos(a) * Math.cos(t) * 3.68, 5.5 + Math.sin(t) * 3.53, Math.sin(a) * Math.cos(t) * 3.68]); } b.paint([.82, .82, .82], PAT.METAL, 1); b.tube(q, .07, 4); } b.paint(0xf2c14b, PAT.METAL); b.at(0, 8.95, 0, q => { q.cyl(.3, .2, .5, 10); q.ball(0, .8, 0, .28); }); b.at(0, 6.7, 1.6, { pitch: .85 }, q => { q.paint(0x35415c, PAT.METAL); q.lathe([[.42, 0], [.42, 2.6], [.55, 2.65], [.55, 3.1], [.45, 3.1], [.45, 2.7]], 14); q.paint(0xf2c14b, PAT.METAL); q.lathe([[.46, 1.1], [.46, 1.35]], 14); }); for (let i = 0; i < 8; i++) b.at(0, 0, 0, { yaw: i / 8 * TAU }, q => { if (i) win(q, 0, 1.7, 3.72, .75, 1.5); else door(q, 0, 3.8, 2.3, 1.3); }); }, { max: 1200 });
  lib.add('windmill', b => { b.paint(GREY, PAT.STONE); b.lathe([[4, -3], [3.9, .5], [3.6, .6]], 22); b.paint(0xfffaf0, PAT.PLASTER); b.lathe([[3.4, .4], [2.9, 4]], 22); b.paint(0xb4553a, PAT.WOOD); b.lathe([[2.9, 3.85], [4.1, 3.95], [4.1, 4.15], [2.8, 4.15]], 22); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.paint(OAKL, PAT.WOOD); b.box(Math.cos(a) * 3.95, 4.1, Math.sin(a) * 3.95, .1, .8, .1); } b.at(0, 4.85, 0, q => q.lathe([[3.88, 0], [4.02, 0], [4.02, .1], [3.88, .1]], 22)); b.paint(0xfffaf0, PAT.PLASTER); b.lathe([[2.8, 4.15], [2.05, 9.6]], 22); b.paint([.7, .7, .7], PAT.TILE, 1); b.lathe([[2, 9.4], [2.55, 9.4]], 22); crown(b, 2.55, 2.7, 22, 9.45, 6); b.paint(OAK, PAT.WOOD); b.beam([0, 9.7, 1], [0, 9.95, 3.1], .4); door(b, 0, 3.4, 1.9, 1.1); b.at(0, 0, 0, { yaw: 1.4 }, q => win(q, 0, 1.6, 3.2)); b.at(0, 0, 0, { yaw: -1.4 }, q => win(q, 0, 1.6, 3.2)); for (const a of [.5, -.7, 2]) b.at(0, 5.8, 0, { yaw: a }, q => win(q, 0, 0, 2.6, .55, .85)); }, { max: 1300 });
  lib.add('sails', b => { b.paint(OAK, PAT.WOOD); b.at(0, 0, 0, { pitch: PI / 2 }, q => q.lathe([[.5, -.3], [.5, .3], [.2, .7], [0, .75]], 12)); for (let i = 0; i < 4; i++) b.at(0, 0, .2, { roll: i * PI / 2 }, q => { q.paint(0x8c4a2f, PAT.WOOD); q.box(0, .2, 0, .24, 6.4, .2); q.paint(0xfff6e0, PAT.FLAG); q.box(.75, 1.3, .02, 1.1, 5, .04); q.paint(0x9a5a38, PAT.WOOD); for (let k = 0; k <= 8; k++) q.box(.68, 1.25 + k * .62, .04, 1.36, .08, .1); for (const x of [.68, 1.36]) q.box(x, 1.25, .04, .08, 5.05, .1); }); }, { max: 1300 });
  lib.add('viaduct', viaduct, { max: 1e9 }); lib.add('bridge', bridge, { max: 1e9 });
  lib.add('portal', b => { b.paint(STONE, PAT.STONE); const f = (u, y, w) => [w, y, u]; archWall(b, f, -4.6, 4.6, -3, 7, 2.3, 2.75, .8, { seg: 14 }); b.box(0, 7, 0, 2.1, .4, 9.9); b.box(0, 7.4, 0, 1.6, .5, 4, .1); for (const s of [-1, 1]) { b.box(0, -3, s * 4.7, 2.4, 10.7, 1.4); b.box(0, 7.7, s * 4.7, 2.7, .35, 1.7); b.ball(0, 8.45, s * 4.7, .5); } b.paint(0x14100f, PAT.NONE, 0, { ao: 0, snowMask: 0 }); b.quad([.6, -3, -3], [.6, -3, 3], [.6, 5.2, 3], [.6, 5.2, -3], [-1, 0, 0]); });
  lib.add('platform', b => { b.paint(STONE, PAT.STONE); b.boxMM(-6.2, -.5, 0, 6.2, .02, 3.6); b.boxMM(-6, -.95, 0, 6, -.5, 3.2); for (const x of [-5.2, -1.75, 1.75, 5.2]) { b.quad([x - .35, -.95, 3], [x + .35, -.95, 3], [x + .35, -4.2, 0], [x - .35, -4.2, 0], [0, -.6, .8]); for (const e of [-.35, .35]) b.tri([x + e, -.95, 3], [x + e, -.95, 0], [x + e, -4.2, 0], [Math.sign(e), 0, 0]); } b.paint(0xf6efe0); b.boxMM(-6.2, .02, 0, 6.2, .06, .3); for (const x of [-4.5, -1.5, 1.5, 4.5]) { b.paint(0x2f6f5c, PAT.METAL); b.box(x, 0, 3.1, .14, 2.9, .14); b.beam([x, 2.3, 3.1], [x, 2.85, 1.6], .08); } b.at(0, 0, 2.2, q => gable(q, 10.6, 1.5, .8, 2.9, { courses: 4, over: .2, end: .3 })); b.paint(OAKL, PAT.WOOD); for (const x of [-3, 3]) { b.box(x, .42, 3, 2, .08, .5); b.box(x, .5, 3.22, 2, .5, .06); b.box(x - .8, 0, 3, .1, .45, .4); b.box(x + .8, 0, 3, .1, .45, .4); } b.paint(0xfff6e0); b.box(0, 1.9, 2.6, 2.6, .5, .06); b.paint([1, 1, 1], PAT.NONE, 1); b.box(0, 1.84, 2.6, 2.74, .06, .1); b.box(0, 2.4, 2.6, 2.74, .06, .1); lantern(b, -1.7, 1.7, 2.9); lantern(b, 1.7, 1.7, 2.9); }, { max: 700 });
  for (const [id, text] of [['sign_blossom', 'BLOSSOM HALT'], ['sign_snowdrop', 'SNOWDROP HALT']]) lib.add(id, b => { b.paint(0x35261d); for (const [z, yaw] of [[2.634, 0], [2.566, PI]]) b.at(0, 2.05, z, { yaw }, q => write(q, text, .036)); }, { max: 90 });

  // ---- street furniture ----
  lib.add('lamp', b => { b.paint(0x2e3f3d, PAT.METAL); b.lathe([[.17, -.5], [.17, .15], [.08, .3], [.055, 2.3]], 8); b.box(0, 2.25, 0, .34, .06, .34); b.paint(0xffd27a, PAT.GLOW, 0, { emi: 1 }); b.box(0, 2.31, 0, .24, .34, .24, -.03); b.paint(0x2e3f3d, PAT.METAL); b.box(0, 2.65, 0, .4, .05, .4); b.at(0, 2.7, 0, q => q.lathe([[.2, 0], [.05, .2], [0, .3]], 6)); }, { max: 260 });
  lib.add('fence', b => { b.paint([1, 1, 1], PAT.PLANK, 1); for (const x of [-1, 1]) b.box(x, -.3, 0, .13, 1.15, .13, .01); b.box(0, .28, 0, 2.05, .1, .06); b.box(0, .6, 0, 2.05, .1, .06); }, { max: 300 });
  lib.add('picket', b => { b.paint(0xfffaf0, PAT.PLANK); for (let i = 0; i < 7; i++) { b.box(-.9 + i * .3, -.2, 0, .14, .82, .05); b.at(-.9 + i * .3, .62, 0, q => q.tri([-.07, 0, .025], [.07, 0, .025], [0, .1, .025], [0, 0, 1])); } b.box(0, .16, -.04, 2.05, .07, .05); b.box(0, .46, -.04, 2.05, .07, .05); }, { max: 200 });
  lib.add('signpost', b => { b.paint(OAKL, PAT.WOOD); b.box(0, -.4, 0, .14, 2.6, .14); for (const [y, a, c] of [[1.75, .3, 0xffd6e4], [1.42, 1.9, 0xd9efb0], [1.09, 3.5, 0xffcb8a], [.76, 5, 0xe6f2ff]]) b.at(0, y, 0, { yaw: a }, q => { q.paint(c, PAT.WOOD); q.box(.55, 0, 0, .95, .24, .06); q.tri([1.02, 0, 0], [1.02, .24, 0], [1.2, .12, 0], [0, 0, 1]); q.tri([1.02, 0, -.03], [1.02, .24, -.03], [1.2, .12, 0], [0, 0, -1]); }); }, { max: 200 });
  lib.add('postbox', b => { b.paint([1, 1, 1], PAT.METAL, 1); b.lathe([[.3, -.2], [.3, .1], [.25, .14], [.25, 1.15], [.32, 1.18], [.32, 1.26], [.2, 1.4], [0, 1.45]], 16); b.paint(0x2a2a30); b.box(0, .95, .24, .26, .05, .03); b.paint(0xfff6e0); b.box(0, .55, .24, .22, .26, .02); }, { max: 220 });
  lib.add('bench', b => { b.paint(OAKL, PAT.WOOD); for (const z of [-.16, 0, .16]) b.box(0, .42, z, 1.6, .05, .13); for (const y of [.62, .82]) b.box(0, y, -.26, 1.6, .13, .04); b.paint(0x35403f, PAT.METAL); for (const x of [-.65, .65]) { b.box(x, 0, .16, .06, .43, .06); b.box(x, 0, -.24, .06, .95, .06); b.box(x, .38, -.03, .06, .05, .46); } }, { max: 180 });
  lib.add('well', b => { b.paint(GREY, PAT.STONE); b.lathe([[1.05, -.5], [1, .8], [1.08, .82], [1.08, .95], [.74, .95], [.74, .1], [0, .1]], 18); b.paint(OAK, PAT.WOOD); for (const x of [-.9, .9]) b.box(x, .8, 0, .14, 1.7, .14); b.beam([-.95, 1.9, 0], [.95, 1.9, 0], .13); b.at(0, 0, 0, q => gable(q, 1.9, .8, .7, 2.4, { courses: 4, over: .2, end: .15, thick: .07 })); b.at(.1, 1.2, 0, q => { q.paint(OAKL, PAT.WOOD); q.lathe([[.17, 0], [.2, .3], [.17, .3], [.15, .05]], 10); q.beam([0, .3, 0], [0, .7, 0], .03); }); }, { max: 400 });
  lib.add('stall', b => { b.paint(OAKL, PAT.WOOD); b.box(0, 0, 0, 2.6, .85, 1); for (const x of [-1.25, 1.25]) for (const z of [-.6, .6]) b.box(x, 0, z, .09, z > 0 ? 2 : 2.4, .09); for (let i = 0; i < 8; i++) { const x0 = -1.45 + i * .3625; b.paint(i % 2 ? 0xfffaf0 : 0xffffff, PAT.FLAG, i % 2 ? 0 : 1); b.quad([x0, 2.45, -.75], [x0 + .3625, 2.45, -.75], [x0 + .3625, 1.95, .95], [x0, 1.95, .95], norm([0, 1, .3])); b.quad([x0, 1.95, .95], [x0 + .3625, 1.95, .95], [x0 + .3, 1.72, .97], [x0 + .06, 1.72, .97], [0, 0, 1]); } const r = new Rng(6); for (let c = 0; c < 4; c++) { const x = -.95 + c * .63; b.paint(0xb98550, PAT.WICKER); b.box(x, .85, .1, .52, .16, .6, -.03); for (let i = 0; i < 12; i++) { b.paint([0xe5432f, 0xf6a11f, 0x9bc53d, 0xf4d35e][c]); b.ball(x + r.range(-.2, .2), 1.03 + r.range(0, .06), .1 + r.range(-.24, .24), .085, 7, 5); } } }, { max: 260 });
  lib.add('cart', b => { b.paint(OAKL, PAT.WOOD); b.box(0, .6, 0, 1.9, .1, 1.05); for (const z of [-.52, .52]) b.box(0, .7, z, 1.9, .35, .06); for (const s of [-.6, .6]) b.at(-.2, .5, s, { pitch: PI / 2 }, q => { q.paint(OAK, PAT.WOOD); q.lathe([[.4, -.05], [.5, -.05], [.5, .05], [.4, .05], [.4, -.05]], 16); for (let i = 0; i < 6; i++) q.at(0, 0, 0, { yaw: i / 6 * TAU }, z => z.box(.2, -.03, 0, .42, .06, .06)); }); b.paint(OAKL, PAT.WOOD); for (const z of [-.35, .35]) b.beam([.9, .65, z], [2.1, .5, z], .07); const r = new Rng(3); for (let i = 0; i < 12; i++) { b.paint(0xffffff, PAT.LEAF, 1); b.ball(r.range(-.8, .8), .95 + r.range(0, .1), r.range(-.38, .38), .2, 7, 5); } }, { max: 260 });
  lib.add('snowman', b => { b.paint(0xffffff); b.ball(0, .4, 0, .5, 14, 9); b.ball(0, 1.05, 0, .36, 12, 8); b.ball(0, 1.55, 0, .25, 12, 8); b.paint(0xf28a2c); b.at(0, 1.55, .22, { pitch: PI / 2 }, q => q.lathe([[.05, 0], [0, .3]], 7)); b.paint(0x23232a); for (const x of [-.09, .09]) b.ball(x, 1.63, .22, .03, 6, 4); for (const y of [.95, 1.12]) b.ball(0, y, .35, .035, 6, 4); b.at(0, 1.74, 0, q => q.lathe([[.34, 0], [.34, .04], [.2, .05], [.2, .32], [0, .32]], 14)); b.paint(0xd42a36, PAT.FLAG); b.at(0, 1.3, 0, q => q.lathe([[.24, 0], [.28, .07], [.22, .13]], 12)); b.box(.12, .95, .33, .13, .4, .05); b.paint(OAK); b.beam([.3, 1.1, 0], [.85, 1.45, .05], .04); b.beam([-.3, 1.1, 0], [-.85, 1.35, .05], .04); }, { max: 260 });
  lib.add('bunting', b => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([(t - .5) * 6, -Math.sin(t * PI) * .55, 0]); } b.paint(0xfff6e0); b.tube(p, .018, 4); for (let i = 0; i < 12; i++) { const a = p[i], c = p[i + 1], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - .34, 0]; b.paint([0xff6b81, 0xffd166, 0x4ecdc4, 0xfffaf0, 0x9b6bdf, 0xff9f43][i % 6], PAT.FLAG, 0, { wind: .1 }); b.tri(a, c, m, [0, 0, 1]); } }, { max: 200, shadow: false });
  lib.add('campfire', b => { b.paint(0x4a3a30, PAT.BARK); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.tube([[Math.cos(a) * .42, .04, Math.sin(a) * .42], [Math.cos(a) * -.05, .34, Math.sin(a) * -.05]], [.055, .04], 6); } b.paint(0x2a2320, PAT.SOIL); b.ball(0, -.02, 0, [.46, .09, .46], 12, 5); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, k = 1 + .22 * Math.sin(i * 2.3); b.paint(0x8d867e, PAT.ROCK); b.ball(Math.cos(a) * .62, .05, Math.sin(a) * .62, [.15 * k, .10 * k, .12 / k], 9, 6); } b.paint(0xff6a20, PAT.GLOW, 0, { emi: 1 }); for (let i = 0; i < 7; i++) b.ball(Math.cos(i * 2.4) * .16, .07, Math.sin(i * 2.4) * .16, .05, 5, 3); }, { max: 220 });
}
