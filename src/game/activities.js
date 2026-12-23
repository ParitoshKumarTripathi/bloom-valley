// Everything you can do, who offers it, and the choices people give you when you talk to them.
import { Boat } from './play/boat.js';
import { Rings } from './play/rings.js';
import { Apples } from './play/apples.js';
import { Snow } from './play/snow.js';
import { Fish } from './play/fish.js';
import { Race } from './play/race.js';
import { Picnic } from './play/picnic.js';
import { ClockScene } from './play/clock.js';
import { FRIENDS } from './friends.js';
import { SHOPS } from './economy.js';
import { ERRANDS, ASK } from './story.js';
/** score: how the best result reads · low: smaller is better */
export const PLAY = {
  boat: { name: 'Lake regatta', cls: Boat, opts: { mode: 'race' }, host: 'joss', ask: 'Race the regatta', score: v => v + ' s', low: 1, medal: 1, where: 'Mirror Lake' }, row: { name: 'A quiet row', cls: Boat, opts: { mode: 'free' }, host: 'joss', ask: 'Just row about', where: 'Mirror Lake' },
  rings: { name: 'Ring flight', cls: Rings, opts: { mode: 'ride' }, host: 'bram', ask: 'Fly the ring course', score: v => v + ' s', low: 1, medal: 1, where: 'Over the valley' }, apples: { name: 'Apple catch', cls: Apples, host: 'clem', ask: 'Shake the trees!', score: v => v + ' apples', medal: 1, where: 'The orchard' },
  snow: { name: 'Snowball Slope', cls: Snow, host: 'kit', ask: 'Snowballs!', score: v => v + ' points', medal: 1, where: 'Snowdrop' }, fish: { name: 'Fishing', cls: Fish, host: 'tobias', ask: 'Fish beside you', score: v => v + ' cm', medal: 1, where: 'Rosebridge bank' },
  race: { name: 'Rosebridge Dash', cls: Race, host: 'finn', ask: 'Race you to Rosebridge', score: v => v + ' s', low: 1, medal: 1, where: 'Poppybank' }, garden: { name: "Grandpa's Garden", host: 'fern', where: 'Poppybank' }, picnic: { name: 'A picnic', cls: Picnic, where: 'Right here' }, clock: { cls: ClockScene },
};
export const GAMES = Object.keys(PLAY).filter(k => PLAY[k].medal);
/** has Pip met whoever runs this yet? */
export const open = (G, k) => k === 'picnic' ? G.bag.picnic > 0 : G.story.done || G.met.has(PLAY[k].host);
export function start(G, k, opts) {
  const P = PLAY[k], p = G.pl; if (G.act) { const a = G.act; G.act = null; a.close(); } if (p.ride === 'balloon' || p.ride === 'train') { if (k === 'rings' && p.ride === 'balloon') return G.act = new Rings(G, { ...P.opts, ...opts }); G.emit('toast', { text: 'Step off first.', small: 1 }); return null; } G.bench = null; p.sit = 0; const was = [p.x, p.z];
  if (k === 'picnic') { if ((G.W.at(p.x, p.z) & 5) || p.swim || Math.abs(G.W.H(p.x + 1.6, p.z) - G.W.H(p.x - 1.6, p.z)) > 1.1) { G.emit('toast', { text: 'Find a flatter, drier spot for the rug.', small: 1 }); return null; } if (!G.take('picnic')) return null; }
  if (k === 'garden') { const g = G.W.sites.garden; G.put(g.gate.x + Math.sin(g.yaw) * 1.4, g.gate.z + Math.cos(g.yaw) * 1.4, g.yaw + Math.PI); G.party.gather(); G.fade = 1; return null; }
  if (k === 'rings' && G.marigold.state !== 'landed') G.callMarigold(true); if (k === 'rings' && Math.hypot(p.x - G.byId.bram.x, p.z - G.byId.bram.z) > 45 && opts?.mode !== 'rescue') { const b = G.byId.bram; G.put(b.x + 2.2, b.z - 1.2, 1.2); G.party.gather(); }
  if (k !== 'rescue') G.safe = G.safe || [p.x, p.y, p.z]; G.last = [k, opts]; G.act = new P.cls(G, { ...P.opts, ...opts }); if (k !== 'clock' && k !== 'picnic' && Math.hypot(p.x - was[0], p.z - was[1]) > 14 || p.ride) { G.fade = 1; G.blend = null; G.ct = G.cd = null; } return G.act;
}
export function together(G, n) {
  const list = Object.keys(PLAY).filter(k => PLAY[k].name && open(G, k)); if (!list.length) return G.say({ name: n.d.name, role: n.d.role, id: n.d.id }, ['We do not know anyone with a boat, or a balloon, or a hill yet. Let us go and meet some people!'], null, null, n);
  G.say({ name: n.d.name, role: n.d.role, id: n.d.id }, ['Together? What shall we do?'], null, list.map(k => ({ text: PLAY[k].name, note: PLAY[k].where, fn: () => G.play(k) })).concat({ text: 'Let us just walk' }), n);
}
/** the choices at the end of an ordinary chat */
export function menu(G, n) {
  const id = n.d.id, c = [], P = G.party, bun = G.bag.bun > 0, add = (text, fn, note) => c.push({ text, fn, note });
  if (id === 'bram' && G.story.step?.on !== 'alder') { add(PLAY.rings.ask, () => G.play('rings')); add('Fly wherever we like', () => G.hire(), G.freeFlight() ? 'free' : '8 coins'); } else for (const k in PLAY) if (PLAY[k].host === id && PLAY[k].ask) add(PLAY[k].ask, () => G.play(k));
  if (FRIENDS[id]) { if (P.has(id)) { add('Let us do something together', () => together(G, n)); if (bun) add('Share a blossom bun', () => { G.take('bun'); n.play('eat', 2); G.pl.play('eat', 2); P.love(id, 14); P.bubble(n, 'Mmmf. Best friend. Best bun.', 3); }); add('See you later', () => P.dismiss(id)); } else { c.unshift({ text: 'Come with me!', fn: () => P.invite(id) }); if (bun) add('Give a blossom bun', () => { G.take('bun'); n.play('eat', 2); P.love(id, 14); P.bubble(n, 'For me? The WHOLE bun?', 3); }); } }
  if (SHOPS[id]) add(SHOPS[id].buys ? 'Buy and sell' : 'What do you sell?', () => G.openShop(id)); const e = ERRANDS.find(e => e.npc === id); if (e && G.story.i > 0 && !G.quest.state[id]) add('Do you need a hand?', () => G.favour(e, n)); if (!c.length) return null; add('Goodbye'); return c;
}
export { ASK };
