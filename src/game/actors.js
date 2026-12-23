// Instanced characters and creatures: writes transforms into the instance list. Pure.
import { qYaw, qPitch, qRoll, qMul, qRot, qBasis, add, sub, norm, cross, damp, dampAngle, clamp, TAU, PI } from '../core/math.js';

const mulV = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
const THIGH = .325, SHIN = .347, HIP = THIGH + SHIN, UPPER = .178;
/** Arm poses: [right swing, right spread, right elbow, left swing, left spread, left elbow, lean]. Angles in radians, forward and out are positive. */
const POSE = {
  row: (p, k) => { const c = Math.cos(p), a = 1.02 + .3 * c, e = .75 - .6 * c; return [a, .16, e, a, .16, e, .12 + .26 * c]; },
  hold: () => [.62, .06, 1.15, .62, .06, 1.15, 0], carry: (p, k) => [.5 + Math.sin(p) * .03, .1, 1.3, .5 - Math.sin(p) * .03, .1, 1.3, -.05],
  throw: (p, k) => { const t = clamp(k); return t < .45 ? [2.9 * (t / .45), .35, 1.5, .7, .2, .5, -.18 * (t / .45)] : [2.9 - 2.4 * (t - .45) / .55, .25, 1.5 * (1 - (t - .45) / .55), .2, .2, .4, -.18 + .5 * (t - .45) / .55]; },
  aim: () => [2.2, .5, 1.7, .8, .15, .3, -.1], rod: (p, k) => [.95 + k * .5, .04, .75, .8 + k * .3, .1, 1.1, -k * .14], water: p => [.95 + Math.sin(p) * .06, .1, .45, .15, .1, .25, .16], dig: p => [.9 + Math.sin(p) * .35, .05, .5, .9 + Math.sin(p) * .35, .05, .5, .42],
  cheer: p => [2.75 + Math.sin(p) * .22, .3, .35, 2.75 - Math.sin(p) * .22, .3, .35, -.04], rope: () => [1.9, .1, 1.1, .3, .15, .5, 0], catch_: () => [.95, .1, .95, .95, .1, .95, .06], eat: p => [.55 + Math.max(0, Math.sin(p)) * .5, .02, 1.7 + Math.max(0, Math.sin(p)) * .5, .5, .1, .9, .02],
};
export class Person {
  constructor(W, d, x, y, z, yaw) {
    this.I = W.inst; this.d = d; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.s = d.s ?? 1; this.phase = Math.random() * 9; this.gait = 0; this.wave = 0; this.sit = 0; this.seat = .44; this.look = 0; this.nod = 0; this.air = 0; this.hidden = false; this.act = null; this.actP = 0; this.actK = 0; this.actW = 0; this.hands = [[x, y, z], [x, y, z]];
    const p = (m, o) => W.inst.push(W.id(m), x, y, z, o), top = d.dress ?? d.shirt, b = d.skin, leg = d.pants ?? 0x4a4348; this.hs = this.s < 1 ? 1.2 : 1;
    this.i = [p(d.torso ?? (d.dress ? 'dress' : 'torso'), { a: top, b }), p(d.head, { a: d.hair, b }), p('uarm', { a: top, b }), p('uarm', { a: top, b }), p('farm', { a: top, b }), p('farm', { a: top, b }), p('thigh', { a: leg, b }), p('thigh', { a: leg, b }), p('shin', { a: leg, b }), p('shin', { a: leg, b })];
  }
  /** swap clothes: shirt/dress colour, trousers, hat */
  dress(W, o) { Object.assign(this.d, o); const top = this.d.dress ?? this.d.shirt; for (const k of [0, 2, 3, 4, 5]) W.inst.tint(this.i[k], top); for (const k of [6, 7, 8, 9]) W.inst.tint(this.i[k], k < 8 && this.d.dress !== undefined ? this.d.dress : this.d.pants ?? 0x4a4348); if (o.head) W.inst.u[this.i[1] * 12 + 6] = W.id(o.head); }
  /** v: ground speed; frame = {p, q} optional parent transform (train carriage, boat) */
  pose(t, dt, v = 0, frame) {
    const s = this.hidden ? 0 : this.s, w = clamp(v / 2.2), run = clamp((v - 3.4) / 2.6); this.sw = damp(this.sw || 0, w, 12, dt); this.rn = damp(this.rn || 0, run, 8, dt); this.gait += dt * v / (this.s * (.62 + .30 * this.rn + .1 * w)) * .5 * PI; // one stride per half turn
    const g = this.gait, sw = this.sw, rn = this.rn, sit = this.sit, air = this.air, br = Math.sin(t * 1.9 + this.phase) * .006, amp = (.42 + rn * .34) * sw;
    // legs: swing forward with a bent knee, plant straight
    const leg = o => { const c = Math.sin(g + o), th = amp * c + .06 * rn * sw, kn = sw * ((.35 + .85 * rn) * Math.pow(Math.max(0, Math.cos(g + o)), 1.3) + .07 + .22 * rn) + .03; return [th + sit * (PI / 2 - .06 - th) + air * (o ? .55 : -.1), kn + sit * (PI / 2 - .05 - kn) + air * (o ? .9 : .45)]; }, LR = [leg(0), leg(PI)];
    const reach = Math.max(...LR.map(([a, k]) => Math.cos(a) * THIGH + Math.cos(a - k) * SHIN)); let hip = reach + (HIP - reach) * sit + rn * sw * .05 * Math.abs(Math.sin(g)); hip += ((this.seat + .055) / this.s - hip) * sit;
    const q0 = frame ? qMul(frame.q, qYaw(this.yaw)) : qYaw(this.yaw), P0 = frame ? add(frame.p, qRot(frame.q, [this.x, this.y, this.z])) : [this.x, this.y, this.z];
    // arms: opposite the legs, or a held pose
    this.actW = damp(this.actW, this.act ? 1 : 0, 9, dt); if (this.act) this.lastAct = this.act; const A = this.actW > .01 && POSE[this.lastAct] ? POSE[this.lastAct](this.actP, this.actK) : null, K = A ? this.actW : 0, wv = this.wave, mixA = (a, b) => a + (b - a) * K;
    const lean = mixA(.05 * sw + rn * .2 * sw - air * .05, A ? A[6] : 0), Q = q0, tw = Math.sin(g) * .1 * sw * (1 - K * .7), QT = qMul(Q, qMul(qYaw(tw), qPitch(lean)));
    const put = (k, p, q, sc = s) => { this.I.move(this.i[k], p[0], p[1], p[2], q); this.I.scale(this.i[k], sc); }, at = (o, q, l) => add(o, qRot(q, mulV(l, this.s)));
    const H = at(P0, Q, [0, hip, 0]); put(0, at(H, QT, [0, br * .5, 0]), QT); const neck = at(H, QT, [0, .392 + br, -.004]), QH = qMul(Q, qMul(qYaw(this.look), qPitch(this.nod + lean * .25 + Math.sin(t * .8 + this.phase) * .025))); put(1, neck, QH, s * this.hs);
    for (const e of [0, 1]) { const S = e ? -1 : 1, [th, kn] = LR[e], hipP = at(H, Q, [S * .062, 0, 0]), qT = qMul(Q, qMul(qRoll(S * (.02 + sit * .05)), qPitch(-th))), knee = at(hipP, qT, [0, -THIGH, 0]), qS = qMul(qT, qPitch(kn)); put(6 + e, hipP, qT); put(8 + e, knee, qS);
      const c = Math.sin(g + (e ? 0 : PI)); let a = c * (.42 + rn * .4) * sw + sit * .45 + air * .3, r = .10 + air * .75 + sit * .06, el = .22 + sw * .12 + rn * 1.15 * sw + sit * .75 + br * 3; if (A) { a = mixA(a, A[e * 3]); r = mixA(r, A[e * 3 + 1]); el = mixA(el, A[e * 3 + 2]); }
      if (e && wv > .01) { a = a * (1 - wv) + .25 * wv; r = r * (1 - wv) + (2.45 + Math.sin(t * 9) * .1) * wv; el = el * (1 - wv) + (.55 + Math.sin(t * 9) * .4) * wv; }
      const sh = at(H, QT, [S * .148, .338 + br, 0]); if (this.grip) { this.hold(e, S, sh, this.grip[e], QT, put); continue; } const qU = qMul(QT, qMul(qRoll(S * r), qPitch(-a))), elb = at(sh, qU, [0, -UPPER, 0]), qF = qMul(qU, e && wv > .3 ? qRoll(-(.5 + Math.sin(t * 9) * .4) * wv) : qPitch(-el)); put(2 + e, sh, qU); put(4 + e, elb, qF); this.hands[e] = at(elb, qF, [0, -.215, .01]); this.handQ = e ? this.handQ : qF; }
    this.headTop = at(neck, QH, [0, .36 * this.hs, 0]); this.chest = at(H, QT, [0, .22, 0]); this.bodyQ = QT;
  }
  /** both hands on something: two-bone reach from the shoulder to a point */
  hold(e, S, sh, to, QT, put) {
    const s = this.s, U = UPPER * s, L = .215 * s, v = sub(to, sh), d = Math.min(Math.hypot(...v), (U + L) * .998), n = norm(v), k = (U * U - L * L + d * d) / (2 * d), h = Math.sqrt(Math.max(0, U * U - k * k)), p0 = qRot(QT, [S * .6, -1, -.25]), dt = p0[0] * n[0] + p0[1] * n[1] + p0[2] * n[2], p = norm(sub(p0, mulV(n, dt)));
    const elb = add(sh, add(mulV(n, k), mulV(p, h))), hand = add(sh, mulV(n, d)), aim = w => { const u = norm(w), f = qRot(QT, [0, 0, 1]), y = [-u[0], -u[1], -u[2]], x = norm(cross(y, f)), z = cross(x, y); return qBasis(x, y, z); }; put(2 + e, sh, aim(sub(elb, sh))); put(4 + e, elb, aim(sub(hand, elb))); this.hands[e] = hand;
  }
  /** play an arm pose for `sec` seconds; k runs 0..1 */
  play(name, sec) { this.act = name; this.actT = sec; this.actD = sec; this.actK = 0; }
  tick(dt) { if (this.actT > 0) { this.actT -= dt; this.actK = clamp(1 - this.actT / this.actD); this.actP += dt * 6; if (this.actT <= 0) { this.act = null; this.actT = 0; } } }
}
export class Beast {
  constructor(W, kind, x, z, yaw, o = {}) {
    this.W = W; this.kind = kind; this.x = x; this.z = z; this.hx = x; this.hz = z; this.yaw = yaw; this.t = Math.random() * 20; this.s = o.s ?? 1; this.goal = null; this.speed = 0; this.y = W.H(x, z);
    this.body = W.inst.push(W.id(kind), x, this.y, z, { yaw, s: this.s, ...o }); this.neck = { cow: [1.2, .95, 'cowhead'], sheep: [.72, .42, 'sheephead'] }[kind]; if (this.neck) this.head = W.inst.push(W.id(this.neck[2]), x, this.y, z, { s: this.s, ...o }); this.graze = 0; this.wait = Math.random() * 8;
  }
  update(t, dt, pl) {
    const W = this.W; this.wait -= dt; const d = Math.hypot(pl.x - this.x, pl.z - this.z), shy = this.kind === 'deer' && d < 5;
    if (shy) { const l = d || 1; this.goal = [this.x + (this.x - pl.x) / l * 8, this.z + (this.z - pl.z) / l * 8]; this.wait = 3; }
    if (this.wait < 0) { this.wait = 5 + Math.random() * 9; const a = Math.random() * TAU; this.goal = Math.random() < .5 ? [this.hx + Math.cos(a) * 3.5, this.hz + Math.sin(a) * 3.5] : null; }
    let v = 0; if (this.goal) { const dx = this.goal[0] - this.x, dz = this.goal[1] - this.z, l = Math.hypot(dx, dz); if (l > .3) { v = shy ? 3.6 : .55; const nx = this.x + dx / l * v * dt, nz = this.z + dz / l * v * dt; if (W.at(nx, nz) & 5) this.goal = null; else { [this.x, this.z] = W.col.resolve(nx, nz, .6, this.y); this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 3, dt); } } else this.goal = null; }
    this.speed = damp(this.speed, v, 6, dt); this.t += dt * (1 + this.speed * 5); this.y = damp(this.y, W.H(this.x, this.z), 12, dt); const n = W.T.normalAt(this.x, this.z), q = qMul(qYaw(this.yaw), qPitch(Math.asin(clamp(-(n[0] * Math.sin(this.yaw) + n[2] * Math.cos(this.yaw)), -.5, .5)) * -1)), hop = Math.abs(Math.sin(this.t * 1.2)) * .05 * Math.min(1, this.speed);
    W.inst.move(this.body, this.x, this.y + hop, this.z, q);
    if (this.neck) { const near = d < 5; this.graze = damp(this.graze, !near && Math.sin(t * .23 + this.hx) > -.1 && v < .1 ? 1 : 0, 2, dt); const la = near ? clamp(((Math.atan2(pl.x - this.x, pl.z - this.z) - this.yaw + PI * 3) % TAU) - PI, -.9, .9) : Math.sin(t * .4 + this.hz) * .25; this.la = dampAngle(this.la || 0, la * (1 - this.graze), 3, dt); const g = this.graze, p = add([this.x, this.y + hop, this.z], qRot(q, mulV([0, this.neck[0] - g * this.neck[0] * .45, this.neck[1] + g * .12], this.s))); W.inst.move(this.head, p[0], p[1], p[2], qMul(q, qMul(qYaw(this.la), qPitch(g * 1.05 + Math.sin(t * 5 + this.hx) * .05 * g)))); }
  }
}
export class Flock {
  constructor(W, cx, cy, cz, r, n, sp = 7, tint = 0xffffff) { this.W = W; Object.assign(this, { cx, cy, cz, r, sp }); this.b = []; for (let i = 0; i < n; i++) this.b.push({ o: [(i % 3 - 1) * 1.7, Math.random(), -Math.abs(i - n / 2) * 1.3], ph: Math.random() * 9, i: [W.inst.push(W.id('bird'), 0, 0, 0, { a: tint }), W.inst.push(W.id('wing'), 0, 0, 0, { a: tint }), W.inst.push(W.id('wing'), 0, 0, 0, { a: tint })] }); }
  update(t) { const I = this.W.inst, a = t * this.sp / this.r; for (const b of this.b) { const aa = a + b.o[2] / this.r, R = this.r + b.o[0] * 1.4 + Math.sin(t * .3 + b.ph) * 2, x = this.cx + Math.cos(aa) * R, z = this.cz + Math.sin(aa) * R * .7, y = this.cy + Math.sin(t * .21 + b.ph) * 3 + b.o[1] * 2, yaw = Math.atan2(-Math.sin(aa), Math.cos(aa) * .7), Q = qMul(qYaw(yaw), qRoll(.25)), fl = Math.sin(t * 9 + b.ph) * (.35 + .5 * clamp(Math.sin(t * .7 + b.ph) + .3)); I.move(b.i[0], x, y, z, Q); I.move(b.i[1], x, y, z, qMul(Q, qRoll(fl))); I.move(b.i[2], x, y, z, qMul(qMul(Q, qYaw(PI)), qRoll(fl))); } }
}
