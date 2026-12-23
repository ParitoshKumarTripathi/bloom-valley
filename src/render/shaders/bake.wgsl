// Makes the valley's surfaces once, at start-up: no image files. Every surface tiles. Colours are relative (1 = the object's own colour),
// heights are metres. Pass one works out colour, height and roughness; pass two turns heights into normals and crevice shade.
struct Job { layer: u32, size: u32, metres: f32, row0: u32 };
struct M { c: vec3f, h: f32, r: f32 };
@group(0) @binding(0) var<uniform> J: Job;
@group(0) @binding(1) var<storage, read_write> A: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> B: array<f32>;
@group(0) @binding(3) var outC: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var outN: texture_storage_2d<rgba8unorm, write>;

fn pcg(v0: vec3u) -> vec3u { var v = v0 * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u); v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
fn rnd(p: vec2i, per: vec2i, s: u32) -> vec3f { let q = ((p % per) + per) % per; return vec3f(pcg(vec3u(vec2u(q), s)) >> vec3u(8u)) / 16777216.; }
fn gn(p: vec2f, per: vec2i, s: u32) -> f32 { // gradient noise, about -1..1
  let i = vec2i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6. - 15.) + 10.); var g = vec4f(0.);
  for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1u); let a = rnd(i + o, per, s).x * 6.2832; g[k] = dot(vec2f(cos(a), sin(a)), f - vec2f(o)); }
  return mix(mix(g.x, g.y, u.x), mix(g.z, g.w, u.x), u.y) * 1.5;
}
fn n2(uv: vec2f, k: vec2i, s: u32) -> f32 { return gn(uv * vec2f(k), k, s) * .5 + .5; }
fn fbm(uv: vec2f, k: vec2i, oct: i32, s: u32) -> f32 { var v = 0.; var a = .5; var q = k; var t = 0.; for (var o = 0; o < oct; o++) { v += a * gn(uv * vec2f(q), q, s + u32(o)); t += a; q *= 2; a *= .52; } return v / t * .7 + .5; }
fn ridge(uv: vec2f, k: vec2i, oct: i32, s: u32) -> f32 { var v = 0.; var a = .5; var q = k; var t = 0.; for (var o = 0; o < oct; o++) { v += a * (1. - abs(gn(uv * vec2f(q), q, s + u32(o)))); t += a; q *= 2; a *= .5; } return v / t; }
struct W { d1: f32, d2: f32, id: vec3f, o: vec2f };
fn worley(uv: vec2f, k: vec2i, s: u32, jit: f32) -> W { // o: from this point to its cell's centre, in cells
  let p = uv * vec2f(k); let i = vec2i(floor(p)); let f = fract(p); var w = W(9., 9., vec3f(0.), vec2f(0.));
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = vec2i(x, y); let h = rnd(i + g, k, s); let o = vec2f(g) + .5 + (h.xy - .5) * jit - f; let d = length(o); if (d < w.d1) { w.d2 = w.d1; w.d1 = d; w.id = rnd(i + g, k, s + 91u); w.o = o; } else if (d < w.d2) { w.d2 = d; } } } return w;
}
fn rot(a: f32) -> mat2x2f { return mat2x2f(cos(a), sin(a), -sin(a), cos(a)); }
const ONE = vec3f(1.);

/** courses of blocks: xy = metres to the nearest joint and row fraction, z = random, w = second random */
fn courses(uv: vec2f, rows: i32, cols: vec2f, size: f32, wob: f32, s: u32) -> vec4f {
  let q = uv + (vec2f(fbm(uv, vec2i(14), 3, s + 5u), fbm(uv, vec2i(14), 3, s + 9u)) - .5) * wob / size; let y = q.y * f32(rows); let r0 = i32(floor(y)); var r = r0; var lo = f32(r0) + (rnd(vec2i(0, r0), vec2i(1, rows), s).x - .5) * .36; if (y < lo) { r = r0 - 1; } else { let up = f32(r0 + 1) + (rnd(vec2i(0, r0 + 1), vec2i(1, rows), s).x - .5) * .36; if (y > up) { r = r0 + 1; } }
  lo = f32(r) + (rnd(vec2i(0, r), vec2i(1, rows), s).x - .5) * .36; let hi = f32(r + 1) + (rnd(vec2i(0, r + 1), vec2i(1, rows), s).x - .5) * .36; let R = rnd(vec2i(3, r), vec2i(9, rows), s); let n = i32(round(mix(cols.x, cols.y, R.x))); let x = (q.x + R.y) * f32(n); let c0 = i32(floor(x)); let per = vec2i(n, rows);
  let j = .42; var c = c0; let e0 = f32(c0) + (rnd(vec2i(c0, r), per, s + 1u).x - .5) * j; if (x < e0) { c = c0 - 1; } else if (x > f32(c0 + 1) + (rnd(vec2i(c0 + 1, r), per, s + 1u).x - .5) * j) { c = c0 + 1; }
  let a = f32(c) + (rnd(vec2i(c, r), per, s + 1u).x - .5) * j; let b = f32(c + 1) + (rnd(vec2i(c + 1, r), per, s + 1u).x - .5) * j; let dx = min(x - a, b - x) / f32(n) * size; let dy = min(y - lo, hi - y) / f32(rows) * size; let id = rnd(vec2i(c, r), per, s + 2u);
  let k = .035; let m = min(dx, dy); let round_ = select(m, k - length(vec2f(k) - vec2f(dx, dy)), dx < k && dy < k); return vec4f(round_, (y - lo) / (hi - lo), id.x, id.y);
}
fn stone(uv: vec2f) -> M {
  let b = courses(uv, 7, vec2f(4., 6.), J.metres, .020, 11u); let e = smoothstep(.005, .017, b.x); let big = fbm(uv + b.zw, vec2i(5), 5, 21u); let mid = fbm(uv, vec2i(26), 4, 31u); let fine = fbm(uv, vec2i(120), 3, 41u); let pit = smoothstep(.66, .8, fbm(uv, vec2i(60), 2, 51u));
  var c = mix(vec3f(.78, .74, .70), vec3f(1.18, 1.10, .98), b.z) * (.72 + .56 * big) * (.84 + .32 * mid) * (.9 + .2 * fine); c = mix(c, c * vec3f(1.14, .98, .78), smoothstep(.45, .8, fract(b.w * 7.1)) * .7); c *= 1. - pit * .10;
  let li = worley(uv, vec2i(15), 61u, 1.); let lich = smoothstep(.36, .26, li.d1 + (mid - .5) * .5) * step(.74, li.id.x); c = mix(c, mix(vec3f(1.15, 1.16, 1.04), vec3f(1.2, .95, .45), step(.8, li.id.y)), lich * .55);
  let mortar = vec3f(.80, .78, .74) * (.75 + .4 * fine) * (.8 + .4 * big); c = mix(mortar, c, e); c *= .9 + .2 * smoothstep(.0, .5, b.y);
  return M(c, e * (.008 + (b.w - .5) * .006) + (big - .5) * .018 * e + (mid - .5) * .009 + (fine - .5) * .003 - pit * .0012, .93 - .08 * lich);
}
fn brick(uv: vec2f) -> M {
  let rows = 16.; let cols = 6.; let q = uv + (vec2f(fbm(uv, vec2i(20), 3, 5u), fbm(uv, vec2i(20), 3, 9u)) - .5) * .010 / J.metres; let y = q.y * rows; let r = i32(floor(y)); let x = q.x * cols + .5 * f32(r & 1) + (rnd(vec2i(0, r), vec2i(1, 16), 3u).x - .5) * .12; let c = i32(floor(x)); let id = rnd(vec2i(c, r), vec2i(6, 16), 7u); let sz = vec2f(J.metres) / vec2f(cols, rows); let f = fract(vec2f(x, y)) * sz; let d2 = min(f, sz - f); let k = .012; let d = select(min(d2.x, d2.y), k - length(vec2f(k) - d2), all(d2 < vec2f(k)));
  let mid = fbm(uv, vec2i(40), 4, 31u); let fine = fbm(uv, vec2i(150), 3, 41u); let big = fbm(uv, vec2i(4), 4, 47u); let e = smoothstep(.0045, .0085, d + (mid - .5) * .006); var a = mix(vec3f(.80, .66, .60), vec3f(1.22, 1.06, .94), id.x); a = mix(a, vec3f(.48, .44, .46), step(.87, id.y) * .8); a = mix(a, vec3f(1.3, 1.15, .95), step(.9, id.z) * .6); a *= (.7 + .6 * mid) * (.86 + .28 * fine) * (.8 + .4 * big);
  let mort = vec3f(1.25, 1.36, 1.38) * (.62 + .5 * fine) * (.75 + .5 * big); let col = mix(mort, a, e); return M(mix(col, col * vec3f(1.25, 1.3, 1.32), smoothstep(.62, .85, big) * .35), e * (.007 + (id.z - .5) * .004) + (mid - .5) * .003 + (fine - .5) * .0016, .92);
}
fn tile(uv: vec2f) -> M { // plain clay tiles, laid from the eaves up; v runs up the slope
  let cols = 11; let rows = 12; var best = M(vec3f(.12, .11, .10), -.02, .95); let y0 = uv.y * f32(rows); let sz = vec2f(J.metres) / vec2f(f32(cols), f32(rows)); let mid = fbm(uv, vec2i(30), 4, 31u); let fine = fbm(uv, vec2i(120), 3, 41u); let big = fbm(uv, vec2i(4), 4, 47u);
  for (var k = 1; k >= 0; k--) { // the course below shows through the joints of the one above
    let r = i32(floor(y0)) - k; let jr = rnd(vec2i(0, r), vec2i(1, rows), 5u); let x = uv.x * f32(cols) + .5 * f32(((r % 2) + 2) % 2) + (jr.x - .5) * .12; let c = i32(floor(x)); let id = rnd(vec2i(c, r), vec2i(cols, rows), 7u); let id2 = rnd(vec2i(c, r), vec2i(cols, rows), 17u); let tilt = (id.z - .5) * .10; let fx = fract(x) - .5; let fy = y0 - f32(r) + fx * tilt - (id2.x - .5) * .10; let ex = (.5 - abs(fx)) * sz.x - .0025; let low = fy * sz.y;
    if (fy < 0. || fy > 2. || ex < 0.) { continue; } let chip = step(.86, id2.y) * smoothstep(.05, .0, length(vec2f(ex, low)) + (mid - .5) * .03); if (chip > .5) { continue; }
    let camber = (1. - 4. * fx * fx) * .004; let h = .016 - fy * .009 + camber + (id.x - .5) * .005 - .0065 * f32(k) + (mid - .5) * .002 + (fine - .5) * .0009 - .004 * (1. - smoothstep(0., .008, min(ex, low)));
    var a = mix(vec3f(.74, .72, .74), vec3f(1.22, 1.14, 1.04), id.y); a = mix(a, vec3f(.52, .50, .52), step(.90, id2.z) * .75); a *= (.74 + .52 * mid) * (.88 + .24 * fine) * mix(.62, 1.05, smoothstep(1.02, .7, fy)); a *= mix(.72, 1., smoothstep(0., .008, min(ex, low)));
    if (h > best.h) { best = M(a, h, .78 + .1 * fine); } }
  let al = smoothstep(.5, .75, big + (mid - .5) * .5); best.c = mix(best.c, best.c * vec3f(.62, .64, .60), al * .7); let l = worley(uv, vec2i(18), 61u, 1.); let li = smoothstep(.34, .22, l.d1 + (fine - .5) * .4) * step(.80, l.id.x); best.c = mix(best.c, vec3f(1.05, 1.10, .88), li * .5);
  let moss = smoothstep(.60, .78, fbm(uv, vec2i(7), 4, 71u) + smoothstep(.008, -.004, best.h) * .22); best.c = mix(best.c, vec3f(.42, .56, .22) * (.6 + .8 * fine), moss * .75); best.h += moss * .003 * fine; best.r = mix(best.r, .97, moss); return best;
}
fn grain(uv: vec2f, s: u32) -> vec2f { let w = fbm(uv, vec2i(3, 1), 3, s) * .09 + fbm(uv, vec2i(12, 2), 2, s + 3u) * .012; let u = vec2f(uv.x + w, uv.y); let ring = n2(u, vec2i(29, 1), s + 5u) * .5 + n2(u, vec2i(83, 1), s + 6u) * .5; let fib = n2(vec2f(uv.x + w * .3, uv.y), vec2i(190, 5), s + 7u) * .6 + n2(vec2f(uv.x + w * .3, uv.y), vec2i(330, 9), s + 8u) * .4; return vec2f(ring, fib); }
fn wood(uv: vec2f) -> M { // old oak, grain along v
  let g = grain(uv, 3u); let k = worley(uv * vec2f(1., 1.), vec2i(3, 2), 13u, .8); let kd = length(k.o * vec2f(1., .62)); let knot = smoothstep(.13, .05, kd) * step(.55, k.id.x); let kr = sin(kd * 150.) * .5 + .5; let sun = fbm(uv, vec2i(3), 4, 23u); let cr = smoothstep(.83, .87, n2(vec2f(uv.x + fbm(uv, vec2i(4, 2), 3, 33u) * .035, uv.y), vec2i(74, 2), 43u)) * smoothstep(.45, .6, n2(uv, vec2i(5, 3), 53u));
  var c = mix(vec3f(.62, .56, .50), vec3f(1.24, 1.16, 1.06), g.x) * (.68 + .62 * g.y); c = mix(c, vec3f(dot(c, vec3f(.33))) * vec3f(1.12, 1.12, 1.10), smoothstep(.35, .7, sun) * .55); c = mix(c, vec3f(.42, .34, .28) * (.7 + .5 * kr), knot); c = mix(c, vec3f(.16, .13, .11), cr);
  return M(c, (g.x - .5) * .0035 + (g.y - .5) * .0022 - cr * .007 + knot * .002, .84 - .06 * g.x);
}
fn plank(uv: vec2f) -> M { // painted boards
  let n = 7.; let x = uv.x * n; let b = i32(floor(x)); let id = rnd(vec2i(b, 0), vec2i(7, 1), 3u); let e = min(fract(x), 1. - fract(x)) / n * J.metres; let g = grain(vec2f(uv.x, uv.y + id.x), 5u); let gap = smoothstep(.0012, .004, e); let wear = smoothstep(.66, .80, fbm(uv, vec2i(9, 5), 5, 13u) + smoothstep(.012, .0, e) * .16 + (g.y - .5) * .22); let big = fbm(uv, vec2i(3), 4, 23u);
  var c = vec3f(.86 + .14 * id.y) * (.90 + .16 * g.y) * (.84 + .30 * big); c = mix(c, vec3f(1.35, 1.25, 1.1) * (.55 + .55 * g.y), wear * .5); c *= mix(.22, 1., gap); return M(c, gap * .006 + (g.y - .5) * .0012 - wear * .0012 + (id.z - .5) * .0015, mix(.5, .88, wear));
}
fn plaster(uv: vec2f) -> M {
  let big = fbm(uv, vec2i(3), 5, 3u); let tro = fbm(uv + (fbm(uv, vec2i(4), 2, 71u) - .5) * .12, vec2i(9, 22), 4, 13u); let mid = fbm(uv, vec2i(28), 4, 23u); let sand = fbm(uv, vec2i(170), 2, 33u); let w = worley(uv + (vec2f(mid, tro) - .5) * .05, vec2i(4), 43u, 1.); let crack = smoothstep(.0062, .001, w.d2 - w.d1) * smoothstep(.56, .66, fbm(uv, vec2i(4), 3, 53u)); let patch_ = smoothstep(.62, .70, fbm(uv, vec2i(3), 5, 63u));
  var c = vec3f(1.) * (.88 + .20 * big) * (.93 + .14 * tro) * (.95 + .10 * sand); c = mix(c, c * vec3f(.93, .89, .82), smoothstep(.5, .75, tro) * .5); c = mix(c, c * vec3f(.92, .91, .89), patch_ * .6); c *= 1. - crack * .38; return M(c, (big - .5) * .016 + (tro - .5) * .008 + (mid - .5) * .003 + (sand - .5) * .0013 - crack * .004 + patch_ * .0012, .95);
}
fn rock(uv: vec2f) -> M {
  let q = uv + (vec2f(fbm(uv, vec2i(4), 4, 3u), fbm(uv, vec2i(4), 4, 13u)) - .5) * .16; let r = ridge(q, vec2i(3, 4), 6, 23u); let w = worley(q, vec2i(5, 7), 33u, 1.); let f = fbm(uv, vec2i(40), 5, 43u); let fine = fbm(uv, vec2i(150), 3, 53u); let cr = smoothstep(.05, .0, w.d2 - w.d1); let st = n2(q, vec2i(2, 18), 63u);
  var c = mix(vec3f(.62, .61, .62), vec3f(1.18, 1.12, 1.04), clamp(r * 1.5 - .55, 0., 1.)) * (.72 + .56 * f) * (.88 + .24 * fine) * (.86 + .28 * st); c *= mix(vec3f(1.), vec3f(1.12, .98, .84), w.id.x * .6); c *= 1. - cr * .45; let l = worley(uv, vec2i(16), 73u, 1.); let li = smoothstep(.40, .22, l.d1 + (f - .5) * .8) * step(.62, l.id.x); c = mix(c, mix(vec3f(1.15, 1.18, 1.05), vec3f(.75, .82, .55), l.id.y), li * .5);
  return M(c, (r - .6) * .16 + w.id.y * .03 + (f - .5) * .035 + (fine - .5) * .007 - cr * .03 + st * .01, .93);
}
/** thin strands lying every way: x = coverage height 0..1, y = random per strand */
fn strands(uv: vec2f, k: i32, s: u32, len: f32, wid: f32) -> vec2f {
  let p = uv * f32(k); let i = vec2i(floor(p)); var b = vec2f(0.); for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) { let g = i + vec2i(x, y); for (var m = 0u; m < 3u; m++) { let h = rnd(g, vec2i(k), s + m * 7u); let h2 = rnd(g, vec2i(k), s + m * 7u + 3u); let o = p - vec2f(g) - h.xy; let a = h.z * 6.2832; let d = vec2f(cos(a), sin(a)); var t = dot(o, d); var v = dot(o, vec2f(-d.y, d.x)); let L = len * (.5 + h2.x); v -= (h2.y - .5) * .7 * t * t / L; let tt = abs(t) / L; if (tt < 1.) { let w = wid * (1. - tt * tt); let c = 1. - abs(v) / w; if (c > 0.) { let z = (.35 + .65 * h2.z) * (.55 + .45 * c); if (z > b.x) { b = vec2f(z, h2.y); } } } } } } return b;
}
fn turf(uv: vec2f) -> M { // a lawn from above: green and dead blades, clover, gaps of earth
  let a = strands(uv, 34, 3u, 1.5, .085); let b = strands(uv, 52, 33u, 1.5, .10); let dry = smoothstep(.54, .70, fbm(uv, vec2i(5), 5, 43u)); let soil = fbm(uv, vec2i(40), 4, 53u); var c = vec3f(.62, .44, .34) * (.35 + .6 * soil); var h = soil * .006;
  c = mix(c, mix(vec3f(.62, .68, .50), vec3f(.95, .96, .72), b.y) * (.35 + .75 * b.x), smoothstep(.05, .3, b.x)); h = max(h, b.x * .014); let g = mix(vec3f(.78, .92, .70), vec3f(1.42, 1.28, .92), a.y); let d = mix(vec3f(1.9, 1.32, .98), vec3f(2.2, 1.62, 1.3), a.y); let ds = step(1. - dry * .75 - .10, fract(a.y * 17.3)); if (a.x > .1) { c = mix(g, d, ds) * (.45 + .72 * a.x); h = max(h, .008 + a.x * .02); }
  let where_ = smoothstep(.58, .66, fbm(uv, vec2i(4), 4, 63u)); if (where_ > .02) { for (var L = 0u; L < 2u; L++) { let k = vec2i(select(46, 62, L == 1u)); let w = worley(uv, k, 73u + L * 9u, .9); let an = atan2(w.o.y, w.o.x) + w.id.x * 6.2832; let r = w.d1 / (.30 + .16 * w.id.y); let lobe = .52 + .48 * abs(cos(an * 1.5)); let z = lobe - r; if (z > 0. && w.id.z < where_ * 1.1) { let ring = smoothstep(.10, .0, abs(r - .52 * lobe)); c = mix(vec3f(.62, .88, .66), vec3f(.92, 1.14, .80), w.id.x) * (.62 + .6 * smoothstep(0., .3, z)) * (1. + ring * .35); h = max(h, .024 + .006 * f32(L) + .004 * smoothstep(0., .25, z)); } } }
  return M(c, h, .88);
}
fn dirt(uv: vec2f) -> M {
  let big = fbm(uv, vec2i(4), 5, 3u); let mid = fbm(uv, vec2i(24), 5, 13u); let fine = fbm(uv, vec2i(140), 3, 23u); var c = mix(vec3f(.80, .76, .70), vec3f(1.14, 1.08, 1.), big) * (.76 + .48 * mid) * (.86 + .28 * fine); var h = (big - .5) * .03 + (mid - .5) * .012 + (fine - .5) * .003;
  for (var L = 0; L < 3; L++) { let k = array<i32, 3>(9, 24, 58)[L]; let w = worley(uv + (mid - .5) * .01, vec2i(k), 33u + u32(L) * 11u, .9); let on = step(array<f32, 3>(.80, .62, .45)[L], w.id.x); let r = (.24 + .24 * w.id.y); let sh = length(w.o * rot(w.id.z * 6.) * vec2f(1., 1.35)); let z = 1. - sh / r; if (z > 0. && on > .5) { let d = sqrt(min(z * 1.6, 1.)); let H = J.metres / f32(k) * r * .42 * d; let hp = h * .4 + H - .004; let e = smoothstep(-.0005, .0025, hp - h); h = max(h, hp); c = mix(c * mix(1., .78, smoothstep(0., .1, z)), mix(vec3f(.78, .84, .98), vec3f(1.36, 1.38, 1.44), w.id.z) * (.72 + .5 * mid) * (.86 + .28 * fine), e); }  }
  return M(c, h, .94);
}
fn bark(uv: vec2f) -> M {
  let w = (fbm(uv, vec2i(5, 3), 4, 3u) - .5) * .16; let q = vec2f(uv.x + w, uv.y + (fbm(uv, vec2i(7), 3, 9u) - .5) * .05); let a = 1. - abs(gn(q * vec2f(13., 3.), vec2i(13, 3), 13u)) * 1.25; let b = 1. - abs(gn(q * vec2f(26., 6.), vec2i(26, 6), 23u)) * 1.25; let f = fbm(uv, vec2i(60, 22), 4, 33u); let plate = fbm(q, vec2i(24, 9), 3, 43u); let r = clamp(a * .62 + b * .38, 0., 1.); let g = smoothstep(.40, .86, r);
  var c = mix(vec3f(.34, .31, .29), vec3f(1.22, 1.18, 1.12), g) * (.68 + .64 * f) * (.84 + .32 * plate); let mo = smoothstep(.62, .8, fbm(uv, vec2i(4), 4, 53u)); c = mix(c, c * vec3f(.80, 1.02, .66), mo * .6); return M(c, g * .020 + (f - .5) * .006 + plate * .004, .95);
}
fn soil(uv: vec2f) -> M {
  let q = uv + (vec2f(fbm(uv, vec2i(9), 3, 3u), fbm(uv, vec2i(9), 3, 7u)) - .5) * .06; var h = (fbm(uv, vec2i(5), 4, 13u) - .5) * .05; var c = vec3f(1.); for (var L = 0; L < 3; L++) { let k = array<i32, 3>(10, 23, 52)[L]; let w = worley(q, vec2i(k), 23u + u32(L) * 13u, 1.); let d = sqrt(clamp(1. - w.d1 * w.d1 * 1.6, 0., 1.)); h += d * J.metres / f32(k) * .30 * (.4 + w.id.x); c *= mix(.78, 1.12, d) * (.88 + .24 * w.id.y); }
  let f = fbm(uv, vec2i(110), 4, 63u); c *= (.72 + .56 * f); let s = strands(uv, 14, 73u, 1.1, .035); let on = step(.62, fract(s.y * 9.7)) * step(.1, s.x); c = mix(c, vec3f(2.6, 2.3, 1.7), on * .7); return M(c, h + (f - .5) * .008 + on * .004, .96);
}
fn cobble(uv: vec2f) -> M {
  let w = worley(uv + (vec2f(fbm(uv, vec2i(8), 3, 3u), fbm(uv, vec2i(8), 3, 7u)) - .5) * .02, vec2i(15), 13u, .62); let e = w.d2 - w.d1; let d = smoothstep(.02, .42, e); let mid = fbm(uv, vec2i(36), 4, 23u); let fine = fbm(uv, vec2i(140), 3, 33u); let big = fbm(uv, vec2i(3), 4, 43u); let j = smoothstep(.03, .13, e + (fine - .5) * .06);
  var c = mix(vec3f(.70, .70, .74), vec3f(1.25, 1.16, 1.04), w.id.x) * (.74 + .5 * mid) * (.88 + .24 * fine) * mix(.75, 1.08, d); let gap = mix(vec3f(.78, .70, .58), vec3f(.46, .60, .28), smoothstep(.5, .64, big)) * (.5 + .7 * fine); c = mix(gap, c, j); return M(c, j * (.010 + .022 * sqrt(d) + (w.id.y - .5) * .010) + (mid - .5) * .004 + (fine - .5) * .002, mix(.96, .70, j * d));
}
fn snow(uv: vec2f) -> M { let a = fbm(uv + (fbm(uv, vec2i(3), 3, 3u) - .5) * .2, vec2i(4, 9), 5, 13u); let f = fbm(uv, vec2i(150), 3, 23u); let lump = fbm(uv, vec2i(22), 4, 33u); return M(vec3f(.97, .985, 1.) * (.95 + .07 * f) * (.96 + .06 * a), (a - .5) * .05 + (lump - .5) * .012 + (f - .5) * .004, .62 + .2 * f); }
fn straw(uv: vec2f) -> M { var c = vec3f(.30, .25, .2); var h = 0.; for (var L = 0u; L < 3u; L++) { let q = uv; let s = strands(q, 9 + i32(L) * 6, 3u + L * 41u, 2.0, .10); if (s.x * (1. + f32(L) * .12) > h) { h = s.x * (1. + f32(L) * .12); c = mix(vec3f(.72, .66, .55), vec3f(1.4, 1.34, 1.2), s.y) * (.35 + .8 * s.x); } } return M(c, h * .014, .8); }
fn litter(uv: vec2f) -> M { // fallen leaves over grass
  var m = turf(uv); m.c *= .8; for (var L = 0u; L < 3u; L++) { let k = array<i32, 3>(11, 15, 19)[L]; let w = worley(uv, vec2i(k), 83u + L * 23u, 1.); if (w.id.x > .78) { continue; } let q = -w.o * rot(w.id.y * 6.2832) / (.42 + .12 * w.id.z); let an = atan2(q.x, q.y + .35); let r = length(q + vec2f(0., .35)); let five = .62 + .38 * pow(abs(cos(an * 2.5)), .7) + .06 * sin(an * 23.); let lim = mix(five * 1.05, .34 + .86 * pow(max(cos(an), 0.), 1.4), step(.55, w.id.z)); let z = lim - r; if (z > 0.) { let vein = smoothstep(.05, .0, abs(q.x)) + .5 * smoothstep(.09, .0, abs(fract(an * 2.4) - .5) * r); let t = fract(w.id.y * 7.7 + w.id.x * 3.1); let f = fbm(uv, vec2i(60), 3, 93u); m.c = mix(mix(vec3f(.72, .34, .30), vec3f(1.55, .92, .50), smoothstep(0., .5, t)), vec3f(1.75, 1.55, .75), smoothstep(.6, 1., t)) * (.6 + .6 * f) * (1. + .22 * vein) * mix(.55, 1., smoothstep(0., .12, z)); m.h = .026 + .008 * f32(L) + .010 * abs(q.x) + .003 * f; m.r = .72; } } return m;
}
fn material(l: u32, uv: vec2f) -> M {
  switch l { case 0u: { return stone(uv); } case 1u: { return brick(uv); } case 2u: { return tile(uv); } case 3u: { return wood(uv); } case 4u: { return plank(uv); } case 5u: { return plaster(uv); } case 6u: { return rock(uv); } case 7u: { return turf(uv); } case 8u: { return dirt(uv); } case 9u: { return bark(uv); } case 10u: { return soil(uv); } case 11u: { return cobble(uv); } case 12u: { return snow(uv); } case 13u: { return straw(uv); } default: { return litter(uv); } }
}
@compute @workgroup_size(8, 8) fn shape(@builtin(global_invocation_id) g0: vec3u) {
  let g = vec2u(g0.x, g0.y + J.row0); if (any(g >= vec2u(J.size))) { return; } let m = material(J.layer, (vec2f(g) + .5) / f32(J.size)); let i = g.y * J.size + g.x; A[i] = vec4f(m.c, m.h); B[i] = m.r;
}
fn H(p: vec2i) -> f32 { let n = i32(J.size); let q = ((p % n) + n) % n; return A[u32(q.y * n + q.x)].w; }
@compute @workgroup_size(8, 8) fn finish(@builtin(global_invocation_id) g: vec3u) {
  if (any(g.xy >= vec2u(J.size))) { return; } let p = vec2i(g.xy); let i = g.y * J.size + g.x; let a = A[i]; let px = J.metres / f32(J.size);
  let dx = ((H(p + vec2i(1, 0)) - H(p - vec2i(1, 0))) * 2. + H(p + vec2i(1, 1)) - H(p + vec2i(-1, 1)) + H(p + vec2i(1, -1)) - H(p + vec2i(-1, -1))) / (8. * px); let dy = ((H(p + vec2i(0, 1)) - H(p - vec2i(0, 1))) * 2. + H(p + vec2i(1, 1)) - H(p + vec2i(1, -1)) + H(p + vec2i(-1, 1)) - H(p + vec2i(-1, -1))) / (8. * px);
  let n = normalize(vec3f(-dx, -dy, 1.)); var o = 0.; for (var k = 0; k < 24; k++) { let t = f32(k) * 2.39996; let r = sqrt((f32(k) + .5) / 24.) * 22. + 1.; let d = H(p + vec2i(vec2f(cos(t), sin(t)) * r)) - a.w; o += clamp(d / (r * px) * 1.6, 0., 1.); }
  textureStore(outC, p, vec4f(sqrt(clamp(a.rgb * .4, vec3f(0.), vec3f(1.))), clamp(a.w / .08 * .5 + .5, 0., 1.))); textureStore(outN, p, vec4f(n.xy * .5 + .5, B[i], clamp(1. - o / 24. * 1.9, .12, 1.)));
}
