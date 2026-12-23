//!include common
//!include light
// Drawn after the solid world, over a copy of it: what you see is the bed through tinted water, plus what the surface mirrors.
@group(1) @binding(0) var<uniform> view: mat4x4f;
@group(3) @binding(0) var scene: texture_2d<f32>;
@group(3) @binding(1) var deep_: texture_depth_multisampled_2d;
struct VO { @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) f: vec4f };
@vertex fn vs(@location(0) p: vec3f, @location(1) f: vec4f) -> VO { var o: VO; o.wp = p; o.f = f; o.pos = view * vec4f(p, 1.); return o; }
fn zd(d: f32) -> f32 { return F.lens.z / max(d, 1e-6); }
fn dAt(p: vec2f) -> f32 { return textureLoad(deep_, clamp(vec2i(p), vec2i(0), vec2i(F.res.xy) - 1), 0); }
fn mirror(wp: vec3f, r: vec3f, jit: f32) -> vec4f { // march the reflected ray through the depth buffer
  var t = .25 + jit * .12; var last = 0.; for (var i = 0; i < 26; i++) { let q = wp + r * t; let c = F.viewProj * vec4f(q, 1.); if (c.w < .05) { break; } let s = c.xy / c.w; if (any(abs(s) > vec2f(1.))) { break; } let uv = vec2f(s.x * .5 + .5, .5 - s.y * .5) * F.res.xy; let z = zd(dAt(uv)); let dz = c.w - z;
    if (dz > 0. && z < 1500.) { if (dz < (t - last) * 1.6 + .5) { var a = last; var b = t; for (var k = 0; k < 5; k++) { let m = (a + b) * .5; let e = F.viewProj * vec4f(wp + r * m, 1.); let u = vec2f(e.x / e.w * .5 + .5, .5 - e.y / e.w * .5) * F.res.xy; if (e.w > zd(dAt(u))) { b = m; } else { a = m; } } let e = F.viewProj * vec4f(wp + r * b, 1.); let w = e.xy / e.w; let edge = smoothstep(1., .82, max(abs(w.x), abs(w.y))); return vec4f(textureSampleLevel(scene, samp, vec2f(w.x * .5 + .5, .5 - w.y * .5), 0.).rgb, edge); } }
    last = t; t = t * 1.27 + .18; }
  return vec4f(0.);
}
fn wave(p: vec2f, t: f32) -> f32 { return noise2(p * .9 + vec2f(t * .32, t * .21)) * .55 + noise2(p * 2.3 - vec2f(t * .41, -t * .36)) * .28 + noise2(p * 5.9 + vec2f(-t * .7, t * .8)) * .17; }
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let t = F.cam.w; let pix = vec2i(i.pos.xy); var cov = 0.; for (var k = 0; k < 4; k++) { cov += .25 * step(textureLoad(deep_, pix, k), i.pos.z); } if (cov == 0.) { discard; }
  let ice = step(i.f.w, -.5); let fall = max(i.f.w, 0.); let depth = i.wp.y - heightAt(i.wp.xz); if (depth < -.03 && fall < .05) { discard; }
  let run = i.f.y - t * i.f.z * 1.1; let river = step(.3, i.f.z); let e = .09; let dist = distance(F.cam.xyz, i.wp); let calm = 1. / (1. + dist * .03);
  let q = mix(i.wp.xz, vec2f(i.f.x * 7., run * .85), river); let tt = t * mix(1., .25, river); let h0 = wave(q, tt); let k = mix(.032, .062, river) * (1. - ice) * calm;
  let n = normalize(vec3f((h0 - wave(q + vec2f(e, 0.), tt)) * k / e, 1., (h0 - wave(q + vec2f(0., e), tt)) * k / e)); let V = normalize(F.cam.xyz - i.wp); let zw = zd(i.pos.z);
  // through the surface
  let z0 = zd(dAt(i.pos.xy)); let th0 = max(z0 - zw, 0.); var uv = i.pos.xy + n.xz * min(th0, 1.6) * F.res.y * .10 / max(zw * .25, 1.); if (zd(dAt(uv)) < zw) { uv = i.pos.xy; } let thick = clamp(max(zd(dAt(uv)) - zw, 0.) * (dist / max(zw, .01)), 0., 40.); let bed = textureSampleLevel(scene, samp, uv * F.res.zw, 0.).rgb;
  let sh = shadowAt(i.wp, vec3f(0, 1, 0)); let lit = F.sunCol.rgb * (.25 + .75 * sh) * .30 + F.ambSky.rgb * .55; let ab = exp(-thick * vec3f(.62, .20, .17)); let body = mix(vec3f(.028, .095, .085), vec3f(.012, .06, .075), smoothstep(.3, 2.5, depth)) * lit * 1.5; var c = bed * ab + body * (1. - exp(-thick * .42));
  // off the surface
  let r0 = reflect(-V, n); let r = normalize(vec3f(r0.x, max(r0.y, .015), r0.z)); let fr = .025 + .975 * pow(1. - max(dot(n, V), 0.), 5.); let m = mirror(i.wp, r, hash2(i.pos.xy)); let sky = skyColor(r); let refl = mix(sky, m.rgb, m.a); c = mix(c, vec3f(.62, .74, .82) * lit * 1.4, ice * .82); c = mix(c, refl, clamp(fr, 0., 1.) * (1. - ice * .5));
  let H = normalize(V + F.sunDir.xyz); c += F.sunCol.rgb * (pow(max(dot(n, H), 0.), 900.) * 9. + pow(max(dot(n, H), 0.), 90.) * .16) * sh * (1. - ice * .6);
  // white water: threads along the current, a lapping edge, the falls
  let st = noise2(vec2f(i.f.x * 9., run * .30)) * .5 + noise2(vec2f(i.f.x * 26., run * .7)) * .3 + noise2(vec2f(i.f.x * 60., run * 2.)) * .2; var foam = smoothstep(.62, .80, st) * .34 * river;
  let lap = max(depth, fall * 1.5) + (noise2(i.wp.xz * 2.6 + t * .25) - .5) * .16 + sin(t * .9 + i.wp.x * .4) * .02; foam = max(foam, smoothstep(.10, .02, lap) * .45 * (1. - ice) * noise2(i.wp.xz * 9.));
  let wf = noise2(vec2f(i.f.x * 24., i.wp.y * .9 + t * 3.2)) * .5 + noise2(vec2f(i.f.x * 60., i.wp.y * 1.7 + t * 5.)) * .3 + noise2(vec2f(i.f.x * 140., i.wp.y * 3. + t * 7.)) * .2; foam = max(foam, smoothstep(.08, .3, fall) * smoothstep(.26, .68, wf + fall * .12)); foam = max(foam, ice * smoothstep(.55, .68, noise2(i.wp.xz * .5)) * .5); foam = max(foam, ice * .35 * smoothstep(.93, 1., 1. - abs(noise2(i.wp.xz * .9 + 5.) - .5) * 2.));
  c = mix(c, vec3f(.86, .90, .93) * (F.sunCol.rgb * .55 * (.3 + .7 * sh) + F.ambSky.rgb * .7), foam); let edge = smoothstep(-.03, .05, depth + fall); return vec4f(applyFog(c, i.wp), clamp(cov * edge, 0., 1.));
}
