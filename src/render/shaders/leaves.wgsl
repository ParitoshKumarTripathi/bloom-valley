// Draws the plant cards once, at start-up: twigs, blossom, needles, grasses. The stem enters at the middle of the lower edge and grows up.
// First picture: relative colour, coverage. Second: normal in the card's own frame, shade from leaves above, 1 = takes the plant's colour (0 = its own: bark, stalks).
struct Job { layer: u32, size: u32, metres: f32, row0: u32 };
@group(0) @binding(0) var<uniform> J: Job;
@group(0) @binding(3) var outC: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var outN: texture_storage_2d<rgba8unorm, write>;
struct Hit { z: f32, c: vec3f, n: vec2f, tint: f32 };

fn pcg(v0: vec3u) -> vec3u { var v = v0 * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u); v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
fn rnd(a: u32, b: u32) -> vec3f { return vec3f(pcg(vec3u(a, b, J.layer * 131u + 7u)) >> vec3u(8u)) / 16777216.; }
fn vn(p: vec2f, s: u32) -> f32 { let i = vec2i(floor(p)); let f = fract(p); let u = f * f * (3. - 2. * f); var g = vec4f(0.); for (var k = 0; k < 4; k++) { let o = i + vec2i(k & 1, k >> 1u) + 512; g[k] = rnd(u32(o.x) * 1031u + u32(o.y), s).x; } return mix(mix(g.x, g.y, u.x), mix(g.z, g.w, u.x), u.y); }
fn turn(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(p.x * c - p.y * s, p.x * s + p.y * c); }   // y axis swung clockwise by a
fn dirOf(a: f32) -> vec2f { return vec2f(sin(a), cos(a)); }
fn seg(p: vec2f, a: vec2f, b: vec2f) -> f32 { let d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }

/** one leaf of length 1, foot at the origin, tip up: x = margin inside the edge, y = vein */
fn ovate(q: vec2f, w: f32, teeth: f32) -> vec2f { if (q.y < 0. || q.y > 1.) { return vec2f(-1., 0.); } let e = w * pow(sin(3.14159 * pow(q.y, .78)), .86) * (1. + .05 * teeth * abs(fract(q.y * 16.) - .5)); let s = abs(fract((q.y - abs(q.x) * .85) * 7.5) - .5); return vec2f(e - abs(q.x), max(smoothstep(.022, .006, abs(q.x)), smoothstep(.09, .02, s) * .55)); }
fn maple(q0: vec2f) -> vec2f {
  let q = q0 - vec2f(0., .20); var m = .17 - length(q); var v = 0.; const A = array<f32, 5>(0., .86, -.86, 1.80, -1.80); const L = array<f32, 5>(.80, .66, .66, .42, .42);
  for (var k = 0; k < 5; k++) { let l = turn(q, A[k]) / L[k]; let t = l.y; if (t < -.1 || t > 1.) { continue; } let tooth = abs(fract(t * 3.2 + .2) - .5) * 2.; let e = .36 * pow(clamp(t + .12, 0., 1.), .42) * pow(1. - t, .85) * (.74 + .46 * tooth); m = max(m, (e - abs(l.x)) * L[k]); v = max(v, smoothstep(.030, .008, abs(l.x)) * (1. - t * .5)); let s = abs(fract((t - abs(l.x) * .9) * 5.) - .5); v = max(v, smoothstep(.07, .02, s) * .4); }
  v = max(v, smoothstep(.02, .008, abs(q0.x)) * step(q0.y, .22)); return vec2f(m, v);
}
/** foot and direction of leaf i on a branching twig */
fn seat(i: u32, n: u32, len: f32) -> vec4f {
  let r = rnd(i, 1u); let k = i % 9u; let j = f32(i / 9u); let side = select(-1., 1., (i / 9u) % 2u == 0u); if (k >= 7u) { let t = .12 + .80 * fract(j * 9. / f32(n) + r.x * .1 + f32(k - 7u) * .5); let s = select(-1., 1., (i / 2u) % 2u == 0u); return vec4f(.05 * sin(t * 3.4), t * .84, s * (.5 + .7 * r.y) * (1. - t * .6), 1.); }
  let y = .10 + .098 * f32(k); let sd = select(-1., 1., k % 2u == 0u); let a = sd * (1.06 - .05 * f32(k)); let l = len * (.62 + .62 * rnd(k, 40u).x) * (1. - f32(k) * .05); let t = clamp((j + .6 + r.x * .5) / ceil(f32(n) / 9.), 0., 1.); let p = vec2f(.05 * sin(y * 3.4), y) + dirOf(a - sd * t * .25) * l * t; return vec4f(p, a + side * (.55 + .6 * r.y) * (1. - t * .8), 1.);
}
fn put(h: ptr<function, Hit>, z: f32, c: vec3f, n: vec2f, tint: f32) { if (z > (*h).z) { *h = Hit(z, c, n, tint); } }
fn twig(p: vec2f, len: f32, h: ptr<function, Hit>) { // the wood itself
  var d = 9.; var w = 0.; var o = vec2f(0.); for (var i = 0; i < 6; i++) { let a = f32(i) / 6. * .84; let b = f32(i + 1) / 6. * .84; let e = seg(p, vec2f(.05 * sin(a * 3.4), a), vec2f(.05 * sin(b * 3.4), b)) - .0085 * (1. - a * .9); if (e < d) { d = e; } }
  for (var k = 0u; k < 7u; k++) { let y = .10 + .098 * f32(k); let sd = select(-1., 1., k % 2u == 0u); let a = sd * (1.06 - .05 * f32(k)); let l = len * (.62 + .62 * rnd(k, 40u).x) * (1. - f32(k) * .05); let s = vec2f(.05 * sin(y * 3.4), y); d = min(d, seg(p, s, s + dirOf(a - sd * .12) * l) - .0040); }
  if (d < 0.) { put(h, .5, vec3f(.20, .145, .10) * (.8 + .5 * vn(p * 60., 9u)), vec2f(0.), 0.); }
}
fn leafy(p: vec2f, n: u32, kind: u32, size: f32, len: f32, h: ptr<function, Hit>) {
  twig(p, len, h);
  for (var i = 0u; i < n; i++) {
    let s = seat(i, n, len); let r = rnd(i, 2u); let r2 = rnd(i, 3u); let L = size * (.72 + .5 * r.x); let q0 = p - s.xy; if (dot(q0, q0) > L * L * 1.7) { continue; } let pet = .16; var q = turn(q0, s.z + (r2.x - .5) * .7) / L; if (q.y < pet && q.y > -.02 && abs(q.x) < .010) { put(h, .3 + .5 * r.z, vec3f(.30, .24, .12), vec2f(0.), 0.); } q.y -= pet;
    let tilt = .42 + .58 * r2.y; q.x /= tilt; q.x += (r2.z - .5) * .35 * q.y * q.y; let m = select(select(ovate(q, .30, 1.), maple(q), kind == 0u), ovate(q, .24, .4), kind == 2u); if (m.x <= 0.) { continue; }
    let sp = smoothstep(.80, .86, vn(q * 9. + f32(i) * 7., 5u)); var c = mix(vec3f(.62, .74, .66), vec3f(1.30, 1.18, .88), r.y) * (.90 + .2 * vn(q * 6. + f32(i), 6u)); c *= 1. + m.y * .28; c = mix(c, vec3f(1.5, 1.05, .5), sp * .55); c *= mix(.80, 1., smoothstep(0., .05, m.x)); let fold = sign(q.x) * (.28 + .3 * (1. - tilt)); let nn = turn(vec2f(fold + (r2.x - .5) * 1.1, (r2.z - .5) * .9), -s.z); put(h, .3 + .68 * r.z, c, nn, 1.);
  }
}
fn bloom(p: vec2f, n: u32, size: f32, ball: bool, h: ptr<function, Hit>) {
  if (!ball) { twig(p, .34, h); } for (var i = 0u; i < n; i++) { let r = rnd(i, 2u); let r2 = rnd(i, 3u); var o = seat(i, n, .34).xy + (r.xy - .5) * .16; if (ball) { let a = f32(i) * 2.39996; o = vec2f(cos(a), sin(a)) * .46 * sqrt((f32(i) + .5) / f32(n)) + vec2f(0., .5) + (r.xy - .5) * .05; } let L = size * (.75 + .5 * r.z); var q = p - o; if (dot(q, q) > L * L * 1.3) { continue; } q = turn(q, r2.x * 6.28) / L; q.x /= .55 + .45 * r2.y; let a = atan2(q.x, q.y); let d = length(q); let pet = cos(a * 5.) * .5 + .5; let edge = (.60 + .40 * sqrt(pet)) * (1. - .10 * smoothstep(.86, 1., pet)); let m = edge - d; if (m <= 0.) { continue; }
    if (d < .13) { put(h, .32 + .66 * r.x, vec3f(.62, .40, .10), vec2f(0.), 0.); continue; } var c = mix(vec3f(1.0, .52, .64), vec3f(1.12, 1.10, 1.10), smoothstep(.10, .62, d)) * (.90 + .14 * pet) * (.86 + .24 * r2.z); c *= mix(.86, 1., smoothstep(0., .08, m)); put(h, .3 + .66 * r.x + d * .02, c, turn(q, -r2.x * 6.28) * .55 + (r.yz - .5) * .8, 1.); }
}
/** a twig set with short needles that lean forward */
fn sprig(p: vec2f, s: vec2f, a: f32, l: f32, nl: f32, z: f32, id: u32, h: ptr<function, Hit>) {
  let q = turn(p - s, a); let t = q.y / l; if (t < 0. || t > 1.06) { return; } let n = nl * (1. - .35 * t) * smoothstep(1.07, .88, t); let u = abs(q.x); if (u > n) { return; }
  let f = (q.y - u * 1.1) * 205.; let r = rnd(u32(floor(f) + 900.), id * 2u + select(0u, 1u, q.x > 0.)); let w = .47 * (1. - pow(u / n, 2.6));
  if (abs(fract(f) - .5) < w && u < n * (.66 + .34 * r.x)) { put(h, z + .08 * r.y, mix(vec3f(.62, .70, .70), vec3f(1.20, 1.18, 1.02), r.y) * (.66 + .5 * u / nl) * (1. + .55 * smoothstep(.60, 1., t)), turn(vec2f(sign(q.x) * .7, .2), -a), 1.); } else if (u < .0016) { put(h, z, vec3f(.13, .085, .05), vec2f(0.), 0.); }
}
fn spruce(p: vec2f, h: ptr<function, Hit>) { // a flat bough: side twigs that fork again, all covered in needles
  if (abs(p.x) < .007 * (1.05 - p.y) && p.y < .95) { put(h, .30, vec3f(.15, .10, .065), vec2f(p.x * 40., 0.), 0.); } sprig(p, vec2f(0., .10), 0., .88, .024, .55, 90u, h);
  for (var k = 0u; k < 26u; k++) { let r = rnd(k, 1u); let y = .04 + .034 * f32(k); let sd = select(-1., 1., k % 2u == 0u); let a = sd * (1.02 - .35 * y + (r.x - .5) * .24); let l = (.45 * pow(1. - y, .72) + .05) * (.72 + .5 * r.y); let s = vec2f(0., y); let z = .32 + .30 * r.z; sprig(p, s, a, l, .022, z, k, h);
    for (var j = 0u; j < 5u; j++) { let r2 = rnd(k * 8u + j, 2u); let t = .22 + .15 * f32(j) + .06 * r2.x; let e = select(-1., 1., (j + k) % 2u == 0u); sprig(p, s + dirOf(a) * l * t, a + e * (.62 + .22 * r2.y), l * (.40 - .045 * f32(j)) * (.8 + .4 * r2.z), .019, z + .10 * (r2.y - .3), 100u + k * 8u + j, h); } }
}
fn clump(p: vec2f, n: u32, size: f32, h: ptr<function, Hit>) { // a far-off mass of leaves
  for (var i = 0u; i < n; i++) { let r = rnd(i, 2u); let r2 = rnd(i, 3u); let a = f32(i) * 2.39996; let R = .43 * sqrt((f32(i) + .5) / f32(n)); let o = vec2f(cos(a), sin(a)) * R + vec2f(0., .5) + (r.xy - .5) * .05; let L = size * (.7 + .6 * r.z); let q0 = p - o; if (dot(q0, q0) > L * L) { continue; } var q = turn(q0, atan2(cos(a), sin(a)) + (r2.x - .5) * 2.6) / L; q.y += .35; q.x /= .45 + .55 * r2.y; let m = ovate(q, .33, 1.); if (m.x <= 0.) { continue; } let c = mix(vec3f(.58, .70, .62), vec3f(1.34, 1.20, .88), r2.z) * (1. + .2 * m.y); put(h, .15 + .75 * r.x + (.46 - R) * .2, c, vec2f(cos(a), sin(a)) * R * 1.2 + vec2f(r2.x - .5, r2.y - .5) * 1.1, 1.); }
}
fn blade(p: vec2f, b: f32, H: f32, bend: f32, w: f32) -> f32 { let t = p.y / H; if (t < 0. || t > 1.) { return -1.; } return w * (1. - t * t * .92) - abs(p.x - b - bend * t * t); }
fn grasses(p: vec2f, n: u32, w: f32, dry: f32, h: ptr<function, Hit>) { for (var i = 0u; i < n; i++) { let r = rnd(i, 2u); let r2 = rnd(i, 3u); let H = .42 + .55 * r.y; let b = (r.x - .5) * .5; let m = blade(p, b, H, (r2.x - .5) * .62 + b * .4, w * (.6 + .8 * r2.y)); if (m <= 0.) { continue; } let t = p.y / H; let d = step(1. - dry, r2.z); put(h, r.z, mix(mix(vec3f(.78, .88, .72), vec3f(1.24, 1.16, .92), r2.z), vec3f(1.7, 1.35, .95), d) * (.55 + .6 * t) * (1. + .15 * smoothstep(.3 * w, 0., m)), vec2f((r2.y - .5) * 1.2, .1), 1.); } }
fn wheat(p: vec2f, h: ptr<function, Hit>) {
  for (var i = 0u; i < 20u; i++) { let r = rnd(i, 2u); let r2 = rnd(i, 3u); let H = .66 + .20 * r.y; let b = (r.x - .5) * .84; let bend = (r2.x - .5) * .22; let m = blade(p, b, H, bend, .0055); if (m > 0.) { put(h, r.z * .7, vec3f(.92, .90, .72) * (.55 + .55 * p.y), vec2f(0.), 1.); }
    let l = blade(p, b, H * .7, bend + select(-.16, .16, r2.y > .5), .011); if (l > 0.) { put(h, r.z * .6, vec3f(.98, .96, .74) * (.45 + .6 * p.y), vec2f(.4, 0.), 1.); }
    let an = atan2(2. * bend, H) + (r2.z - .5) * .5; let q = turn(p - vec2f(b + bend, H - .01), an); let t = q.y / .15; if (t > 0. && t < 1.) { let e = .019 * sqrt(sin(3.14159 * min(t * .92 + .08, 1.))); let g = fract(t * 8. + step(0., q.x) * .5); let k = e * (.72 + .4 * sin(g * 3.14159)) - abs(q.x); if (k > 0.) { put(h, .4 + r.z * .6, mix(vec3f(.70, .60, .42), vec3f(1.28, 1.14, .84), sin(g * 3.14159)) * (.8 + .3 * r2.y), vec2f(sign(q.x) * .5, g - .5), 1.); } } if (t > .1 && t < 2.0) { let u = abs(q.x) - q.y * .17; if (abs(fract((q.y * .4 - abs(q.x) * 1.7) * 40.) - .5) < .10 && abs(q.x) < .055 * smoothstep(2., .6, t) * t) { put(h, .35 + r.z * .5, vec3f(1.3, 1.2, .95), vec2f(0.), 1.); } } }
}
fn lavender(p: vec2f, h: ptr<function, Hit>) {
  grasses(vec2f(p.x, p.y * 2.1), 26u, .012, .1, h); if ((*h).z > -1.) { (*h).tint = 0.; (*h).c *= vec3f(.25, .33, .18); }
  for (var i = 0u; i < 24u; i++) { let r = rnd(i, 5u); let r2 = rnd(i, 6u); let H = .66 + .30 * r.y; let b = (r.x - .5) * .72; let bend = (r2.x - .5) * .24 + b * .2; let m = blade(p, b, H, bend, .0042); if (m > 0.) { put(h, r.z * .6, vec3f(.20, .27, .13), vec2f(0.), 0.); } let t = (p.y / H - .62) / .38; if (t > 0. && t < 1.) { let s = p.y / H; let x = p.x - b - bend * s * s; let g = fract(t * 7.); let on = step(.06, t) * (1. - .55 * step(t, .16)); let e = .024 * (1.08 - .55 * t) * sqrt(max(sin(g * 3.14159), 0.)) * on; let k = e - abs(x); if (k > 0.) { let f = vn(vec2f(p.x * 190., p.y * 190.), i + 30u); put(h, .4 + r.z * .6, mix(vec3f(.62, .58, .72), vec3f(1.35, 1.22, 1.22), f) * (.75 + .35 * g), vec2f(x * 26., g - .4), 1.); } } }
}
fn tulips(p: vec2f, h: ptr<function, Hit>) {
  for (var i = 0u; i < 13u; i++) { let r = rnd(i, 5u); let r2 = rnd(i, 6u); let H = .60 + .22 * r.y; let b = (r.x - .5) * .74; let bend = (r2.x - .5) * .14; let m = blade(p, b, H, bend, .0075); if (m > 0.) { put(h, r.z * .8, vec3f(.17, .29, .09) * (.6 + .6 * p.y), vec2f(0.), 0.); } let l = blade(p, b + .02, H * (.55 + .35 * r2.y), select(-.15, .15, r2.z > .5), .030); if (l > 0.) { put(h, r.z * .7, vec3f(.15, .28, .12) * (.55 + .9 * p.y) * (1. + .3 * smoothstep(.004, 0., abs(l - .012))), vec2f(.5, .1), 0.); }
    var q = turn(p - vec2f(b + bend, H - .02), atan2(2. * bend, H) + (r2.y - .5) * .4) / .155; if (q.y > 0. && q.y < 1.1) { let e = .34 * pow(sin(3.14159 * clamp(q.y * .78 + .10, 0., 1.)), .62); let top = .86 + .14 * cos(q.x * 14.); if (abs(q.x) < e && q.y < top) { let pet = abs(abs(q.x) - e * .42); let c = mix(vec3f(.74, .62, .60), vec3f(1.16, 1.12, 1.08), smoothstep(0., .8, q.y)) * mix(.76, 1., smoothstep(0., .05, pet)) * (.9 + .2 * vn(q * vec2f(26., 3.), i)); put(h, .5 + r.z * .5, c, vec2f(q.x * 2.4, .2), 1.); } } }
}
fn daisies(p: vec2f, h: ptr<function, Hit>) {
  grasses(vec2f(p.x, p.y * 1.7), 22u, .010, .15, h); if ((*h).z > -1.) { (*h).tint = 0.; (*h).c *= vec3f(.17, .27, .07); }
  for (var i = 0u; i < 11u; i++) { let r = rnd(i, 5u); let r2 = rnd(i, 6u); let H = .48 + .42 * r.y; let b = (r.x - .5) * .66; let bend = (r2.x - .5) * .26; if (blade(p, b, H, bend, .0055) > 0.) { put(h, r.z * .8, vec3f(.16, .26, .07), vec2f(0.), 0.); } var q = p - vec2f(b + bend, H); let R = .062 * (.75 + .5 * r2.y); q = turn(q, (r2.z - .5)) / R; q.y /= .48 + .35 * r.z; let d = length(q); if (d > 1.) { continue; } let a = atan2(q.x, q.y); let pt = abs(fract(a / 6.28318 * 13. + r.x) - .5); if (d < .30) { put(h, .6 + .4 * r.z, vec3f(.62, .36, .04) * (1.1 - d), vec2f(0.), 0.); } else if (pt < .40 * sqrt(1. - pow(d, 6.))) { put(h, .55 + .4 * r.z, vec3f(1.12) * (.72 + .4 * d) * (1. - pt * .5), q * .3, 1.); } }
}
fn paint(p: vec2f) -> Hit {
  var h = Hit(-2., vec3f(0.), vec2f(0.), 1.);
  switch J.layer {
    case 0u: { leafy(p, 62u, 0u, .150, .42, &h); } case 1u: { leafy(p, 96u, 1u, .112, .42, &h); } case 2u: { leafy(p, 140u, 2u, .080, .43, &h); } case 3u: { bloom(p, 170u, .044, false, &h); } case 4u: { spruce(p, &h); }
    case 5u: { clump(p, 210u, .086, &h); } case 6u: { bloom(p, 230u, .042, true, &h); } case 7u: { grasses(p, 46u, .0105, .22, &h); } case 8u: { wheat(p, &h); } case 9u: { lavender(p, &h); } case 10u: { tulips(p, &h); } default: { daisies(p, &h); }
  } return h;
}
@compute @workgroup_size(8, 8) fn draw(@builtin(global_invocation_id) g0: vec3u) {
  let g = vec2u(g0.x, g0.y + J.row0); if (any(g >= vec2u(J.size))) { return; } var c = vec3f(0.); var a = 0.; var n = vec2f(0.); var z = 0.; var t = 0.;
  for (var k = 0; k < 4; k++) { let uv = (vec2f(g) + vec2f(f32(k & 1), f32(k >> 1u)) * .5 + .25) / f32(J.size); let h = paint(vec2f(uv.x - .5, 1. - uv.y)); if (h.z > -1.) { a += 1.; c += h.c; n += h.n; z += h.z; t += h.tint; } }
  if (a > 0.) { c /= a; n /= a; z /= a; t /= a; } else { c = vec3f(.9); t = 1.; z = .6; } let nn = normalize(vec3f(clamp(n, vec2f(-1.4), vec2f(1.4)), 1.)); let rim = f32(all(g > vec2u(1u)) && all(g < vec2u(J.size - 2u)));
  textureStore(outC, vec2i(g), vec4f(sqrt(clamp(c * .4, vec3f(0.), vec3f(1.))), a * .25 * rim)); textureStore(outN, vec2i(g), vec4f(nn.xy * .5 + .5, clamp(.12 + .95 * z, 0., 1.), t));
}
