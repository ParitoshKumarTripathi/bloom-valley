// Shared declarations. These WGSL files run unchanged on wgpu (Rust) – only the host code changes.
struct Frame {
  viewProj: mat4x4f, invViewProj: mat4x4f, shadow: array<mat4x4f, 3>,
  cam: vec4f,      // xyz, time
  sunDir: vec4f,   // xyz (to sun), night 0..1
  sunCol: vec4f,   // rgb, exposure
  skyTop: vec4f, skyHor: vec4f, ambSky: vec4f, ambGnd: vec4f,
  fog: vec4f,      // rgb, density
  splits: vec4f,   // cascade world texel sizes xyz, shadow fade distance
  res: vec4f,      // w, h, 1/w, 1/h
  wind: vec4f,     // x, z, strength, how near the lens plants give way (m)
  world: vec4f,    // x0, z0, size, cells
  player: vec4f,   // xyz, active
  lens: vec4f,     // focus distance, dof strength, near, tan(fovy/2)
  misc: vec4f,     // aspect, ao strength, light count, saturation
  lights: array<vec4f, 16>,
  prevVP: mat4x4f, // last frame's view, without its sub-pixel shift
  jit: vec4f,      // sub-pixel shift (pixels), frame number, 1 = start over
  out_: vec4f,     // size of the finished picture, first moving instance, -
  hole: vec4f,     // what the camera follows; w: -1 nothing, 0 leaves in front of it give way, up to 1 roofs and walls do too
};
struct Inst { ps: vec4f, sy: f32, param: f32, mesh: u32, flags: u32, q: vec2u, ca: u32, cb: u32 };
struct Style { c: array<vec4f, 6>, k: vec4f, band: vec4f, bandC: array<vec4f, 2>, base: vec4f, pad: vec4f };

@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> insts: array<Inst>;
@group(0) @binding(2) var<storage, read> styles: array<Style>;
@group(0) @binding(3) var<storage, read> heights: array<f32>;
@group(0) @binding(4) var ground: texture_2d<f32>;
@group(0) @binding(5) var samp: sampler;
@group(0) @binding(6) var noiseT: texture_2d<f32>;
@group(0) @binding(7) var noiseS: sampler;
@group(0) @binding(8) var<storage, read> prevI: array<Inst>;
// made at start-up by bake.wgsl and leaves.wgsl
@group(0) @binding(9) var surfC: texture_2d_array<f32>;
@group(0) @binding(10) var surfN: texture_2d_array<f32>;
@group(0) @binding(11) var leafC: texture_2d_array<f32>;
@group(0) @binding(12) var leafN: texture_2d_array<f32>;
@group(0) @binding(13) var rep: sampler;

var<private> gPix: vec2f;   // the pixel being shaded, for noise that averages out over frames
fn ign(k: f32) -> f32 { let p = gPix + 5.588238 * ((F.jit.z + k * 17.) % 64.); return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715)))); }

fn lin(c: vec3f) -> vec3f { return pow(max(c, vec3f(0)), vec3f(2.2)); }
fn hash1(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn hash2(p: vec2f) -> f32 { return hash1(vec3f(p, 7.3)); }
// Smooth value noise from a small random texture: green holds the same picture one z-slice up. Gathered and blended by hand, because
// hardware filtering only has 8 bits of fraction and that shows as steps in bumps.
fn quad(t: vec4f, u: vec2f) -> f32 { return mix(mix(t.w, t.z, u.x), mix(t.x, t.y, u.x), u.y); }
fn noise3(p: vec3f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f); let c = (i.xy + vec2f(37., 113.) * i.z + 1.) / 256.; return mix(quad(textureGather(0, noiseT, noiseS, c), u.xy), quad(textureGather(1, noiseT, noiseS, c), u.xy), u.z); }
fn noise2(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return quad(textureGather(0, noiseT, noiseS, (i + 1.) / 256.), f * f * (3. - 2. * f)); }
fn fbm2(p0: vec2f) -> f32 { var p = p0; var s = 0.; var a = .5; for (var i = 0; i < 5; i++) { s += a * noise2(p); p = p * 2.03 + vec2f(13.1, 7.7); a *= .5; } return s; }
fn qrot(q: vec4f, v: vec3f) -> vec3f { let t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn cellHeight(i: vec2i) -> f32 { let n = i32(F.world.w) + 1; let c = clamp(i, vec2i(0), vec2i(n - 1)); return heights[u32(c.y * n + c.x)]; }
fn heightAt(xz: vec2f) -> f32 { let g = (xz - F.world.xy) / F.world.z * F.world.w; let i = vec2i(floor(g)); let f = fract(g); return mix(mix(cellHeight(i), cellHeight(i + vec2i(1, 0)), f.x), mix(cellHeight(i + vec2i(0, 1)), cellHeight(i + vec2i(1, 1)), f.x), f.y); }

/** tilt a normal by a height field, from screen-space derivatives (Mikkelsen) */
fn bumpN(n: vec3f, px: vec3f, py: vec3f, hx: f32, hy: f32) -> vec3f { let r1 = cross(py, n); let r2 = cross(n, px); let det = dot(px, r1); return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2) + n * 1e-9); }
/** rounded pebbles: x height 0..1, y random per stone */
fn pebbles(p: vec2f) -> vec2f { let i = floor(p); let f = fract(p); var d1 = 9.; var d2 = 9.; var id = 0.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = vec2f(f32(x), f32(y)); let h = hash2(i + g); let o = g + vec2f(h, fract(h * 57.31)) * .8 + .1 - f; let d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) { d2 = d; } } } return vec2f(clamp((sqrt(d2) - sqrt(d1)) * 2.2, 0., 1.), fract(id * 91.7)); }
fn skyBase(d: vec3f) -> vec3f {
  let h = clamp(d.y, 0., 1.); var c = mix(F.skyHor.rgb, F.skyTop.rgb, 1. - exp(-h * 2.9)); c = mix(c, F.skyTop.rgb * .66, smoothstep(.25, 1., h)); return c;
}
fn skyColor(d: vec3f) -> vec3f { let sd = max(dot(d, F.sunDir.xyz), 0.); return skyBase(d) + F.sunCol.rgb * (pow(sd, 900.) * 6. + pow(sd, 60.) * .10 + pow(sd, 8.) * .045); }
fn applyFog(c: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz; let d = length(v); let dir = v / d;
  let hz = exp(-max(wp.y - 30., 0.) * .006);
  var f = 1. - exp(-F.fog.w * max(d - 150., 0.) * hz);
  let m = noise2(wp.xz * .011 + F.cam.w * .006) * noise2(wp.xz * .004 + 9.);          // drifting banks of mist
  f = max(f, .5 * smoothstep(.2, .55, m) * smoothstep(330., 640., d) * exp(-max(wp.y - 48., 0.) * .024));
  let warm = pow(max(dot(dir, F.sunDir.xyz), 0.), 4.);
  return mix(c, F.fog.rgb + F.sunCol.rgb * .08 * warm, clamp(f, 0., .9));
}
