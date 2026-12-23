@group(2) @binding(0) var shadowTex: texture_depth_2d_array;
@group(2) @binding(1) var shadowCmp: sampler_comparison;

fn shadowAt(wp0: vec3f, n: vec3f) -> f32 {
  let dist = distance(wp0, F.cam.xyz); let fade = smoothstep(F.splits.w * .82, F.splits.w, dist); if (fade >= 1.) { return 1.; }
  for (var i = 0; i < 3; i++) {
    let texel = F.splits[i]; let wp = wp0 + n * texel * 1.6 + F.sunDir.xyz * texel * .6;
    let p = F.shadow[i] * vec4f(wp, 1.); let uv = vec2f(p.x * .5 + .5, .5 - p.y * .5);
    if (all(uv > vec2f(.006)) && all(uv < vec2f(.994)) && p.z < 1.) {
      let r = clamp(.045 / texel, .8, 2.) / vec2f(textureDimensions(shadowTex)); let e = vec2f(r.x, -r.y);
      let s = textureSampleCompareLevel(shadowTex, shadowCmp, uv + r, i, p.z) + textureSampleCompareLevel(shadowTex, shadowCmp, uv - r, i, p.z) + textureSampleCompareLevel(shadowTex, shadowCmp, uv + e, i, p.z) + textureSampleCompareLevel(shadowTex, shadowCmp, uv - e, i, p.z);
      return mix(s * .25, 1., fade);
    }
  }
  return 1.;
}
/** one filtered tap: cheap enough for a vertex shader */
fn shadowOne(wp0: vec3f) -> f32 {
  for (var i = 0; i < 3; i++) { let wp = wp0 + F.sunDir.xyz * F.splits[i] * 2.; let p = F.shadow[i] * vec4f(wp, 1.); let uv = vec2f(p.x * .5 + .5, .5 - p.y * .5); if (all(uv > vec2f(.006)) && all(uv < vec2f(.994)) && p.z < 1.) { return textureSampleCompareLevel(shadowTex, shadowCmp, uv, i, p.z); } }
  return 1.;
}
struct Surf { alb: vec3f, n: vec3f, ao: f32, rough: f32, spec: f32, trans: f32, emi: vec3f, metal: f32 };
fn hemi(n: vec3f) -> vec3f { return mix(F.ambGnd.rgb, F.ambSky.rgb, n.y * .5 + .5) + F.sunCol.rgb * .045 * vec3f(1., .95, .82) * clamp(.65 - n.y * .65, 0., 1.); }
fn lamps(alb: vec3f, n: vec3f, wp: vec3f) -> vec3f { var c = vec3f(0.); if (F.sunDir.w > .02) { for (var i = 0; i < i32(F.misc.z); i++) { let l = F.lights[i]; let d = l.xyz - wp; let r2 = dot(d, d); let a = l.w * F.sunDir.w / (1. + r2 * .35) * smoothstep(196., 60., r2); c += alb * vec3f(1.05, .58, .25) * a * clamp(dot(n, d / sqrt(r2 + .01)) * .7 + .3, 0., 1.); } } return c; }
fn shade(s: Surf, wp: vec3f) -> vec3f {
  let dnx = dpdx(s.n); let dny = dpdy(s.n); let kernel = min(.6 * (dot(dnx, dnx) + dot(dny, dny)), .5);   // rough up highlights that are finer than a pixel
  let V = normalize(F.cam.xyz - wp); let L = F.sunDir.xyz; let sh = shadowAt(wp, s.n); let nl = dot(s.n, L); let nv = max(dot(s.n, V), .03);
  let wrap = clamp((nl + s.trans * .5) / (1. + s.trans * .5), 0., 1.); let dif = s.alb * (1. - s.metal); let f0 = mix(vec3f(.08 * s.spec), s.alb, s.metal);
  var c = dif * F.sunCol.rgb * wrap * sh;
  if (s.trans > .01) { c += dif * mix(dif, vec3f(1.), .12) * F.sunCol.rgb * s.trans * .55 * pow(clamp(dot(-V, L) * .5 + .5, 0., 1.), 3.) * sh; }   // light through leaves, petals, cloth, ears
  c += dif * hemi(s.n) * s.ao;
  let H = normalize(L + V); let nh = max(dot(s.n, H), 0.); let lh = max(dot(L, H), 0.); let a = sqrt(max(s.rough * s.rough * s.rough * s.rough, .00015) + kernel); let q = nh * nh * (a * a - 1.) + 1.;
  let fs = f0 + (1. - f0) * pow(1. - lh, 5.); c += F.sunCol.rgb * fs * min(a * a / (q * q) * .25 / max(lh * lh, .12), mix(30., .5, sqrt(s.rough))) * max(nl, 0.) * sh;
  let r = reflect(-V, s.n); var env = hemi(r); if (s.rough < .72) { env = mix(skyBase(vec3f(r.x, abs(r.y) + .02, r.z)) * mix(.42, 1., smoothstep(-.25, .15, r.y)), env, s.rough); }
  c += env * (f0 + (max(vec3f(1. - s.rough), f0) - f0) * pow(1. - nv, 5.) * mix(.25, .7, sh)) * s.ao * s.ao * mix(1., 2.2, s.metal);
  return clamp(c + lamps(s.alb, s.n, wp) + s.emi, vec3f(0.), vec3f(400.));
}
