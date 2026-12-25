// Dev: the same fixed cameras every time, for judging a change to the picture. In the console:
//   (await import('/tools/looks.js')).looks('before')         → .shots/before_<view>.jpg
import { norm, cross } from '../src/core/math.js';
const wait = ms => new Promise(r => setTimeout(r, ms));
/** name: { at: place or [x, z], tree: mesh to stand in front of, off: [east, south], h: eye height, yaw, pitch, fov, hour } */
export const VIEWS = {
  tree: { at: 'Windmill Hill', tree: 'tree_round', far: 7.5, pitch: .14 }, under: { at: 'Mossgate', tree: 'tree_wide', far: 2.4, pitch: .62, fov: 62, sun: 1 }, lawn: { at: 'Mossgate', tree: 'tree_round', far: 6.5, pitch: -.95 }, street: { at: 'Mossgate', off: [2, 13], yaw: .1, pitch: .04 }, village: { at: 'Poppybank', off: [16, 24], yaw: -.55, pitch: .05 },
  river: { at: 'Rosebridge', off: [-9, 9], h: 1.7, yaw: .7, pitch: -.04 }, autumn: { at: 'Maplewood', off: [4, 12], yaw: -.4, pitch: .06 }, winter: { at: 'Snowdrop', tree: 'pine', far: 8, pitch: .12 }, honey: { at: 'Honeycomb', off: [-13, 22], yaw: .5, pitch: .1 }, hill: { at: 'Windmill Hill', off: [-6, 14], h: 2, yaw: .5, pitch: .02, fov: 50 }, dusk: { at: 'Mossgate', off: [2, 13], yaw: .1, pitch: .04, hour: 18.2 },
};
let bare = false;
export async function start() { if (!bare) { bare = true; const draw = R.render.bind(R); R.render = s => draw(G.camera ? { ...s, player: null, hole: null } : s); } V.fixed = true; audio.on = false; Object.defineProperty(audio, 'start', { value() { }, configurable: true }); if (G.mode === 'title') { document.querySelector('.go').click(); await wait(300); } G.blend = null; sim(3); G.show = 0; }
const clear = (x, z, y, r) => { for (let a = 0; a < 6.3; a += .8) if (W.col.hit(x + Math.cos(a) * r, z + Math.sin(a) * r, y)) return false; return !W.col.hit(x, z, y) && W.T.waterAt(x, z) < -99; };
/** a tree of this kind near the place, with room to stand in front of it */
function stand(v, p) {
  const id = W.lib.id(v.tree), I = W.inst, all = []; for (let i = 0; i < W.staticCount; i++) if (I.u[i * 12 + 6] === id && I.f[i * 12 + 3] > .95) { const x = I.f[i * 12], z = I.f[i * 12 + 2], g = I.u8[i * 48 + 41], r = I.u8[i * 48 + 40]; if (v.tree === 'pine' || g > r * .95) all.push([Math.hypot(x - p.x, z - p.z), x, z]); }
  all.sort((a, b) => a[0] - b[0]); for (const [, x, z] of all.slice(0, 60)) for (const a of v.sun ? [2.55, 2.2, 2.9] : [.5, 1, 0, 1.5, 2.2, -.6]) { const X = x + Math.sin(a) * v.far, Z = z + Math.cos(a) * v.far; let ok = true; for (let t = .35; t <= 1 && ok; t += .16) ok = clear(x + (X - x) * t, z + (Z - z) * t, W.H(X, Z) + 1.6, t > .9 ? 1.6 : .6); if (ok) return [X, Z, Math.atan2(x - X, -(z - Z))]; }
  return [p.x, p.z, 0];
}
export function aim(v) {
  const p = Array.isArray(v.at) ? { x: v.at[0], z: v.at[1] } : W.places.find(q => q.name === v.at); let x = p.x + (v.off?.[0] || 0), z = p.z + (v.off?.[1] || 0), yaw = v.yaw ?? 0; if (v.tree) [x, z, yaw] = stand(v, p);
  const pitch = v.pitch, cp = Math.cos(pitch), fwd = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], right = norm(cross(fwd, [0, 1, 0]));
  G.tod = G.todGoal = v.hour || 10; const eye = [x, W.H(x, z) + (v.h || 1.6), z]; G.camera = () => { Object.assign(G.cam, { eye, yaw, pitch, fovy: (v.fov || 55) * Math.PI / 180, fwd, right, up: cross(right, fwd), shadowNear: 2, shadowFar: 170 }); G.focus = 8; G.dof = 0; G.lights ||= []; };
}
export async function looks(tag, only) {
  await start(); const o = [];
  for (const [k, v] of Object.entries(VIEWS)) { if (only && !only.includes(k)) continue; aim(v); sim(.2); await shot(tag + '_' + k); o.push(k); }
  delete G.camera; if (!only || only.includes('map')) { const m = G.mode; G.mode = 'map'; G.blend = null; G.tod = G.todGoal = 10; sim(1); await shot(tag + '_map'); G.mode = m; o.push('map'); } return o.join(' ');
}
/** all of them, without waiting: watch `LK.done` */
export const state = { done: '' };
export function all(tag, list = [...Object.keys(VIEWS), 'map']) { state.done = ''; (async () => { for (const v of list) { await looks(tag, [v]); state.done += v + ' '; } state.done += 'END'; })().catch(e => state.done += 'ERR ' + e.message + e.stack); }
/** GPU milliseconds per pass, middle of fifteen after a warm-up (an idle chip runs at a low clock), for some of the views */
export async function cost(q = .75, views = ['autumn', 'river', 'hill', 'village']) { V.q = q; const mid = a => a.sort((x, y) => x - y)[a.length >> 1], out = {}; await start(); for (const v of views) { aim(VIEWS[v]); sim(.2); for (let i = 0; i < 60; i++) { frame(performance.now(), true); if (i % 6 === 0) await R.dev.queue.onSubmittedWorkDone(); } const rows = []; for (let i = 0; i < 15; i++) rows.push(await R.profile(() => frame(performance.now(), true))); const o = {}; for (const k of Object.keys(rows[0])) o[k] = mid(rows.map(r => r[k])); o.total = +Object.values(o).reduce((a, b) => a + b, 0).toFixed(1); out[v] = o; } V.q = 0; out.size = [R.w, R.h, R.ow, R.oh]; return out; }
