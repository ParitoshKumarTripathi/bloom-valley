//!include common
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return VO(vec4f(p.x * 2. - 1., 1. - p.y * 2., 0., 1.), p); }
@group(1) @binding(0) var src: texture_2d<f32>;
@group(1) @binding(1) var clampS: sampler;
@group(1) @binding(2) var depthT: texture_depth_2d;
@group(1) @binding(3) var aoT: texture_2d<f32>;
@group(1) @binding(4) var b0: texture_2d<f32>;
@group(1) @binding(5) var b1: texture_2d<f32>;
@group(1) @binding(6) var hist: texture_2d<f32>;
@group(1) @binding(7) var velT: texture_2d<f32>;
@group(1) @binding(8) var b3: texture_2d<f32>;
@group(1) @binding(9) var b4: texture_2d<f32>;

fn zAt(p: vec2i) -> f32 { let d = textureLoad(depthT, clamp(p, vec2i(0), vec2i(textureDimensions(depthT)) - 1), 0); return F.lens.z / max(d, 1e-6); }
fn posAt(p: vec2i, z: f32) -> vec3f { let uv = (vec2f(p) + .5) * F.res.zw * 2. - 1.; return vec3f(uv.x * F.lens.w * F.misc.x, -uv.y * F.lens.w, -1.) * z; }
@fragment fn ao(i: VO) -> @location(0) vec4f {
  let p = vec2i(i.uv * F.res.xy); let z = zAt(p); if (z > 900.) { return vec4f(1., z, 0., 0.); } let P = posAt(p, z);
  let zl = zAt(p - vec2i(2, 0)); let zr = zAt(p + vec2i(2, 0)); let zu = zAt(p - vec2i(0, 2)); let zd = zAt(p + vec2i(0, 2));
  var dx = posAt(p + vec2i(2, 0), zr) - P; if (abs(zl - z) < abs(zr - z)) { dx = P - posAt(p - vec2i(2, 0), zl); } var dy = posAt(p + vec2i(0, 2), zd) - P; if (abs(zu - z) < abs(zd - z)) { dy = P - posAt(p - vec2i(0, 2), zu); }
  let N = normalize(cross(dy, dx)); let R = clamp(z * .016, .22, 3.2); let rp = R / (z * F.lens.w) * F.res.y * .5; gPix = i.pos.xy; let a0 = ign(2.) * 6.2832; var o = 0.;
  for (var k = 0; k < 12; k++) { let r = sqrt((f32(k) + .5) / 12.); let a = a0 + f32(k) * 2.39996; let q = p + vec2i(vec2f(cos(a), sin(a)) * r * rp); let zq = zAt(q); let v = posAt(q, zq) - P; let l = length(v); o += max(dot(N, v) / (l + 1e-4) - .10, 0.) * smoothstep(R * 1.6, R * .3, l); }
  return vec4f(clamp(1. - o / 12. * 2.3, 0., 1.), z, 0., 0.);
}
@fragment fn aoBlur(i: VO) -> @location(0) vec4f { let px = 1. / vec2f(textureDimensions(src)); let c = textureSampleLevel(src, clampS, i.uv, 0.); var s = 0.; var w = 0.; for (var a = -2; a < 2; a++) { for (var b = -2; b < 2; b++) { let t = textureLoad(src, clamp(vec2i(i.pos.xy) + vec2i(a, b), vec2i(0), vec2i(textureDimensions(src)) - 1), 0); let k = 1. / (.02 + abs(t.y - c.y) / c.y * 8.); s += t.x * k; w += k; } } return vec4f(s / w + px.x * 0., c.y, 0., 0.); }
// ---- building the picture up over time ----
fn squash(c: vec3f) -> vec3f { let e = max(c, vec3f(0.)) * F.sunCol.w; return e / (1. + max(e.x, max(e.y, e.z))); }
fn unsquash(c: vec3f) -> vec3f { return max(c, vec3f(0.)) / max(1. - max(c.x, max(c.y, c.z)), .004) / F.sunCol.w; }
fn ycc(c: vec3f) -> vec3f { return vec3f(dot(c, vec3f(.25, .5, .25)), dot(c, vec3f(.5, 0., -.5)), dot(c, vec3f(-.25, .5, -.25))); }
fn rgbOf(c: vec3f) -> vec3f { let t = c.x - c.z; return vec3f(t + c.y, c.x + c.z, t - c.y); }
/** what was here last frame, sampled sharply (Catmull-Rom in five taps) */
fn before(uv: vec2f) -> vec4f {
  let sz = F.out_.xy; let p = uv * sz; let c = floor(p - .5) + .5; let f = p - c; let w0 = f * (-.5 + f * (1. - .5 * f)); let w1 = 1. + f * f * (-2.5 + 1.5 * f); let w2 = f * (.5 + f * (2. - 1.5 * f)); let w3 = f * f * (-.5 + .5 * f);
  let w12 = w1 + w2; let t0 = (c - 1.) / sz; let t3 = (c + 2.) / sz; let t12 = (c + w2 / w12) / sz; let S = array<vec3f, 5>(vec3f(t12.x, t0.y, w12.x * w0.y), vec3f(t0.x, t12.y, w0.x * w12.y), vec3f(t12, w12.x * w12.y), vec3f(t3.x, t12.y, w3.x * w12.y), vec3f(t12.x, t3.y, w12.x * w3.y));
  var s = vec3f(0.); var w = 0.; var n = 0.; for (var k = 0; k < 5; k++) { let t = textureSampleLevel(hist, clampS, S[k].xy, 0.); s += squash(t.rgb) * S[k].z; w += S[k].z; if (k == 2) { n = t.a; } } return vec4f(max(s / w, vec3f(0.)), n);
}
@fragment fn taa(i: VO) -> @location(0) vec4f {
  let ip = i.uv * F.res.xy; let hi = vec2i(F.res.xy) - 1; let c0 = vec2i(floor(ip + F.jit.xy)); var sum = vec3f(0.); var sw = 0.; var m1 = vec3f(0.); var m2 = vec3f(0.); var conf = 0.; var dz = -1.; var dp = c0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let p = clamp(c0 + vec2i(x, y), vec2i(0), hi); let o = vec2f(c0 + vec2i(x, y)) + .5 - F.jit.xy - ip; let w = exp(-2.29 * dot(o, o)); let ao = mix(1., textureLoad(aoT, p / 2, 0).x, F.misc.y); let c = ycc(squash(textureLoad(src, p, 0).rgb * pow(vec3f(ao), vec3f(1., 1.06, 1.08))));
    sum += c * w; sw += w; m1 += c; m2 += c * c; conf = max(conf, w); let d = textureLoad(depthT, p, 0); if (d > dz) { dz = d; dp = p; } } }
  let cur = sum / sw; m1 /= 9.; let sd = sqrt(max(m2 / 9. - m1 * m1, vec3f(0.)));
  // where was this bit of the world a frame ago?
  var mv = textureLoad(velT, dp, 0).xy; if (mv.x > 50.) { let uv = (vec2f(dp) + .5) * F.res.zw; let w = F.invViewProj * vec4f(uv.x * 2. - 1., 1. - uv.y * 2., max(dz, 1e-6), 1.); let q = F.prevVP * vec4f(w.xyz / w.w, 1.); mv = vec2f(q.x / q.w * .5 + .5, .5 - q.y / q.w * .5) - (uv - F.jit.xy * F.res.zw); }
  let hu = i.uv + mv; let speed = length(mv * F.out_.xy); if (F.jit.w > .5 || any(hu < vec2f(0.)) || any(hu > vec2f(1.))) { return vec4f(unsquash(rgbOf(cur)), conf); }
  let h = before(hu); var hc = ycc(h.rgb); let g = mix(1.6, 1.05, smoothstep(.2, 4., speed)); let e = max(sd * g, vec3f(.0015)); let q = (hc - m1) / e; let far = max(abs(q.x), max(abs(q.y), abs(q.z))); if (far > 1.) { hc = m1 + (hc - m1) / far; }
  let n = min(h.a, mix(22., 9., smoothstep(.5, 12., speed))) * mix(1., .55, smoothstep(1.2, 4., far)); let a = clamp(conf / (n + conf), .015, 1.); return vec4f(unsquash(rgbOf(mix(hc, cur, a))), min(n + conf, 24.));
}
@fragment fn down(i: VO) -> @location(0) vec4f { let px = .5 / vec2f(textureDimensions(src)); var c = vec3f(0); for (var k = 0; k < 4; k++) { c += clamp(textureSampleLevel(src, clampS, i.uv + vec2f(f32(k & 1) * 2. - 1., f32(k >> 1u) * 2. - 1.) * px, 0.).rgb, vec3f(0.), vec3f(12.)); } return vec4f(c * .25, 1.); }
@fragment fn up(i: VO) -> @location(0) vec4f { let px = 1. / vec2f(textureDimensions(src)); var c = vec3f(0); for (var a = -1; a <= 1; a++) { for (var b = -1; b <= 1; b++) { c += textureSampleLevel(src, clampS, i.uv + vec2f(f32(a), f32(b)) * px, 0.).rgb * f32((2 - abs(a)) * (2 - abs(b))); } } return vec4f(c / 16., 1.); }
// AgX (Troy Sobotka's display transform, in Benjamin Wrensch's compact form): bright colours roll off to white the way film does.
fn tone(x: vec3f) -> vec3f {
  let m = mat3x3f(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  let v = clamp((log2(max(m * x, vec3f(1e-9))) + 12.47393) / 16.500, vec3f(0.), vec3f(1.)); let a = v * v; let b = a * a; var c = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  c = pow(max(c, vec3f(0.)), vec3f(1.24)) * 1.07; let l = dot(c, vec3f(.2126, .7152, .0722)); c = l + (c - l) * 1.16;                                     // a little contrast and colour back
  let im = mat3x3f(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116); return clamp(im * c, vec3f(0.), vec3f(1.));
}
/** the camera opens up a little in the shade and closes in the glare, as a real one does */
fn metered() -> f32 { var s = 0.; var w = 0.; for (var y = 0; y < 5; y++) { for (var x = 0; x < 7; x++) { let u = (vec2f(f32(x), f32(y)) + .5) / vec2f(7., 5.); let k = 1.15 - length((u - vec2f(.5, .55)) * vec2f(1.2, 1.)); s += k * log2(dot(textureSampleLevel(b4, clampS, u, 0.).rgb, vec3f(.2126, .7152, .0722)) * F.sunCol.w + .004); w += k; } } return clamp(pow(.36 / exp2(s / w), .42), .80, 1.75); }
struct FO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) expo: f32 };
@vertex fn vsFinal(@builtin(vertex_index) i: u32) -> FO { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return FO(vec4f(p.x * 2. - 1., 1. - p.y * 2., 0., 1.), p, metered() * mix(1., .74, F.sunDir.w)); }
@fragment fn final_(i: FO) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); let z = zAt(vec2i(i.uv * F.res.xy)); let c0 = textureLoad(src, p, 0); var c = c0.rgb; let hi = vec2i(F.out_.xy) - 1; let nb = textureLoad(src, clamp(p + vec2i(1, 0), vec2i(0), hi), 0).rgb + textureLoad(src, clamp(p - vec2i(1, 0), vec2i(0), hi), 0).rgb + textureLoad(src, clamp(p + vec2i(0, 1), vec2i(0), hi), 0).rgb + textureLoad(src, clamp(p - vec2i(0, 1), vec2i(0), hi), 0).rgb;
  let sharp = max(c + clamp(c - nb * .25, -c * .4, c * .4) * .35, vec3f(0.)); let foc = F.lens.x; let coc = clamp((abs(z - foc) / max(z, .1) - .25) * F.lens.y, 0., 1.); c = mix(sharp, c, smoothstep(0., .1, coc)); if (coc > .01) { let a = textureSampleLevel(b0, clampS, i.uv, 0.).rgb; c = mix(c, a, smoothstep(0., .6, coc)); }
  c = mix(c, textureSampleLevel(b1, clampS, i.uv, 0.).rgb, .035); c = mix(c, textureSampleLevel(b3, clampS, i.uv, 0.).rgb, .03); c = tone(c * F.sunCol.w * i.expo); let g = dot(c, vec3f(.3, .59, .11)); c = max(mix(vec3f(g), c, F.misc.w), vec3f(0)); let v = i.uv - .5; c *= 1. - dot(v, v) * .20;
  return vec4f(c + (hash2(i.pos.xy + fract(F.jit.z * .371) * 97.) - .5) * (.016 + .5 / 255.) * (1. - .6 * g), 1.);
}
