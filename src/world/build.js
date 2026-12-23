// Assembles the whole valley into plain data: meshes, instances, colliders, ground colours, water.
import { TAU, PI, clamp, lerp, sstep, spline, rgb, mixHex, dist2d, norm, cross, sub, add, mul, mix3 } from '../core/math.js';
import { Rng, noise, fbm, hash, ridged } from '../core/rng.js';
import { MeshLibrary } from '../core/mesh.js';
import { InstanceList } from '../core/instances.js';
import { Terrain, seasonAt, wildHeight, SIZE, X0, Z0, N, LAKES, BRIDGE, bridgeY, DECK_Y, trackPoint, trackCoord, ARC } from './terrain.js';
import { refPoint, refPxToWorld, refProject } from './refcam.js';
import { addNature } from './meshes/nature.js';
import { addBuildings } from './meshes/buildings.js';
import { addMovers } from './meshes/movers.js';
import { addPeople } from './meshes/people.js';
import { addProps } from './meshes/props.js';
import { addSites } from './sites.js';
import * as L from './layout.js';

export const OCC = { WATER: 1, PATH: 2, BUILD: 4, FIELD: 8, TREE: 16, MEADOW: 32 };
const inQuad = (x, z, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };

/** Colliders in a uniform grid: circles {x,z,r} and oriented boxes {x,z,hw,hd,c,s}. */
export class Colliders {
  constructor() { this.g = new Map(); this.cell = 8; }
  add(o) { const R = (o.r ?? Math.hypot(o.hw, o.hd)) + 1.1, k = this.cell; for (let i = Math.floor((o.x - R) / k); i <= Math.floor((o.x + R) / k); i++) for (let j = Math.floor((o.z - R) / k); j <= Math.floor((o.z + R) / k); j++) { const q = i * 4096 + j; (this.g.get(q) || this.g.set(q, []).get(q)).push(o); } }
  /** is this point inside something solid? (used by the camera) */
  hit(x, z, y) { for (const o of this.g.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)) || []) { if (o.r !== undefined ? o.r < 1.4 : o.top === undefined || y > o.top) continue; if (o.r !== undefined) { if (Math.hypot(x - o.x, z - o.z) < o.r + .25 && y < 60) return true; continue; } const dx = x - o.x, dz = z - o.z; const e = o.eave !== undefined && y > o.eave ? 1.05 : .35; if (Math.abs(dx * o.c - dz * o.s) < o.hw + e && Math.abs(dx * o.s + dz * o.c) < o.hd + e) return true; } return false; }
  /** push a circle out of everything it overlaps */
  resolve(x, z, r, y) {
    for (let it = 0; it < 2; it++) for (const o of this.g.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)) || []) {
      if (o.top !== undefined && y > o.top) continue;
      if (o.r !== undefined) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = r + o.r; if (d < m && d > 1e-4) { x = o.x + dx / d * m; z = o.z + dz / d * m; } continue; }
      const dx = x - o.x, dz = z - o.z, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd); let nu = u - cu, nv = v - cv; const d = Math.hypot(nu, nv);
      if (d >= r) continue; let U, V;
      if (d > 1e-4) { U = cu + nu / d * r; V = cv + nv / d * r; } else if (o.hw - Math.abs(u) < o.hd - Math.abs(v)) { U = Math.sign(u) * (o.hw + r); V = v; } else { U = u; V = Math.sign(v) * (o.hd + r); }
      x = o.x + U * o.c + V * o.s; z = o.z - U * o.s + V * o.c;
    }
    return [x, z];
  }
}

const GREENS = { spring: [0x84b83e, 0x74ab38, 0x97c24c, 0x669e3c, 0xa3c44e], summer: [0x639c38, 0x55903a, 0x7cab40, 0x8ca63e], autumn: [0xe25a28, 0xee8f28, 0xf0b62c, 0xd8342a, 0xd07a2c, 0xe8a22c, 0xc42a2c] }, BLOSSOM = [0xf08ac4, 0xf3a4d0, 0xe7a6e2, 0xe884d2, 0xf8bcd6], PINES = [0x1f8f68, 0x258f5e, 0x2f9d6a];

/** Reroute the stretches of a path that run through buildings: A* on a fine grid between the last and next clear points. */
function detour(pts, tight, blocked) {
  const bad = pts.map(q => tight(q[0], q[1])), out = []; const k = .7;
  for (let i = 0; i < pts.length; i++) {
    if (!bad[i]) { out.push(pts[i]); continue; } let j = i; while (j < pts.length && bad[j]) j++; if (!out.length || j >= pts.length) { i = j - 1; if (j < pts.length) continue; break; }
    const a = out.at(-1), b = pts[j], X = x => Math.round((x - a[0]) / k), key = (x, z) => (x + 200) * 400 + z + 200, gx = X(b[0]), gz = Math.round((b[1] - a[1]) / k), open = [[0, 0, 0, 0]], best = new Map([[key(0, 0), 0]]), from = new Map(); let end = null;
    for (let n = 0; open.length && n < 9000; n++) { let m = 0; for (let q = 1; q < open.length; q++) if (open[q][3] < open[m][3]) m = q; const [x, z, g] = open.splice(m, 1)[0]; if (Math.abs(x - gx) <= 1 && Math.abs(z - gz) <= 1) { end = [x, z]; break; } if (g > best.get(key(x, z))) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; const u = x + dx, v = z + dz; if (Math.abs(u) > 90 || Math.abs(v) > 90 || blocked(a[0] + u * k, a[1] + v * k)) continue; const c = g + Math.hypot(dx, dz), id = key(u, v); if (c < (best.get(id) ?? 1e9)) { best.set(id, c); from.set(id, [x, z]); open.push([u, v, c, c + Math.hypot(u - gx, v - gz)]); } } }
    if (end) { const r = []; for (let q = end; q; q = from.get(key(...q))) r.push([a[0] + q[0] * k, a[1] + q[1] * k]); r.reverse(); for (let t = 0; t < 3; t++) for (let q = 1; q < r.length - 1; q++) { const m = [(r[q - 1][0] + r[q][0] * 2 + r[q + 1][0]) / 4, (r[q - 1][1] + r[q][1] * 2 + r[q + 1][1]) / 4]; if (!blocked(...m)) r[q] = m; } out.push(...r.slice(1)); } else for (let q = i; q < j; q++) out.push(pts[q]);
    i = j - 1;
  }
  return out.length > 4 ? out : pts;
}

export function buildWorld(progress = () => { }) {
  const T = new Terrain(), lib = new MeshLibrary(), rng = new Rng(20241); addNature(lib); addBuildings(lib); addMovers(lib); addPeople(lib); addProps(lib);
  const inst = new InstanceList(200000), col = new Colliders(), id = n => lib.id(n), H = (x, z) => T.heightAt(x, z);
  const occ = new Uint8Array(SIZE * SIZE), oi = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? -1 : j * SIZE + i; };
  const mark = (x, z, r, f) => { for (let a = -Math.ceil(r); a <= r; a++) for (let b = -Math.ceil(r); b <= r; b++) if (Math.hypot(a, b) <= r + .5) { const q = oi(x + a, z + b); if (q >= 0) occ[q] |= f; } }, at = (x, z) => { const q = oi(x, z); return q < 0 ? 255 : occ[q]; };
  const free = (x, z, r, mask = 255) => { for (let a = -Math.ceil(r); a <= r; a++) for (let b = -Math.ceil(r); b <= r; b++) if (at(x + a, z + b) & mask) return false; return true; };
  // coarse season map, bilinear
  const SN = 168, SM = new Float32Array((SN + 1) * (SN + 1) * 4); for (let j = 0; j <= SN; j++) for (let i = 0; i <= SN; i++) { const x = X0 + i * SIZE / SN, z = Z0 + j * SIZE / SN; SM.set(seasonAt(x, H(x, z), z), (j * (SN + 1) + i) * 4); }
  const season = (x, z) => { const u = clamp((x - X0) / SIZE * SN, 0, SN - .001), v = clamp((z - Z0) / SIZE * SN, 0, SN - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = (j * (SN + 1) + i) * 4, w = SN * 4 + 4, o = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) o[k] = lerp(lerp(SM[q + k], SM[q + 4 + k], a), lerp(SM[q + w + k], SM[q + w + 4 + k], a), b); return o; };
  const put = (m, x, z, o = {}, y) => inst.push(typeof m === 'string' ? id(m) : m, x, y ?? H(x, z), z, o);

  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) if (T.waterAt(X0 + i + .5, Z0 + j + .5) > -99) occ[j * SIZE + i] |= OCC.WATER;
  for (let s = -84; s <= 84; s += 1) { const p = trackPoint(s); mark(p[0], p[2], 4, OCC.BUILD); }
  progress('Raising the viaduct');

  // ---- landmarks ----
  put('viaduct', 0, 0, { snow: .0 }, 0); put('bridge', BRIDGE.x, BRIDGE.z, { yaw: BRIDGE.yaw }, 0);
  for (const s of [-1, 1]) { const p = trackPoint(s * 77.5); put('portal', p[0], p[2], { yaw: (s > 0 ? 0 : PI) + p[0] / ARC.r, snow: s > 0 ? .6 : 0 }, DECK_Y); const q = trackPoint(s * 67.5, 2.66); put('platform', q[0], q[2], { yaw: q[0] / ARC.r, a: s > 0 ? L.ROOF.snowred : L.ROOF.teal, snow: s > 0 ? .5 : 0 }, DECK_Y); put(s > 0 ? 'sign_snowdrop' : 'sign_blossom', q[0], q[2], { yaw: q[0] / ARC.r }, DECK_Y); mark(q[0], q[2] + 2, 7, OCC.BUILD); }
  for (let i = -8; i <= 8; i++) { const c = i * 10.4 + 5.2; if (Math.abs(c) > 78) continue; const p = trackPoint(c); col.add({ x: p[0], z: p[2], hw: 1.75, hd: 2.8, c: Math.cos(p[0] / ARC.r), s: Math.sin(p[0] / ARC.r), top: 15 }); }
  const places = L.PLACES.map(([name, px, py, r, s]) => { const p = T.ref(px, py); return { name, x: p[0], y: p[1], z: p[2], r, season: s }; });
  const buildings = [];
  const DIM = { a: [6.2, 4.6], b: [5.6, 4.4], c: [4.9, 4.3], d: [7.4, 4.8], e: [5.6, 4.3], f: [5.4, 4.4], barn: [8, 5.4] };
  for (const [px, py, k, roof, yaw, snow, wall] of L.HOUSES) {
    const [x, , z0] = T.ref(px, py), d = DIM[k], z = z0 - d[1] / 2, y = Math.max(H(x - 2, z + 1.5), H(x + 2, z + 1.5), H(x, z)) - .1, w = wall ?? rng.pick([0xfff6e4, 0xfdeed6, 0xfffaf0, 0xf8e8cc]);
    put(k === 'barn' ? 'barn' : 'house_' + k, x, z, { yaw, a: roof, b: w, snow }, y); mark(x, z, 4.4, OCC.BUILD);
    col.add({ x, z, hw: d[0] / 2 + .1, hd: d[1] / 2 + .1, c: Math.cos(yaw), s: Math.sin(yaw), top: y + 6.4, eave: y + 2.1 }); buildings.push({ x, y, z, yaw, k, roof, chimney: y + 6, snow });
  }
  const marks = {};
  for (const [px, py, m, a, yaw, snow, r] of L.LANDMARKS) { const [x, , z0] = T.ref(px, py), z = r > 1.5 ? z0 - r * .7 : z0, y = H(x, z) - (r > 1.5 ? .1 : 0); put(m, x, z, { yaw, a: a || 0xffffff, b: 0xfff8ea, snow }, y); mark(x, z, r + .8, OCC.BUILD); col.add({ x, z, r: r + .05 }); marks[m] ??= { x, y, z, yaw }; }

  // ---- roads ----
  const paths = L.PATHS.map(p => { let w = (p.p || []).map(q => { const r = T.ref(q[0], q[1]); return [r[0], r[2]]; }); if (p.w) w = p.w.concat(w); if (p.then) w = w.concat(p.then); return { pts: spline(w, 1), width: p.width }; });
  for (const p of paths) { const tight = (x, z) => { const r = col.resolve(x, z, 1.35, H(x, z) + .5); return Math.abs(r[0] - x) + Math.abs(r[1] - z) > 1e-3; }; p.pts = detour(p.pts, tight, (x, z) => tight(x, z) || !!(at(x, z) & OCC.WATER)); }
  for (const p of paths) for (const q of p.pts) mark(q[0], q[1], p.width, OCC.PATH);

  // ---- places to play ----
  const sites = addSites({ put, col, mark, H, OCC, marks, season });

  // ---- fields ----
  progress('Planting the fields');
  const quads = [], cropCount = {};
  const crops = { none: null, fir: 'pine' };
  const plant = (F, Q) => {
    const P = (u, v) => [lerp(lerp(Q[0][0], Q[1][0], u), lerp(Q[3][0], Q[2][0], u), v), lerp(lerp(Q[0][1], Q[1][1], u), lerp(Q[3][1], Q[2][1], u), v)];
    const LU = (dist2d(...Q[0], ...Q[1]) + dist2d(...Q[3], ...Q[2])) / 2, LV = (dist2d(...Q[0], ...Q[3]) + dist2d(...Q[1], ...Q[2])) / 2, rows = Math.max(1, Math.round(LV / F.row)), n = Math.max(1, Math.round(LU / F.gap)), m = F.crop in crops ? crops[F.crop] : 'crop_' + F.crop;
    quads.push({ Q, soil: rgb(F.soil), stripe: F.stripe !== undefined ? rgb(F.stripe) : null, rows, crop: F.crop });
    for (let a = 0; a <= LU; a += .8) for (let b = 0; b <= LV; b += .8) { const p = P(a / LU, b / LV), q = oi(p[0], p[1]); if (q >= 0) occ[q] |= OCC.FIELD; }
    if (!m) return; const mid = id(m);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const j = F.loose ? .5 : .12, p = P((i + .5 + rng.range(-j, j)) / n, (r + .5 + rng.range(-j, j) * (F.loose ? 1 : .35)) / rows); if (at(p[0], p[1]) & (OCC.BUILD | OCC.PATH | OCC.WATER) || rng.next() < (F.loose ? .12 : .025)) continue;
      const c = F.mix ? rng.pick(F.c) : F.c[r % F.c.length], s = rng.range(.86, 1.18) * (F.crop === 'fir' ? .3 : 1) * (F.gap > 1 && F.crop !== 'fir' && F.crop !== 'pumpkin' && F.crop !== 'cabbage' ? 1.3 : 1);
      put(mid, p[0], p[1], { a: mixHex(c, 0xffffff, rng.range(0, .08)), b: F.b ?? c, s, yaw: rng.range(-.35, .35) + (F.crop === 'vine' ? -Math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]) : rng.range(0, TAU)), snow: F.snow ?? 0 }); cropCount[F.crop] = (cropCount[F.crop] || 0) + 1;
    }
  };
  for (const F of L.FIELDS) { const Q = F.q.map(([a, b]) => { const p = T.ref(a, b); return [p[0], p[2]]; }), per = Q.reduce((s, q, i) => Math.max(s, dist2d(...q, ...Q[(i + 1) % 4])), 0); if (per > 130) { console.warn('field too large, skipped', F.crop, F.q[0], per | 0); continue; } plant(F, Q); }
  const meadows = L.MEADOWS.map(([q, c]) => ({ Q: q.map(([a, b]) => { const p = T.ref(a, b); return [p[0], p[2]]; }), c: rgb(c) }));
  for (const m of meadows) { const xs = m.Q.map(q => q[0]), zs = m.Q.map(q => q[1]); for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let z = Math.min(...zs); z < Math.max(...zs); z++) if (inQuad(x, z, m.Q)) { const q = oi(x, z); if (q >= 0) occ[q] |= OCC.MEADOW; } }
  const forests = L.FORESTS.map(([Q, d, m]) => ({ Q, d, m }));
  /** forest polygon containing the ground point, tested in picture space and only where the postcard camera can see it */
  const forestAt = (x, z) => { const y = H(x, z), p = refProject(x, y, z); if (p[2] < 40 || p[2] > 420) return; const f = forests.find(f => inQuad(p[0], p[1], f.Q)); if (!f) return; const q = T.ref(p[0], p[1]); return dist2d(q[0], q[2], x, z) < 14 ? f : undefined; };
  // patchwork quilt everywhere the picture leaves room
  const AUTO = [
    [['tulip', [0xf59ab8, 0xffffff], G0(0x7fae3e)], ['lavender', [0xa98af0], 0x6f944a], ['tulip', [0xf6d63a], 0x7fae3e], ['cabbage', [0x9fce6a], 0x6a4a34], ['wheat', [0xc9d65a], 0x8fae3e], ['vine', [0x6cbf3c], 0x6a4a34]],
    [['lavender', [0x7a4fd8], 0x6a7a3e], ['wheat', [0xeccb4c], 0xc0a03c], ['sunflower', [0xffc51f], 0x5c5a26], ['poppy', [0xe8291f], 0x5f9136], ['vine', [0x4f9a36], 0x6a4a34], ['cabbage', [0x8fc66a], 0x5a4030]],
    [['corn', [0xd9a43e], 0xa87c36], ['pumpkin', [0xc9620f], 0x7d8a32], ['vine', [0xc92b2a], 0x5a3a2c], ['vine', [0xe08a2a], 0x5a3a2c], ['wheat', [0xdcae44], 0xb8923a], ['lavender', [0x7a4fc0], 0x7a5a3c]],
    [['cabbage', [0x7f9fa0], 0xf0f2f8], ['corn', [0xeee2c0], 0xeceaf0], ['tulip', [0xf08c9a], 0xf0f0f6], ['lavender', [0xb8a4e4], 0xeeeef8], ['fir', [0x1f8a70], 0xf2f4fa], ['none', [], 0xf4f5fa]]];
  function G0(c) { return c; }
  let auto = 0;
  for (const pass of [0, 1]) for (let gz = Z0 + 20; gz < Z0 + SIZE - 20; gz += 24) for (let gx = X0 + 16; gx < X0 + SIZE - 16; gx += 30) {
    const x = gx + rng.range(-5, 5) + pass * 14, z = gz + rng.range(-4, 4) + pass * 11, w = pass ? rng.range(5.5, 8) : rng.range(8.5, 13.5), d = pass ? rng.range(5, 7) : rng.range(7, 10.5), a = rng.range(-.5, .5) + (rng.chance(.35) ? PI / 2 : 0); if (z < -395 && rng.chance(.55)) continue;
    const c = Math.cos(a), s = Math.sin(a), Q = [[-w, d], [w, d], [w, -d], [-w, -d]].map(([u, v]) => [x + (u + rng.range(-2, 2)) * c + (v + rng.range(-1.5, 1.5)) * s, z - u * s + v * c]);
    let ok = true; for (let i = 0; i < 25 && ok; i++) { const u = i % 5 / 4, v = (i / 5 | 0) / 4, p = [lerp(lerp(Q[0][0], Q[1][0], u), lerp(Q[3][0], Q[2][0], u), v), lerp(lerp(Q[0][1], Q[1][1], u), lerp(Q[3][1], Q[2][1], u), v)]; if (!free(p[0], p[1], 2) || T.slope(p[0], p[1]) > .06) ok = false; }
    if (!ok || rng.chance(.12) || forestAt(x, z)) continue;
    const sw = season(x, z), k = sw.indexOf(Math.max(...sw)), [crop, cs, soil] = rng.pick(AUTO[k]), far = z < -60 || z > 100 ? 1.25 : 1; auto++;
    plant({ crop, c: cs, soil, row: ({ vine: 2.1, fir: 3, pumpkin: 2.1, cabbage: 1.9, corn: 1.9 }[crop] ?? 1.5) * far, gap: ({ vine: 1, fir: 2.6, pumpkin: 1.6, cabbage: 1.4, corn: 1.15 }[crop] ?? .85) * far, snow: k === 3 ? .3 : 0, stripe: crop === 'none' ? 0xa9764c : undefined }, Q);
    // hedge or wall round the patch
    for (let e = 0; e < 4; e++) if (rng.chance(.6)) { const A = Q[e], B = Q[(e + 1) % 4], n = dist2d(...A, ...B) / 1.7 | 0, stone = rng.chance(.3); for (let i = 0; i <= n; i++) { const X = lerp(A[0], B[0], i / n) + rng.range(-.2, .2), Z = lerp(A[1], B[1], i / n) + rng.range(-.2, .2); if (!free(X, Z, 0, OCC.PATH | OCC.WATER | OCC.BUILD)) continue; stone ? put('drystone', X, Z, { yaw: -Math.atan2(B[1] - A[1], B[0] - A[0]), a: 0xc9beb0, snow: k === 3 ? .7 : 0 }) : put('bush', X, Z, { a: rng.pick(k === 2 ? [0x9a8a34, 0xc0702c, 0x6a8a34] : GREENS.summer), s: rng.range(.7, 1.15), yaw: rng.range(0, TAU), snow: k === 3 ? .7 : 0 }); } }
  }

  // ---- hand-placed trees, hedges, walls, straw ----
  progress('Growing the forests');
  const tree = (kind, x, z, c, s, snow = 0) => { const m = { round: 'tree_round', wide: 'tree_wide', tall: 'tree_tall' }[kind] || kind; put(m, x, z, { a: c, s, sy: s * rng.range(.92, 1.14), yaw: rng.range(0, TAU), snow, param: rng.next() }); mark(x, z, 1, OCC.TREE); col.add({ x, z, r: .3 * s }); };
  for (let u = -16; u <= 16; u++) mark(BRIDGE.x + u * Math.cos(BRIDGE.yaw), BRIDGE.z - u * Math.sin(BRIDGE.yaw), 3.4, OCC.BUILD);   // nothing grows through the bridge
  { const c = Math.cos(BRIDGE.yaw), s = Math.sin(BRIDGE.yaw); for (const e of [-1, 1]) for (const v of [-1.8, 1.8]) for (let u = 6.9; u < 11.9; u += 1.2) col.add({ x: BRIDGE.x + e * u * c + v * s, z: BRIDGE.z - e * u * s + v * c, hw: .6, hd: .16, c, s, top: bridgeY(u) + .6 }); }   // its parapets, where they meet the banks
  for (const [px, py, k, c, s] of L.TREES) { const [x, , z] = T.ref(px, py); if (at(x, z) & (OCC.WATER | OCC.BUILD)) continue; tree(k, x, z, c, s * (k === 'round' ? 1.1 : 1)); }
  const along = (px, step, fn) => { const w = px.map(q => { const r = T.ref(q[0], q[1]); return [r[0], r[2]]; }), pts = spline(w, step); pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)]; fn(p[0], p[1], -Math.atan2(q[1] - o[1], q[0] - o[0])); }); };
  for (const [p, c, m, st] of L.HEDGES) along(p, st, (x, z) => { if (at(x, z) & (OCC.PATH | OCC.WATER | OCC.BUILD)) return; const sn = season(x, z)[3]; put(m, x, z, { a: mixHex(c, 0x8fbf3a, rng.next() * .3), s: rng.range(1, 1.5), yaw: rng.range(0, TAU), snow: sn * .6 }); mark(x, z, .5, OCC.TREE); });
  for (const p of L.WALLS) along(p, 1.75, (x, z, yaw) => { if (at(x, z) & (OCC.PATH | OCC.WATER | OCC.BUILD)) return; put('drystone', x, z, { yaw, a: mixHex(0xd2c8bc, 0xaaa09a, rng.next()), s: rng.range(.95, 1.15), snow: season(x, z)[3] * .75 }); mark(x, z, .5, OCC.TREE); col.add({ x, z, hw: .9, hd: .3, c: Math.cos(yaw), s: Math.sin(yaw), top: H(x, z) + .6 }); });
  for (const [px, py, sn] of L.BALES) { const [x, , z] = T.ref(px, py); if (at(x, z) & OCC.WATER) continue; put('bale', x, z, { yaw: rng.range(0, TAU), snow: sn, s: 1.15 }); mark(x, z, 1, OCC.TREE); col.add({ x, z, r: .75 }); }

  // ---- river banks ----
  const pickW = (s, x, z) => { const r = hash(x * 13 | 0, z * 13 | 0, 5); let a = 0; for (let i = 0; i < 4; i++) { a += s[i]; if (r < a) return i; } return 1; };
  T.river.forEach((p, i) => {
    const q = T.river[Math.min(i + 1, T.river.length - 1)], o = T.river[Math.max(i - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const d = p.hw + rng.range(.9, 3.6), x = p.x + nx * d * s + rng.range(-.7, .7), z = p.z + nz * d * s + rng.range(-.7, .7); if (!free(x, z, 1, OCC.PATH | OCC.BUILD) || at(x, z) & (OCC.WATER | OCC.TREE)) continue;
      const S = pickW(season(x, z), x, z), t = rng.next(), c = [[0xa9c44a, 0x8fbf4a, 0xc8d470], [0xb9c24c, 0x9ab84a, 0xd4cf6a], [0xd9b24a, 0xc99a3a, 0xe2c566], [0xc9c4b0, 0xb0b8b0, 0xd9d4c4]][S];
      if (t < .42) put('reeds', x, z, { a: rng.pick(c), s: rng.range(.7, 1.25), yaw: rng.range(0, TAU), snow: S === 3 ? .4 : 0 }); else if (t < .72) { put('bush', x, z, { a: rng.pick(c), s: rng.range(.7, 1.3), yaw: rng.range(0, TAU), snow: S === 3 ? .7 : 0 }); mark(x, z, .6, OCC.TREE); } else put(rng.chance(.5) ? 'rock' : 'rock2', x, z, { a: rng.pick([0xc9beb0, 0xb0a79c, 0xddd2c2]), s: rng.range(.5, 1.6), yaw: rng.range(0, TAU), snow: S === 3 ? .7 : 0 });
    }
  });
  for (const K of LAKES) for (let i = 0; i < K.rx * 5; i++) { const a = rng.range(0, TAU), r = rng.range(1.02, 1.16), x = K.x + Math.cos(a) * K.rx * r, z = K.z + Math.sin(a) * K.rz * r; if (T.waterAt(x, z) > -9 || at(x, z) & (OCC.PATH | OCC.BUILD | OCC.FIELD)) continue; const S = pickW(season(x, z), x, z); rng.chance(.5) ? put('reeds', x, z, { a: S === 3 ? 0xc9c4b0 : 0xa9b84a, s: rng.range(.8, 1.4), snow: S === 3 ? .4 : 0 }) : put('bush', x, z, { a: rng.pick(S === 2 ? GREENS.autumn : GREENS.summer), s: rng.range(.7, 1.3), snow: S === 3 ? .7 : 0 }); }

  // ---- lamps, benches, signposts, bunting ----
  const lamps = [], benches = [];
  for (const p of paths) for (let i = 6, sd = 1; i < p.pts.length - 2; i += 11, sd = -sd) { const a = p.pts[i], b = p.pts[i + 1], l = dist2d(...a, ...b) || 1, x = a[0] - (b[1] - a[1]) / l * (p.width + .55) * sd, z = a[1] + (b[0] - a[0]) / l * (p.width + .55) * sd; if (at(x, z) & (OCC.BUILD | OCC.WATER) || !places.some(q => dist2d(q.x, q.z, x, z) < q.r * 1.15)) continue; put('lamp', x, z, { snow: season(x, z)[3] * .7 }); lamps.push([x, H(x, z) + 2.45, z]); mark(x, z, .5, OCC.TREE); col.add({ x, z, r: .12 }); if (rng.chance(.45)) { const bx = x + (b[0] - a[0]) / l * 1.5, bz = z + (b[1] - a[1]) / l * 1.5; if (free(bx, bz, 0)) { put('bench', bx, bz, { yaw: Math.atan2((b[1] - a[1]) * sd, -(b[0] - a[0]) * sd), snow: season(bx, bz)[3] * .6 }); mark(bx, bz, 1, OCC.TREE); col.add({ x: bx, z: bz, r: .42, top: H(bx, bz) + .9 }); benches.push({ x: bx, z: bz, y: H(bx, bz), yaw: Math.atan2((b[1] - a[1]) * sd, -(b[0] - a[0]) * sd) }); } } }

  // ---- woods painted in picture space, so they sit exactly where the artwork has them ----
  const plantTree = (S, x, z, sc) => {
    const t = rng.next();
    if (S === 0) t < .34 ? tree(rng.pick(['round', 'wide']), x, z, rng.pick(BLOSSOM), sc * .92) : t < .5 ? tree(rng.pick(['pine', 'pine2']), x, z, rng.pick(PINES), sc * .9) : tree(rng.pick(['round', 'wide', 'tall', 'round']), x, z, rng.pick(GREENS.spring), sc);
    else if (S === 1) t < .24 ? tree(rng.pick(['pine', 'pine2']), x, z, rng.pick(PINES), sc) : tree(rng.pick(['round', 'wide', 'tall', 'round']), x, z, rng.pick(GREENS.summer), sc);
    else if (S === 2) t < .13 ? tree(rng.pick(['pine', 'pine2']), x, z, rng.pick(PINES), sc) : tree(rng.pick(['round', 'wide', 'tall', 'round']), x, z, rng.pick(GREENS.autumn), sc);
    else t < .14 ? tree('bare', x, z, 0xffffff, sc, .4) : t < .17 ? tree('round', x, z, 0xc42a3a, sc * .6, .35) : tree(rng.pick(['pine', 'pine2']), x, z, rng.pick([0x1f8f76, 0x238a6a, 0x2a9a80]), sc, rng.range(.2, .52));
  };
  for (const f of forests) { const xs = f.Q.map(q => q[0]), ys = f.Q.map(q => q[1]); for (let py = Math.min(...ys); py < Math.max(...ys); py += 15) for (let px = Math.min(...xs); px < Math.max(...xs); px += 23) { const a = px + rng.range(-9, 9), b = py + rng.range(-6, 6); if (rng.next() > f.d || !inQuad(a, b, f.Q)) continue; const [x, , z] = T.ref(a, b); if (z < -130 || !free(x, z, 1, OCC.BUILD | OCC.PATH | OCC.WATER | OCC.TREE | OCC.FIELD)) continue; plantTree({ spring: 0, green: 1, autumn: 2, winter: 3 }[f.m], x, z, rng.range(.85, 1.3)); } }

  // ---- wild scatter: trees, bushes, flowers, grass ----
  const cell = 3.3;
  for (let gz = Z0 + 2; gz < Z0 + SIZE - 2; gz += cell) for (let gx = X0 + 2; gx < X0 + SIZE - 2; gx += cell) {
    const x = gx + rng.range(0, cell), z = gz + rng.range(0, cell); if (at(x, z) & ~OCC.MEADOW) continue;
    const F = forestAt(x, z), back = sstep(-150, -420, z), edge = Math.max(sstep(190, 300, Math.abs(x)), sstep(112, 140, z)), n = fbm(x / 38, z / 38, 3, 61), sl = T.slope(x, z);
    let d = F ? F.d : n > .56 - (season(x, z)[2] > .5 ? .05 : 0) - back * .13 - edge * .16 - sl * .4 ? .62 : .035 + .05 * back; if (at(x, z) & OCC.MEADOW) d = .0; if (z > 60 && z < 178 && Math.abs(x) < 30 && !F) d *= .5;
    const s = season(x, z), S = F ? { spring: 0, green: 1, autumn: 2, winter: 3 }[F.m] : pickW(s, x, z), near = clamp((z + 260) / 200);
    if (rng.next() < d) {
      if (free(x, z, 1.4, OCC.BUILD | OCC.PATH | OCC.WATER)) plantTree(S, x, z, rng.range(.8, 1.3) * (F ? 1.05 : 1));
    } else if (rng.next() < .13 + (F ? .3 : 0)) put('bush', x, z, { a: rng.pick(S === 2 ? [...GREENS.autumn, 0xa89a3a] : S === 3 ? [0x4f7a62, 0xb52a34, 0x5f8a6a] : GREENS[S ? 'summer' : 'spring']), s: rng.range(.5, 1.1), yaw: rng.range(0, TAU), snow: S === 3 ? .7 : 0 });
    else if (rng.next() < .02) put(rng.chance(.5) ? 'rock' : 'rock2', x, z, { a: 0xc4bab0, s: rng.range(.5, 1.5), yaw: rng.range(0, TAU), snow: S === 3 ? .75 : 0 });
    if (S < 3 && near > .02) {
      const M = at(x, z) & OCC.MEADOW; for (let k = 0; k < 1; k++) { const a = x + rng.range(-1.7, 1.7), b = z + rng.range(-1.7, 1.7); if (at(a, b) & ~(OCC.MEADOW | OCC.TREE)) continue; put('grass', a, b, { a: rng.pick(S === 2 ? [0xc0aa3c, 0xd0b44a, 0xa8a03a] : S ? [0x86b63a, 0x9abf44, 0x78ac38] : [0x7fc238, 0x92cc48, 0x70b838]), s: rng.range(.8, 1.5), yaw: rng.range(0, TAU) }); }
      if (rng.next() < (M ? .5 : .34)) for (let k = 0; k < 2; k++) { const a = x + rng.range(-1.7, 1.7), b = z + rng.range(-1.7, 1.7); if (!(at(a, b) & ~(OCC.MEADOW | OCC.TREE))) put('wildflower', a, b, { a: rng.pick(S === 2 ? [0xf0a83a, 0xe8623a, 0xc25a9a] : [0xffffff, 0xf7b8d8, 0xffe45a, 0xc9a8f4, 0xff7a8a]), s: rng.range(.8, 1.3), yaw: rng.range(0, TAU) }); }
      if (S === 2 && rng.next() < .05) put('mushroom', x, z, { a: 0xe0402c, s: rng.range(.8, 1.6) });
    }
  }
  // distant woods on the outer hills
  for (let i = 0; i < 9000; i++) { const a = rng.range(0, TAU), r = 340 + Math.sqrt(rng.next()) * 480, x = Math.cos(a) * r, z = -170 + Math.sin(a) * r; if (x > X0 && x < X0 + SIZE && z > Z0 && z < Z0 + SIZE || dist2d(x, z, 0, 170) < 60) continue; if (fbm(x / 80, z / 80, 3, 71) < .43) continue; const y = wildHeight(x, z), s = seasonAt(x, y, z), S = z > 120 ? 1 : pickW(s, x, z), sc = rng.range(1, 1.7); inst.push(id(S === 3 || rng.chance(.55) ? 'pine' : 'tree_round'), x, y, z, { a: S === 3 ? 0x2a8a7a : S === 2 ? rng.pick(GREENS.autumn) : rng.pick(S === 0 && rng.chance(.12) ? BLOSSOM : GREENS.summer), s: sc, snow: S === 3 ? .5 : 0, yaw: a * 7 }); }
  // clouds
  // each cloud is a heap of soft billows: p.xyz size | rgb, how high in the cloud | kind 3, seed
  const heaps = [], heap = (p, W, flat = 1) => { const r = new Rng(heaps.length * 31 + 5), dx = -p[2], dz = p[0], l = Math.hypot(dx, dz) || 1, o = []; for (let i = 0; i < 30; i++) { const t = (i + .5) / 30 * 2 - 1 + r.range(-.05, .05), e = Math.sqrt(Math.max(.03, 1 - t * t)), h = r.next() ** 1.4 * e * flat, R = W * r.range(.13, .22) * (.45 + .55 * e) * (1 - h * .3); o.push([p[0] + dx / l * t * W * .52, p[1] + W * (.05 + h * .26) + R * .25, p[2] + dz / l * t * W * .52, R, 1, 1, 1, clamp(.15 + h * 1.1), 3, r.range(0, 50), 0, 0]); } o.sort((a, b) => a[7] - b[7]); heaps.push([Math.hypot(p[0], p[2] - 170), o]); };
  const cloud = (px, py, w, d, m, q = 1) => heap(refPoint(px, py, d), refPxToWorld(w, d) * 1.1, q);
  for (const [x, y, w] of [[480, 95, 150], [560, 112, 170], [960, 78, 130], [1062, 82, 170], [1150, 100, 120], [1310, 84, 150], [1420, 70, 160], [1500, 92, 150], [1620, 66, 190], [1720, 76, 200], [860, 112, 120], [300, 118, 150]]) cloud(x, y + 14, w * 1.45, 1750);
  for (const [x, y, w] of [[272, 44, 108], [590, 18, 180], [1415, 14, 148], [1165, 30, 95], [60, 12, 120]]) cloud(x, y, w, 1500, '', .5);
  for (let i = 0; i < 26; i++) { const a = rng.range(-.15, PI + .15), r = rng.range(900, 1500), s = rng.range(45, 110); heap([Math.cos(a) * r, rng.range(190, 460), Math.sin(a) * r], s * 3.6, rng.range(.4, 1)); }

  const clouds = new Float32Array(heaps.sort((a, b) => b[0] - a[0]).flatMap(h => h[1].flat()));
  const staticCount = inst.count;
  return { T, lib, inst, staticCount, col, occ, at, free, OCC, season, places, paths, quads, meadows, buildings, marks, lamps, benches, cropCount, auto, id, H, sites, clouds };
}

/** Ground colour texture (RGBA8, sRGB). a = 255 grass … 0 bare/snow/path (drives shader detail). */
export function paintGround(W, S = 2048) {
  const px = new Uint8ClampedArray(S * S * 4), f = new Float32Array(S * S * 4), k = SIZE / S, T = W.T;
  const base = [[.33, .47, .19], [.36, .46, .18], [.58, .47, .20], [.86, .88, .93]];
  const lx = SIZE / N;
  for (let j = 0; j < S; j++) {
    const z = Z0 + (j + .5) * k;
    for (let i = 0; i < S; i++) {
      const x = X0 + (i + .5) * k, q = (j * S + i) * 4, s = (i & 3) === 0 ? (W._s = W.season(x, z)) : W._s;
      const n = noise(x * .11, z * .11, 3) * .6 + noise(x * .6, z * .6, 4) * .4, v = .86 + .28 * n; const wsum = s[0] + s[1] + s[2] + s[3] || 1;
      let w3 = s[3] / wsum; w3 = clamp((w3 - .5) * 3 + .5 + (n - .5) * 1.6); const g = 1 - w3, o = (s[0] + s[1] + s[2]) || 1;
      for (let c = 0; c < 3; c++) f[q + c] = ((base[0][c] * s[0] + base[1][c] * s[1] + base[2][c] * s[2]) / o * v) * g + base[3][c] * w3 * (.96 + .05 * n);
      f[q + 3] = g;
    }
  }
  const blend = (x, z, c, a, al) => { const i = Math.floor((x - X0) / k), j = Math.floor((z - Z0) / k); if (i < 0 || j < 0 || i >= S || j >= S) return; const q = (j * S + i) * 4; for (let m = 0; m < 3; m++) f[q + m] += (c[m] - f[q + m]) * a; f[q + 3] += (al - f[q + 3]) * a; };
  const raster = (Q, fn) => { const xs = Q.map(q => q[0]), zs = Q.map(q => q[1]); for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z += k) for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x += k) if (inQuad(x + (noise(x, z, 8) - .5) * .7, z + (noise(x, z, 9) - .5) * .7, Q)) fn(x, z); };
  for (const m of W.meadows) raster(m.Q, (x, z) => { const v = .9 + .2 * noise(x * .3, z * .3, 5); blend(x, z, m.c.map(c => c * v), .8, .9); });
  for (const F of W.quads) {
    const Q = F.Q, ex = Q[3][0] - Q[0][0], ez = Q[3][1] - Q[0][1], ux = Q[1][0] - Q[0][0], uz = Q[1][1] - Q[0][1], fx = Q[2][0] - Q[1][0], fz = Q[2][1] - Q[1][1];
    raster(Q, (x, z) => { // solve row coordinate v (one Newton-free fixed point on the bilinear patch)
      let v = .5, u = .5; const px0 = x - Q[0][0], pz0 = z - Q[0][1]; for (let it = 0; it < 4; it++) { const gx = ex + (fx - ex) * u, gz = ez + (fz - ez) * u, hx = ux + (fx - ex) * 0, hz = uz + (fz - ez) * 0, D = hx * gz - hz * gx || 1e-6; u = (px0 * gz - pz0 * gx) / D; v = (hx * pz0 - hz * px0) / D; }
      const r = v * F.rows, t = Math.abs(r - Math.floor(r) - .5) * 2, n = .86 + .28 * noise(x * .9, z * .9, 6); // t: 0 on the row, 1 in the furrow
      if (F.stripe) { const a = sstep(.42, .58, t); blend(x, z, mix3(F.stripe, F.soil, a).map(c => c * n), .95, .1); } else blend(x, z, F.soil.map(c => c * n * (1.08 - .3 * t)), .92, .25);
    });
  }
  for (const p of W.paths) for (const [cx, cz] of p.pts) { const R = p.width + 1; for (let z = cz - R; z <= cz + R; z += k) for (let x = cx - R; x <= cx + R; x += k) { const d = Math.hypot(x - cx, z - cz) + (noise(x * 1.4, z * 1.4, 7) - .5) * .9, a = 1 - sstep(p.width - .35, p.width + .35, d); if (a <= 0) continue; const n = .88 + .24 * noise(x * 1.9, z * 1.9, 12), wi = W.season(x, z)[3], c = mix3([.72, .62, .47], [.80, .77, .76], wi).map(v => v * n); blend(x, z, c, a * .5, .12); } }
  for (const [n, c, a] of [['garden', [.62, .50, .34], .55], ['orchard', [.55, .52, .26], .4]]) { const S0 = W.sites[n], cs = Math.cos(S0.yaw), sn = Math.sin(S0.yaw); for (let v = -S0.hd - 1; v <= S0.hd + 1; v += k * .7) for (let u = -S0.hw - 1; u <= S0.hw + 1; u += k * .7) { const x = S0.x + u * cs + v * sn, z = S0.z - u * sn + v * cs, e = Math.min(S0.hw - Math.abs(u), S0.hd - Math.abs(v)) + (noise(x * .9, z * .9, 14) - .5) * 1.4; blend(x, z, c.map(q => q * (.85 + .3 * noise(x * 1.7, z * 1.7, 15))), a * sstep(-.6, .7, e) * .6, .45); } }
  // shores & river beds
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = X0 + (i + .5) * k, z = Z0 + (j + .5) * k, gi = Math.round((x - X0) / lx), gj = Math.round((z - Z0) / lx), q = gj * (N + 1) + gi, r = T.riverIdx[q]; let y = -99;
    if (r >= 0 && T.riverDist[q] < T.river[r].hw + 4) y = T.river[r].y; else for (const K of LAKES) if (Math.hypot((x - K.x) / K.rx, (z - K.z) / K.rz) < 1.2) y = K.y; if (y < -50) continue;
    const h = T.heightAt(x, z) - y, a = 1 - sstep(.12, .5, h + (noise(x, z, 13) - .5) * .3); if (a > 0) blend(x, z, mix3([.33, .42, .36], [.84, .76, .58], sstep(-.9, .05, h)), a, 0);
  }
  for (const B of W.buildings) { for (let z = B.z - 5; z < B.z + 6; z += k) for (let x = B.x - 5; x < B.x + 5; x += k) { const d = Math.hypot((x - B.x) / 1.15, z - B.z - .8) + noise(x, z, 3) * 1.4, a = 1 - sstep(3, 4.8, d); if (a > 0) blend(x, z, B.snow > .3 ? [.9, .89, .92] : [.72, .66, .42], a * .55, .3); } }
  for (let i = 0; i < S * S * 4; i++) px[i] = f[i] * 255 + .5;
  return { size: S, data: px };
}

/** Water surfaces: [x,y,z, across(-1..1), along(m), flow speed, fall 0..1] per vertex */
export function buildWater(T) {
  const v = [], ix = [], A = 10; const R = T.river;
  R.forEach((p, i) => { const q = R[Math.min(i + 1, R.length - 1)], o = R[Math.max(i - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l, fall = clamp((o.y - q.y) / l * 1.5); for (let k = 0; k <= A; k++) { const a = k / A * 2 - 1, w = p.hw + 2.2; v.push(p.x + nx * a * w, p.y, p.z + nz * a * w, a, p.s, .8 + fall * 2, fall); } });
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < A; k++) { const o = i * (A + 1) + k; ix.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); }
  for (const K of LAKES) { const c = v.length / 7, n = 48, m = 6; v.push(K.x, K.y - .02, K.z, 0, 0, .12, 0); for (let r = 1; r <= m; r++) for (let i = 0; i < n; i++) { const a = i / n * TAU, t = r / m * 1.17; v.push(K.x + Math.cos(a) * K.rx * t, K.y - .02, K.z + Math.sin(a) * K.rz * t, 0, 0, .12, K.name === 'Ice Pond' || K.name === 'Frostmere' ? -1 : 0); } for (let i = 0; i < n; i++) ix.push(c, c + 1 + i, c + 1 + (i + 1) % n); for (let r = 0; r < m - 1; r++) for (let i = 0; i < n; i++) { const a = c + 1 + r * n + i, b = c + 1 + r * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); } }
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix) };
}

/** Everything beyond the playable square: hills, then mountains. 24-byte static-mesh vertices via MeshBuilder-like arrays. */
export function buildOuter() {
  const per = 4 * 150, rings = 140, P = [], C = [], I = []; const cx = X0 + SIZE / 2, cz = Z0 + SIZE / 2, h2 = SIZE / 2;
  const sq = i => { const t = i / per * 4, s = Math.floor(t) % 4, f = (t - Math.floor(t)) * 2 - 1; return [[f, -1], [1, f], [-f, 1], [-1, -f]][s]; };
  for (let r = 0; r <= rings; r++) { const t = r / rings, sc = r === 0 ? .985 : 1 + Math.pow(t, 1.55) * 3.7, round = sstep(1, 1.9, sc); for (let i = 0; i < per; i++) { let [a, b] = sq(i); const l = Math.hypot(a, b), m = lerp(1, 1.12 / l, round); const x = cx + a * h2 * sc * m, z = cz + b * h2 * sc * m, y = wildHeight(x, z) - (r === 0 ? 1.4 : 0); P.push(x, y, z); } }
  const nrm = new Float32Array(P.length); const idx = (r, i) => r * per + (i + per) % per;
  for (let k = 0; k < 2; k++) for (let r = 24; r <= rings; r++) { const y = i => P[idx(r, i) * 3 + 1], o = Array.from({ length: per }, (_, i) => (y(i - 1) + 2 * y(i) + y(i + 1)) / 4); o.forEach((v, i) => { P[idx(r, i) * 3 + 1] = v; }); } // take the needles off the far ridges
  for (let r = 0; r < rings; r++) for (let i = 0; i < per; i++) { const a = idx(r, i), b = idx(r, i + 1), c = idx(r + 1, i + 1), d = idx(r + 1, i); I.push(a, d, b, b, d, c); for (const [u, v, w] of [[a, d, b], [b, d, c]]) { const A = [P[u * 3], P[u * 3 + 1], P[u * 3 + 2]], n = cross(sub([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], A), sub([P[w * 3], P[w * 3 + 1], P[w * 3 + 2]], A)); const s = n[1] < 0 ? -1 : 1; for (const q of [u, v, w]) for (let k = 0; k < 3; k++) nrm[q * 3 + k] += n[k] * s; } }
  const out = new Float32Array(P.length / 3 * 9);
  for (let i = 0; i < P.length / 3; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], n = norm([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]), s = seasonAt(x, y, Math.min(z, 148)), r = Math.hypot(x, z + 170), past = sstep(20, 230, z - 150 + 130 * (fbm(x / 45, z / 45, 3, 85) - .5)), edge = Math.max(Math.abs(x - cx), Math.abs(z - cz)) - h2, v = (.88 + .24 * fbm(x / 60, z / 60, 3, 81)) * lerp(.86, 1, sstep(0, 170, edge));
    let c = mix3(mix3([.43, .66, .24], [.46, .62, .25], s[1]), [.70, .58, .25], s[2]); c = mix3(c, [.93, .95, .99], s[3]); c = mix3(c, [.45, .63, .25], past); const rock = sstep(600, 760, r + 90 * fbm(x / 70, z / 70, 3, 82)), snow = sstep(.35, .75, s[3] * (1 - past) * .55 + (y - 110) / 190 + n[1] * .35 + (fbm(x / 40, z / 40, 3, 83) - .5) * .5);
    c = mix3(c, mix3([.60, .53, .56], [.72, .65, .66], fbm(x / 30, z / 30, 3, 84)), rock); c = mix3(c, [.93, .94, .99], rock * snow); out.set([x, y, z, ...n, c[0] * v, c[1] * v, c[2] * v], i * 9);
  }
  return { vertices: out, indices: new Uint32Array(I) };
}
