// Grandpa's Garden: eight beds that remember what you planted, grow when watered, and sell well.
import { damp, qYaw, dist2d, clamp } from '../core/math.js';
import { CROPS, ITEMS } from './economy.js';
const R = Math.random;
export class Garden {
  constructor(G) {
    this.G = G; const I = G.W.inst, id = n => G.W.id(n), S = G.W.sites.garden, push = (m, b, o) => I.push(id(m), b.x, b.y, b.z, { yaw: b.yaw, s: 0, ...o });
    this.beds = S.beds.map(b => ({ ...b, crop: null, t: 0, wet: 0, wetI: push('wet', b), plants: Object.fromEntries(['sprout', ...Object.keys(CROPS).map(c => 'grow_' + c)].map(m => [m, push(m, b)])), sc: 0 })); this.posy = 6; this.fresh = 0;
  }
  near(p) { let b = null, d = 1.95; for (const q of this.beds) { const e = dist2d(q.x, q.z, p.x, p.z); if (e < d) { d = e; b = q; } } return b && { b, d }; }
  /** what E would do at this bed */
  offer(b) {
    const G = this.G; if (!b.crop) { const s = Object.keys(CROPS).filter(c => G.bag['seed_' + c] > 0); if (!s.length) return { text: 'An empty bed. Fern sells seeds', fn: () => G.emit('toast', { text: 'You need seeds. Fern in Mossgate sells them.', small: 1 }) }; return { text: s.length === 1 ? `Plant ${CROPS[s[0]].name.toLowerCase()}` : 'Plant something', fn: () => s.length === 1 ? this.plant(b, s[0]) : G.say({ name: 'Your seeds', role: 'What shall we grow?', id: 'pip' }, ['Pick one to plant here.'], null, s.map(c => ({ text: `${CROPS[c].name} (${G.bag['seed_' + c]})`, fn: () => this.plant(b, c) })).concat({ text: 'Not now' })) }; }
    if (b.t >= 1) return { text: `Pick the ${CROPS[b.crop].name.toLowerCase()}`, fn: () => this.harvest(b) }; if (b.wet <= 0) return { text: 'Water', fn: () => this.water(b) }; return { text: `${CROPS[b.crop].name}, ${Math.round(b.t * 100)}% grown`, fn: () => G.party.shout('garden', 1, 2.4) };
  }
  face(b) { const p = this.G.pl; p.yaw = Math.atan2(b.x - p.x, b.z - p.z); p.vx = p.vz = 0; }
  plant(b, c) { const G = this.G; if (b.crop || !G.take('seed_' + c)) return; b.crop = c; b.t = 0; b.wet = 0; b.sc = 0; this.face(b); G.pl.play('dig', .9); G.busy = .8; G.emit('sfx', { n: 'dig' }); this.dirt(b); G.story.note('plant', { crop: c }); G.saveMe(); }
  water(b, by) { const G = this.G; b.wet = 1; if (!by) { this.face(b); G.pl.play('water', 1.1); G.busy = .9; } G.emit('sfx', { n: 'pour' }); for (let i = 0; i < 26; i++) G.parts.add({ x: b.x + (R() - .5) * 1.6, y: b.y + 1 + R() * .5, z: b.z + (R() - .5) * 1.2, vy: -1.2, fall: 5, s: .045, life: .5, r: .72, gr: .86, b: 1, a: .8, k: 0 }); }
  harvest(b, by) { const G = this.G, c = b.crop, n = 1 + (R() < (G.party.has('posy') ? .45 : .22) ? 1 : 0); G.gain(c, n); if (!by) { this.face(b); G.pl.play('dig', .7); G.busy = .5; } b.crop = null; b.t = 0; b.wet = 0; G.emit('sfx', { n: 'collect', i: 2 }); G.emit('toast', { text: `${n > 1 ? 'Two bunches! ' : ''}${ITEMS[c].name} picked`, small: 1 }); G.burst(b.x, b.y + .7, b.z, 14, [.7, 1, .4]); if (G.story.ch === 1) this.fresh++; G.party.loveAll(1); G.story.note('harvest', { crop: c }); G.saveMe(); }
  dirt(b) { for (let i = 0; i < 12; i++) this.G.parts.add({ x: b.x + (R() - .5), y: b.y + .35, z: b.z + (R() - .5) * .7, vx: (R() - .5) * 1.4, vz: (R() - .5) * 1.4, vy: 1 + R(), fall: 7, s: .05, life: .6, r: .35, gr: .24, b: .16, a: 1, k: 0 }); }
  update(dt) {
    const G = this.G, I = G.W.inst, fast = G.story.ch === 1 ? 1.25 : 1; for (const b of this.beds) {
      if (b.crop) { if (b.wet > 0) { b.t = Math.min(1, b.t + dt * fast / CROPS[b.crop].t); b.wet = Math.max(0, b.wet - dt / 95); if (b.t >= 1 && !b.told) { b.told = 1; G.emit('sfx', { n: 'spot', d: dist2d(b.x, b.z, G.pl.x, G.pl.z) }); } } } if (b.t < 1) b.told = 0;
      const show = !b.crop ? null : b.t < .3 ? 'sprout' : 'grow_' + b.crop, k = !b.crop ? 0 : b.t < .3 ? .35 + b.t * 2.2 : .3 + .7 * clamp((b.t - .3) / .7); b.sc = damp(b.sc, k, 4, dt); const sway = Math.sin(G.t * 1.3 + b.x) * .015;
      for (const m in b.plants) { const s = m === show ? b.sc : 0; I.scale(b.plants[m], s); if (s) I.move(b.plants[m], b.x, b.y + .24, b.z, qYaw(b.yaw + sway)); } I.scale(b.wetI, b.wet > 0 || (b.crop && b.t >= 1) ? 1 : 0);
      if (b.crop && b.t >= 1 && R() < dt * 1.6) G.parts.add({ x: b.x + (R() - .5) * 1.8, y: b.y + .7 + R() * .6, z: b.z + (R() - .5), vy: .3, s: .1, life: 1.2, r: 1, gr: .9, b: .5, a: .7, k: 1 }); }
    // Posy tends the beds, near or far
    if (G.party.has('posy') && (this.posy -= dt) < 0) { this.posy = 7; const b = this.beds.find(b => b.crop && b.wet <= 0 && b.t < 1); if (b) { this.water(b, 1); const n = G.byId.posy; if (dist2d(n.x, n.z, b.x, b.z) < 14 && !n.seated) { n.play('water', 1.2); G.party.bubble(n, 'I watered this one!', 2); } } }
  }
  save() { return this.beds.map(b => b.crop ? [b.crop, +b.t.toFixed(3), +b.wet.toFixed(2)] : 0); }
  load(s) { (s || []).forEach((v, i) => { const b = this.beds[i]; if (b && v && CROPS[v[0]]) { b.crop = v[0]; b.t = v[1]; b.wet = v[2]; b.sc = .5; } }); }
}
