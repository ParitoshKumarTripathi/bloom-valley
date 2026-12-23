//!include common
@group(1) @binding(0) var<uniform> view: mat4x4f;
@group(2) @binding(1) var deep_: texture_depth_multisampled_2d;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) c: vec4f, @location(2) wp: vec3f, @location(3) @interpolate(flat) seed: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) p: vec4f, @location(1) c: vec4f, @location(2) k: vec4f) -> VO {
  let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let f = normalize(F.cam.xyz - p.xyz); let r = normalize(cross(vec3f(0, 1, 0), f)); let u = cross(f, r); let s = sin(k.y); let co = cos(k.y); let z = vec2f(q.x * co - q.y * s, q.x * s + q.y * co);
  let size = p.w * select(1., clamp(distance(F.cam.xyz, p.xyz) * .22, .15, 1.), k.x > 1.5 && k.x < 2.5); let w = p.xyz + (r * z.x + u * z.y) * size; return VO(view * vec4f(w, 1.), q, c, w, k.xy);
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let r = length(i.uv); if (r > 1.) { discard; } var cov = 0.; var zb = 0.; for (var k = 0; k < 4; k++) { let d = textureLoad(deep_, vec2i(i.pos.xy), k); cov += .25 * step(d, i.pos.z); zb = max(zb, d); } if (cov == 0.) { discard; } if (i.seed.x > 2.5) { // a billow of a fair-weather cloud
    let n = noise2(i.uv * 1.6 + i.seed.y * 7.) * .5 + noise2(i.uv * 3.9 + i.seed.y * 3.) * .3 + noise2(i.uv * 9. - i.seed.y) * .2; let a = smoothstep(.98, .42, r + (n - .5) * .95) * cov * .85; if (a < .01) { discard; }
    let f = normalize(F.cam.xyz - i.wp); let R = normalize(cross(vec3f(0, 1, 0), f)); let U = cross(f, R); let N = normalize(R * i.uv.x + U * i.uv.y + f * sqrt(max(1. - r * r, .02)) + (n - .5) * .9 * U); let l = clamp(dot(N, F.sunDir.xyz) * .42 + .5, 0., 1.) * mix(.55, 1., i.c.a); let c = mix(F.ambSky.rgb * 1.15 + F.fog.rgb * .25, F.sunCol.rgb * .46 + F.ambSky.rgb * .55, smoothstep(.12, .9, l + (n - .5) * .3)); return vec4f(mix(c, F.skyHor.rgb, .16) * a, a); }
  if (i.seed.x > 1.5) { let e = length(i.uv * vec2f(1., 1.7)); if (e > 1.) { discard; } return vec4f(i.c.rgb * i.c.rgb * (F.sunCol.rgb * .32 + F.ambSky.rgb * .8), 1.) * min(i.c.a * 1.6, 1.) * cov; }
  if (i.seed.x > .5) { let a = pow(1. - r, 2.2) * i.c.a * cov; return vec4f(i.c.rgb * a * 2.5, 0.); }      // spark: additive (premultiplied, a = 0)
  let n = noise2(i.uv * 2.2 + i.seed.y * 9.) * .6 + noise2(i.uv * 5. + i.seed.y * 5.) * .4; let a = smoothstep(1., .25, r + (n - .5) * .75) * i.c.a * cov * clamp((F.lens.z / max(zb, 1e-6) - F.lens.z / i.pos.z) * 1.4, 0., 1.);
  let N = vec3f(0., 1., 0.) * (i.uv.y * .4 + .6); let l = .55 + .45 * clamp(i.uv.y * .5 + .5 + (n - .5) * .5, 0., 1.); let c = i.c.rgb * (F.sunCol.rgb * .42 * l * N.y + F.ambSky.rgb * .95); return vec4f(applyFog(c, i.wp) * a, a);
}
