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
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let px = dpdx(i.wp); let py = dpdy(i.wp); let fp = max(length(px), length(py)); let uv = (i.wp.xz - F.world.xy) / F.world.z; let t = textureSample(ground, samp, uv); let p = i.wp.xz;
  var s: Surf; s.n = normalize(i.n); s.rough = .95; s.spec = .22; s.ao = 1.; s.trans = 0.; s.metal = 0.; s.emi = vec3f(0.); let d = distance(i.wp, F.cam.xyz); var h = 0.; let slope = 1. - s.n.y;
  let near = smoothstep(.022, .005, fp); let mid = smoothstep(.10, .025, fp);     // fade detail finer than a pixel
  let rk = noise3(i.wp * vec3f(.22, .7, .22)) * .45 + noise3(i.wp * vec3f(.9, 2.1, .9)) * .35 + noise3(i.wp * 3.7) * .2;
  if (i.col.a > .5) { // the hills beyond: ridged rock, scree and snow
    let q = i.wp * vec3f(.011, .02, .011); let r1 = 1. - abs(noise3(q) * 2. - 1.); let r2 = 1. - abs(noise3(q * 2.7 + 3.) * 2. - 1.); let r3 = noise3(q * 8.1); let r4 = noise3(q * 23.); let k = r1 * .4 + r2 * .3 + r3 * .2 + r4 * .1; let base = lin(i.col.rgb); let w = smoothstep(.66, .84, i.col.b);
    let rock = smoothstep(.10, .34, slope + (k - .5) * .35); s.alb = mix(base * (.72 + .5 * k), mix(vec3f(.20, .195, .215), vec3f(.34, .315, .31), r3) * (.55 + .8 * k), rock * .85); s.alb = mix(s.alb, vec3f(.80, .84, .92), w * smoothstep(.50, .24, slope + (k - .5) * .5)); h = (r1 * 9. + r2 * 5. + r3 * 2.2 * smoothstep(9., 3., fp) + r4 * .8 * smoothstep(3., 1., fp)) * rock + k * 1.2;
  } else {
    let grass = t.a; let snow = smoothstep(.80, .88, t.b) * smoothstep(.74, .82, t.r); var c = lin(t.rgb); let n1 = noise2(p * 2.1); let n2 = noise2(p * 7.7); let n3 = noise2(p * 23.); let g = n1 * .5 + n2 * .3 + n3 * .2;
    let bare = (1. - smoothstep(.14, .5, grass)) * (1. - snow); let sand = 1. - smoothstep(.02, .07, grass);
    // turf: mottled, darker at the roots, broken by clover and dry patches
    c = mix(c, c * mix(vec3f(1.), mix(vec3f(.62, .72, .55), vec3f(1.20, 1.12, .92), g), .35 + .65 * mid), 1. - bare);
    c = mix(c, c * vec3f(1.25, 1.08, .72), smoothstep(.55, .8, noise2(p * .31 + 7.)) * .5 * (1. - bare) * (1. - snow)); c = mix(vec3f(dot(c, vec3f(.3, .59, .11))), c, mix(.86, 1., bare));
    if (bare > .02) { // packed earth with stones pressed into it; plain sand along the water
      var e = c * (.70 + .38 * g + .20 * (n3 - .5) * mid); if (mid > 0.) { let warp = vec2f(noise2(p * 3.1), noise2(p * 3.1 + 40.)) * .5; let a = pebbles(p * 4.3 + warp); let b = pebbles(p * 12. + warp * 3.); let on = smoothstep(.50, .66, noise2(p * .9 + 11.) * .5 + a.y * .5) * (1. - sand * .75); let st = smoothstep(.12, .55, a.x) * on; let sb = smoothstep(.15, .6, b.x) * step(.55, b.y) * (1. - st) * near;
        e = mix(e, e * mix(vec3f(.74, .72, .72), vec3f(1.24, 1.20, 1.14), a.y), st * mid * .8); e *= mix(1., .80 + .5 * b.y, sb); h += bare * (st * .010 * mid + sb * .005); }
      c = mix(c, e, bare); h += bare * (n2 * .010 + n3 * .003 * near) * mid;
    }
    if (snow > .02) { c = mix(c, vec3f(.80, .84, .91) * (.93 + .09 * n1), snow); h += snow * (n1 * .05 + n2 * .012) * mid; s.spec = mix(s.spec, .5, snow); s.rough = mix(s.rough, .68, snow); let sp = hash2(floor(p * 34.)); s.emi = vec3f(1.) * step(.998, sp) * near * F.sunCol.rgb.r * .35 * snow; }
    h += (1. - bare) * (1. - snow) * (n2 * .04 + n3 * .015 * near) * mid; let cl = smoothstep(.20, .40, slope + (rk - .5) * .28) * (1. - snow * .4); c = mix(c, vec3f(.25, .235, .21) * (.55 + 1. * rk), cl); h = mix(h, rk * .45 * smoothstep(.6, .15, fp), cl);
    s.alb = c; s.trans = .18 * grass * (1. - cl);
  }
  let hx = dpdxFine(h); let hy = dpdyFine(h); s.n = bumpN(s.n, px, py, hx, hy); return vec4f(applyFog(shade(s, i.wp), i.wp), 1.);
}
