// Terrain: analytic height function → 513² grid. Pure & deterministic.
import { clamp, lerp, smooth, sstep, spline, dist2d } from '../core/math.js';
import { fbm, noise, ridged } from '../core/rng.js';
import { refRay, refProject, REF } from './refcam.js';

export const SIZE = 672, X0 = -336, Z0 = -512, N = 512, CELL = SIZE / N;
export const DECK_Y = 22;                                  // railway level
// Viaduct arc: bows toward the postcard camera
export const ARC = { cx: 0, cz: -338, r: 342 };
export const trackPoint = (s, off = 0) => { const a = s / ARC.r, r = ARC.r + off; return [ARC.cx + Math.sin(a) * r, DECK_Y, ARC.cz + Math.cos(a) * r]; };
export const trackCoord = (x, z) => { const dx = x - ARC.cx, dz = z - ARC.cz; return [Math.atan2(dx, dz) * ARC.r, Math.hypot(dx, dz) - ARC.r]; };

export const LAKES = [
  { name: 'Mirror Lake', x: -107, z: -118, rx: 38, rz: 17, y: 8.4 },
  { name: 'Frostmere', x: 158, z: -222, rx: 52, rz: 21, y: 13.2 },
  { name: 'Swan Pond', x: 30, z: 134, rx: 27, rz: 17, y: 0 },
  { name: 'Ice Pond', x: 92, z: 43, rx: 15, rz: 4.5, y: 1.2 },
];
// river control points: x, z, water level, half width
const RIVER = [
  [-84, -119, 8.4, 5], [-60, -124, 8.2, 4], [-34, -122, 8, 4], [-8, -104, 7.8, 4], [12, -80, 7.5, 4], [19, -56, 7.2, 4.6], [18.5, -42, 7, 5],
  [17, -35.5, 2.5, 5.2], [12, -24, 2.2, 4.6], [4, -9, 2.0, 3.6], [0.2, 3, 1.9, 3.3], [-4, 13, 1.8, 4.2], [-15, 23, 1.7, 5.4], [-25, 31, 1.6, 6],
  [-27.5, 37, .45, 6.4], [-25, 44, .35, 6.4], [-17.5, 52, .3, 6.2], [-6, 63, .2, 6.4], [6, 75, .1, 6.8], [17, 94, .05, 6.6], [27, 116, 0, 7], [30, 128, 0, 7]];
export const BRIDGE = { x: -18, z: 50.5, yaw: .1, half: 11.5, width: 1.9, y0: 1.7, rise: 2.5, foot: 3.4 };
export const bridgeY = u => Math.abs(u) > BRIDGE.half ? BRIDGE.y0 - (Math.abs(u) - BRIDGE.half) * .24 : BRIDGE.y0 + BRIDGE.rise * (1 - (u / BRIDGE.half) ** 2);

const baseHeight = (x, z) => {
  const back = Math.max(0, -z - 25);
  let h = 2.4 + sstep(28, 52, -z) * 5 + Math.pow(clamp((-z - 90) / 420, 0, 1.03), 1.35) * 33;
  h += (fbm(x / 70, z / 70, 3, 11) - .5) * (2.2 + Math.min(back / 28, 9));
  // hills that hold the two ends of the viaduct
  const cut = sstep(0, 28, -z) * 21;  // the crest pulls back so the far lakes stay visible
  const l = sstep(44 + cut, 92 + cut * .8, -x) * sstep(-50, 20, -z) * sstep(-84, -42, z);
  const r = sstep(50 + cut, 100 + cut * .8, x) * sstep(-52, 23, -z) * sstep(-112, -58, z);
  h += l * (41 + 5 * (fbm(x / 26, z / 26, 3, 5) - .5)) + r * (42 + 6 * (fbm(x / 30, z / 30, 3, 6) - .5));
  // gentle bowl at the sides and behind the postcard camera
  h += sstep(215, 336, Math.abs(x)) * 12 + sstep(118, 260, z) * 14;
  return h;
};
const outside = (x, z) => Math.max(0, X0 - x, x - X0 - SIZE, Z0 - z, z - Z0 - SIZE);
export const wildHeight = (x, z) => {
  let h = baseHeight(x, z); const e = outside(x, z);
  if (e > 0) {
    h += sstep(0, 260, e) * 24 * fbm(x / 170, z / 170, 4, 21);
    const r = Math.hypot(x, z + 170), m = sstep(600, 1000, r);
    if (m > 0) h += m * (-14 + 165 * Math.pow(ridged(x / 250, z / 250, 6, 31), 1.25) + 34 * ridged(x / 74, z / 74, 3, 36) + sstep(-300, 600, x) * 26);
  }
  return h;
};

export class Terrain {
  constructor() {
    this.river = spline(RIVER, 1.5).map(p => ({ x: p[0], z: p[1], y: p[2], hw: p[3] }));
    let s = 0; this.river.forEach((p, i, a) => { if (i) s += dist2d(p.x, p.z, a[i - 1].x, a[i - 1].z); p.s = s; });
    // enforce monotone water levels (Catmull-Rom can overshoot at the falls)
    for (let i = 1; i < this.river.length; i++) this.river[i].y = Math.min(this.river[i].y, this.river[i - 1].y);
    const M = N + 1, H = this.h = new Float32Array(M * M);
    this.riverDist = new Float32Array(M * M).fill(999); this.riverIdx = new Int16Array(M * M).fill(-1);
    // splat distance-to-river around each sample
    this.river.forEach((p, i) => {
      const R = 26, i0 = Math.max(0, Math.floor((p.x - R - X0) / CELL)), i1 = Math.min(N, Math.ceil((p.x + R - X0) / CELL)), j0 = Math.max(0, Math.floor((p.z - R - Z0) / CELL)), j1 = Math.min(N, Math.ceil((p.z + R - Z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const d = Math.hypot(X0 + k * CELL - p.x, Z0 + j * CELL - p.z), q = j * M + k; if (d < this.riverDist[q]) { this.riverDist[q] = d; this.riverIdx[q] = i; } }
    });
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * M + i] = this.shape(X0 + i * CELL, Z0 + j * CELL, j * M + i);
  }
  shape(x, z, q) {
    let h = baseHeight(x, z);
    // railway cutting at both ends, and the platform areas
    const [s, off] = trackCoord(x, z), as = Math.abs(s);
    if (as > 55 && as < 80 && Math.abs(off) < 16) {
      const w = (1 - sstep(4.6, 11, Math.abs(off))) * (1 - sstep(76, 79, as));
      if (h > DECK_Y - .35) h = lerp(h, DECK_Y - .35, w);
    }
    // lakes
    for (const L of LAKES) {
      const wob = 1 + .16 * (noise(x / 11, z / 11, 77) - .5) * 2, d = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) * wob;
      if (d < 2) { const bank = L.y + .55; h = lerp(bank, h, sstep(1.02, 1.9, d)); if (d < 1.08) h = lerp(L.y - 2.2, bank, sstep(.62, 1.08, d)); }
    }
    const ri = this.riverIdx[q];
    if (ri >= 0) {
      const r = this.river[ri], d = this.riverDist[q] + (noise(x / 5, z / 5, 9) - .5) * 1.6, bank = r.y + .75;
      let inLake = LAKES.some(L => Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) < 1);
      if (!inLake) { h = lerp(bank, h, sstep(r.hw + .5, r.hw + 13, d)); if (d < r.hw + 1.4) h = Math.min(h, lerp(r.y - 1.35, bank, sstep(r.hw * .45, r.hw + 1.4, d))); }
    }
    return h;
  }
  heightAt(x, z) {
    const fx = clamp((x - X0) / CELL, 0, N - .001), fz = clamp((z - Z0) / CELL, 0, N - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, M = N + 1, q = j * M + i, H = this.h;
    if (outside(x, z) > 0) return wildHeight(x, z);
    // same diagonal as the render mesh
    return u + v < 1 ? H[q] + (H[q + 1] - H[q]) * u + (H[q + M] - H[q]) * v : H[q + M + 1] + (H[q + M] - H[q + M + 1]) * (1 - u) + (H[q + 1] - H[q + M + 1]) * (1 - v);
  }
  normalAt(x, z, e = 1.2) { const a = this.heightAt(x - e, z) - this.heightAt(x + e, z), b = this.heightAt(x, z - e) - this.heightAt(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }
  slope(x, z) { return 1 - this.normalAt(x, z)[1]; }
  /** water surface height at a point, or -Infinity on dry land */
  waterAt(x, z) {
    for (const L of LAKES) if (Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) < 1.15 && this.heightAt(x, z) < L.y) return L.y;
    const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL);
    if (i < 0 || j < 0 || i > N || j > N) return -Infinity;
    const q = j * (N + 1) + i, r = this.riverIdx[q]; if (r < 0 || this.riverDist[q] > this.river[r].hw + 1.6) return -Infinity;
    const y = this.river[r].y; return this.heightAt(x, z) < y ? y : -Infinity;
  }
  raycast(o, d, max = 2000) {
    let t = 0, pt = 0;
    while (t < max) { const y = o[1] + d[1] * t, h = this.heightAt(o[0] + d[0] * t, o[2] + d[2] * t); if (y < h) break; pt = t; t += Math.max(.4, (y - h) * .35); }
    if (t >= max) return null;
    for (let i = 0; i < 14; i++) { const m = (t + pt) / 2; if (o[1] + d[1] * m < this.heightAt(o[0] + d[0] * m, o[2] + d[2] * m)) t = m; else pt = m; }
    return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  }
  /** reference pixel → world point on the ground */
  ref(px, py) { return this.raycast(REF.eye, refRay(px, py)) || [0, 0, 0]; }
}

/** Seasonal weights [spring, summer, autumn, winter] – vertical bands of the postcard. */
export const seasonAt = (x, y, z) => {
  const p = refProject(x, y, z), n = (fbm(x / 34, z / 34, 3, 41) - .5) * 150, px = p[0] + n;
  const wi = sstep(1310, 1385, px + (p[1] > 640 ? (p[1] - 640) * .12 : 0) + (p[1] < 330 ? (330 - p[1]) * .35 : 0)), au = sstep(850, 930, px) * (1 - wi), sp = 1 - sstep(380, 620, px);
  return [sp, Math.max(0, 1 - sp - au - wi), au, wi];
};
