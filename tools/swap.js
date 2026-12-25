// Dev: how visibly do things change shape as you walk up to them? The camera stands still and only the distance that
// decides how detailed things are drawn is swept, so every difference between two pictures is a change of model.
//   (await import('/tools/swap.js')).sweep('hill')
import { start, aim, VIEWS } from './looks.js';
const grab = () => { const c = grab.c ||= document.createElement('canvas'); c.width = R.ow; c.height = R.oh; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(R.canvas, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
/** the frame the game just drew, kept so that it can be drawn again with nothing moving */
export function hold() { if (!R.keep) { const d = R.render.bind(R); R.render = s => { if (R.hush) return; R.last = s; d(s); }; R.keep = d; } R.hush = false; frame(performance.now(), true); const s = R.last; R.hush = true; G.update = () => { }; return { ...s, eye: [...s.eye], right: [...s.right], up: [...s.up], fwd: [...s.fwd] }; }
export async function still(s, n = 32) { R.tickN = 0; R.tick = 0; R.farM = null; R.fresh = true; R.prevVP = null; for (let i = 0; i < n; i++) { R.keep(s); if (i % 8 === 7) await R.dev.queue.onSubmittedWorkDone(); } R.keep(s); return grab(); }
const save = n => new Promise(ok => grab.c.toBlob(b => fetch('/__shot?name=' + n, { method: 'POST', body: b }).then(ok, ok), 'image/jpeg', .92));
/** let the game go on */
export const free = () => { R.hush = false; delete G.update; R.lod = 1; V.q = 0; R.noGrass = false; delete G.camera; };
/** share of 8 × 8 blocks that change by more than `min` of 255, in % */
export function change(a, b, min = 7) { const w = R.ow, h = R.oh; let n = 0, bad = 0; change.top = []; for (let y = 0; y + 8 <= h; y += 8) for (let x = 0; x + 8 <= w; x += 8) { let d = 0; for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i += 2) { const k = ((y + j) * w + x + i) * 4; d += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); } n++; if (d / 48 > min) { bad++; change.top.push(d / 48); } } return bad / n * 100; }
export async function sweep(view, { from = 2.4, to = .75, step = 1.05 } = {}) {
  await start(); R.noGrass = true; V.q = .75; aim(VIEWS[view]); sim(.2); const s = hold(), out = []; R.lod = from; let was = await still(s); const again = await still(s), floor = change(was, again);
  for (let k = from / step; k > to; k /= step) { R.lod = k; const now = await still(s), c = change(was, now); out.push([+k.toFixed(2), +c.toFixed(2)]); was = now; } free(); const v = out.map(o => o[1]).sort((a, b) => a - b); return { view, floor: +floor.toFixed(2), mid: v[v.length >> 1], worst: v.at(-1), all: +v.reduce((a, b) => a + b, 0).toFixed(1), steps: out.map(o => o.join(':')).join(' ') };
}
/** pictures of one view with everything drawn as if it stood k times as far away */
export async function pair(view, ks = [1, 1.6, 3], tag = 'swap', opt = {}) { await start(); aim({ ...VIEWS[view], ...opt }); sim(.2); for (const k of ks) { R.lod = k; await shot(tag + '_' + view + '_' + String(k).replace('.', '')); } R.lod = 1; delete G.camera; }
/** how far the usual picture is from the same one with everything in full detail: share of changed blocks in %, and the shift in mean colour (of 255) where it changed */
export async function truth(view, opt = {}, near = .08) {
  await start(); R.noGrass = true; V.q = .75; if (view === 'map') { G.mode = 'map'; G.blend = null; G.tod = G.todGoal = 10; sim(1); } else aim({ ...VIEWS[view], ...opt }); sim(.2); const s = hold(); R.lod = near; const full = await still(s, 24); R.lod = 1; const now = await still(s, 24), c = change(now, full, 4); if (truth.tag) { await save(truth.tag + '_' + view + '_now'); R.lod = near; await still(s, 24); await save(truth.tag + '_' + view + '_full'); } free(); if (view === 'map') G.mode = 'play';
  const m = [0, 0, 0]; let n = 0; for (let i = 0; i < now.length; i += 28) { if (Math.abs(now[i] - full[i]) + Math.abs(now[i + 1] - full[i + 1]) + Math.abs(now[i + 2] - full[i + 2]) < 9) continue; n++; for (let j = 0; j < 3; j++) m[j] += now[i + j] - full[i + j]; } return { view, off: +c.toFixed(1), colour: m.map(v => +(v / n).toFixed(1)) };
}
/** What jumps from one frame to the next while running (0.35 % closer each frame)? First finds the worst 5 % of the way, then goes through it frame by frame. `min`: how strong a change counts, of 255 */
export async function run(view, { from = 1.5, to = .7, min = 5 } = {}) {
  await start(); R.noGrass = true; V.q = .75; aim(VIEWS[view]); sim(.2); const s = hold(), steps = []; R.lod = from; let was = await still(s, 20);
  for (let k = from / 1.06; k > to; k /= 1.06) { R.lod = k; const now = await still(s, 20); steps.push([change(was, now, min), k * 1.06]); was = now; }
  const [coarse, k0] = steps.sort((a, b) => b[0] - a[0])[0], fine = []; R.lod = k0; was = await still(s, 20); for (let i = 1; i <= 17; i++) { R.lod = k0 / 1.0035 ** i; const now = await still(s, 20); fine.push(+change(was, now, min).toFixed(2)); was = now; } free(); return { view, coarse: +coarse.toFixed(1), at: +k0.toFixed(2), worstFrame: Math.max(...fine), frames: fine.join(' ') };
}
/** the two pictures on either side of a jump, as tag_a and tag_b */
export async function sides(view, a, b, tag = 'jump') { await start(); R.noGrass = true; V.q = .75; aim(VIEWS[view]); sim(.2); const s = hold(); R.lod = a; await still(s, 24); await save(tag + '_now'); R.lod = b; await still(s, 24); await save(tag + '_full'); free(); }
/** drawing time now, middle of a few rounds: [main, shadows, all] in ms. A warm laptop slows down, so times are scaled by the smoothing pass, which does the same work whatever is in the picture */
export async function timing(views = ['village', 'autumn', 'hill'], rounds = 3) { const { cost } = await import('./looks.js'), all = []; for (let i = 0; i < rounds; i++) all.push(await cost(.75, views)); const mid = a => a.sort((x, y) => x - y)[a.length >> 1]; return views.map(v => v + ' ' + [c => c.main, c => c.shadow0 + c.shadow1 + c.shadow2, c => c.total].map(g => mid(all.map(c => g(c[v]) * 1.51 / c[v].taa)).toFixed(2)).join(' ')).join(' | ') + ' | slowed ' + mid(all.map(c => c[views[0]].taa / 1.51)).toFixed(2); }
/** Are two neighbouring lists of one mesh the same picture at the same distance? Draws the view with list i ending just behind and just before `k` */
export async function seam(view, k, name, i, tag) { await start(); R.noGrass = true; V.q = .75; aim(VIEWS[view]); sim(.2); const s = hold(), m = W.lib.meshes.findIndex(m => m.name === name), set = v => R.dev.queue.writeBuffer(R.meshB, m * 128 + 48 + i * 4, new Float32Array([v])), d = W.lib.meshes[m].d[i], out = []; R.lod = k; const pics = []; for (const f of [1.05, .95]) { set(d * f); pics.push(await still(s, 24)); if (tag) await save(tag + (f > 1 ? '_now' : '_full')); } set(d); out.push(+change(pics[0], pics[1], 5).toFixed(2)); free(); return name + ' ' + d + ': ' + out; }
/** pictures while really walking up to a tree (or anything else) of this kind near a place: tag_<mesh>_<metres> */
export async function approach(name, place, far = [60, 38, 24, 15, 9], tag = 'walk') {
  await start(); const id = W.lib.id(name), I = W.inst, p = W.places.find(q => q.name === place), all = []; for (let i = 0; i < W.staticCount; i++) if (I.u[i * 12 + 6] === id && I.f[i * 12 + 3] > 0) all.push([Math.hypot(I.f[i * 12] - p.x, I.f[i * 12 + 2] - p.z), I.f[i * 12], I.f[i * 12 + 1], I.f[i * 12 + 2]]);
  all.sort((a, b) => a[0] - b[0]); const near = all.slice(0, 80); let best = null; for (const [, x, y, z] of near) for (let a = 0; a < 6.28; a += .26) { let bad = 0; const sx = Math.sin(a), sz = Math.cos(a), eye = W.H(x + sx * far[0], z + sz * far[0]) + 1.6; for (let t = 3; t <= far[0]; t += 1.5) { const X = x + sx * t, Z = z + sz * t, h = W.H(X, Z); if (W.col.hit(X, Z, h)) bad += 3; bad += Math.max(0, h - y - .8) + Math.abs(h - y) * .05; for (const [, u, , v] of near) if (Math.hypot(u - X, v - Z) < 3 && (u !== x || v !== z)) bad += 2; } if (!best || bad < best.bad) best = { bad, x, y, z, a }; }
  const { x, z, a } = best; for (const d of far) { aim({ at: [x + Math.sin(a) * d, z + Math.cos(a) * d], h: 1.6, yaw: -a, pitch: Math.atan2(best.y + 2.6 - W.H(x + Math.sin(a) * d, z + Math.cos(a) * d) - 1.6, d) }); sim(.2); await shot(tag + '_' + name + '_' + d); } delete G.camera; return best;
}
