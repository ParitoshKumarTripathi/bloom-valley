// CPU particle pool → 12 floats per puff (xyz size | rgba | kind rot). kind: 0 smoke, 1 spark (additive), 2 petal / flake.
const N = 1600;
export class Particles {
  constructor() { this.out = new Float32Array(N * 12); this.p = []; this.count = 0; }
  add(o) { if (this.p.length < N) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, g: 0, life: 1, age: 0, r: 1, gr: 1, b: 1, a: 1, k: 0, rot: Math.random() * 6.3, spin: 0, drag: 0, fall: 0, sway: 0, ...o }); }
  update(dt, t) {
    const o = this.out; let n = 0, w = 0;
    for (const p of this.p) {
      p.age += dt; if (p.age >= p.life) continue; this.p[w++] = p; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += (p.vx + Math.sin(t * 1.7 + p.rot * 3) * p.sway) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.cos(t * 1.3 + p.rot * 5) * p.sway) * dt; p.rot += p.spin * dt;
      const k = p.age / p.life, f = Math.min(1, k * (p.k === 0 ? 9 : 5)) * Math.min(1, (1 - k) * (p.k === 0 ? 1.25 : 4)); o.set([p.x, p.y, p.z, p.s + p.g * p.age, p.r, p.gr, p.b, p.a * f, p.k, p.rot, 0, 0], n++ * 12);
    }
    this.p.length = w; this.count = n;
  }
}
