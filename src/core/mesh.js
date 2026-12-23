// Procedural mesh builder → flat vertex/index arrays (24-byte vertices). No GPU API here.
import { cross, sub, norm, add, mul, qRot, qMul, qIdent, qYaw, qPitch, qRoll, rgb, TAU, PI, clamp } from './math.js';

/** Surface patterns, evaluated in the fragment shader (keep in sync with common.wgsl) */
export const PAT = { NONE: 0, STONE: 1, TILE: 2, WOOD: 3, LEAF: 4, BALLOON: 5, GLASS: 6, CLOUD: 7, PLASTER: 8, FUR: 9, METAL: 10, SPOTS: 11, WICKER: 12, BRICK: 13, FLAG: 14, GLOW: 15, SKIN: 16, EYE: 17, HAIR: 18, CLOTH: 19, LEATHER: 20, KNIT: 21, STRAW: 22, GOLD: 23, SOIL: 24, PETAL: 25, SCALE: 26, ROCK: 27 };
export const VERTEX_BYTES = 24;

export class MeshBuilder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.m = []; this.i = [];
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
  v(p, n, ao = 1) {
    const S = this.S;
    const w = add(this.T, qRot(this.Q, [p[0] * S[0], p[1] * S[1], p[2] * S[2]]));
    const m = norm(qRot(this.Q, [n[0] / S[0], n[1] / S[1], n[2] / S[2]]));
    this.p.push(w[0], w[1], w[2]); this.n.push(m[0], m[1], m[2], this.wind);
    this.c.push(this.col[0], this.col[1], this.col[2], clamp(this.ao * ao));
    this.m.push(this.tint, this.pat, this.emi * 255 | 0, this.snowMask * 255 | 0);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c, n) { n = n || norm(cross(sub(b, a), sub(c, a))); const i = this.v(a, n); this.v(b, n); this.v(c, n); this.i.push(i, i + 1, i + 2); return this; }
  quad(a, b, c, d, n) {
    n = n || norm(cross(sub(c, a), sub(d, b))); const i = this.v(a, n); this.v(b, n); this.v(c, n); this.v(d, n);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  /** axis-aligned box from min corner to max corner; `r` chamfers nothing, `taper` shrinks the top */
  boxMM(x0, y0, z0, x1, y1, z1, taper = 0, skip = '') {
    const t = taper, A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1];
    const E = [x0 + t, y1, z0 + t], F = [x1 - t, y1, z0 + t], G = [x1 - t, y1, z1 - t], H = [x0 + t, y1, z1 - t];
    if (!skip.includes('n')) this.quad(B, A, E, F); if (!skip.includes('s')) this.quad(D, C, G, H);
    if (!skip.includes('w')) this.quad(A, D, H, E); if (!skip.includes('e')) this.quad(C, B, F, G);
    if (!skip.includes('t')) this.quad(E, H, G, F); if (!skip.includes('b')) this.quad(A, B, C, D);
    return this;
  }
  box(x, y, z, w, h, d, taper = 0, skip = '') { return this.boxMM(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, taper, skip); }
  /** box beam between two points */
  beam(a, b, w, d = w) {
    const f = norm(sub(b, a)), r = norm(Math.abs(f[1]) > .95 ? cross(f, [0, 0, 1]) : cross(f, [0, 1, 0])), u = cross(r, f);
    const k = (p, i, j) => add(p, add(mul(r, i * w / 2), mul(u, j * d / 2)));
    const A = [k(a, -1, -1), k(a, 1, -1), k(a, 1, 1), k(a, -1, 1)], B = [k(b, -1, -1), k(b, 1, -1), k(b, 1, 1), k(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], B[j], B[i], norm(sub(mul(add(A[i], A[j]), .5), a))); }
    this.quad(A[3], A[2], A[1], A[0], mul(f, -1)); this.quad(B[0], B[1], B[2], B[3], f); return this;
  }
  /** surface of revolution; profile [[r,y],...] bottom→top; smooth unless flat; aoFn(t) */
  lathe(prof, seg = 16, { flat = false, a0 = 0, a1 = TAU, ao } = {}) {
    const N = prof.length;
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
        this.v([r0 * c, y0, r0 * s], [nb[0] * c, nb[1], nb[0] * s], ao ? ao(k / (N - 1)) : 1);
        this.v([r1 * c, y1, r1 * s], [nt[0] * c, nt[1], nt[0] * s], ao ? ao((k + 1) / (N - 1)) : 1);
      }
      for (let i = 0; i < seg; i++) { const o = base + i * 2; if (r1 > 1e-5) this.i.push(o, o + 1, o + 3); if (r0 > 1e-5) this.i.push(o, o + 3, o + 2); }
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
    const base = this.p.length / 3, N = pts.length;
    let r = [1, 0, 0];
    for (let k = 0; k < N; k++) {
      const f = norm(sub(pts[Math.min(N - 1, k + 1)], pts[Math.max(0, k - 1)]));
      r = Math.abs(f[1]) > .9 ? norm(cross(f, [0, 0, 1])) : norm(cross(f, [0, 1, 0])); const u = cross(r, f), R = typeof rad === 'number' ? rad : rad[k];
      for (let i = 0; i < seg; i++) { const a = i / seg * TAU, n = add(mul(r, Math.cos(a)), mul(u, Math.sin(a))); this.v(add(pts[k], mul(n, R)), n); }
    }
    for (let k = 0; k < N - 1; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = base + k * seg; this.i.push(a + i, a + j, a + seg + j, a + i, a + seg + j, a + seg + i); }
    return this;
  }
  bounds() {
    let y0 = 1e9, y1 = -1e9; const p = this.p;
    for (let i = 1; i < p.length; i += 3) { if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    const cy = (y0 + y1) / 2; let r = 0;
    for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 1] - cy, p[i + 2]));
    return { cy, r };
  }
}

/** Collects meshes (each with up to 3 LODs) into shared buffers. */
export class MeshLibrary {
  constructor() { this.meshes = []; this.byName = {}; this.verts = 0; this.inds = 0; this.parts = []; }
  /** lods: array of builder callbacks; opts {d:[d0,d1], max, shadow, foliage} */
  add(name, lods, { d = [], max = 1e9, shadow = true, foliage = false } = {}) {
    if (typeof lods === 'function') lods = [lods];
    const id = this.meshes.length, L = []; let bounds = null;
    for (const fn of lods) {
      const b = new MeshBuilder(); fn(b);
      if (!bounds) bounds = b.bounds();
      L.push({ firstIndex: this.inds, indexCount: b.i.length, baseVertex: this.verts });
      this.parts.push(b); this.verts += b.p.length / 3; this.inds += b.i.length;
    }
    this.meshes.push({ name, id, lods: L, d, max, shadow, foliage, ...bounds }); this.byName[name] = id; return id;
  }
  id(name) { const i = this.byName[name]; if (i === undefined) throw new Error('unknown mesh ' + name); return i; }
  pack() {
    const vb = new ArrayBuffer(this.verts * VERTEX_BYTES), f = new Float32Array(vb), i8 = new Int8Array(vb), u8 = new Uint8Array(vb), ib = new Uint32Array(this.inds);
    let v = 0, io = 0;
    for (const b of this.parts) {
      const n = b.p.length / 3;
      for (let k = 0; k < n; k++, v++) {
        f[v * 6] = b.p[k * 3]; f[v * 6 + 1] = b.p[k * 3 + 1]; f[v * 6 + 2] = b.p[k * 3 + 2];
        const o = v * 24; for (let j = 0; j < 4; j++) { i8[o + 12 + j] = clamp(b.n[k * 4 + j], -1, 1) * 127; u8[o + 16 + j] = j === 3 ? b.c[k * 4 + 3] * 255 : clamp(b.c[k * 4 + j] * 200, 0, 255); /* colour is stored ×200 so tint multipliers can exceed 1 */ u8[o + 20 + j] = b.m[k * 4 + j]; }
      }
      ib.set(b.i, io); io += b.i.length;
    }
    this.parts = null;
    return { vertices: new Uint8Array(vb), indices: ib };
  }
}
