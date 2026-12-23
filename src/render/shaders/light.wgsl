@group(2) @binding(0) var shadowTex: texture_depth_2d_array;
@group(2) @binding(1) var shadowCmp: sampler_comparison;

fn vogel(k: f32, n: f32, a: f32) -> vec2f { let r = sqrt((k + .5) / n); let t = k * 2.39996 + a; return vec2f(cos(t), sin(t)) * r; }
/** sun shadow that is sharp where things touch and softer the farther the thing casting it is */
fn shadowAt(wp0: vec3f, n: vec3f) -> f32 {
  let dist = distance(wp0, F.cam.xyz); let fade = smoothstep(F.splits.w * .82, F.splits.w, dist); if (fade >= 1.) { return 1.; } let rnd = ign(0.); let ang = rnd * 6.2832;
  for (var i = 0; i < 3; i++) {
    let texel = F.splits[i]; let p0 = F.shadow[i] * vec4f(wp0, 1.); if (max(abs(p0.x), abs(p0.y)) > .985 - .07 * rnd || p0.z >= 1.) { continue; }   // cascades dissolve into each other
    let wp = wp0 + n * texel * 1.5 + F.sunDir.xyz * texel * .8; let p = F.shadow[i] * vec4f(wp, 1.); let uv = vec2f(p.x * .5 + .5, .5 - p.y * .5); let sz = vec2f(textureDimensions(shadowTex)); let span = 439. + texel * sz.x * .5;
    var near = 0.; var cnt = 0.; let sr = clamp(.10 / texel, 1.5, 9.); for (var k = 0; k < 4; k++) { let q = vec2i(uv * sz + vogel(f32(k), 4., ang) * sr); let z = textureLoad(shadowTex, q, i, 0); if (z < p.z) { near += z; cnt += 1.; } }
    var r = 1.2; if (cnt > 0.) { r = clamp((p.z - near / cnt) * span * .014 / texel, 1., 12.); }
    var s = 0.; for (var k = 0; k < 5; k++) { s += textureSampleCompareLevel(shadowTex, shadowCmp, uv + vogel(f32(k), 5., ang + 1.) * r / sz, i, p.z); }
    return mix(s * .2, 1., fade);
  }
  return 1.;
}
/** one filtered tap: cheap enough for a vertex shader */
fn shadowOne(wp0: vec3f) -> f32 {
  for (var i = 0; i < 3; i++) { let wp = wp0 + F.sunDir.xyz * F.splits[i] * 2.; let p = F.shadow[i] * vec4f(wp, 1.); let uv = vec2f(p.x * .5 + .5, .5 - p.y * .5); if (all(uv > vec2f(.006)) && all(uv < vec2f(.994)) && p.z < 1.) { return textureSampleCompareLevel(shadowTex, shadowCmp, uv, i, p.z); } }
  return 1.;
}
struct Surf { alb: vec3f, n: vec3f, ao: f32, rough: f32, spec: f32, trans: f32, emi: vec3f, metal: f32, thin: vec3f };   // thin: sunlight coming through from behind
const STONE = 0u; const BRICK = 1u; const TILE = 2u; const WOOD = 3u; const PLANK = 4u; const PLASTER = 5u; const ROCK = 6u; const TURF = 7u; const DIRT = 8u; const BARK = 9u; const SOIL = 10u; const COBBLE = 11u; const SNOW = 12u; const STRAW = 13u; const LITTER = 14u;
const SIZES = array<f32, 15>(2.6, 1.35, 1.9, .8, 1.05, 3.2, 3., 1.5, 2.6, .9, 1.7, 2.1, 4., .7, 1.6);
/** a baked surface: c relative colour, n tilt along u and v, r roughness, o crevice shade, h height 0..1 */
struct Tx { c: vec3f, n: vec2f, r: f32, o: f32, h: f32 };
fn tx(layer: u32, uv: vec2f, dx0: vec2f, dy0: vec2f) -> Tx { let k = 1. / SIZES[layer]; let q = k * F.res.x / F.out_.x; let dx = dx0 * q; let dy = dy0 * q; let C = textureSampleGrad(surfC, rep, uv * k, layer, dx, dy); let N = textureSampleGrad(surfN, rep, uv * k, layer, dx, dy); return Tx(C.rgb * C.rgb * 2.5, N.xy * 2. - 1., N.z, N.w, C.a); }
/** the same, with the repeats shuffled so that no pattern shows from afar */
fn txWild(layer: u32, uv: vec2f, dx: vec2f, dy: vec2f) -> Tx { let k = floor(noise2(uv * .42 / SIZES[layer] + 5.) * 9. + ign(7.) * .5) * 1.7; return tx(layer, uv + vec2f(fract(sin(k * 3.1) * 43.7), fract(sin(k * 7.3 + 1.) * 17.9)) * SIZES[layer], dx, dy); }
/** tilt a normal by a baked one, whatever way the picture lies on the surface */
fn tiltN(n: vec3f, px: vec3f, py: vec3f, ux: vec2f, uy: vec2f, t: vec2f, k: f32) -> vec3f { let a = cross(py, n); let b = cross(n, px); let T = a * ux.x + b * uy.x; let B = a * ux.y + b * uy.y; let m = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * sign(dot(px, a)) * k; return normalize(n * sqrt(max(1. - dot(t, t), .04)) + T * (t.x * m) + B * (t.y * m)); }
fn hemi(n: vec3f) -> vec3f { return mix(F.ambGnd.rgb, F.ambSky.rgb, n.y * .5 + .5) + F.sunCol.rgb * .045 * vec3f(1., .95, .82) * clamp(.65 - n.y * .65, 0., 1.); }
fn lamps(alb: vec3f, n: vec3f, wp: vec3f) -> vec3f { var c = vec3f(0.); if (F.sunDir.w > .02) { for (var i = 0; i < i32(F.misc.z); i++) { let l = F.lights[i]; let d = l.xyz - wp; let r2 = dot(d, d); let a = l.w * F.sunDir.w / (1. + r2 * .35) * smoothstep(196., 60., r2); c += alb * vec3f(1.05, .58, .25) * a * clamp(dot(n, d / sqrt(r2 + .01)) * .7 + .3, 0., 1.); } } return c; }
fn shade(s: Surf, wp: vec3f) -> vec3f {
  let dnx = dpdx(s.n); let dny = dpdy(s.n); let kernel = min(.6 * (dot(dnx, dnx) + dot(dny, dny)), .5);   // rough up highlights that are finer than a pixel
  let V = normalize(F.cam.xyz - wp); let L = F.sunDir.xyz; let sh = shadowAt(wp, s.n); let nl = dot(s.n, L); let nv = max(dot(s.n, V), .03);
  let wrap = clamp((nl + s.trans * .5) / (1. + s.trans * .5), 0., 1.); let dif = s.alb * (1. - s.metal); let f0 = mix(vec3f(.08 * s.spec), s.alb, s.metal);
  var c = (dif * wrap + s.thin) * F.sunCol.rgb * sh;
  if (s.trans > .01) { c += dif * mix(dif, vec3f(1.), .12) * F.sunCol.rgb * s.trans * .55 * pow(clamp(dot(-V, L) * .5 + .5, 0., 1.), 3.) * sh; }   // light through leaves, petals, cloth, ears
  c += dif * hemi(s.n) * s.ao;
  let H = normalize(L + V); let nh = max(dot(s.n, H), 0.); let lh = max(dot(L, H), 0.); let a = sqrt(max(s.rough * s.rough * s.rough * s.rough, .00015) + kernel); let q = nh * nh * (a * a - 1.) + 1.;
  let fs = f0 + (1. - f0) * pow(1. - lh, 5.); c += F.sunCol.rgb * fs * min(a * a / (q * q) * .25 / max(lh * lh, .12), mix(30., .5, sqrt(s.rough))) * max(nl, 0.) * sh;
  let r = reflect(-V, s.n); var env = hemi(r); if (s.rough < .72) { env = mix(skyBase(vec3f(r.x, abs(r.y) + .02, r.z)) * mix(.42, 1., smoothstep(-.25, .15, r.y)), env, s.rough); }
  c += env * (f0 + (max(vec3f(1. - s.rough), f0) - f0) * pow(1. - nv, 5.) * mix(.25, .7, sh)) * s.ao * s.ao * mix(1., 2.2, s.metal);
  return clamp(c + lamps(s.alb, s.n, wp) + s.emi, vec3f(0.), vec3f(400.));
}
