// Dev: photograph every place and situation into .shots/ (import('/tools/tour.js').then(m => m.tour())).
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function start() { V.fixed = true; audio.on = false; if (G.mode === 'title') { document.querySelector('.go').click(); await wait(400); } G.blend = null; sim(5); }
export async function tour(only) {
  await start(); let i = 0; const out = [], snap = async (n) => { G.blend = null; sim(.3); G.blend = null; await shot('p' + String(i++).padStart(2, '0')); out.push(n); };
  await snap('start'); for (const p of W.places) { G.visited.add(p.name); G.mode = 'map'; G.travel(p.name); sim(1.2); await snap(p.name); } return out;
}
export async function rides() {
  await start(); const { trackPoint } = await import('/src/world/terrain.js'); let i = 0; const out = [], snap = async n => { await shot('r' + String(i++).padStart(2, '0')); out.push(n + ' ' + (G.prompt?.text || '')); };
  const at = (x, z, y, yaw) => { Object.assign(G.pl, { x, z, y, vx: 0, vz: 0, vy: 0 }); G.ct = G.cd = null; G.camYaw = yaw; G.blend = null; };
  G.bag.pass = 1; let q = trackPoint(-68, 4.5); at(q[0], q[2], 22, .9); for (let k = 0; k < 400 && G.prompt?.text !== 'Board the train'; k++) sim(.5); G.camYaw = .9; sim(.5); await snap('halt'); while (G.dialog) sim(.1, { act: true });
  sim(.05, { act: true }); sim(3); G.blend = null; while (G.dialog) sim(.1, { act: true }); await snap('coach'); sim(.05, { act: true }); sim(6); await snap('seat'); if (G.dialog) { while (G.dialog) sim(.1, { act: true }); }
  G.camYaw += 2.6; sim(8); await snap('coach2'); for (let k = 0; k < 200 && G.pl.ride === 'train'; k++) { sim(.5); if (/Step off/.test(G.prompt?.text + (G.prompt?.alt || ''))) sim(.05, { act: G.prompt.k === 'E' && /Step/.test(G.prompt.text), alt: true }); } sim(2); G.blend = null; sim(.2); await snap('winter halt');
  q = trackPoint(0, 0); at(q[0], q[2], 22.2, 1.2); sim(1); await snap('viaduct'); at(12, 60, 6, .4); sim(1); await snap('river');
  const M = G.marigold; M.state = 'landed'; M.x = 60; M.z = 40; M.y = W.H(60, 40) + .1; G.pl.ride = 'balloon'; G.blend = null; G.camPitch = -.35; sim(9, { jump2: true, mx: -.6, my: 1 }); G.blend = null; await snap('balloon'); sim(9, { jump2: true, my: 1 }); await snap('balloon high'); G.pl.ride = null; M.state = 'aloft';
  G.tod = G.todGoal = 21.5; const m = W.marks.rotunda; at(m.x - 6, m.z + 14, W.H(m.x - 6, m.z + 14), .3); G.quest.fair = true; G.fireFor = 20; G.camPitch = -.02; sim(4); await snap('fair night'); G.tod = G.todGoal = 18.4; G.travel('Rosebridge'); at(14, 74, 8, .5); sim(1); await snap('sunset'); return out;
}

export async function night() { await start(); let i = 0; const { trackPoint } = await import('/src/world/terrain.js'); G.tod = G.todGoal = 21.5; const go = async (n, f) => { G.visited.add(n); G.mode = 'map'; G.travel(n); f?.(); sim(1); G.blend = null; sim(.1); await shot('n' + String(i++).padStart(2, '0')); };
  for (const n of ['Poppybank', 'Honeycomb', 'Rosebridge']) await go(n); await go('Rosebridge', () => { G.quest.fair = true; G.fireFor = 30; const m = W.marks.rotunda; const q = G.openLane(m.x, m.z + 16, 0); G.pl.x = q[0]; G.pl.z = q[1]; G.pl.y = W.H(...q); G.camYaw = Math.atan2(m.x - q[0], -(m.z - q[1])); G.camPitch = .06; sim(5); });
  G.mode = 'map'; G.camPitch = -.17; sim(2.5); await shot('n' + String(i++).padStart(2, '0')); G.closeMap(); G.tod = G.todGoal = 18.4; await go('Rosebridge'); await go('Windmill Hill'); G.tod = G.todGoal = 8.6; await go('Snowdrop'); await go('Pumpkin Hollow'); return i; }
