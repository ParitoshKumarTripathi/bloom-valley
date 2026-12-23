// Turns a score into a timed list of notes for a small orchestra. Pure data in, pure data out: any host can play the list.
// Each time a tune comes round the lead passes to another player, the accompaniment changes hands and the band fills out.
import { SCORE, parse } from './score.js';
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6] };
/** where each instrument sounds best (midi), and who joins it when a tune returns */
const CENTRE = { flute: 80, oboe: 75, clarinet: 70, strings: 74, horn: 64, cello: 59, celesta: 82, musicbox: 84, bell: 85, choir: 72 };
const MATE = { strings: 'flute', flute: 'clarinet', oboe: 'flute', clarinet: 'oboe', horn: 'strings', cello: 'oboe', celesta: 'harp', musicbox: 'celesta', choir: 'flute', bell: 'celesta' };
/** accompaniment figures: [beat, b(ass) | f(ifth in the bass) | c(hord), length] */
const FIG = {
  waltz: [[0, 'b', .9], [1, 'c', .6], [2, 'c', .6]], waltz3: [[0, 'b', .5], [.5, 'c', .35], [1, 'c', .35]], polka: [[0, 'b', .5], [.5, 'c', .32], [1, 'f', .5], [1.5, 'c', .32]], train: [[0, 'b', .45], [.5, 'c', .25], [1, 'f', .45], [1.5, 'c', .25]],
  march: [[0, 'b', .9], [1, 'c', .5], [2, 'f', .9], [3, 'c', .5]], galop: [[0, 'b', .45], [.5, 'c', .2], [.75, 'c', .2], [1, 'f', .45], [1.5, 'c', .2], [1.75, 'c', .2]], tick: [[0, 'b', .9], [2, 'f', .9]],
};
const ROLL = { arp: [0, 1, 2, 3, 4, 3], six: [0, 1, 2, 3, 2, 1], six4: [0, 1, 2, 3, 4, 3, 2, 1] };
/** second time through a fully written-out piece: who takes over each part [voice, transpose, level] */
const AGAIN = { winter: { celesta: [['celesta', 0, 1], ['harp', -12, .7]], pizz: [['pizz', 0, .9], ['clarinet', 0, .3]] }, spring: { horn: [['clarinet', 0, .9], ['flute', 12, .5]], strings: [['oboe', 0, .8], ['cello', -24, .6]] }, summer: { flute: [['oboe', 0, .9]], flute2: [['clarinet', 0, .9]] }, autumn: { strings: [['flute', 0, .9], ['strings', -12, .6]], pizz: [['pizz', 0, 1], ['cello', 0, .3]] } };
/** solo levels */
const LEAD = { celesta: 1.7, musicbox: 1.8, bell: 1.5, choir: 1.35 };
const PARTS = ['celesta', 'pizz', 'horn', 'strings', 'harp', 'flute', 'flute2', 'bell'];
const chord = s => { if (s === 'N') return null; const m = /^([A-G])([#b]?)(.*)$/.exec(s), r = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] ? 11 : 0)) % 12, q = QUAL[m[3]].map(i => (r + i) % 12); return { r, q: q.length > 3 ? q.slice(1) : q, name: s }; };
/** close three-note voicing that moves as little as possible from the last one */
function voicing(c, prev) { let best = null, cost = 1e9; for (let b = 52; b < 65; b++) { if (!c.q.includes(b % 12)) continue; const v = [b]; while (v.length < 3) { let m = v.at(-1) + 1; while (!c.q.includes(m % 12)) m++; v.push(m); } const k = Math.abs(v[1] - 61) * .35 + (prev ? v.reduce((a, m, i) => a + Math.abs(m - prev[i]), 0) : 0); if (k < cost) { cost = k; best = v; } } return best; }
const low = r => (r + 36 < 40 ? r + 48 : r + 36), fifth = r => { const m = low(r) - 5; return m >= 38 ? m : m + 12; };

/** → { key, name, by, secs, notes: [{ t, d, v, m, g }] sorted by time, cuts: [seconds where the music can politely stop] } */
export function perform(key, take = 0) {
  const P = SCORE[key], notes = [], cuts = []; let seed = key.length * 977 + take * 7919 + 11, T = 0; const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const put = (t, d, v, m, g) => notes.push({ t: Math.max(0, t + (R() - .5) * .014), d, v, m, g: g * (.93 + R() * .14) });
  if (!P.form) {
    const L = PARTS.filter(v => typeof P[v] === 'string').map(v => ({ v, ...parse(P[v]) })), spb = 60 / P.bpm, len = Math.max(...L.map(p => p.beats)), bar = P.beats * 4;
    for (let pass = 0; pass < 2; pass++) { const sw = (pass + take) % 2 ? AGAIN[key] || {} : {}; for (const p of L) for (const n of p.notes) { const slow = pass && n.at > len - P.beats * 2 ? (n.at - len + P.beats * 2) * .16 : 0; for (const [v, up, g] of sw[p.v] || [[p.v === 'flute2' ? 'flute' : p.v, 0, p.v === 'flute2' ? .7 : 1]]) for (const m of n.notes) put(T + (n.at + slow) * spb, n.len * spb, v, m + up, g * (p.v === 'pizz' || p.v === 'harp' ? .62 : 1) / Math.sqrt(n.notes.length)); } for (let b = bar; b <= len; b += bar) cuts.push(T + b * spb); T += len * spb; }
    return done();
  }
  const form = P.form.split(' '), seen = {}; let prev = null;
  form.forEach((id, i) => {
    const S = P[id], B = S.beats || P.beats, spb = 60 / (S.bpm || P.bpm), style = S.style || P.style, bars = S.c.split('|').map(b => b.trim().split(/\s+/).map(chord)), len = bars.length * B, last = i === form.length - 1, pass = seen[id] = (seen[id] ?? -1) + 1, lush = pass + (last ? 1 : 0), dance = !!FIG[style];
    const slow = last ? 2 * B : 0, at = b => T + (b + (b > len - slow ? (b - len + slow) ** 2 / slow * .22 : 0)) * spb, swell = b => .84 + .22 * Math.sin(Math.PI * ((b / (4 * B)) % 1)), lead = S.lead || P.lead[(i + take) % P.lead.length], tune = parse(S.m).notes;
    // the tune, in the octave that suits whoever has it
    const avg = tune.reduce((a, n) => a + n.notes[0], 0) / Math.max(1, tune.length), fit = v => Math.round((CENTRE[v] - avg) / 12) * 12, crisp = ['polka', 'galop', 'train', 'march', 'tick', 'waltz3'].includes(style);
    const sing = (list, v, up, g) => { for (const n of list) { const d = (at(n.at + n.len) - at(n.at)) * (crisp && n.len <= .5 ? .74 : .97), a = Math.abs(n.at % B) < .01 ? 1.08 : 1; for (const m of n.notes) put(at(n.at), d, v, m + up, g * a * swell(n.at) / Math.sqrt(n.notes.length)); } };
    sing(tune, lead, fit(lead), LEAD[lead] || 1.25); if (S.t) sing(parse(S.t).notes, P.double || lead, fit(lead), .85); else if (lush && tune.length) { const v = MATE[lead]; sing(tune, v, v === 'harp' ? fit(lead) - 12 : fit(v), .42); }
    // the harmony underneath
    const comp = lead === 'strings' ? ['pizz', 'harp', 'pizz'][(pass + take) % 3] : ['pizz', 'strings', 'harp'][(pass + take) % 3], fig = FIG[style === 'march' && B === 2 ? 'polka' : style];
    bars.forEach((C, k) => {
      const W = C.length === 2 && B === 3 && style === 'waltz' ? [0, 2] : C.map((_, j) => j * B / C.length), who = p => { let j = 0; while (j < C.length - 1 && p >= W[j + 1] - .01) j++; return j; }, V = C.map(c => c && (prev = voicing(c, prev))), b0 = k * B, sw = swell(b0) * (dance ? 1 : .95);
      if (dance) for (const [p, kind, l] of fig) { const j = who(p), c = C[j]; if (!c) continue; const fresh = Math.abs(p - W[j]) < .01, d = l * spb; if (kind === 'c') { if (fresh && p) put(at(b0 + p), d, 'pizz', low(c.r), .7 * sw); for (const m of V[j]) put(at(b0 + p), d, comp, m, .3 * sw); } else { const m = kind === 'f' && !fresh || style === 'waltz' && k % 2 && bars[k - 1][0]?.name === c.name ? fifth(c.r) : low(c.r); put(at(b0 + p), d, 'pizz', m, .8 * sw); if (lush) put(at(b0 + p), d, 'cello', m, .3 * sw); } }
      else C.forEach((c, j) => { if (!c) return; const a = b0 + W[j], w = (W[j + 1] ?? B) - W[j], d = (at(a + w) - at(a)) * .98; put(at(a), d, 'cello', low(c.r), .44 * sw); const roll = ROLL[style]; if (roll) { const N = [low(c.r), ...V[j], ...V[j].map(m => m + 12)]; for (let s = 0; s < w / .5 - .01; s++) put(at(a + s * .5), spb, 'harp', N[roll[s % roll.length]], (s ? .36 : .46) * sw); } else if (lush) [low(c.r) + 12, ...V[j]].forEach((m, q) => put(at(a) + q * .045, 1, 'harp', m, .34 * sw)); if (style === 'pad' || style === 'six4' || lush) for (const m of V[j]) put(at(a), d, lead === 'strings' && style !== 'pad' ? 'choir' : 'strings', m, (style === 'pad' ? .24 : .17) * sw); });
      // colour: held horns, celesta frost, light percussion
      if (dance && lush) C.forEach((c, j) => { if (c) for (const m of V[j].slice(0, 2)) put(at(b0 + W[j]), (at(b0 + (W[j + 1] ?? B)) - at(b0 + W[j])) * .96, lead === 'horn' ? 'strings' : 'horn', m, .13 * sw); });
      if (lush > 1 && C[0] && lead !== 'celesta' && lead !== 'musicbox') [2, 1, 0].forEach((q, s) => put(at(b0 + (s + .5) * Math.min(1, B / 3)), .4, 'celesta', V[0][q] + 24, .22 * sw));
      if (style === 'train') for (let s = 0; s < 8; s++) put(at(b0 + s * .25), .05, 'brush', 0, s % 2 ? .22 : s % 4 ? .34 : .5); if (style === 'galop') for (const s of [0, .5, .75, 1, 1.5, 1.75]) put(at(b0 + s), .05, 'brush', 0, s % 1 ? .24 : .4); if (style === 'tick') for (let s = 0; s < B * 2; s++) put(at(b0 + s * .5), .05, 'wood', s % 2 ? 0 : 5, s % 4 ? .3 : .5);
      if (dance && lush && style !== 'tick') { if (style !== 'waltz' || k % 2 === 0) put(at(b0), 1, 'tri', 0, .4); if (style === 'polka') put(at(b0 + 1.5), .1, 'tamb', 0, .35); } if (style === 'waltz' && lush > 1) for (const s of [1, 2]) put(at(b0 + s), .05, 'brush', 0, .2);
    });
    // a harp run into the next section; a rolled chord to finish
    const e = bars.at(-1).at(-1), v = voicing(e, prev); if (!last && i % 2 && style !== 'tick') v.concat(v.map(m => m + 12)).forEach((m, q) => put(at(len - 1) + q * spb / 6, .8, 'harp', m, .3 + q * .03)); if (last) { [low(e.r), ...v, ...v.map(m => m + 12)].forEach((m, q) => put(at(len - B) + q * .06, 2, 'harp', m, .42)); if (dance) { put(at(len - B), 1.5, 'timp', low(e.r), .7); put(at(len - B), 1, 'tri', 0, .4); } }
    for (let k = 4; k <= bars.length; k += 4) cuts.push(at(k * B)); T = at(len);
  });
  return done();
  function done() { notes.sort((a, b) => a.t - b.t); return { key, name: P.name, by: P.by, secs: T + .8, notes, cuts }; }
}
