// Hand-placed ground for the story and the games. World metres. Placed after the roads, before the fields, so nothing grows through them.
import { PI, TAU } from '../core/math.js';
import { ROOF } from './layout.js';
const rot = (S, u, v) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw); return [S.x + u * c + v * s, S.z - u * s + v * c]; };
/** local (u right, v forward) → world */
export const local = rot;
export const SITES = {
  garden: { x: -54, z: 71.5, yaw: 2.4, hw: 6.4, hd: 4.4, name: "Grandpa's Garden", beds: [[-4.2, -1.5], [-1.4, -1.5], [1.4, -1.5], [4.2, -1.5], [-4.2, 1.5], [-1.4, 1.5], [1.4, 1.5], [4.2, 1.5]] },
  orchard: { x: 28, z: 21.5, yaw: PI / 2, hw: 8, hd: 5, name: "Clem's Orchard", trees: [[-6, -3.2], [-3, -3.9], [0, -3.4], [3, -3.9], [6, -3.2]] },
  jetty: { x: -90, z: -101, yaw: Math.atan2(-.648, -.762), hw: 1.2, hd: 5, y: 8.4 + .5, name: "Joss's Jetty" },
  range: { x: 106.7, z: 8.5, yaw: 1.6, hw: 2, hd: 2, name: 'Snowball Slope' },
  bank: { x: -28.35, z: 49.55, yaw: Math.atan2(.71, -.70), hw: 1, hd: 1, name: "Tobias's Bank" },
  spire: { x: 150, z: -120, yaw: .4, hw: 8, hd: 8, name: 'The Needle' },
};
/** ctx = the builder's helpers. Returns SITES with heights filled in. */
export function addSites({ put, col, mark, H, OCC, marks, season }) {
  const S = SITES, out = {}; for (const k in S) { const s = S[k]; out[k] = { ...s, y: s.y ?? H(s.x, s.z) }; for (let u = -s.hw; u <= s.hw; u += 1) for (let v = -s.hd; v <= s.hd; v += 1) { const [x, z] = rot(s, u, v); if (k !== 'range' && k !== 'bank') mark(x, z, .6, k === 'jetty' ? OCC.PATH : OCC.BUILD); } }
  const box = (s, u, v, hw, hd, top, yaw = 0) => { const [x, z] = rot(s, u, v), a = s.yaw + yaw; col.add({ x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), top }); };
  { // the garden: beds, a white fence with an arch, a shed-side crate and a bench feel
    const s = out.garden; s.beds = s.beds.map(([u, v]) => { const [x, z] = rot(s, u, v), y = H(x, z); put('bed', x, z, { yaw: s.yaw }, y); box(s, u, v, 1.17, .74, y + .5); return { x, z, y, yaw: s.yaw }; });
    const run = (u0, v0, u1, v1) => { const n = Math.round(Math.hypot(u1 - u0, v1 - v0) / 2.05); for (let i = 0; i < n; i++) { const t = (i + .5) / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t, [x, z] = rot(s, u, v), a = Math.atan2(-(v1 - v0), u1 - u0); put('picket', x, z, { yaw: s.yaw + a }); box(s, u, v, 1.04, .1, H(x, z) + .9, a); } };
    run(-6.2, -4.1, 6.2, -4.1); run(6.2, -4.1, 6.2, 4.1); run(-6.2, 4.1, -6.2, -4.1); run(-6.2, 4.1, -2, 4.1); run(2, 4.1, 6.2, 4.1); const [ax, az] = rot(s, 0, 4.1); s.gate = { x: ax, z: az }; put('arch', ax, az, { yaw: s.yaw }); for (const e of [-1.25, 1.25]) { const [x, z] = rot(s, e, 4.1); col.add({ x, z, r: .12 }); } const [cx, cz] = rot(s, 5.4, 3.3); put('crate', cx, cz, { yaw: 1 }); col.add({ x: cx, z: cz, r: .42, top: H(cx, cz) + .6 }); }
  { const s = out.orchard; s.trees = s.trees.map(([u, v], i) => { const [x, z] = rot(s, u, v), y = H(x, z); put('tree_round', x, z, { a: [0x6f9a34, 0x8aa838, 0x9a9a34][i % 3], s: 1.12, yaw: i * 1.3 }, y); put('fruit', x, z, { s: 1.12, yaw: i }, y); col.add({ x, z, r: .32 }); return { x, z, y }; }); for (const [u, v] of [[-7.4, 3.6], [-6.6, 4.2], [7.2, 4]]) { const [x, z] = rot(s, u, v); put('crate', x, z, { yaw: u }); col.add({ x, z, r: .42, top: H(x, z) + .5 }); } }
  { const s = out.jetty; put('jetty', s.x, s.z, { yaw: s.yaw }, s.y); const [bx, bz] = rot(s, -1.9, 6.6); s.boat = { x: bx, z: bz, yaw: s.yaw }; s.end = rot(s, 0, 7.2); }
  { const s = out.spire; put('spire', s.x, s.z, { yaw: s.yaw, snow: .55 }, H(s.x, s.z)); s.top = H(s.x, s.z) + 31.1; }
  { const s = out.range; s.targets = []; }
  { const m = marks.belltower, q = Math.sin(m.yaw), w = Math.cos(m.yaw); out.clock = { x: m.x + q * 2.14, y: m.y + 5.35, z: m.z + w * 2.14, yaw: m.yaw, name: 'The Season Clock' }; put('clock', out.clock.x, out.clock.z, { yaw: m.yaw }, out.clock.y); }
  for (const [id, x, z, yaw, c] of [['stall', 56.6, 71.6, -2.36, 0xd9472b], ['stall', -41.4, 47.3, -.93, 0xf2b84b]]) { put(id, x, z, { yaw, a: c, b: 0xfff2dc }); mark(x, z, 2, OCC.BUILD); col.add({ x, z, hw: 1.3, hd: .7, c: Math.cos(yaw), s: Math.sin(yaw), top: H(x, z) + 1.2 }); }
  void season; void TAU; void ROOF; return out;
}
