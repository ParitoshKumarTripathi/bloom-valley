// Browser host: window, canvas, input, storage and the frame loop. Everything it calls into is platform-free.
import { Renderer } from '../../render/renderer.js';
import { atmosphere } from '../../render/atmosphere.js';
import { buildWorld, paintGround, buildWater, buildOuter } from '../../world/build.js';
import { STYLES } from '../../world/layout.js';
import { Game } from '../../game/game.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';

const DEV = location.hostname === 'localhost', KEY = 'bloom-valley-save' + (location.search.includes('sandbox') ? '-sandbox' : ''), canvas = document.getElementById('view');
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window: play on without saving */ } }, clear() { try { localStorage.removeItem(KEY); } catch { /* same */ } } };
const input = new Input(canvas), audio = new Audio(), ui = new UI(document.getElementById('ui'), input, audio), breathe = () => new Promise(r => setTimeout(r, 24));
audio.onTune = k => ui.tune(k.name, k.by);

/** which playlist suits this moment */
const GAME_TUNES = { rings: 'hurry', apples: 'hurry', race: 'hurry', snow: 'snow', picnic: 'picnic', fish: 'boat', clock: 'clock' };
const scene = (G, W, season, night) => { const a = G.act, r = G.pl.ride; if (G.mode === 'title') return 'title'; if (a) return a.kind === 'boat' ? (a.mode === 'race' ? 'hurry' : 'boat') : GAME_TUNES[a.kind] || season; return G.fireFor > 0 ? 'fair' : r === 'train' ? 'train' : r === 'balloon' ? 'balloon' : night > .6 ? 'night' : Math.hypot(G.pl.x - W.sites.garden.x, G.pl.z - W.sites.garden.z) < 11 ? 'garden' : season; };

async function boot() {
  let R; try { R = await Renderer.create(canvas, async n => { const r = await fetch(`src/render/shaders/${n}.wgsl`); if (!r.ok) throw new Error('shader ' + n); return r.text(); }); } catch (e) { console.error(e); ui.fail('The valley needs WebGPU', 'Open this page in an up-to-date Chrome or Edge with hardware acceleration switched on, then try again.'); return; }
  await breathe(); ui.status('Planting four seasons'); await breathe(); const W = buildWorld(); ui.status('Waking the villagers'); await breathe(); const kept = store.get(), saved = kept && (kept.v === 2 || kept.started) ? kept : null, G = new Game(W, saved); ui.status('Painting the fields'); await breathe();
  await R.ready; R.load({ lib: W.lib, inst: W.inst, pack: W.lib.pack(), ground: paintGround(W), water: buildWater(W.T), outer: buildOuter(), heights: W.T.h, styles: STYLES, clouds: W.clouds, dynStart: G.dynStart }); ui.ready(G, !!saved, () => { store.clear(); location.reload(); });

  // --- the picture is up to ~2.1 MP; how much of it is drawn afresh each frame (45–85 % each way) follows the frame rate ---
  let q = .75, ceil = .85, slow = 0, fast = 0; const size = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, Math.sqrt(2.1e6 / (w * h))); R.resize(Math.round(w * d), Math.round(h * d), V.q || q); };
  const adapt = dt => { if (document.hidden || dt > .25 || V.fixed) return; if (dt > .0215) { slow += dt; fast = 0; } else { slow = Math.max(0, slow - dt * .7); fast += dt; } if (slow > .9 && q > .46) { ceil = q; q = Math.max(.45, q * .88); slow = 0; } else if (fast > 6 && q < Math.min(.85, ceil * .96)) { q = Math.min(.85, q * 1.07); fast = 0; } };
  const V = { fixed: false, shot: null }; let last = performance.now();
  const frame = (now, once) => {
    const dt = Math.min(.1, Math.max(.001, (now - last) / 1000)); adapt((now - last) / 1000); last = now; const inp = input.read();
    if (inp.start && G.mode === 'title') audio.start(); if (inp.mute) { audio.start(); ui.toast(audio.toggle() ? 'Sound on' : 'Sound off'); } if (G.mode === 'play') { if (inp.alt && !G.prompt?.alt) inp.friends = true; for (const k of ['journal', 'friends', 'bag', 'help']) if (inp[k]) ui.open(k); }
    if (ui.isOpen) { if (inp.sel) ui.move(inp.sel); if (inp.act && document.activeElement?.tagName === 'BUTTON') document.activeElement.click(); if (inp.back) ui.close(); inp.act = inp.back = inp.jump = false; inp.sel = 0; } if ((inp.act || inp.jump) && ui.typing()) { ui.finishTyping(); inp.act = inp.jump = false; } G.aspect = innerWidth / innerHeight;
    for (let left = dt; left > 0; left -= .034) { G.update(Math.min(left, .034), inp); for (const k of ['act', 'alt', 'jump', 'map', 'tod', 'start', 'back', 'tap', 'sel', 'pick']) inp[k] = false; inp.lx = inp.ly = inp.zoom = 0; }
    for (const e of G.events) { if (e.t === 'sfx') audio.event(e); else if (e.t === 'save') store.set(G.serialize()); else ui.event(e); } G.events.length = 0; ui.update(dt);
    const c = G.cam, s = G.season, p = G.pl, A = atmosphere(G.tod), train = p.ride === 'train', season = ['spring', 'summer', 'autumn', 'winter'][s.indexOf(Math.max(...s))]; audio.scene(scene(G, W, season, A.night)); let wd = 99; if (!p.ride) for (let i = 0; i < W.T.river.length; i += 4) wd = Math.min(wd, Math.hypot(W.T.river[i].x - p.x, W.T.river[i].z - p.z)); audio.ambient({ water: Math.max(0, 1 - wd / 26), wind: Math.min(1, Math.max(0, c.eye[1] - 12) / 50), roll: train ? G.train.v / 6 : 0, burn: G.marigold.state === 'fly' ? G.marigold.burn : 0, night: A.night, season }, dt);
    size(); R.render({ eye: c.eye, right: c.right, up: c.up, fwd: c.fwd, fovy: c.fovy, time: G.t, atm: A, player: p.ride || G.act?.solo ? null : [p.x, p.y, p.z], hole: c.hole, lens: c.lens, near: c.near, focus: G.focus, dof: G.dof, puffs: G.parts.out, puffCount: G.parts.count, lights: G.lights, shadowNear: c.shadowNear, shadowFar: c.shadowFar, dynStart: G.dynStart });
    if (V.shot) { const n = V.shot, c = V.pic ||= document.createElement('canvas'); V.shot = null; c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); V.sent = new Promise(ok => c.toBlob(b => fetch('/__shot?name=' + n, { method: 'POST', body: b }).then(ok, ok), 'image/jpeg', .9)); } if (!once) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame); setInterval(() => { if (G.story.i && G.mode === 'play') store.set(G.serialize()); }, 20000); addEventListener('pagehide', () => { if (G.story.i) store.set(G.serialize()); });
  if (DEV) Object.assign(window, { W, G, R, V, ui, audio, input, frame, prof: async () => { await R.dev.queue.onSubmittedWorkDone(); return R.profile(() => frame(performance.now(), true)); }, shot: async name => { for (let i = 0; i < 24; i++) frame(performance.now(), true); await breathe(); V.shot = name; frame(performance.now(), true); await V.sent; }, sim: (s, o = {}) => { for (let i = 0; i < s * 30; i++) G.update(1 / 30, { mx: 0, my: 0, lx: 0, ly: 0, zoom: 0, ...o }); } });
}
boot();
