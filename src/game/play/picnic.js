// A picnic: put the rug down anywhere flat, sit in a ring, and hear what your friends are thinking about.
import { damp, dampAngle, qYaw, PI, TAU } from '../../core/math.js';
import { FRIENDS } from '../friends.js';
const TALE = { finn: ['If I had a train I would let the cows ride first class.', 'This is the best sandwich in all four seasons.', 'Let us do this every day until we are as old as Clem.'], posy: ['I put a petal in my jam. It is fancy now.', 'Twenty-two ants. I counted. They are welcome.', 'I am going to remember this one on purpose.'], nell: ['The frogs would like this rug.', 'Sandwiches taste better near mud.', 'Thank you for asking me. I like being asked.'], kit: ['Is there a cold bit? I like the cold bit.', 'I have never been this full or this warm.', 'I will save you the first snowball of tomorrow.'], juno: ['If we are quiet, someone will come for the crumbs.', 'Listen. Everyone is chewing in time.', 'I used to eat lunch alone up on the hill. This is better.'] };
export class Picnic {
  constructor(G) {
    this.G = G; this.kind = 'picnic'; this.solo = true; const p = G.pl; this.x = p.x + Math.sin(p.yaw) * 1.6; this.z = p.z + Math.cos(p.yaw) * 1.6; this.y = G.ground(this.x, this.z, p.y + 1); this.t = 0; this.n = 0; const I = G.W.inst, r = G.pools.rug[0]; I.move(r, this.x, this.y + .02, this.z, qYaw(p.yaw)); I.scale(r, 1); p.vx = p.vz = 0; G.cut(1.4);
    this.sit = [p, ...G.party.list].map((n, i, a) => { const k = p.yaw + PI + i / a.length * TAU, x = this.x + Math.sin(k) * 1.02, z = this.z + Math.cos(k) * 1.02; if (n !== p) n.seated = true; n.x = x; n.z = z; n.y = this.y; n.yaw = k + PI; n.seat = .06; return n; }); G.camYaw = PI - p.yaw + .5; G.camPitch = -.35; G.flag('picnic');
  }
  update(dt, inp) {
    const G = this.G; this.t += dt; if (this.t > this.n * 4.6 + 1.2 && G.party.list.length) { const L = G.party.list, n = L[this.n % L.length], c = this.n < L.length * 3 ? TALE[n.d.id][Math.floor(this.n / L.length)] : FRIENDS[n.d.id].chat.any[Math.random() * 4 | 0]; G.party.bubble(n, c, 4.2); if (this.n < L.length * 2) G.party.love(n.d.id, 4); this.n++; }
    for (const [i, n] of this.sit.entries()) { n.sit = 1; n.air = 0; n.wave = 0; n.act = 'eat'; n.actP = this.t * 1.7 + i * 2; n.actW = 1; n.look = damp(n.look, Math.sin(this.t * .6 + i * 2) * .5, 3, dt); n.nod = 0; n.pose(G.t, dt, 0); } G.prompt = { k: 'E', text: 'Pack up the picnic' }; if (this.t > 1.5 && (inp.act || inp.back || inp.jump)) G.endAct(null);
  }
  view(dt) { void dt; return { tgt: [this.x, this.y + .7, this.z], dist: Math.max(3.2, Math.min(8, this.G.camDist)), pitch: Math.min(-.12, this.G.camPitch), fovy: 48 * PI / 180 }; }
  hud() { return null; }
  close() { const G = this.G; G.W.inst.scale(G.pools.rug[0], 0); for (const n of this.sit) { n.act = null; n.actW = 0; n.sit = 0; n.seat = .44; if (n !== G.pl) n.seated = false; } const p = G.pl; p.y = G.ground(p.x, p.z, p.y + 1); p.grounded = true; }
}
void dampAngle;
