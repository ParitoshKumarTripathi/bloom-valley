//!include common
//!include light
@group(1) @binding(0) var<uniform> view: mat4x4f;
struct VO { @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @location(3) lp: vec3f, @location(4) ln: vec3f, @location(5) @interpolate(flat) mat: vec4u, @location(6) @interpolate(flat) ii: u32, @location(7) uv: vec2f };
const CARD = array<vec2f, 10>(vec2f(9.), vec2f(-1.), vec2f(1., -1.), vec2f(1.), vec2f(-1., 1.), vec2f(20., 0.), vec2f(20.74, -1.), vec2f(21., 0.), vec2f(20.55, 0.), vec2f(20.74, 1.)); // leaf cards, then pine boughs

fn place(p: vec3f, wind: f32, I: Inst) -> vec3f {
  let q = vec4f(unpack2x16snorm(I.q.x), unpack2x16snorm(I.q.y)); let s = vec3f(I.ps.w, I.sy, I.ps.w);
  var w = qrot(q, p * s) + I.ps.xyz;
  if (wind > .005) {
    let ph = dot(I.ps.xz, vec2f(.17, .23)); let g = sin(F.cam.w * 1.1 + ph) * .6 + sin(F.cam.w * 2.7 + ph * 2.3 + p.y) * .3 + .35; let k = wind * F.wind.z * min(p.y * .35 + .25, 1.6);
    w += vec3f(F.wind.x, 0., F.wind.y) * g * k + vec3f(sin(F.cam.w * 3.9 + w.x * 3. + w.z * 2.), cos(F.cam.w * 3.1 + w.z * 3.), sin(F.cam.w * 3.3 + w.y * 4.)) * .035 * wind;
    let d = w - F.player.xyz; let r = length(d.xz); if (r < .85 && p.y < 1.7 && abs(d.y) < 1.6 && F.player.w > 0.) { let a = (1. - r / .85) * min(p.y, 1.) * .8; w += vec3f(d.x / (r + .05) * a, -a * .55, d.z / (r + .05) * a); }
  }
  return w;
}
@vertex fn vs(@location(0) p: vec3f, @location(1) nw: vec4f, @location(2) c: vec4f, @location(3) m: vec4u, @location(4) ii: u32) -> VO {
  let I = insts[ii]; var o: VO; let q = vec4f(unpack2x16snorm(I.q.x), unpack2x16snorm(I.q.y)); let s = vec3f(I.ps.w, I.sy, I.ps.w);
  o.wp = place(p, max(nw.w, 0.), I);
  if (nw.w > .005 && p.y < 2.4) { let e = F.cam.xyz - o.wp; let k = smoothstep(2.6, 1.3, length(e.xz)); o.wp.y -= k * max(0., .75 - e.y); } // plants duck out of the lens
  o.pos = view * vec4f(o.wp, 1.); o.n = normalize(qrot(q, nw.xyz / max(s, vec3f(1e-4)))); o.lp = p * s; o.ln = nw.xyz;
  var col = lin(c.rgb * 1.275); if (m.x == 1u) { col *= lin(unpack4x8unorm(I.ca).rgb); } else if (m.x == 2u) { col *= lin(unpack4x8unorm(I.cb).rgb); }
  o.col = vec4f(col, c.a); o.mat = m; o.ii = ii; o.uv = CARD[select(0u, min(m.z, 9u), m.y == 4u)]; return o;
}
@vertex fn vsDepth(@location(0) p: vec3f, @location(1) nw: vec4f, @location(4) ii: u32) -> @builtin(position) vec4f { return view * vec4f(place(p, max(nw.w, 0.), insts[ii]), 1.); }

fn bricks(uv: vec2f, sz: vec2f, gap: f32, fade: f32) -> vec2f { // x: mortar mask, y: per-block random
  let r = floor(uv.y / sz.y); let u = uv.x / sz.x + .5 * (r % 2.) + hash2(vec2f(r, 3.)) * .3; let c = floor(u); let f = vec2f(fract(u) * sz.x, fract(uv.y / sz.y) * sz.y);
  let d = min(min(f.x, sz.x - f.x), min(f.y, sz.y - f.y)); return vec2f(smoothstep(gap, gap * 2.2, d) * fade + (1. - fade), hash2(vec2f(c, r)));
}
fn zig(x: f32) -> f32 { return abs(fract(x) * 2. - 1.); }
fn balloon(lp0: vec3f, st: Style, scale: f32, fy: f32) -> vec3f {
  let p = lp0 / scale; let a = atan2(p.z, p.x) / 6.2831853 + .5; let v = p.y / 2.42; let k = u32(st.k.x); let n = st.k.y; var c = st.c[0].rgb; let aa = fy / scale / 2.42 * 1.2 + .0004;
  if (k == 0u) { let g = a * n; let i = u32(floor(g)) % 6u; c = st.c[i].rgb; }
  else if (k == 1u) { let y = v * st.k.z + zig(a * n) * .55; let b = floor(y); let i = u32(b + 6.) % 6u; let f = fract(y); c = mix(st.c[(i + 1u) % 6u].rgb, st.c[i].rgb, smoothstep(0., aa * st.k.z, 1. - f)); if (f < .13) { c = vec3f(.95, .9, .8); } }
  else if (k == 2u) { let y = v * 6.4 + sin(a * n * 6.2831853) * .16 + sin(a * n * 12.566 + 1.) * .07; let i = u32(floor(y) + 6.) % 6u; c = st.c[i].rgb; if (fract(y) < .09) { c = vec3f(.95, .9, .8); } }
  else if (k == 3u) { let t = (a + v * st.k.z * .42) * n * 2.; let i = u32(floor(t) + 60.) % (u32(n) * 2u); let f = fract(t); if (i % 2u == 1u) { c = vec3f(.93, .86, .72); if (f > .35) { c = st.c[(i / 2u + 1u) % 3u].rgb; } } else { c = st.c[(i / 2u) % 3u].rgb; } }
  else if (k == 4u) { let y = v * 13.; let r = floor(y); let u = a * n * 2. + .5 * (r % 2.); let rr = length(p.xz); let d = vec2f((fract(u) - .5) * rr * 3.14159 / n * 2., (fract(y) - .5) * 2.42 / 13.); let on = smoothstep(.062, .055, length(d)); c = mix(select(st.c[0].rgb, st.c[2].rgb, r % 3. == 0. && st.base.w < .01), st.c[1].rgb, on * step(.16, v)); }
  else if (k == 5u) { let y = v * 7.5; let r = floor(y); let u = a * n + .5 * (r % 2.); let d = abs(fract(u) - .5) * 1.25 + abs(fract(y) - .5) * 1.05; c = mix(c, st.c[2].rgb, step(d, .43)); c = mix(c, st.c[1].rgb, step(d, .29)); }
  else { // the hero balloon, band by band
    let z = zig(a * 12.) * .092; let cream = st.c[3].rgb; let y = v + z - .046; let e = .007;
    if (v > .545 || y > .585) { let bands = array<f32, 6>(.60, .70, .735, .80, .845, .925); c = cream; if (y > bands[0] && y < bands[1]) { c = st.c[2].rgb; } else if (y > bands[2] - .015 && y < bands[3]) { c = st.c[2].rgb; } else if (y > bands[3] + .015 && y < bands[4] + .02) { c = st.c[1].rgb; } else if (y > bands[4] + .035 && y < bands[5]) { c = st.c[1].rgb; } else if (y >= bands[5]) { c = st.c[0].rgb; } if (abs(y - .652) < e * .8 || abs(y - .762) < e * .8) { c = cream; } }
    else if (v > .455) { c = st.c[2].rgb; let d = vec2f((fract(a * 24.) - .5) * 1.25, (v - .5) * 13.); if (length(d) < .33) { c = st.c[0].rgb; } if (v > .53 || v < .468) { c = st.c[5].rgb * 1.25; } }
    else { c = cream; let w = v - z + .046; if (w > .33 && w < .435) { c = st.c[0].rgb; } if (w > .19 && w <= .315) { c = st.c[1].rgb; } if (w > .075 && w <= .175) { c = st.c[2].rgb; } if (w <= .06) { c = st.c[0].rgb; } if (abs(w - .383) < e || abs(w - .25) < e || abs(w - .125) < e) { c = cream; } if (v < .05) { c = st.c[0].rgb; } }
  }
  if (st.band.y > 0. && abs(v - st.band.x) < st.band.y) { c = select(st.bandC[0].rgb, st.bandC[1].rgb, fract(a * 24.) > .5); }
  if (st.base.w > 0. && v < st.base.w) { c = st.base.rgb; }
  let seam = abs(fract(a * 24.) - .5) * 2.; return c * mix(.80, 1., smoothstep(1., .93, seam));
}
/** a sprig of leaflets drawn inside one card: x coverage, y random per leaflet, z distance from its midrib */
fn sprig(uv: vec2f, f: f32) -> vec3f {
  let s = abs(uv.y); let side = step(0., uv.y); let a = (uv.x * .5 + .5) * 4.4 - s * 1.25 + side * .5; let x = (fract(a) - .5) * 2.; let L = 1. - .5 * uv.x * uv.x; let q = s / L;
  let w = pow(max(sin(clamp(q, 0., 1.) * 2.95 + .14), 0.), .72); let cov = clamp((w - abs(x)) / max(f * 4.4, .03) + .5, 0., 1.) * step(q, 1.);
  let far = smoothstep(1., .82, length(uv)); let k = smoothstep(.10, .30, f); return vec3f(mix(max(cov, step(s, .035)), far, k), hash2(vec2f(floor(a), side)) * (1. - k) + .5 * k, abs(x));
}
/** the same card covered in small five-petalled blossoms */
fn bloom(uv: vec2f, f: f32) -> vec3f {
  let p = uv * 2.3 + 9.; let c = floor(p); var cov = 0.; var id = .5; var eye = 1.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = c + vec2f(f32(x), f32(y)); let h = hash2(g); let o = p - g - .2 - .6 * vec2f(h, fract(h * 71.3)); let r = length(o); let e = .60 * (.72 + .28 * cos(atan2(o.y, o.x) * 5. + h * 6.)); let k = clamp((e - r) / max(f * 2.3, .04) + .5, 0., 1.); if (k > cov) { cov = k; id = h; eye = r / .6; } } }
  let b = smoothstep(.12, .3, f); return vec3f(mix(cov, smoothstep(1.05, .85, length(uv)), b), mix(id, .5, b), mix(eye, .6, b));
}
fn pink(c: vec4f) -> bool { return (c.r > c.g * 1.12 && c.b > c.g * 1.05) || min(c.g, c.b) > .82; }
fn needles(uv0: vec2f, f: f32) -> f32 { let u = uv0.x - 20.; let s = abs(uv0.y); let st = fract(u * 13. - s * 5.); let edge = clamp(1.12 - smoothstep(.25, 1., s) * .62 - smoothstep(.7, 1.02, u) * .5, 0., 1.); return mix(step(st, edge), step(s * .9 + max(u - .8, 0.) * 1.6, 1.), smoothstep(.06, .2, f)); }
fn surface(i: VO, fuv: f32) -> vec4f {
  let I = insts[i.ii]; let ca = unpack4x8unorm(I.ca); let cb = unpack4x8unorm(I.cb); var s: Surf; var n = normalize(i.n); let pat = i.mat.y; let lp = i.lp;
  s.alb = i.col.rgb; s.ao = i.col.a; s.rough = .85; s.spec = .4; s.trans = 0.; s.emi = vec3f(0); s.metal = 0.; let emi = f32(i.mat.z) / 255.; let an = abs(i.ln);
  var uv = lp.xy; if (an.x > an.z) { uv = lp.zy; } if (an.y > .85) { uv = lp.xz; } let fw = max(fwidth(uv.x), fwidth(uv.y)) + 1e-5; let night = F.sunDir.w; let fy = fwidth(lp.y); let px = dpdx(i.wp); let py = dpdy(i.wp);
  var h = 0.; let V = normalize(F.cam.xyz - i.wp); let near = smoothstep(.03, .004, fw); let mid = smoothstep(.12, .02, fw); var sky = vec4f(0.);   // h: micro height in metres
  switch pat {
    case 1u: { let b = bricks(uv, vec2f(.95, .46), .018, smoothstep(.16, .04, fw)); let g = noise3(lp * 2.3); let f = noise3(lp * 19.); s.alb *= mix(.58, 1., b.x) * (.80 + .28 * b.y) * (.84 + .22 * g) * mix(1., .84 + .32 * f, mid); s.alb *= mix(vec3f(1), vec3f(.80, .84, .68), smoothstep(.55, .85, noise3(lp * .35 + 3.)) * .8); h = (b.x * .014 + f * .009 * near + g * .012) * mid; s.rough = .92; }
    case 13u: { let b = bricks(uv, vec2f(.34, .13), .008, smoothstep(.05, .015, fw)); let f = noise3(lp * 40.); s.alb *= mix(vec3f(1.3, 1.26, 1.2), vec3f(1), b.x) * (.68 + .5 * b.y) * (.9 + .2 * f); h = (b.x * .007 + f * .002) * mid; s.rough = .9; }
    case 2u: { let t = select(lp.x, lp.z, an.x > an.z * 1.3 && an.x > .2); let sl = lp.y / .34; let u = t / .27 + .5 * (floor(sl) % 2.); let fu = abs(fract(u) - .5) * 2.; let fd = smoothstep(.12, .03, fw); let r = hash2(vec2f(floor(u), floor(sl))); let fr = fract(sl); let wear = noise3(lp * 1.3); let f = noise3(lp * 24.);
      s.alb *= mix(1., mix(1.05, .55, smoothstep(.74, 1., fu)) * mix(.62, 1., smoothstep(0., .16, fr)), fd) * mix(1., .70 + .52 * r, fd * .85 + .15) * (.80 + .34 * wear) * mix(1., .86 + .28 * f, mid); s.alb = mix(s.alb, vec3f(dot(s.alb, vec3f(.3, .6, .1))) * vec3f(1.1, 1.05, .9), .10 + .18 * smoothstep(.5, .8, noise3(lp * .8 + 9.)));
      h = (sqrt(max(1. - fu * fu, 0.)) * .02 - fr * .022 + r * .008 + f * .002 * near) * fd; s.rough = .68; s.spec = .5; }
    case 3u: { let q = lp * vec3f(9., 1.7, 9.); let g = noise3(q) * .5 + noise3(lp * vec3f(34., 4., 34.)) * .5; let f = noise3(lp * vec3f(90., 7., 90.)); let k = smoothstep(.08, .01, fw); s.alb *= mix(1., .55 + .78 * g, k) * mix(1., .82 + .36 * f, near); h = (g * .007 + f * .002 * near) * k; s.rough = .78; s.spec = .45; }
    case 4u: { s.trans = .7; s.spec = .28; s.rough = .72; let g = noise3(i.wp * 1.7); s.alb *= .78 + .40 * g; s.alb *= 1. + .22 * (hash1(floor(I.ps.xyz)) - .5); s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .9);
      if (pink(ca)) { s.alb = lin(ca.rgb) * (.62 + .5 * i.col.a); s.trans = .95; if (i.uv.x < 2.) { let q = bloom(i.uv, fuv); s.alb *= mix(.86, 1.16, q.y) * mix(vec3f(1.05, .62, .72), vec3f(1.04, 1.06, 1.05), smoothstep(.0, .55, q.z)); n = normalize(n + (vec3f(hash2(vec2f(q.y, 1.)), .5, hash2(vec2f(q.y, 3.))) - .5) * .5); } }
      else if (i.uv.x < 2.) { let q = sprig(i.uv, fuv); let r = q.y; s.alb *= mix(vec3f(.80, .86, .84), vec3f(1.18, 1.12, .96), r) * mix(1.12, .92, q.z * (1. - smoothstep(.1, .3, fuv))); n = normalize(n + (vec3f(hash2(vec2f(r, 1.)), hash2(vec2f(r, 2.)), hash2(vec2f(r, 3.))) - .5) * .7); } else if (i.uv.x > 19.) { let u = i.uv.x - 20.; s.alb *= mix(.62, 1.16, u) * (.8 + .4 * hash2(vec2f(floor(u * 13. - abs(i.uv.y) * 5.), sign(i.uv.y)))); n = normalize(n + vec3f(0., .25, 0.)); }
      else { let a = noise3(i.wp * 2.6); let b = noise3(i.wp * 6.1); s.alb *= .62 + .5 * a + .3 * b; n = normalize(n + (vec3f(a, b, noise3(i.wp * 3.3 + 20.)) - .5) * 1.1); } }
    case 5u: { s.alb = balloon(lp, styles[u32(I.param)], I.ps.w, fy); let r = I.ps.w; let w = noise3(lp * vec3f(1.1, .5, 1.1)); s.alb *= .90 + .12 * w; s.rough = .74; s.spec = .4; s.trans = .5; s.ao = .95; h = w * .08 + noise3(lp * vec3f(5., 1.2, 5.)) * .012; s.emi = s.alb * vec3f(1.25, .85, .5) * cb.a * night * 1.3 * smoothstep(1.35, .1, lp.y / r / 2.42 + .25); }
    case 6u: { s.rough = .06; s.spec = .75; let cell = hash1(floor(I.ps.xyz * .7) + floor(lp * .9)); let lit = step(.28, cell); if (emi > .5) { let cur = smoothstep(.42, .5, abs(fract(uv.x * 1.15 + .5) - .5) * 2. + .25 * sin(uv.x * 60.) * .1) ; s.alb = mix(vec3f(.018, .022, .028), vec3f(.30, .26, .20), cur * .55 * step(.4, cell)); s.emi = vec3f(2.0, .86, .2) * night * mix(.12, 1., lit) * mix(1., .7, cur); let wob = noise3(i.wp * 1.9); h = wob * .012; } }
    case 7u: { let l = clamp(dot(n, F.sunDir.xyz) * .5 + .5, 0., 1.); let nn = noise3(lp * 2.1) * .5 + noise3(lp * 5.3) * .3 + noise3(lp * 13.) * .2; let k = smoothstep(.1, .95, l * .7 + .28 * clamp(lp.y / I.sy * .9, 0., 1.) + (nn - .5) * .55); let c = mix(F.ambSky.rgb * .95 + F.fog.rgb * .45, F.sunCol.rgb * .62 + F.ambSky.rgb * .35, k); let e = clamp(dot(normalize(i.n), V) + (nn - .5) * .5, 0., 1.); sky = vec4f(mix(mix(c, F.fog.rgb, .18), skyColor(-V), smoothstep(.5, .04, e) * .92), 1.); }
    case 8u: { let g = noise3(lp * 1.7) * .6 + noise3(lp * 7.) * .4; let f = noise3(lp * 46.); s.alb *= .84 + .20 * g; s.alb *= mix(vec3f(.70, .64, .55), vec3f(1), smoothstep(.1, 1.25, lp.y + g * .8)); let run = noise3(vec3f(lp.x * 5., lp.y * .35, lp.z * 5.)); s.alb *= mix(1., .88, smoothstep(.58, .8, run)); h = (g * .012 + f * .0035 * near) * mid; s.rough = .95; s.spec = .3; }
    case 9u: { let f = noise3(lp * vec3f(70., 26., 70.)); s.alb *= .80 + .36 * mix(.5, f, near) ; s.alb *= .92 + .16 * noise3(lp * 9.); s.trans = .22; h = f * .004 * near; s.spec = .3; }
    case 10u: { s.rough = .36; s.spec = .8; s.metal = .35; s.alb *= .92 + .12 * noise3(lp * 5.); }
    case 11u: { let g = noise3(lp * 3.1 + f32(I.mesh)) * .7 + noise3(lp * 8.) * .3; let f = noise3(lp * vec3f(60., 24., 60.)); s.alb = mix(s.alb, lin(cb.rgb), smoothstep(.565, .6, g + (f - .5) * .06)) * (.84 + .3 * mix(.5, f, near)); s.trans = .15; h = f * .003 * near; s.spec = .35; }
    case 12u: { let w = sin(lp.y * 46.) * sin((lp.x + lp.z) * 30.); let k = smoothstep(.05, .012, fw); s.alb *= mix(.9, .72 + .36 * w, k); h = w * .008 * k; s.rough = .7; }
    case 14u: { s.trans = .3; let f = noise3(lp * 15.); s.alb *= .88 + .18 * f; h = f * .004; s.spec = .2; }
    case 15u: { s.emi = s.alb * mix(.35, 3.2, night) * emi; s.trans = .5; }
    case 16u: { let g = noise3(lp * 30.); let f = noise3(lp * 230.); s.alb *= mix(vec3f(1.), vec3f(1.05, .95, .92), g) ; s.trans = .32; s.rough = .56; s.spec = .5; h = f * .0004 * smoothstep(.004, .0008, fw); }
    case 17u: { s.rough = .06; s.spec = 1.; }
    case 18u: { let k = smoothstep(.012, .002, fw); let g = noise3(lp * vec3f(120., 9., 120.)); s.alb *= mix(1., .55 + .85 * g, k); h = g * .0022 * k; s.rough = .60; s.spec = .4; s.trans = .1; }
    case 19u: { let k = smoothstep(.006, .001, fw); let w = sin(uv.x * 1500.) * sin(uv.y * 1500.); let fold = noise3(lp * vec3f(16., 7., 16.)); s.alb *= mix(1., .94 + .07 * w, k) * (.86 + .24 * fold); h = fold * .006 + w * .00015 * k; s.rough = .92; s.spec = .3; s.trans = .16; s.alb += s.alb * pow(1. - max(dot(n, V), 0.), 3.) * .5; }
    case 20u: { let g = noise3(lp * 85.); let g2 = noise3(lp * 14.); s.alb *= .74 + .34 * g2 + .14 * g; h = (g * .0009 + g2 * .003) * smoothstep(.01, .002, fw); s.rough = .5; s.spec = .6; }
    case 21u: { let k = smoothstep(.012, .002, fw); let a = atan2(lp.z, lp.x) * 22.; let w = abs(sin(a)) * .6 + .4 * abs(sin(lp.y * 210. + abs(sin(a)) * 1.6)); s.alb *= mix(.95, .66 + .5 * w, k); h = w * .004 * k; s.rough = .97; s.spec = .15; s.trans = .2; }
    case 22u: { let r = length(lp.xz); let k = smoothstep(.012, .002, fw); let w = sin(r * 420.) * .5 + .5; let z = sin(atan2(lp.z, lp.x) * 60. + floor(r * 67.) * 1.5) * .5 + .5; s.alb *= mix(.92, .7 + .3 * w + .16 * z, k); h = w * .0015 * k; s.rough = .72; s.trans = .15; }
    case 23u: { s.metal = 1.; s.rough = .26; s.alb *= 1.05; s.emi = s.alb * emi * 1.1; }
    case 24u: { let g = noise3(i.wp * 11.); let f = noise3(i.wp * 38.); s.alb *= .62 + .5 * g + .3 * f * near; h = (g * .03 + f * .01 * near) * mid; s.rough = .97; s.spec = .2; }
    case 25u: { let g = noise3(lp * vec3f(70., 9., 70.)); s.alb *= .86 + .24 * g; s.trans = .55; s.rough = .42; s.spec = .55; }
    case 26u: { let q = vec2f(lp.z * 60., lp.y * 60. + .5 * (floor(lp.z * 60.) % 2.)); let d = length(fract(q) - .5); s.alb *= .7 + .6 * smoothstep(.6, .2, d); s.rough = .28; s.spec = 1.; s.metal = .3; h = -d * .002; }
    case 27u: { let q = i.wp; let g = noise3(q * vec3f(.35, .9, .35)) * .5 + noise3(q * vec3f(1.1, 2.3, 1.1)) * .3 + noise3(q * 4.) * .2; let f = noise3(q * 13.); s.alb *= .58 + .74 * g + .16 * f * mid; h = g * .12 + f * .02 * mid; s.rough = .95; s.spec = .3; }
    default: { s.trans = .2; s.spec = .3; }
  }
  let hx = dpdxFine(h); let hy = dpdyFine(h); if (h != 0.) { n = bumpN(n, px, py, hx, hy); }
  // snow settles on anything facing up
  if (ca.a > 0. && i.mat.w > 0u && pat != 6u && pat != 5u && pat != 7u) {
    let m = f32(i.mat.w) / 255.; let g = noise3(i.wp * 1.15) * .65 + noise3(i.wp * 4.3) * .35; var up = i.n.y; if (pat == 4u) { up = i.n.y * .8 + .12; }
    let k = smoothstep(.0, .10, up * .62 - .36 + (ca.a - .5) * .9 + (g - .5) * .85) * smoothstep(.12, .38, up) * m; s.alb = mix(s.alb, vec3f(.80, .84, .91), k); s.ao = mix(s.ao, 1., k * .6); s.trans *= 1. - k * .6; s.rough = mix(s.rough, .7, k); s.spec = mix(s.spec, .5, k); s.metal *= 1. - k; n = normalize(mix(n, i.n, k * .7));
  }
  s.n = n; return select(vec4f(applyFog(shade(s, i.wp), i.wp), 1.), sky, sky.a > 0.);
}
@fragment fn fs(i: VO) -> @location(0) vec4f { return surface(i, 1.); }
struct Leafy { @location(0) c: vec4f, @builtin(sample_mask) m: u32 };
@fragment fn fsLeaf(i: VO) -> Leafy {
  let f = max(fwidth(i.uv.x), fwidth(i.uv.y)); let e = dot(normalize(i.n), normalize(F.cam.xyz - i.wp)); let fe = fwidth(e); var cov = 1.; if (i.mat.y == 4u) { if (i.uv.x < 2.) { if (pink(unpack4x8unorm(insts[i.ii].ca))) { cov = bloom(i.uv, f).x; } else { cov = sprig(i.uv, f).x; } } else if (i.uv.x > 19.) { cov = needles(i.uv, f); } else { let k = noise3(i.wp * 2.6) * .55 + noise3(i.wp * 6.1) * .45; cov = clamp((e * 1.5 + k - .82) / max(fe * 2.5, .12) + .5, 0., 1.); } }   // far crowns get a ragged, leafy outline
  
  // leaves step aside when they stand between the camera and the boy
  let to = i.wp - F.cam.xyz; let dc = length(to); var show = smoothstep(1.2, 2.3, dc); if (F.player.w > 0.) { let ax = F.player.xyz + vec3f(0., 1., 0.) - F.cam.xyz; let L = length(ax); let al = dot(to, ax) / L; if (al < L - .3) { show = min(show, smoothstep(.55, 1.5, length(to - ax / L * al))); } } let sk = u32(clamp(show * 5. - .5 + hash2(i.pos.xy) * .9, 0., 4.)); if (sk == 0u) { discard; }
  if (cov < .12) { discard; } var m = select(0u, 1u, cov > .12) | select(0u, 8u, cov > .37) | select(0u, 4u, cov > .62) | select(0u, 2u, cov > .87); m &= array<u32, 5>(0u, 4u, 9u, 13u, 15u)[sk]; return Leafy(surface(i, f), m);
}
