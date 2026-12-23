//!include common
struct VO { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return VO(vec4f(p, 0., 1.), p); }
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let w = F.invViewProj * vec4f(i.ndc, .5, 1.); let d = normalize(w.xyz / w.w - F.cam.xyz); var c = skyColor(d);
  if (d.y > .0) {
    let p = d.xz / (d.y + .16); let s = vec2f(p.x * .45 + p.y * .32, p.y * 2.3 - p.x * .55) + F.cam.w * .0015; let ci = fbm2(s * 1.7 + fbm2(s * .7) * .8);
    c = mix(c, mix(F.skyHor.rgb, F.sunCol.rgb * .30 + F.ambSky.rgb * .5, .6) * 1.05, smoothstep(.46, .86, ci) * .55 * smoothstep(.015, .07, d.y) * (1. - F.sunDir.w * .8));
    if (F.sunDir.w > .05) { let g = floor(d * 210.); let h = hash1(g); c += vec3f(.9, .95, 1.) * step(.996, h) * smoothstep(.5, .05, length((fract(d * 210.) - .5) - dot(fract(d * 210.) - .5, d) * d) / (.35 + .65 * fract(h * 7919.))) * (0.5 + .5 * sin(F.cam.w * 2. + h * 900.)) * F.sunDir.w * smoothstep(.03, .2, d.y) * 1.7;
      let m = normalize(vec3f(.42, .34, -.84)); let md = dot(d, m); c += vec3f(1., .95, .8) * (smoothstep(.99915, .9993, md) * 2.2 + pow(max(md, 0.), 300.) * .3) * F.sunDir.w; }
  }
  return vec4f(c, 1.);
}
