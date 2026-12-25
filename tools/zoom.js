// Dev: photograph the camera's whole range into .shots/. In the console: (await import('/tools/zoom.js')).ladder('Mossgate')
import { start } from './tour.js';
const quiet = () => { for (let k = 0; G.dialog && k < 40; k++) { const d = G.dialog; sim(.04, d.choices && d.i === d.lines.length - 1 ? { pick: d.choices.length } : { act: true }); sim(.2); } };
/** set the wheel to a notch (0 = Pip's eyes, 5 = the usual, 15 = the drone) and wait for the camera to get there */
export const wheel = z => { G.rig.raw = G.rig.to = z; sim(1.6); G.blend = null; };
export async function go(place) { await start(); quiet(); if (place) { G.visited.add(place); G.mode = 'map'; G.travel(place); } G.blend = null; G.tod = G.todGoal = 10; sim(1); quiet(); }
export async function ladder(place, steps = [0, 1, 5, 8, 11, 15], tag = 'z') { await go(place); for (const z of steps) { wheel(z); await shot(tag + String(z).padStart(2, '0')); } return R.errList || 'no errors'; }
/** Pip in awkward spots, seen from the drone: behind houses, under trees, below the viaduct */
export async function hidden(z = 11) {
  await go('Mossgate'); wheel(z); const s = Math.sin(G.camYaw), c = -Math.cos(G.camYaw), at = (x, z) => { G.put(x, z, 0); sim(1.4); }, near = k => { const id = W.lib.id(k); let b = null, bd = 1e9; for (let i = 0; i < W.staticCount; i++) if (W.inst.u[i * 12 + 6] === id) { const x = W.inst.f[i * 12], z = W.inst.f[i * 12 + 2], d = Math.hypot(x + 40, z - 45); if (d < bd) { bd = d; b = [x, z]; } } return b; };
  const B = W.buildings.filter(b => Math.hypot(b.x + 50, b.z - 40) < 40)[3]; at(B.x + s * 4.6, B.z + c * 4.6); await shot('h_house'); const T = near('tree_wide'); at(T[0] + s * 1.2, T[1] + c * 1.2); await shot('h_tree'); at(-5.2, 0); at(0, 1); await shot('h_viaduct'); return R.errList || 'no errors';
}
export { quiet };
/** the wheel's range aboard the boat, the balloon and the train */
export async function rides(steps = [0, 1, 5, 12]) {
  const { trackPoint } = await import('/src/world/terrain.js'), run = async n => { for (const z of steps) { wheel(z); quiet(); await shot(n + String(z).padStart(2, '0')); } wheel(5); };
  await go('Mossgate'); wheel(5); G.play('row'); sim(4, { my: 1 }); await run('v_boat'); sim(.04, { back: true }); sim(1);
  const M = G.marigold; M.state = 'fly'; M.x = 60; M.z = 40; M.y = W.H(60, 40) + 34; G.pl.ride = 'balloon'; sim(1); await run('v_balloon'); G.pl.ride = null; M.state = 'aloft';
  G.bag.pass = 1; const q = trackPoint(-68, 4.5); Object.assign(G.pl, { x: q[0], z: q[2], y: 22, vx: 0, vz: 0, vy: 0 }); G.rig.reset(); for (let k = 0; k < 400 && G.prompt?.text !== 'Board the train'; k++) sim(.5); sim(.04, { act: true }); sim(2); quiet(); G.train.wait = Math.min(G.train.wait, 1); sim(12); await run('v_train'); return [G.pl.ride, R.errList || 'no errors'];
}
/** GPU milliseconds a frame at some zooms: middle of eleven, chip warmed up, internal scale fixed at q */
export async function cost(place, steps = [0, 5, 8, 11, 15], q = .75) {
  await go(place); V.q = q; const out = {}, mid = a => a.sort((x, y) => x - y)[a.length >> 1]; for (const z of steps) { wheel(z); for (let i = 0; i < 45; i++) { frame(performance.now(), true); if (i % 5 === 0) await R.dev.queue.onSubmittedWorkDone(); } const t = []; for (let i = 0; i < 11; i++) { const r = await R.profile(() => frame(performance.now(), true)); t.push(Object.values(r).reduce((a, b) => a + b, 0)); } out[z] = +mid(t).toFixed(1); } V.q = 0; out.size = [R.w, R.h, R.ow, R.oh].join(' '); return out;
}
