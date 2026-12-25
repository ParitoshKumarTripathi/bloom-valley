// Procedural mesh builder → flat vertex/index arrays (40-byte vertices). No GPU API here.
import { cross, sub, norm, add, mul, qRot, qMul, qIdent, qYaw, qPitch, qRoll, rgb, TAU, PI, clamp } from './math.js';

/** Surface patterns, evaluated in the fragment shader (keep in sync with common.wgsl) */
export const PAT = { NONE: 0, STONE: 1, TILE: 2, WOOD: 3, LEAF: 4, BALLOON: 5, GLASS: 6, CLOUD: 7, PLASTER: 8, FUR: 9, METAL: 10, SPOTS: 11, WICKER: 12, BRICK: 13, FLAG: 14, GLOW: 15, SKIN: 16, EYE: 17, HAIR: 18, CLOTH: 19, LEATHER: 20, KNIT: 21, STRAW: 22, GOLD: 23, SOIL: 24, PETAL: 25, SCALE: 26, ROCK: 27, BARK: 28, PLANK: 29 };
export const VERTEX_BYTES = 40;
/** pictures on the plant cards (render/shaders/leaves.wgsl) */
export const CARD = { MAPLE: 0, BEECH: 1, BIRCH: 2, BLOSSOM: 3, SPRUCE: 4, CLUMP: 5, BLOOMCLUMP: 6, GRASS: 7, WHEAT: 8, LAVENDER: 9, TULIP: 10, DAISY: 11 };
const GRAINY = new Set([PAT.WOOD, PAT.PLANK, PAT.BARK]);

export class MeshBuilder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.t = []; this.g = []; this.h = []; this.bend = null; this.parts = []; this.rank = -1; this.pin = null; this.uvf = null;
    this.col = [1, 1, 1]; this.tint = 0; this.pat = 0; this.ao = 1; this.emi = 0; this.wind = 0; this.snowMask = 1;
    this.stack = []; this.T = [0, 0, 0]; this.Q = qIdent(); this.S = [1, 1, 1];
  }
  // --- state ---
  set(o) {
    if (o.col !== undefined) this.col = typeof o.col === 'number' ? rgb(o.col) : o.col;
    for (const k of ['tint', 'pat', 'ao', 'emi', 'wind', 'snowMask']) if (o[k] !== undefined) this[k] = o[k];
    return this;
  }
  /** colour, pattern, tint slot in one go (resets the rest) */
  paint(col, pat = 0, tint = 0, extra) { this.emi = 0; this.ao = 1; this.wind = 0; this.snowMask = 1; return this.set({ col, pat, tint, ...extra }); }
  at(x, y, z, o = {}, fn) {
    if (typeof o === 'function') { fn = o; o = {}; }
    const sT = this.T, sQ = this.Q, sS = this.S;
    let q = qIdent();
    if (o.yaw) q = qMul(q, qYaw(o.yaw)); if (o.pitch) q = qMul(q, qPitch(o.pitch)); if (o.roll) q = qMul(q, qRoll(o.roll)); if (o.q) q = qMul(q, o.q);
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    this.T = add(sT, qRot(sQ, [x * sS[0], y * sS[1], z * sS[2]]));
    this.Q = qMul(sQ, q); this.S = [sS[0] * s[0], sS[1] * s[1], sS[2] * s[2]];
    fn(this); this.T = sT; this.Q = sQ; this.S = sS; return this;
  }
  /** uv in metres (v along the grain), or 0..1 on a plant card */
  v(p, n, ao = 1, uv) {
    const S = this.S;
    const w = add(this.T, qRot(this.Q, [p[0] * S[0], p[1] * S[1], p[2] * S[2]]));
    const m = norm(qRot(this.Q, [n[0] / S[0], n[1] / S[1], n[2] / S[2]]));
    if (this.bend) this.h.push(...qRot(this.Q, [this.bend[0] * S[0], this.bend[1] * S[1], this.bend[2] * S[2]])); else this.h.push(0, 0, 0);
    if (this.rank < 0) this.g.push(0, 0, 0, -1); else { const o = this.pin(p), g = add(this.T, qRot(this.Q, [o[0] * S[0], o[1] * S[1], o[2] * S[2]])); this.g.push(g[0] - w[0], g[1] - w[1], g[2] - w[2], this.rank); }
    this.p.push(w[0], w[1], w[2]); this.n.push(m[0], m[1], m[2], this.wind);
    this.c.push(this.col[0], this.col[1], this.col[2], clamp(this.ao * ao));
    uv = uv || (this.uvf ? this.uvf(p) : [p[0] + p[2], p[1]]); this.t.push(uv[0], uv[1]);
    this.m.push(this.tint, this.pat, this.emi * 255 | 0, this.snowMask * 255 | 0);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c, n) { n = n || norm(cross(sub(b, a), sub(c, a))); const i = this.v(a, n); this.v(b, n); this.v(c, n); this.i.push(i, i + 1, i + 2); return this; }
  quad(a, b, c, d, n, corners) {
    n = n || norm(cross(sub(c, a), sub(d, b))); let f = this.uvf;
    if (!f) { // grain along the longer side; tiles run up the slope
      const dt = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; let V; if (this.pat === PAT.TILE) V = sub([0, 1, 0], mul(n, n[1])); else if (GRAINY.has(this.pat)) { const e = sub(b, a), g = sub(c, b); V = dt(e, e) > dt(g, g) ? e : g; }
      if (V) { V = norm(V); const U = cross(V, n), o = [Math.round(dt(a, U)), Math.round(dt(a, V))]; if (this.pat === PAT.TILE) o[0] = o[1] = 0; f = q => [dt(q, U) - o[0], dt(q, V) - o[1]]; }
    }
    if (corners) { const i = this.v(a, n, 1, [0, 0]); this.v(b, n, 1, [1, 0]); this.v(c, n, 1, [1, 1]); this.v(d, n, 1, [0, 1]); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
    const uv = q => f ? f(q) : undefined, i = this.v(a, n, 1, uv(a)); this.v(b, n, 1, uv(b)); this.v(c, n, 1, uv(c)); this.v(d, n, 1, uv(d));
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  /** axis-aligned box from min corner to max corner; `r` chamfers nothing, `taper` shrinks the top */
  boxMM(x0, y0, z0, x1, y1, z1, taper = 0, skip = '') {
    const was = this.uvf, w = [x1 - x0, y1 - y0, z1 - z0], g = w.indexOf(Math.max(...w)), h = (g + 1) % 3, k = (g + 2) % 3, r0 = x0 * 3.7 + y0 * 1.9 + z0 * 5.3; if (!was && GRAINY.has(this.pat)) this.uvf = q => [q[h] + q[k] + r0 % 3, q[g] + r0 % 2];   // the grain runs along the longest side
    const t = taper, A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1];
    const E = [x0 + t, y1, z0 + t], F = [x1 - t, y1, z0 + t], G = [x1 - t, y1, z1 - t], H = [x0 + t, y1, z1 - t];
    if (!skip.includes('n')) this.quad(B, A, E, F); if (!skip.includes('s')) this.quad(D, C, G, H);
    if (!skip.includes('w')) this.quad(A, D, H, E); if (!skip.includes('e')) this.quad(C, B, F, G);
    if (!skip.includes('t')) this.quad(E, H, G, F); if (!skip.includes('b')) this.quad(A, B, C, D);
    this.uvf = was; return this;
  }
  box(x, y, z, w, h, d, taper = 0, skip = '') { return this.boxMM(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, taper, skip); }
  /** box beam between two points */
  beam(a, b, w, d = w) {
    const f = norm(sub(b, a)), r = norm(Math.abs(f[1]) > .95 ? cross(f, [0, 0, 1]) : cross(f, [0, 1, 0])), u = cross(r, f);
    const k = (p, i, j) => add(p, add(mul(r, i * w / 2), mul(u, j * d / 2)));
    const was = this.uvf, dt = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], r0 = (a[0] * 3.1 + a[1] * 1.7 + a[2] * 4.3 + b[1]) % 3; this.uvf = q => [dt(q, r) + dt(q, u) + r0, dt(q, f) + r0];
    const A = [k(a, -1, -1), k(a, 1, -1), k(a, 1, 1), k(a, -1, 1)], B = [k(b, -1, -1), k(b, 1, -1), k(b, 1, 1), k(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], B[j], B[i], norm(sub(mul(add(A[i], A[j]), .5), a))); }
    this.quad(A[3], A[2], A[1], A[0], mul(f, -1)); this.quad(B[0], B[1], B[2], B[3], f); this.uvf = was; return this;
  }
  /** surface of revolution; profile [[r,y],...] bottom→top; smooth unless flat; aoFn(t) */
  lathe(prof, seg = 16, { flat = false, a0 = 0, a1 = TAU, ao } = {}) {
    const N = prof.length, around = Math.max(1, Math.round(Math.max(...prof.map(p => p[0])) * TAU / .9)) * .9; let run = 0;
    for (let k = 0; k < N - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
      if (r0 === r1 && y0 === y1) continue;
      const nr = y1 - y0, ny = r0 - r1;
      const base = this.p.length / 3;
      // smooth normals between segments unless the crease is sharp
      const segN = j => { const [a, b] = prof[j], [c, d] = prof[j + 1], l = Math.hypot(d - b, a - c) || 1; return [(d - b) / l, (a - c) / l]; };
      const me = segN(k), blend = o => { if (flat || !o) return me; return me[0] * o[0] + me[1] * o[1] > .6 ? [me[0] + o[0], me[1] + o[1]] : me; };
      const nb = blend(k > 0 && segN(k - 1)), nt = blend(k < N - 2 && segN(k + 1));
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a);
        this.v([r0 * c, y0, r0 * s], [nb[0] * c, nb[1], nb[0] * s], ao ? ao(k / (N - 1)) : 1, [i / seg * around, run]);
        this.v([r1 * c, y1, r1 * s], [nt[0] * c, nt[1], nt[0] * s], ao ? ao((k + 1) / (N - 1)) : 1, [i / seg * around, run + Math.hypot(r1 - r0, y1 - y0)]);
      }
      run += Math.hypot(r1 - r0, y1 - y0); for (let i = 0; i < seg; i++) { const o = base + i * 2; if (r1 > 1e-5) this.i.push(o, o + 1, o + 3); if (r0 > 1e-5) this.i.push(o, o + 3, o + 2); }
    }
    return this;
  }
  cyl(r0, r1, h, seg = 12, cap = true) { return this.lathe(cap ? [[0, 0], [r0, 0], [r1, h], [0, h]] : [[r0, 0], [r1, h]], seg); }
  sphere(r, seg = 12, rings = 8, ao) {
    const pr = []; for (let i = 0; i <= rings; i++) { const a = -PI / 2 + PI * i / rings; pr.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r]); }
    return this.lathe(pr, seg, { ao });
  }
  ball(x, y, z, r, seg = 10, rings = 7) { const s = typeof r === 'number' ? r : 1; return this.at(x, y, z, typeof r === 'number' ? {} : { s: r }, b => b.sphere(s, seg, rings)); }
  /** a tube through points with a radius per point */
  tube(pts, rad, seg = 6) {
    const base = this.p.length / 3, N = pts.length, around = Math.max(1, Math.round((typeof rad === 'number' ? rad : rad[0]) * TAU / .9)) * .9, S1 = seg + 1; let along = 0;
    let r = [1, 0, 0];
    for (let k = 0; k < N; k++) {
      const f = norm(sub(pts[Math.min(N - 1, k + 1)], pts[Math.max(0, k - 1)]));
      r = Math.abs(f[1]) > .9 ? norm(cross(f, [0, 0, 1])) : norm(cross(f, [0, 1, 0])); const u = cross(r, f), R = typeof rad === 'number' ? rad : rad[k]; if (k) along += Math.hypot(...sub(pts[k], pts[k - 1]));
      for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, n = add(mul(r, Math.cos(a)), mul(u, Math.sin(a))); this.v(add(pts[k], mul(n, R)), n, 1, [i / seg * around, along]); }
    }
    for (let k = 0; k < N - 1; k++) for (let i = 0; i < seg; i++) { const j = i + 1, a = base + k * S1; this.i.push(a + i, a + j, a + S1 + j, a + i, a + S1 + j, a + S1 + i); }
    return this;
  }
  /** A part that may be left out. rank 0..1: parts of high rank go first as the thing gets farther away. pin(p) = where point p shrinks to; plant cards that stay grow away from there to fill the gaps. */
  part(rank, pin, fn) { const i0 = this.i.length, was = [this.rank, this.pin]; this.rank = Math.min(rank, .9999); this.pin = typeof pin === 'function' ? pin : () => pin; this.flat = null; fn(this); this.parts.push({ rank: this.rank, i0, i1: this.i.length, flat: this.flat }); this.flat = null; [this.rank, this.pin] = was; return this; }
  /** a plant card: foot at p, growing along a (length L, width W), its face towards f; n = the way the whole plant faces there */
  card(p, a, f, L, W, n, pic, { droop = .14, seg = 2, wind = this.wind } = {}) {
    a = norm(a); const r = norm(cross(a, f)), F = cross(r, a), o = this.p.length / 3, keep = [this.emi, this.wind, this.pat]; this.pat = PAT.LEAF; this.emi = (pic + 1.01) / 255;
    for (let i = 0; i <= seg; i++) { const t = i / seg, c = add(p, add(mul(a, L * t), mul(F, L * droop * (t - 1.7 * t * t)))); this.wind = wind * (.35 + t); this.bend = i && i < seg ? mul(F, L * droop * (-.7 * t - (t - 1.7 * t * t))) : null; for (const s of [-1, 1]) this.v(add(c, mul(r, s * W / 2)), norm(add(n, mul(r, s * .22))), 1, [s < 0 ? 0 : 1, 1 - t]); }
    for (let i = 0; i < seg; i++) { const q = o + i * 2; this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } { const e = o + seg * 2; this.flat = [o, o + 1, e + 1, o, e + 1, e]; } [this.emi, this.wind, this.pat] = keep; return this;
  }
  bounds() {
    let y0 = 1e9, y1 = -1e9; const p = this.p;
    for (let i = 1; i < p.length; i += 3) { if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    const cy = (y0 + y1) / 2; let r = 0;
    for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 1] - cy, p[i + 2]));
    return { cy, r };
  }
}

/** order in which cards are kept: any share of them is spread evenly over the whole plant (van der Corput) */
export const vdc = i => { let f = .5, r = 0; for (i = Math.round(i); i; i >>= 1, f /= 2) if (i & 1) r += f; return r; };
/** how much of a plant is drawn at a distance: all of it up to `full`, then thinner and thinner. The same rule is in cull.wgsl. Over 1 = nothing is being left out yet. */
export const keepAt = (n, d) => clamp(Math.pow(n.full / Math.max(d, .01), n.pow), n.least, 1.45);

/** Collects meshes into shared buffers. There are two ways to be cheaper from afar:
 *  add(name, [near, far, ...])  – separate models, faded into each other round the distances d
 *  grow(name, { plant, solid }) – one plant whose parts shrink away one by one, so that it never changes shape */
export class MeshLibrary {
  constructor() { this.meshes = []; this.byName = {}; this.verts = 0; this.inds = 0; this.parts = []; }
  /** plant(b) builds the ranked parts; solid[l](b) what else is drawn between the distances d[l - 1] and d[l]; cards straighten out on the way to d[flat - 1] and are single quads from there on */
  grow(name, { plant, solid = [], d, full, pow = 1.15, least, swell = .33, flat = 1, max, soft, shadow = true }) {
    const b = new MeshBuilder(), id = this.meshes.length, nest = { full, pow, least, swell, flat: d[flat - 1] }, out = [], L = [], run = fn => { const i0 = b.i.length, k0 = b.parts.length; fn?.(b); return { i0, i1: b.i.length, parts: b.parts.slice(k0) }; }, made = new Map(), P = run(plant);
    for (let l = 0; l <= d.length; l++) {
      const most = l ? keepAt(nest, d[l - 1]) : 9, at = out.length, fn = solid[Math.min(l, solid.length - 1)]; if (fn && !made.has(fn)) made.set(fn, run(fn));
      for (const R of [fn && made.get(fn), P]) { if (!R) continue; let i = R.i0; for (const q of R.parts) { for (; i < q.i0; i++) out.push(b.i[i]); if (q.rank < most) { if (l >= flat && q.flat) out.push(...q.flat); else for (let k = q.i0; k < q.i1; k++) out.push(b.i[k]); } i = q.i1; } for (; i < R.i1; i++) out.push(b.i[i]); }
      L.push({ firstIndex: this.inds + at, indexCount: out.length - at, baseVertex: this.verts });
    }
    const bounds = b.bounds(); b.i = out; this.parts.push(b); this.verts += b.p.length / 3; this.inds += out.length; this.meshes.push({ name, id, lods: L, d, max, soft: soft ?? max * .85, shadow, foliage: true, nest, ...bounds }); this.byName[name] = id; return id;
  }
  /** lods: array of builder callbacks; opts {d:[d0,d1], max, soft: where it starts to fade out, shadow, foliage} */
  add(name, lods, { d = [], max = 1e9, soft, shadow = true, foliage = false } = {}) {
    if (typeof lods === 'function') lods = [lods];
    const id = this.meshes.length, L = []; let bounds = null;
    for (const fn of lods) {
      const b = new MeshBuilder(); fn(b);
      if (!bounds) bounds = b.bounds();
      L.push({ firstIndex: this.inds, indexCount: b.i.length, baseVertex: this.verts });
      this.parts.push(b); this.verts += b.p.length / 3; this.inds += b.i.length;
    }
    if (!foliage) max = Math.max(max, Math.min(900, bounds.r * 330));   // nothing vanishes while it is more than a few pixels tall
    this.meshes.push({ name, id, lods: L, d, max, soft: soft ?? max * .85, shadow, foliage, ...bounds }); this.byName[name] = id; return id;
  }
  id(name) { const i = this.byName[name]; if (i === undefined) throw new Error('unknown mesh ' + name); return i; }
  pack() {
    const vb = new ArrayBuffer(this.verts * VERTEX_BYTES), f = new Float32Array(vb), i8 = new Int8Array(vb), i16 = new Int16Array(vb), u8 = new Uint8Array(vb), ib = new Uint32Array(this.inds);
    let v = 0, io = 0;
    for (const b of this.parts) {
      const n = b.p.length / 3;
      for (let k = 0; k < n; k++, v++) {
        f[v * 10] = b.p[k * 3]; f[v * 10 + 1] = b.p[k * 3 + 1]; f[v * 10 + 2] = b.p[k * 3 + 2]; for (let j = 0; j < 2; j++) i16[v * 20 + 12 + j] = clamp(b.t[k * 2 + j] / 16, -1, 1) * 32767; for (let j = 0; j < 4; j++) i16[v * 20 + 14 + j] = clamp(b.g[k * 4 + j] / (j < 3 ? 4 : 1), -1, 1) * 32767; for (let j = 0; j < 3; j++) i8[v * 40 + 36 + j] = clamp(b.h[k * 3 + j], -1, 1) * 127;
        const o = v * 40; for (let j = 0; j < 4; j++) { i8[o + 12 + j] = clamp(b.n[k * 4 + j], -1, 1) * 127; u8[o + 16 + j] = j === 3 ? b.c[k * 4 + 3] * 255 : clamp(b.c[k * 4 + j] * 200, 0, 255); /* colour is stored ×200 so tint multipliers can exceed 1 */ u8[o + 20 + j] = b.m[k * 4 + j]; }
      }
      ib.set(b.i, io); io += b.i.length;
    }
    this.parts = null;
    return { vertices: new Uint8Array(vb), indices: ib };
  }
}
