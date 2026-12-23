//!include common
//!include light
@group(1) @binding(0) var<uniform> view: mat4x4f;
struct VO { @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) col: vec4f };
fn grid(vi: u32, c: vec4f) -> vec3f { let g = vec2f(f32(vi % 33u), f32(vi / 33u)) * c.z + c.xy; let s = F.world.z / F.world.w; return vec3f(F.world.x + g.x * s, cellHeight(vec2i(g)), F.world.y + g.y * s); }
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) c: vec4f) -> VO {
  var o: VO; o.wp = grid(vi, c); let g = vec2i(round((o.wp.xz - F.world.xy) / F.world.z * F.world.w)); let s = F.world.z / F.world.w;
  o.n = normalize(vec3f(cellHeight(g - vec2i(1, 0)) - cellHeight(g + vec2i(1, 0)), 2. * s, cellHeight(g - vec2i(0, 1)) - cellHeight(g + vec2i(0, 1)))); o.col = vec4f(0); o.pos = view * vec4f(o.wp, 1.); return o;
}
@vertex fn vsDepth(@builtin(vertex_index) vi: u32, @location(0) c: vec4f) -> @builtin(position) vec4f { return view * vec4f(grid(vi, c), 1.); }
@vertex fn vsOuter(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f) -> VO { var o: VO; o.wp = p; o.n = n; o.col = vec4f(c, 1.); o.pos = view * vec4f(p, 1.); return o; }
struct Side_ { uv: vec2f, dx: vec2f, dy: vec2f };
@fragment fn fs(i: VO) -> @location(0) vec4f { gPix = i.pos.xy;
  let px = dpdx(i.wp); let py = dpdy(i.wp); let fp = max(length(px), length(py)); let uv = (i.wp.xz - F.world.xy) / F.world.z; let t = textureSample(ground, samp, uv); let p = i.wp.xz;
  var s: Surf; s.n = normalize(i.n); s.rough = .95; s.spec = .22; s.ao = 1.; s.trans = 0.; s.metal = 0.; s.emi = vec3f(0.); s.thin = vec3f(0.); let d = distance(i.wp, F.cam.xyz); var h = 0.; let slope = 1. - s.n.y;
  let near = smoothstep(.022, .005, fp); let mid = smoothstep(.10, .025, fp);     // fade detail finer than a pixel
  if (i.col.a > .5) { // the hills beyond: ridged rock, scree and snow
    let q = i.wp * vec3f(.011, .02, .011); let r1 = 1. - abs(noise3(q) * 2. - 1.); let r2 = 1. - abs(noise3(q * 2.7 + 3.) * 2. - 1.); let r3 = noise3(q * 8.1); let r4 = noise3(q * 23.); let k = r1 * .4 + r2 * .3 + r3 * .2 + r4 * .1; var base = lin(i.col.rgb); let gl = dot(base, vec3f(.3, .59, .11)); let veg = smoothstep(.0, .25, (base.g - base.b) / (base.g + .01)); let wood = smoothstep(.44, .60, noise2(p * .021) * .5 + noise2(p * .067 + 5.) * .3 + noise2(p * .31) * .2) * veg; base = mix(vec3f(gl), base, .62) * mix(1., .52, veg); base = mix(base, vec3f(.030, .046, .020) * (.6 + 1.1 * noise2(p * .55)), wood * .88); let w = smoothstep(.66, .84, i.col.b);
    let rock = smoothstep(.10, .34, slope + (k - .5) * .35); s.alb = mix(base * (.72 + .5 * k), mix(vec3f(.16, .158, .165), vec3f(.30, .285, .27), r3) * (.55 + .8 * k), rock * .85); s.alb = mix(s.alb, vec3f(.80, .84, .92), w * smoothstep(.50, .24, slope + (k - .5) * .5)); h = (r1 * 9. + r2 * 5. + r3 * 2.2 * smoothstep(9., 3., fp) + r4 * .8 * smoothstep(3., 1., fp)) * rock + k * 1.2;
  } else {
    // one surface per pixel; where two meet, the choice is ragged and evens out over frames
    let grass = t.a; let snow = smoothstep(.80, .88, t.b) * smoothstep(.74, .82, t.r); var c = lin(t.rgb); let n0 = noise2(p * .13 + 3.); let n1 = noise2(p * .9); let n2 = noise2(p * 3.7); let n3 = noise2(p * 13.); let rag = n1 * .35 + n2 * .35 + n3 * .3 - .5; let r = ign(9.); let e = (r - .5) * .16;
    let green = smoothstep(.95, 1.12, t.g / max(t.r, .01)); let fall = smoothstep(.98, 1.22, t.r / max(t.g, .01)) * smoothstep(.55, .8, grass); let bare = smoothstep(.60, .30, grass + rag * .55 + e) * (1. - green * step(.2, grass) * .8); var l = TURF; var amp = 1.;
    if (fall * .95 + rag * 1.3 + e > .42) { l = LITTER; } if (bare > .5) { l = select(DIRT, SOIL, dot(t.rgb, vec3f(.3, .59, .11)) < .40); } if (snow + rag * .5 + e > .5) { l = SNOW; } let cliff = slope + rag * .22 + e * .5 - snow * .05 > .29; if (cliff) { l = ROCK; }
    var su = Side_(p, px.xz, py.xz); if (cliff && s.n.y < .78) { if (abs(s.n.x) > abs(s.n.z)) { su = Side_(i.wp.zy, px.zy, py.zy); } else { su = Side_(i.wp.xy, px.xy, py.xy); } } let m = txWild(l, su.uv, su.dx, su.dy);
    let lum = dot(c, vec3f(.3, .59, .11));
    if (l == TURF || l == LITTER) { c = mix(vec3f(lum) * vec3f(1.05, 1., .82), c, .60) * mix(vec3f(.74, .80, .74), vec3f(1.12, 1.04, .94), n0 * .6 + n1 * .4) * .86; c = mix(c, c * vec3f(1.42, 1.08, .76), smoothstep(.52, .78, noise2(p * .21 + 7.) * .7 + n1 * .3) * .7); s.trans = .2; }
    if (l == SNOW) { c = vec3f(.80, .845, .91); s.spec = .5; let sp = hash2(floor(p * 60.)); s.emi = vec3f(1.) * step(.9985, sp) * near * F.sunCol.r * .5; }
    if (l == ROCK) { c = vec3f(.235, .222, .20) * (.7 + .6 * n0); }
    if (l == DIRT) { c = mix(vec3f(lum), c, .62) * (.76 + .42 * n1); }
    c *= m.c; s.rough = m.r; s.ao = m.o; let z = m.n; if (su.uv.x == p.x && su.uv.y == p.y) { s.n = normalize(s.n * sqrt(max(1. - dot(z, z), .04)) + vec3f(z.x, 0., z.y)); } else { s.n = tiltN(s.n, px, py, su.dx, su.dy, z, 1.); }
    s.alb = c;
  }
  let hx = dpdxFine(h); let hy = dpdyFine(h); if (i.col.a > .5) { s.n = bumpN(s.n, px, py, hx, hy); } return vec4f(applyFog(shade(s, i.wp), i.wp), 1.);
}
