// Rowing on Mirror Lake: a free row, or eight gates against the clock. Friends sit in the boat and call the stroke.
import { damp, dampAngle, clamp, wrapAngle, dist2d, qYaw, qPitch, qRoll, qMul, qRot, add, TAU, PI } from '../../core/math.js';
const R = Math.random, GOLD = 32, SILVER = 45, LAKE = { x: -107, z: -118, rx: 38, rz: 17, y: 8.4 };
// gates as fractions of the lake: [angle°, radius]. The course runs right round and finishes near the jetty.
const COURSE = [[96, .55], [128, .72], [163, .5], [196, .74], [238, .5], [296, .66], [345, .7], [38, .5]].map(([a, r]) => { const t = a * PI / 180; return [LAKE.x + Math.cos(t) * LAKE.rx * r, LAKE.z + Math.sin(t) * LAKE.rz * r]; });
export const boatInfo = { gold: GOLD, silver: SILVER, course: COURSE };
export class Boat {
  constructor(G, o = {}) {
    this.G = G; this.kind = 'boat'; this.solo = true; this.mode = o.mode || 'free'; const J = G.W.sites.jetty; this.b = { x: J.boat.x - 1.4, z: J.boat.z - 1.6, h: 0, v: 0, w: 0, roll: 0, ph: 0, bump: 0 }; this.gate = 0; this.time = -3.2; this.power = 1; this.coins = 0; this.wake = 0; const g = COURSE[0]; this.b.h = this.mode === 'race' ? Math.atan2(g[0] - this.b.x, g[1] - this.b.z) : J.yaw;
    G.pl.ride = 'boat'; G.pl.swim = false; G.camYaw = PI - this.b.h; G.camPitch = -.3; G.party.list.forEach(n => n.seated = true); G.cut(1.4); G.flag('row'); this.crew = G.party.list.length; this.speed = (1 + .05 * this.crew + (G.party.has('nell') ? .12 : 0)) * (G.bag.sail ? 1.16 : 1); G.emit('hint', { text: 'W to row, A and D to steer, Space for a big pull when the bar is full' });
    if (this.mode === 'race') COURSE.forEach(([x, z], i) => { const n = COURSE[(i + 1) % COURSE.length], p = i ? COURSE[i - 1] : [this.b.x, this.b.z], a = Math.atan2(n[0] - p[0], n[1] - p[1]) + PI / 2; this.G.pools.buoy.slice(i * 2, i * 2 + 2).forEach((k, s) => { this.gates ||= []; this.gates.push({ k, x: x + Math.sin(a) * 2.9 * (s ? 1 : -1), z: z + Math.cos(a) * 2.9 * (s ? 1 : -1), i }); }); });
  }
  depth(x, z) { const w = this.G.W.T.waterAt(x, z); return w > -99 && Math.abs(w - LAKE.y) < .4 ? w - this.G.W.H(x, z) : -1; }
  update(dt, inp) {
    const G = this.G, b = this.b, t = G.t, go = this.mode === 'free' || this.time >= 0; const was = this.time; this.time += dt; if (this.mode === 'race' && was < 0) { const a = Math.ceil(-was), c = Math.ceil(-this.time); if (a !== c || was <= -3.2) G.emit('sfx', { n: c <= 0 ? 'go' : 'tick' }); }
    const row = go ? clamp(inp.my + (inp.jump2 && this.power < .3 ? .4 : 0), -1, 1) : 0; this.power = Math.min(1, this.power + dt / (1.5 - .12 * this.crew)); b.ph += dt * (row ? 3.1 + (this.burst > 0 ? 2.2 : 0) : .4); const pull = Math.max(0, Math.sin(b.ph)); this.burst = Math.max(0, (this.burst || 0) - dt);
    if (go && inp.jump) { if (this.power > .55) { b.v += 2.3 * this.power * this.speed; this.burst = .6; b.ph = .2; if (this.power > .98) G.party.shout('boat', .4); this.power = 0; G.emit('sfx', { n: 'row', v: 1 }); this.splash(10); } }
    if (row && Math.floor(b.ph / TAU) !== this.st) { this.st = Math.floor(b.ph / TAU); G.emit('sfx', { n: 'row', v: .5 }); this.splash(3); } b.v += row * (row > 0 ? 2.9 : 2) * (.45 + pull) * this.speed * dt; b.v *= Math.exp(-dt * (.6 + Math.abs(b.w) * .22)); if (!go) b.v = 0;
    b.w = damp(b.w, -inp.mx * (go ? 1.7 : 0) * clamp(.45 + Math.abs(b.v) * .2, .45, 1), 3.6, dt); b.h += b.w * dt; let nx = b.x + Math.sin(b.h) * b.v * dt, nz = b.z + Math.cos(b.h) * b.v * dt; const fx = Math.sin(b.h) * 1.5 * Math.sign(b.v || 1), fz = Math.cos(b.h) * 1.5 * Math.sign(b.v || 1);
    if (this.depth(nx + fx, nz + fz) < .32 || this.depth(nx, nz) < .3) { if (Math.abs(b.v) > .6 && b.bump <= 0) { G.emit('sfx', { n: 'land' }); G.party.shout('bad', .5); b.bump = .8; } b.v *= -.25; const a = Math.atan2(LAKE.x - b.x, LAKE.z - b.z); nx = b.x + Math.sin(a) * 1.4 * dt; nz = b.z + Math.cos(a) * 1.4 * dt; } b.bump -= dt;
    for (const o of G.boats.slice(0, 2)) { const d = dist2d(o.X ?? 1e9, o.Z ?? 1e9, nx, nz); if (d < 5.4) { nx += (nx - o.X) / d * (5.4 - d) * .5; nz += (nz - o.Z) / d * (5.4 - d) * .5; b.v *= .96; } } b.x = nx; b.z = nz; b.y = LAKE.y + .1 + Math.sin(t * 1.3) * .025; b.roll = damp(b.roll, -b.w * .09 * clamp(b.v / 3), 3, dt); this.place(dt);
    if (Math.abs(b.v) > .8 && (this.wake += dt * Math.abs(b.v) * 3) > 1) { this.wake = 0; for (const s of [-1, 1]) G.parts.add({ x: b.x - Math.sin(b.h) * 1.2 + Math.cos(b.h) * .5 * s, y: LAKE.y + .05, z: b.z - Math.cos(b.h) * 1.2 - Math.sin(b.h) * .5 * s, vx: Math.cos(b.h) * .35 * s, vz: -Math.sin(b.h) * .35 * s, s: .1, g: .22, life: 1.4, r: 1, gr: 1, b: 1, a: .2 }); }
    // coins floating on the water
    for (const c of G.coins) if (c.lake && c.on && dist2d(c.x, c.z, b.x, b.z) < 1.9) G.takeCoin(c);
    if (this.mode === 'race') { this.gates.forEach(g => { const on = g.i >= this.gate, next = g.i === this.gate; G.W.inst.scale(g.k, on ? next ? 1.35 : .95 : .7); G.W.inst.tint(g.k, g.i < this.gate ? 0x6fae3a : next ? 0xf4b92c : 0xc9382e); G.W.inst.move(g.k, g.x, LAKE.y + Math.sin(t * 1.6 + g.x) * .05, g.z, qMul(qYaw(1.2), qRoll(Math.sin(t * 1.1 + g.z) * .07))); });
      const [gx, gz] = COURSE[this.gate]; this.goal = { x: gx, y: LAKE.y + 1, z: gz }; if (dist2d(gx, gz, b.x, b.z) < 3.1) { this.gate++; G.emit('sfx', { n: 'collect', i: this.gate }); G.burst(gx, LAKE.y + 1.5, gz, 24); G.party.shout('good', .5); if (this.gate === COURSE.length) { const s = this.time; return G.endAct({ kind: 'boat', score: +s.toFixed(1), text: `Round the lake in ${s.toFixed(1)} seconds`, medal: s <= GOLD ? 3 : s <= SILVER ? 2 : 1, low: true }); } } }
    else { const J = G.W.sites.jetty.boat; this.goal = null; if (dist2d(J.x, J.z, b.x, b.z) < 4.5 && this.time > 4) { G.prompt = { k: 'E', text: 'Tie up at the jetty' }; if (inp.act) return this.leave(); } }
    if (inp.back) this.leave();
  }
  splash(n) { const b = this.b; for (const s of [-1, 1]) for (let i = 0; i < n; i++) this.G.parts.add({ x: b.x + Math.cos(b.h) * 1.5 * s + (R() - .5) * .4, y: LAKE.y + .1, z: b.z - Math.sin(b.h) * 1.5 * s + (R() - .5) * .4, vx: (R() - .5), vz: (R() - .5), vy: 1 + R() * 1.4, fall: 8, s: .045, life: .5, r: .85, gr: .95, b: 1, a: .9, k: 0 }); }
  /** seat the crew and swing the oars. Boat space: +x is the bow */
  place(dt) {
    const G = this.G, b = this.b, I = G.W.inst, t = G.t, q = qMul(qYaw(b.h - PI / 2), qMul(qRoll(Math.sin(t * .9) * .015 + b.v * .008), qPitch(b.roll + Math.sin(t * 1.1) * .02))), f = { p: [b.x, b.y, b.z], q }; this.f = f; I.move(G.pools.skiff[0], b.x, b.y, b.z, q); I.scale(G.pools.skiff[0], 1); I.move(G.pools.sailset[0], b.x, b.y, b.z, q); I.scale(G.pools.sailset[0], G.bag.sail ? 1 : 0);
    const p = G.pl; p.x = .1; p.y = -.34; p.z = 0; p.yaw = -PI / 2; p.sit = 1; p.seat = .30; p.act = 'row'; p.actP = b.ph; p.actW = 1; p.look = damp(p.look, -b.w * .5, 4, dt); p.nod = 0; p.air = 0; p.wave = 0; p.hidden = false; const c = Math.cos(b.ph), s = Math.sin(b.ph); p.grip = [];
    this.dip = damp(this.dip ?? 0, s > 0 ? -.2 : .1, 11, dt); G.pools.oar.forEach((o, k) => { const e = k ? -1 : 1, qo = qMul(q, qMul(qYaw(e > 0 ? .34 * c : PI - .34 * c), qPitch(-this.dip))), w = add(f.p, qRot(q, [-.1, .1, e * .66])); I.move(o, ...add(w, qRot(qo, [0, 0, .24])), qo); I.scale(o, 1.15); p.grip[k] = add(w, qRot(qo, [0, 0, -.55])); }); p.pose(t, dt, 0, f);
    G.party.list.forEach((n, i) => { const S = [[-1.05, -.34, 0], [1.0, -.34, 0], [-1.05, -.34, .3]][i], z = i === 0 && G.party.list.length > 2 ? -.3 : S[2]; n.x = S[0]; n.y = S[1]; n.z = z; n.yaw = PI / 2 + (i === 1 ? 0 : 0); n.sit = 1; n.seat = .30; n.look = Math.sin(t * .5 + i * 2) * .6; n.wave = damp(n.wave, 0, 1, dt); n.pose(t, dt, 0, f); });
  }
  view(dt) { const b = this.b, G = this.G; if (G.idleLook > .8) G.camYaw = dampAngle(G.camYaw, PI - b.h, 2.2, dt); return { tgt: [b.x + Math.sin(b.h) * .6, b.y + .75, b.z + Math.cos(b.h) * .6], dist: clamp(G.camDist * 1.15, 3.6, 13), pitch: clamp(G.camPitch, -1.1, -.06), fovy: 52 * PI / 180 }; }
  hud() { const race = this.mode === 'race'; return { title: race ? 'Lake regatta' : 'Out on Mirror Lake', big: race ? this.time < 0 ? String(Math.ceil(-this.time)) : this.time.toFixed(1) : '', sub: race ? `Gate ${Math.min(this.gate + 1, 8)} of 8` : 'Coins float where the ducks were', bar: { v: this.power, label: 'Big pull', key: 'Space' }, medals: race ? [`Gold ${GOLD}s`, `Silver ${SILVER}s`] : null, count: race && this.time < 0 }; }
  leave() { this.G.endAct(null); }
  close() {
    const G = this.G, p = G.pl, J = G.W.sites.jetty, [x, z] = [J.end[0] * .45 + J.x * .55, J.end[1] * .45 + J.z * .55]; for (const k of G.pools.buoy) G.W.inst.scale(k, 0); this.dock(); p.ride = null; p.grip = null; p.act = null; p.actW = 0; p.sit = 0; p.seat = .44; p.x = x; p.z = z; p.y = G.ground(x, z, 20); p.yaw = J.yaw + PI; p.vx = p.vz = p.vy = 0; p.grounded = true; G.camYaw = G.openYaw(PI - p.yaw); G.party.list.forEach(n => { n.seated = false; n.sit = 0; }); G.party.gather();
  }
  dock() { Boat.moor(this.G); }
  /** the boat at rest beside the jetty */
  static moor(G) { const J = G.W.sites.jetty.boat, I = G.W.inst, q = qMul(qYaw(J.yaw - PI / 2), qPitch(Math.sin(G.t * 1.1) * .03)), y = LAKE.y + .1 + Math.sin(G.t * 1.3) * .03; I.move(G.pools.skiff[0], J.x, y, J.z, q); I.scale(G.pools.skiff[0], 1); I.move(G.pools.sailset[0], J.x, y, J.z, q); I.scale(G.pools.sailset[0], G.bag.sail ? 1 : 0); G.pools.oar.forEach((o, k) => { const w = add([J.x, y, J.z], qRot(q, [.3, -.02, k ? .2 : -.2])); I.move(o, ...w, qMul(q, qYaw(PI / 2 + (k ? .05 : -.05)))); I.scale(o, 1); }); }
}
void wrapAngle;
