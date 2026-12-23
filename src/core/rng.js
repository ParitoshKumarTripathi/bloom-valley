// Deterministic hashing & noise. u32 wrapping math only, so a Rust port gives the identical valley.
export const hash = (x, y = 0, z = 0) => {
  let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(y | 0, 0x85EBCA77) ^ Math.imul(z | 0, 0xC2B2AE3D);
  h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39);
  return ((h ^ h >>> 15) >>> 0) / 4294967296;
};
export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() { this.s = this.s + 0x6D2B79F5 >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(a) { return a[this.int(a.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < .5 ? -1 : 1; }
}
export const noise = (x, y, seed = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x, y, oct = 4, seed = 0) => {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y, seed + i); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; }
  return s / n;
};
export const ridged = (x, y, oct = 5, seed = 0) => {
  let s = 0, a = .5, n = 0, prev = 1;
  for (let i = 0; i < oct; i++) { let r = 1 - Math.abs(noise(x, y, seed + i) * 2 - 1); r *= r; s += a * r * prev; prev = .35 + .65 * r; n += a; x = x * 2.07 + 11.3; y = y * 2.07 + 5.1; a *= .5; }
  return s / n;
};
