//!include common
//!include light
// Every blade is made here from its tile and number: nothing is stored. Seven vertices, thinned and widened with distance.
@group(1) @binding(0) var<uniform> view: mat4x4f;
struct VO { @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) col: vec3f, @location(3) t: vec2f };
const TOTAL = 6000.; const REACH = 62.;
fn pcg(v0: vec3u) -> vec3f { var v = v0 * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u); v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3f(v >> vec3u(8u)) / 16777216.; }
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) tile: vec4f) -> VO {
  var o: VO; o.pos = vec4f(0., 0., -1., 1.); let b = vi / 7u; let k = vi % 7u; let r = pcg(vec3u(bitcast<vec2u>(vec2i(tile.xy)), b)); let xz = tile.xy + r.xy * 4.; let d = distance(xz, F.cam.xz);
  let keep = clamp(pow(6. / max(d, 1.), 1.5), 0., 1.); let rank = f32(b) / TOTAL; let grow = clamp((keep - rank) / (keep * .3), 0., 1.) * smoothstep(REACH, REACH * .72, d); if (grow <= 0.) { return o; }
  let g = textureSampleLevel(ground, samp, (xz - F.world.xy) / F.world.z, 0.); if (g.a < .5 + r.z * .42) { return o; } let fall = smoothstep(.98, 1.22, g.r / max(g.g, .01)); if (fract(r.x * 91.7) < fall * mix(.25, .80, smoothstep(.35, .65, noise2(xz * .5 + 30.)))) { return o; }
  let r2 = pcg(vec3u(b, bitcast<vec2u>(vec2i(tile.yx)) + 77u)); let patch_ = noise2(xz * .33) * .7 + noise2(xz * 1.4) * .3; let y0 = heightAt(xz); let tall = smoothstep(.86, .9, g.a) * smoothstep(.96, .92, g.a);
  let H = .84 * (.07 + .17 * patch_ * (.55 + .9 * r2.x) + .10 * tall * r2.x) * grow * mix(1., 1.35, smoothstep(12., 40., d)); let v = f32(k / 2u) / 3.; let sd = select(f32(k & 1u) * 2. - 1., 0., k == 6u); let a = r2.y * 6.2832; let lean = vec2f(cos(a), sin(a));
  let gust = noise2(xz * .14 - F.wind.xy * F.cam.w * .55) * 1.25 - .25; let fl = sin(F.cam.w * 2.6 + xz.x * 1.7 + xz.y * 2.1 + r2.z * 3.); let bend = lean * (.25 + .55 * r2.z) + F.wind.xy * (gust * .75 + fl * .07);
  var w = vec3f(xz.x, y0, xz.y); let q = v * v; w += vec3f(bend.x, 0., bend.y) * H * q * .8; w.y += H * (v - q * .16 * length(bend));
  if (F.player.w > 0.) { let e = w - F.player.xyz; let l = length(e.xz); if (l < .55 && abs(e.y) < 1.) { let f = (1. - l / .55) * v; w += vec3f(e.x / (l + .04) * .16, -H * .75, e.z / (l + .04) * .16) * f; } }
  let toCam = normalize(F.cam.xz - xz + vec2f(1e-4)); let side = normalize(mix(vec2f(-lean.y, lean.x), vec2f(-toCam.y, toCam.x) * sign(dot(vec2f(-toCam.y, toCam.x), vec2f(-lean.y, lean.x)) + 1e-4), .6)); let wide = (.0052 + .0036 * r2.x) * min(1. / sqrt(keep), 4.6) * (1. - q * .75);
  w += vec3f(side.x, 0., side.y) * sd * wide; o.wp = w; o.pos = view * vec4f(w, 1.); let s = F.world.z / F.world.w; let gi = vec2i(floor((xz - F.world.xy) / s)); let up = normalize(vec3f(cellHeight(gi) - cellHeight(gi + vec2i(1, 0)), s, cellHeight(gi) - cellHeight(gi + vec2i(0, 1))));
  o.n = normalize(up + vec3f(side.x * sd * .45 + bend.x * .35, 0., side.y * sd * .45 + bend.y * .35)); let c = lin(g.rgb); let dry = step(.90 - .16 * smoothstep(.5, .75, noise2(xz * .21 + 7.)), r2.z); o.col = mix(mix(vec3f(dot(c, vec3f(.3, .59, .11))) * vec3f(1.05, 1., .80), c, .60) * mix(vec3f(.56, .68, .58), vec3f(1.26, 1.14, .92), r2.x * .7 + patch_ * .3), vec3f(.34, .275, .15), dry * .8); o.t = vec2f(v, shadowOne(w + vec3f(0., .03, 0.))); return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let v = i.t.x; let V = normalize(F.cam.xyz - i.wp); let L = F.sunDir.xyz; let n = normalize(i.n); let alb = i.col * mix(.58, 1.22, v); let sh = i.t.y; var c = alb * F.sunCol.rgb * clamp((dot(n, L) + .25) / 1.25, 0., 1.) * sh; c += alb * i.col * F.sunCol.rgb * 1.6 * v * pow(clamp(dot(-V, L) * .5 + .5, 0., 1.), 4.) * sh;
  c += alb * hemi(n) * mix(.55, 1.05, v); let H = normalize(L + V); c += F.sunCol.rgb * .028 * pow(max(dot(n, H), 0.), 22.) * v * sh; return vec4f(c + lamps(alb, n, i.wp), 1.);
}
