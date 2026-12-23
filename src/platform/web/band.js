// The players: plucked strings, chimes and drums are modelled into buffers once and kept; winds and bowed strings are live oscillators.
// Works on any BaseAudioContext, so a whole piece can also be rendered offline and measured.
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const PARTIALS = { flute: [1, .32, .1, .05, .02, .01], oboe: [.55, .8, 1, .72, .42, .5, .32, .18, .12, .09, .06, .04], clarinet: [1, .05, .6, .07, .34, .1, .2, .08, .1, .05, .06, .03], horn: [1, .78, .5, .3, .17, .1, .05, .03, .015] };
/** pan, reverb send, level, attack, release, vibrato cents, breath noise, brightness (× pitch) */
const SEAT = {
  flute: [-.12, .42, .125, .045, .09, 8, .055, 7], oboe: [.1, .36, .07, .03, .07, 6, 0, 9], clarinet: [.22, .36, .1, .035, .08, 2, .01, 8], horn: [.42, .6, .115, .06, .14, 2, 0, 5], strings: [-.28, .5, .05, .07, .16, 11, 0, 5], cello: [.32, .42, .085, .06, .16, 9, 0, 6], choir: [0, .85, .07, .16, .3, 14, 0, 7],
  celesta: [-.32, .5, .2], musicbox: [.06, .5, .2], bell: [-.4, .55, .12], harp: [-.5, .5, .26], pizz: [.16, .36, .34], timp: [.25, .5, .5], tri: [.5, .5, .05], brush: [.3, .2, .11], tamb: [.45, .35, .09], wood: [-.15, .3, .16],
};
const CHIME = { celesta: [[1, 1, 1.7], [2, .16, .9], [4.02, .22, .4], [.5, .1, 1.2]], musicbox: [[1, 1, 1.5], [2.01, .1, 1], [5.9, .3, .22], [9.2, .12, .09]], bell: [[1, 1, 2.2], [2.76, .5, 1.2], [5.4, .25, .6], [8.9, .1, .25]], timp: [[1, 1, 1.4], [1.5, .55, .9], [1.99, .35, .7], [2.44, .2, .5], [.5, .25, .3]], tri: [[1, .5, 1.5], [1.41, .7, 1.7], [2.37, 1, 1.4], [3.3, .6, .9]], wood: [[1, 1, .07], [1.62, .6, .05], [2.9, .2, .03]] };
const rand = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; };
/** decaying sines, by complex rotation so it costs almost nothing */
function chime(sr, f, parts) { const L = Math.max(...parts.map(p => p[2])), y = new Float32Array(L * sr | 0); for (const [r, a, d] of parts) { const w = 2 * Math.PI * f * r / sr; if (w > 2.9) continue; const k = Math.exp(-6.9 / (d * sr)), c = Math.cos(w) * k, s = Math.sin(w) * k; let x = 0, q = a; for (let i = 0; i < y.length; i++) { y[i] += x; const n = x * c + q * s; q = q * c - x * s; x = n; } } return y; }
/** Karplus-Strong: a burst of noise going round a string */
function pluck(sr, f, secs, ring, soft) {
  const s = f > 700 ? .2 : .5, D = sr / f - s, n = Math.floor(D), fr = D - n, y = new Float32Array(secs * sr | 0), x = new Float32Array(n + 2), r = rand(f * 100 | 0), loss = Math.pow(10, -3 / (f * ring)); let lp = 0; for (let i = 0; i < x.length; i++) { lp += (r() - lp) * soft; x[i] = lp; } const pick = Math.max(1, n * .23 | 0); let was = 0;
  for (let i = 0; i < y.length; i++) { const e = i < x.length ? x[i] - (i >= pick ? x[i - pick] : 0) : 0, d = i > n ? y[i - n] * (1 - fr) + y[i - n - 1] * fr : 0; y[i] = e + loss * (d * (1 - s) + was * s); was = d; } return y;
}
function noise(sr, d, lo, hi) { const y = new Float32Array(d * 3 * sr | 0), r = rand(7), a = 1 - Math.exp(-6.28 * hi / sr), b = 1 - Math.exp(-6.28 * lo / sr); let p = 0, q = 0; for (let i = 0; i < y.length; i++) { p += (r() - p) * a; q += (p - q) * b; y[i] = (p - q) * Math.exp(-i / (d * sr)); } return y; }
const kept = new Map(), waves = new WeakMap();
export class Band {
  constructor(c, out, wet, air) { this.c = c; this.out = out; this.wet = wet; this.air = air; this.seats = {}; }
  seat(v) { return this.seats[v] ||= (() => { const c = this.c, [pan, wet] = SEAT[v], g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); p.pan.value = pan; w.gain.value = wet; let e = g; if (v === 'strings' || v === 'cello' || v === 'choir') for (const [f, q, d] of v === 'choir' ? [[700, 1.6, 8], [1150, 2.2, 6], [2900, 2, 3]] : v === 'cello' ? [[220, 1.1, 3], [600, 1.2, 2], [2600, .9, -5]] : [[480, 1, 3], [1150, 1.3, 2], [3200, .9, -4]]) { const b = c.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = d; e.connect(b); e = b; } e.connect(p); p.connect(this.out); p.connect(w).connect(this.wet); return g; })(); }
  sample(v, m) {
    const sr = this.c.sampleRate, k = v + m + '/' + sr; let b = kept.get(k); if (b) return b; const f = hz(m);
    const y = v === 'harp' ? pluck(sr, f, 2.2, Math.min(3.4, 520 / f + 1.1), .42) : v === 'pizz' ? pluck(sr, f, .8, Math.min(.75, 60 / f + .32), .24) : v === 'brush' ? noise(sr, .035, 1800, 7000) : v === 'tamb' ? noise(sr, .07, 5200, 14000) : chime(sr, v === 'tri' ? 2350 : v === 'wood' ? 880 * Math.pow(2, m / 12) : f, CHIME[v]);
    if (v === 'timp') { const n = noise(sr, .02, 80, 900); for (let i = 0; i < n.length && i < y.length; i++) y[i] += n[i] * .5; } let top = 1e-6; for (const s of y) top = Math.max(top, Math.abs(s)); const out = sr * .002, fade = sr * .06; for (let i = 0; i < y.length; i++) y[i] *= .9 / top * Math.min(1, i / out + .25) * Math.min(1, (y.length - i) / fade);
    b = this.c.createBuffer(1, y.length, sr); b.copyToChannel(y, 0); kept.set(k, b); return b;
  }
  wave(v) { let w = waves.get(this.c); if (!w) waves.set(this.c, w = {}); return w[v] ||= (() => { const p = PARTIALS[v], im = new Float32Array(p.length + 1); p.forEach((a, i) => im[i + 1] = a); return this.c.createPeriodicWave(new Float32Array(im.length), im); })(); }
  /** one note: voice, midi, start, length, gain 0..1 */
  note(v, m, t, d, g) {
    const c = this.c, S = SEAT[v], bus = this.seat(v), a = c.createGain(); a.connect(bus);
    if (S.length === 3) { const s = c.createBufferSource(); s.buffer = this.sample(v, m); a.gain.value = g * S[2]; s.connect(a); s.start(t); if (v === 'pizz' || v === 'harp') { const e = t + Math.max(d, v === 'harp' ? 1.3 : .3); a.gain.setValueAtTime(g * S[2], e); a.gain.linearRampToValueAtTime(0, e + .25); s.stop(e + .3); } return; }
    const [, , lvl, att, rel, vib, breath, bright] = S, f = hz(m), p = g * lvl * Math.min(1.25, Math.pow(520 / f, .25)), at = Math.min(att, d * .4), end = t + d, r = Math.min(rel, .05 + d * .3), G = a.gain; G.setValueAtTime(0, t); G.linearRampToValueAtTime(p * .92, t + at); if (d > .7) { G.linearRampToValueAtTime(p * 1.06, t + d * .45); G.linearRampToValueAtTime(p * .74, end - r * .3); } else G.setValueAtTime(p * .9, Math.max(t + at, end - r * .3)); G.linearRampToValueAtTime(0, end + r);
    const F = c.createBiquadFilter(), stop = end + r + .02, cut = Math.min(9500, f * bright + 500); F.type = 'lowpass'; F.Q.value = .3; F.frequency.setValueAtTime(cut * .45, t); F.frequency.linearRampToValueAtTime(cut, t + at * 1.6); F.frequency.linearRampToValueAtTime(cut * .7, end); F.connect(a);
    let lfo = null; if (vib && d > .28) { const o = c.createOscillator(); lfo = c.createGain(); o.frequency.value = 4.9 + Math.random() * .8; lfo.gain.setValueAtTime(0, t); lfo.gain.setValueAtTime(0, t + .1); lfo.gain.linearRampToValueAtTime(vib, t + Math.min(.55, d * .7)); o.connect(lfo); o.start(t); o.stop(stop); }
    const bowed = v === 'strings' || v === 'cello' || v === 'choir'; for (const det of bowed ? [-7, 1, 8] : [0]) { const o = c.createOscillator(); if (bowed) o.type = 'sawtooth'; else o.setPeriodicWave(this.wave(v)); o.frequency.value = f; o.detune.value = det + (Math.random() - .5) * 3; lfo?.connect(o.detune); o.connect(F); const lag = bowed ? Math.random() * .012 : 0; o.start(t + lag); o.stop(stop); }
    if (breath) { const s = c.createBufferSource(), b = c.createBiquadFilter(), n = c.createGain(); s.buffer = this.air; s.loop = true; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 1.2; n.gain.value = breath * 4; s.connect(b).connect(n).connect(a); s.start(t, Math.random()); s.stop(stop); }
  }
}
/** a warm little hall */
export function hall(c) { const n = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), r = rand(91 + ch * 37); let lp = 0; const pre = c.sampleRate * .018 | 0; for (let i = pre; i < n; i++) { const t = (i - pre) / (n - pre); lp += (r() - lp) * (.6 - .48 * t); d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, (i - pre) / 500); } for (const [ms, a] of [[19, .5], [27, -.4], [36, .32], [49, -.24], [63, .18]]) d[(ms + ch * 3.1) * c.sampleRate / 1000 | 0] += a; } return ir; }
export function air(c) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
