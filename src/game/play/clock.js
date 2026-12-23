// The four keys go home: a short scene at the Season Clock.
import { lerp, smooth, qYaw, qMul, qRoll, qPitch, PI } from '../../core/math.js';
import { KEYS } from '../quest.js';
export class ClockScene {
  constructor(G) { this.G = G; this.kind = 'clock'; this.solo = true; this.t = 0; this.set = -1; const C = this.C = G.W.sites.clock, p = G.pl; this.n = [Math.sin(C.yaw), Math.cos(C.yaw)]; p.vx = p.vz = 0; p.yaw = Math.atan2(C.x - p.x, C.z - p.z); G.cut(1.6); G.clockT = 0; }
  update(dt) {
    const G = this.G, I = G.W.inst, C = this.C, p = G.pl, t = this.t += dt; KEYS.forEach((K, k) => { const u = (t - 1.6 - k * 1.15) / 1.0, i = G.pools.key[k]; I.tint(i, K.colour); if (u < 0 || u > 1.25) return I.scale(i, 0); const a = k * PI / 2, e = smooth(Math.min(1, u)), g = [C.x + Math.sin(a) * this.n[1] * .98 + this.n[0] * .3, C.y + Math.cos(a) * .98, C.z - Math.sin(a) * this.n[0] * .98 + this.n[1] * .3]; I.scale(i, u > 1 ? 1.1 * (1.25 - u) * 4 : 1.1); I.move(i, lerp(p.x, g[0], e), lerp(p.y + 1.5, g[1], e) + Math.sin(e * PI) * 1.4, lerp(p.z, g[2], e), qMul(qYaw(C.yaw + t * 4 * (1 - e)), qRoll(0))); if (u > 1 && this.set < k) { this.set = k; G.gems = k + 1; G.emit('sfx', { n: 'collect', i: k * 2 }); G.burst(...g, 26, [(K.colour >> 16) / 255, (K.colour >> 8 & 255) / 255, (K.colour & 255) / 255]); } });
    if (t > 6.6 && !this.go) { this.go = 1; G.emit('sfx', { n: 'clockwork' }); } G.clockT = t > 6.6 ? Math.min(1, (t - 6.6) / 2.6) : 0; if (t > 9.4 && !this.rung) { this.rung = 1; G.emit('sfx', { n: 'bell' }); G.ringing = 9; for (let i = 0; i < 90; i++) { const a = Math.random() * 7, c = [[1, .7, .85], [1, 1, .7], [1, .6, .2], [.8, .92, 1]][i % 4]; G.parts.add({ x: C.x, y: C.y + 1, z: C.z, vx: Math.cos(a) * 5 * Math.random(), vy: 2 + Math.random() * 4, vz: Math.sin(a) * 5 * Math.random(), drag: .5, fall: 1.6, s: .1, life: 5, r: c[0], gr: c[1], b: c[2], a: 1, k: 2, spin: 3, sway: 1.2 }); } }
    p.tick(dt); p.act = t > 9.4 ? 'cheer' : null; p.actP += dt * 9; p.nod = -.35; p.sit = 0; p.look = 0; p.speed = 0; p.pose(G.t, dt, 0); if (t > 12) { p.act = null; G.endAct(null, true); G.story.note('clock'); }
  }
  view() { const C = this.C, n = this.n, k = smooth(Math.min(1, this.t / 11)), d = lerp(9.5, 6.2, k); return { eye: [C.x + n[0] * d + n[1] * 2.6, C.y - lerp(2.6, .8, k), C.z + n[1] * d - n[0] * 2.6], look: [C.x, C.y - lerp(1.2, .1, k), C.z], fovy: 46 * PI / 180 }; }
  hud() { return null; }
  close() { this.G.pools.key.forEach(i => this.G.W.inst.scale(i, 0)); }
}
void qPitch;
