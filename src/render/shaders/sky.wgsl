//!include common
struct VO { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return VO(vec4f(p, 0., 1.), p); }
// Fair-weather cumulus: a layer 700 to 1150 m up, walked through in a few steps whose offsets change every frame.
fn puffy(p: vec3f, fine: bool) -> f32 {
  let q = p.xz * .00052 + F.cam.w * .0011; let big = noise2(q * .55 + 3.) * .55 + noise2(q * 1.7) * .45; let h = (p.y - 700.) / 450.; let c = noise2(q * 4.3 + 11.) * .6 + noise2(q * 9.7) * .4; var d = big * .72 + c * .36 - .635 - .34 * h * h - .30 * smoothstep(.12, 0., h);
  if (fine && d > -.12) { d += (noise3(p * .0105) - .5) * .20 + (noise3(p * .031) - .5) * .10; } return clamp(d * 5.5, 0., 1.);
}
fn cumulus(d: vec3f) -> vec4f {
  let fade = smoothstep(.035, .13, d.y); if (fade <= 0.) { return vec4f(0.); } let a = 700. / d.y; let b = min(1150. / d.y, a + 2600.); let st = (b - a) / 12.; var t = a + st * ign(21.); var col = vec3f(0.); var tr = 1.; let sd = dot(d, F.sunDir.xyz); let rim = .55 + 1.1 * pow(max(sd, 0.), 6.);
  for (var k = 0; k < 12; k++) { let p = d * t + vec3f(F.cam.x, 0., F.cam.z); let q = puffy(p, true); if (q > .01) { let sh = puffy(p + F.sunDir.xyz * 110., false) + puffy(p + F.sunDir.xyz * 260., false) * .8; let up = clamp((p.y - 700.) / 450., 0., 1.); let lit = exp(-sh * 1.5) * (1. - .35 * exp(-q * 5.)); let c = F.sunCol.rgb * (.66 * lit * rim + .10) + F.ambSky.rgb * mix(.70, 1.10, up); let al = 1. - exp(-q * st * .011); col += c * al * tr; tr *= 1. - al; if (tr < .02) { break; } } t += st; }
  let o = 1. - tr; col *= 1. - .80 * F.sunDir.w; return vec4f(mix(col, F.skyHor.rgb * .92 * o, .42 * exp(-d.y * 6.)), o) * fade;
}
@fragment fn fs(i: VO) -> @location(0) vec4f { gPix = i.pos.xy;
  let w = F.invViewProj * vec4f(i.ndc, .5, 1.); let d = normalize(w.xyz / w.w - F.cam.xyz); var c = skyColor(d);
  if (d.y > .0) {
    let p = d.xz / (d.y + .16); let s = vec2f(p.x * .45 + p.y * .32, p.y * 1.5 - p.x * .55) + F.cam.w * .0015; let ci = fbm2(s * 1.7 + fbm2(s * .7) * .8);
    c = mix(c, F.skyHor.rgb * 1.02, smoothstep(.50, .95, ci) * .30 * smoothstep(.03, .2, d.y) * (1. - F.sunDir.w * .8)); let k = cumulus(d); c = c * (1. - k.a) + k.rgb; let clear_ = 1. - k.a;
    if (F.sunDir.w > .05) { let g = floor(d * 210.); let h = hash1(g); c += vec3f(.9, .95, 1.) * step(.996, h) * smoothstep(.5, .05, length((fract(d * 210.) - .5) - dot(fract(d * 210.) - .5, d) * d) / (.35 + .65 * fract(h * 7919.))) * (0.5 + .5 * sin(F.cam.w * 2. + h * 900.)) * F.sunDir.w * smoothstep(.03, .2, d.y) * 1.7 * clear_;
      let m = normalize(vec3f(.42, .34, -.84)); let md = dot(d, m); c += vec3f(1., .95, .8) * (smoothstep(.99915, .9993, md) * 2.2 + pow(max(md, 0.), 300.) * .3) * F.sunDir.w * clear_; }
  }
  return vec4f(c, 1.);
}
