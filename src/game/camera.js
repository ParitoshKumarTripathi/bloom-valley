// The camera that goes along with Pip. One wheel takes it from his own eyes, over his shoulder, up to a drone above the valley.
// Two promises: Pip is always in the middle of the picture, and from the drone nothing but the player's hand turns or tilts it.
import { PI, clamp, lerp, sstep, damp, dampAngle, wrapAngle, add, sub, qRot, dist2d } from '../core/math.js';
import { ARC, DECK_Y, trackCoord } from '../world/terrain.js';
import { COACH_FLOOR } from '../world/meshes/movers.js';

const NEAR = 2.2, STEP = 1.25, OUT = 15, START = 5;                 // wheel notches: 0 = Pip's eyes, 1 = 2.2 m behind him, 5 = 5.4 m, 15 = 50 m
const HIGH = 8, CABIN = [1, 9];                                     // from HIGH on it flies above the roofs; aboard the train there is nothing between the cabin and the air
const away = z => NEAR * Math.pow(STEP, Math.max(z, 1) - 1);
/** the tilt that suits a zoom; zooming adds the difference, so whatever the player dragged is kept */
const tilt = z => z < 1 ? lerp(-.04, -.17, Math.max(0, z)) : lerp(-.17, -.92, sstep(4, 10.5, z));
/** steepest and flattest view at a zoom: high up it always looks down, from above the roofs */
const range = z => z < 1 ? [-1.35, lerp(1.3, .55, Math.max(0, z))] : [lerp(-1.3, -1.48, sstep(5, 9, z)), z >= HIGH ? -Math.max(.4, Math.asin(6.2 / away(z))) : lerp(.55, -Math.asin(6.2 / away(HIGH)), sstep(4.5, HIGH, z))];

/** a spring that never overshoots: starts and stops softly. o = [value, speed] */
const ease = (o, goal, w, dt) => { const e = Math.exp(-w * dt), d = o[0] - goal, q = (o[1] + w * d) * dt; o[0] = goal + (d + q) * e; o[1] = (o[1] - w * q) * e; return o[0]; };

export class Rig {
  constructor(G) { this.G = G; this.raw = this.to = this.z = START; this.reset(); }
  reset() { this.y = null; this.lift = null; this.pull = null; this.held = 0; this.talk = 0; this.window = 0; this.hole = [0, 0, 0, -1]; this.inside = false; }
  /** looking out of Pip's own eyes */
  get eyes() { return this.z < .45; }
  /** 0 beside Pip, 1 from the drone */
  get far() { return sstep(6.4, HIGH, this.z); }

  /** n notches of the wheel, + is away from Pip */
  wheel(n) {
    if (!n) return; const train = this.G.pl.ride === 'train', was = this.to; this.raw = clamp(this.raw + n, 0, OUT); this.to = this.raw;
    for (const [a, b] of train ? [[0, 1], CABIN] : [[0, 1]]) if (this.raw > a && this.raw < b) { const up = was >= b, q = up ? b - this.raw : this.raw - a; if (q >= .5) this.to = this.raw = up ? a : b; else this.to = up ? b : a; }
    if (train && (was > CABIN[0]) !== (this.to > CABIN[0])) { this.G.cut(1.2); this.G.camPitch += tilt(this.to) - tilt(this.z); this.z = this.to; }   // through the carriage roof in one glide
  }
  /** stepping aboard the train: anything between "behind him" and "drone" becomes the cabin */
  board() { this.was = this.raw; if (this.raw > CABIN[0] && this.raw < CABIN[1]) this.raw = this.to = this.z = CABIN[0]; }
  alight() { if (this.was !== undefined && this.raw === CABIN[0]) this.raw = this.to = this.z = this.was; this.was = undefined; this.reset(); }

  /** V: what a mini-game wants to look at {tgt, min, hi, fovy}, or null */
  update(dt, inp, V) {
    const G = this.G, p = G.pl, W = G.W, bal = p.ride === 'balloon', train = p.ride === 'train', z0 = this.z; this.wheel(inp.zoom || 0);
    { const d = this.to - this.z, s = clamp(d * (1 - Math.exp(-9 * dt)), -16 * dt, 16 * dt); this.z = Math.abs(d) < .003 ? this.to : this.z + s; } const z = this.z, far = this.far, cabin = train && z <= CABIN[0]; this.inside = cabin;
    // the player's hand
    if (inp.lx || inp.ly) { G.idleLook = 0; G.camGoal = null; } else G.idleLook += dt;
    const k = bal ? .3 : 1, [lo, hi0] = cabin ? [-1, .9] : range(z), hi = Math.min(bal ? lerp(hi0, .25, far) : hi0, V && z >= 1 ? V.hi ?? 9 : 9);
    G.camYaw += inp.lx; G.camPitch = clamp(G.camPitch + (tilt(z) - tilt(z0)) * k + inp.ly, lo, hi);
    // turn to whoever is talking; close behind Pip, ease round while he walks a curve. From the drone the view never turns by itself
    if (G.camGoal != null) { G.camYaw = dampAngle(G.camYaw, G.camGoal, 2.6, dt); if (this.eyes && G.camTilt != null) G.camPitch = damp(G.camPitch, G.camTilt, 3, dt); }
    else if (!p.ride && !V && z >= 1 && G.idleLook > 1.4 && p.speed > 1.2) { const d = wrapAngle(PI - p.yaw - G.camYaw); G.camYaw += d * (1 - sstep(4.8, 6.4, z)) * sstep(1.45, 1, Math.abs(d)) * Math.min(1, dt * .8); }
    const yaw = G.camYaw, pitch = G.camPitch, near = this.eyes ? .06 : .12;
    if (cabin) return this.ride(yaw, pitch, z, near);
    // what to look at
    const f0 = train ? G.coachFrame(G.coach) : null, turn = f0 ? f0.s / ARC.r : 0, boat = p.ride === 'boat' && G.act?.b, at = V ? V.tgt : f0 ? add(f0.p, [0, 1.7, 0]) : boat ? [boat.x, boat.y + .8, boat.z] : [p.x, p.y + (bal ? 2 : p.sit > .5 ? .72 : lerp(.98, .62, far)), p.z];
    this.y = this.y == null || Math.abs(this.y - at[1]) > 4 || p.ride ? at[1] : damp(this.y, at[1], 9, dt); const t = [at[0], this.y, at[2]];
    let D = bal ? 6.5 * Math.pow(9.2, (Math.max(z, 1) - 1) / (OUT - 1)) : Math.max(away(z), V?.min || 0); this.talk = damp(this.talk, G.dialog && far < .5 ? 1 : 0, 5, dt); if (this.talk > .01) D = lerp(D, Math.min(D, 3.3), this.talk);
    // land behind him: look down a little more, by just as much as it rises. Smooth ground gives a smooth move
    const Y = yaw + turn, up = this.rise(t, Y, pitch, D, far, p.ride ? t[1] - 2 : p.y), pit = Math.max(-1.5, pitch - ease(this.lift ||= [up, 0], up, 5, dt));
    // a wall behind him: move in early and gently, wait a moment, move out slowly. From the drone things in the way open a window instead
    let free = D; if (far < 1 && !bal && !train) { free = this.reach(t, Y, pit, D); if (!p.ride && !V) for (const s of [.2, .4]) { const x = p.x + p.vx * s, q = p.z + p.vz * s, h = G.ground(x, q, p.y + .5); if (Math.abs(h - p.y) < 1.5 && !W.col.hit(x, q, h + .9)) free = Math.min(free, this.reach([x, t[1] + h - p.y, q], Y, pit, D)); } }
    const want = D - Math.min(D, Math.max(1.25, free)), o = this.pull ||= [want, 0]; if (want > .02) this.held = .4; else this.held -= dt; ease(o, want > .02 ? want : this.held > 0 ? o[0] : 0, want > o[0] ? 9 : 4, dt); o[0] = clamp(o[0], 0, D - 1.25);
    let d = D - o[0] * (1 - far); if (z < 1) d *= Math.max(0, z);
    const cp = Math.cos(pit), f = [Math.sin(Y) * cp, Math.sin(pit), -Math.cos(Y) * cp]; let eye = sub(t, [f[0] * d, f[1] * d, f[2] * d]), aim = pit;
    if (z < 1) { const e = this.head(V, boat, bal), u = 1 - z, s = u * u * (3 - 2 * u); eye = eye.map((v, i) => lerp(v, e[i], s)); aim = lerp(pit, pitch, s); }
    else { const h = W.H(eye[0], eye[2]) + .3; if (eye[1] < h) { eye[1] = h; aim = Math.atan2(t[1] - h, Math.max(.3, dist2d(eye[0], eye[2], t[0], t[2]))); } }   // never under the grass
    this.window = damp(this.window, Math.max(far, !this.eyes && z > .9 && free < d - .15 ? 1 : 0), 9, dt); this.hole = [t[0], t[1], t[2], this.eyes ? -1 : this.window < .02 ? 0 : this.window];
    G.focus = Math.max(d, 1); G.dof = V || p.ride || z < 1 ? 0 : lerp(.22, .85, this.talk) * (1 - far);
    return { eye, yaw: Y, pitch: aim, fovy: lerp(lerp(V?.fovy || (bal ? 56 : 48) * PI / 180, 48 * PI / 180, far), 66 * PI / 180, clamp(1 - z)), near };
  }
  /** a balloon hanging between the drone and Pip fades away as a whole and comes back when he has walked on */
  balloons(dt, held) {
    const G = this.G, I = G.W.inst, e = G.cam.eye, h = this.hole, a = sub(h, e), L = Math.hypot(a[0], a[1], a[2]) || 1, on = held || this.inside || h[3] <= 0 ? 0 : this.far;
    for (const b of G.balloons) {
      let v = 0; if (on && !(b === G.marigold && G.pl.ride === 'balloon')) for (const [y, r] of [[5.2 * b.k + 1.3 * b.r, b.r], [2.4 * b.k, 3 * b.k]]) { const d = [b.x - e[0], b.y + y - e[1], b.z - e[2]], s = (d[0] * a[0] + d[1] * a[1] + d[2] * a[2]) / L; if (s > -r && s < L - 1) v = Math.max(v, 1 - sstep(0, r * .3, Math.hypot(d[0] - a[0] / L * s, d[1] - a[1] / L * s, d[2] - a[2] / L * s) - r - 1.5)); }
      if (!v && !b.veil) continue; b.veil = damp(b.veil || 0, v * on, 5, dt); if (b.veil < .004) b.veil = 0; for (const k of [b.env, b.bas, b.fl]) I.fade(k, b.veil);
    }
  }
  /** where Pip's eyes are */
  head(V, boat, bal) {
    const G = this.G, p = G.pl; if (boat) return [boat.x, boat.y + .66, boat.z];
    const h = lerp(1.12, p.seat + .6, p.sit), a = bal ? 0 : .1; return [p.x + Math.sin(p.yaw) * a, p.y + h, p.z + Math.cos(p.yaw) * a];
  }
  /** inside the carriage: over his shoulder, or from his own eyes */
  ride(yaw, pitch, z, near) {
    const G = this.G, p = G.pl, f = G.coachFrame(G.coach), cp = Math.cos(pitch), k = clamp(z), y = COACH_FLOOR + (G.seat ? .92 : 1.08), v = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], b = (G.seat ? 1.5 : 1.75) * k, side = .72 * Math.abs(v[2]) * k;
    const e = [clamp(G.lx - v[0] * b - v[2] * side, -3.95, 3.95), lerp(COACH_FLOOR + lerp(1.12, p.seat + .6, p.sit), clamp(y - v[1] * b + .3, 1.35, 2.95), k), clamp(G.lz * (G.seat ? lerp(1, .75, k) : 1) - v[2] * b, -.98, .98)];
    G.focus = 60; G.dof = 0; this.hole = [0, 0, 0, -1]; this.window = 0; return { eye: add(f.p, qRot(f.q, e)), yaw: yaw + f.s / ARC.r, pitch, fovy: lerp(66, 62, k) * PI / 180, near };
  }
  /** how much steeper the view has to be for the land behind him to stay out of it */
  rise(t, yaw, pitch, D, far, foot) {
    const H = this.G.W.H, L = D * Math.cos(pitch), sx = Math.sin(yaw), sz = Math.cos(yaw), n = Math.max(6, Math.ceil(L / 2)); let hill = 0, need = -9;
    for (let i = 1; i <= n; i++) { const s = Math.max(1.5, L * i / n), h = H(t[0] - sx * s, t[2] + sz * s); hill = Math.max(hill, Math.atan2(h - foot, s)); if (s > 4) need = Math.max(need, Math.atan2(h + 1.5 + s * .08 - t[1], s)); }
    hill = Math.min(hill, .5); return lerp(clamp(pitch + hill + .17, 0, hill), clamp(pitch + need, 0, 1), far);
  }
  /** how far the camera can back away from t before something is in the way */
  reach(t, yaw, pitch, D) {
    const G = this.G, cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], n = Math.ceil(D / .3), up = t[1] > DECK_Y - .9;
    for (let i = 1; i <= n; i++) { const s = D * i / n, x = t[0] - f[0] * s, y = t[1] - f[1] * s, z = t[2] - f[2] * s; if (y < G.ground(x, z, y + .9) + .22 || G.W.col.hit(x, z, y)) return s - .4; if (y > DECK_Y - .9 !== up) { const c = trackCoord(x, z); if (Math.abs(c[1]) < 3 && Math.abs(c[0]) < 78) return s - .4; } } return D;
  }
}
