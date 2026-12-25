//!include common
//!include light
@group(1) @binding(0) var<uniform> view: mat4x4f;
struct VO { @invariant @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @location(3) lp: vec3f, @location(4) ln: vec3f, @location(5) @interpolate(flat) mat: vec4u, @location(6) @interpolate(flat) ii: u32, @location(7) uv: vec2f, @location(8) @interpolate(linear, center) was: vec3f };
struct Px { @location(0) c: vec4f, @location(1) v: vec2f };
/** how far this pixel's surface moved since the last frame; 99 = it stood still */
fn moved(i: VO) -> vec2f { if (i.was.z < .5) { return vec2f(99.); } return i.was.xy - (i.pos.xy - F.jit.xy) * F.res.zw; }
/** which plant picture a card shows (0 = not a card); blossoming trees wear blossom */
fn cardOf(m: vec4u, ca: u32) -> u32 { if (m.y != 4u || m.z == 0u) { return 0u; } if (m.x == 1u && pink(unpack4x8unorm(ca))) { if (m.z <= 3u) { return 4u; } if (m.z == 6u) { return 7u; } } return m.z; }
fn pink(c: vec4f) -> bool { return (c.r > c.g * 1.12 && c.b > c.g * 1.05) || min(c.g, c.b) > .82; }

/** calm: 1 = no flutter, for cards far enough away to be flat */
fn place(p: vec3f, wind: f32, I: Inst, calm: f32) -> vec3f {
  let q = vec4f(unpack2x16snorm(I.q.x), unpack2x16snorm(I.q.y)); let s = vec3f(I.ps.w, I.sy, I.ps.w);
  var w = qrot(q, p * s) + I.ps.xyz;
  if (wind > .005) {
    let ph = dot(I.ps.xz, vec2f(.17, .23)); let g = sin(F.cam.w * 1.1 + ph) * .6 + sin(F.cam.w * 2.7 + ph * 2.3 + p.y * (1. - calm) + 3. * calm) * .3 + .35; let k = wind * F.wind.z * min(p.y * .35 + .25, 1.6);
    w += vec3f(F.wind.x, 0., F.wind.y) * g * k + vec3f(sin(F.cam.w * 3.9 + w.x * 3. + w.z * 2.), cos(F.cam.w * 3.1 + w.z * 3.), sin(F.cam.w * 3.3 + w.y * 4.)) * .035 * wind * (1. - calm);
    let d = w - F.player.xyz; let r = length(d.xz); if (r < .85 && p.y < 1.7 && abs(d.y) < 1.6 && F.player.w > 0.) { let a = (1. - r / .85) * min(p.y, 1.) * .8; w += vec3f(d.x / (r + .05) * a, -a * .55, d.z / (r + .05) * a); }
  }
  return w;
}
/** Plants thin out with distance: part by part shrinks to its pin and the cards that stay swell to fill the gaps. lod = share kept, swell, how solid, how flat; pin = way to the pin / 4 m, rank (-1: always there); bend = way to where the point lies on a flat card */
fn thin(p0: vec3f, m: vec4u, lod: vec4f, pin: vec4f, bend: vec4f) -> vec3f { if (pin.w < 0.) { return p0 + bend.xyz * lod.w; } let k = clamp((lod.x - pin.w) / (lod.x * .3), 0., 1.) * select(1., lod.y, m.y == 4u && m.z > 0u); return p0 + bend.xyz * lod.w * k + pin.xyz * 4. * (1. - k); }
/** separate models dissolve into each other: one takes the pixels that the other leaves */
fn gone(solid: f32) -> bool { let n = ign(9.); return select(n >= solid, n < -solid, solid < 0.); }
/** where a vertex of the picture (not of its shadow) stands */
fn stands(p: vec3f, wind: f32, I: Inst, calm: f32) -> vec3f { var w = place(p, max(wind, 0.), I, calm); if (wind > .005 && p.y < 2.4) { let e = F.cam.xyz - w; let k = smoothstep(1.04, .52, length(e.xz) / F.wind.w); w.y -= k * max(0., .75 - e.y); } return w; }   // plants duck out of the lens
@vertex fn vs(@location(0) p0: vec3f, @location(1) nw: vec4f, @location(2) c: vec4f, @location(3) m: vec4u, @location(4) ii: u32, @location(5) uv: vec2f, @location(6) lod: vec4f, @location(7) pin: vec4f, @location(8) bend: vec4f) -> VO {
  let I = insts[ii]; let p = thin(p0, m, lod, pin, bend); var o: VO; let q = vec4f(unpack2x16snorm(I.q.x), unpack2x16snorm(I.q.y)); let s = vec3f(I.ps.w, I.sy, I.ps.w);
  o.wp = stands(p, nw.w, I, lod.w);
  o.pos = view * vec4f(o.wp, 1.); o.n = normalize(qrot(q, nw.xyz / max(s, vec3f(1e-4)))); o.lp = p * s; o.ln = nw.xyz;
  var col = lin(c.rgb * 1.275); if (m.x == 1u) { col *= lin(unpack4x8unorm(I.ca).rgb); } else if (m.x == 2u) { col *= lin(unpack4x8unorm(I.cb).rgb); }
  o.col = vec4f(col, c.a); o.mat = m; o.ii = ii; o.uv = uv * 16.; if (m.y == 4u) { o.mat.z = cardOf(m, I.ca); } o.was = vec3f(0.); if (f32(ii) >= F.out_.z) { let q = F.prevVP * vec4f(place(p, max(nw.w, 0.), prevI[ii - u32(F.out_.z)], lod.w), 1.); if (q.w > .05) { o.was = vec3f(q.x / q.w * .5 + .5, .5 - q.y / q.w * .5, 1.); } } return o;
}
// stack = how many cards this one stands for, now that the others are gone.
// First the depth of everything solid, then colour only for what is in front: leaves hide a great many other leaves.
struct PO { @invariant @builtin(position) pos: vec4f, @location(0) uv: vec4f, @location(1) wp: vec3f, @location(2) @interpolate(flat) card: vec3u };   // uv.z: how solid, uv.w: stack; card: plant picture, surface, how far it has faded away
@vertex fn vsPre(@location(0) p: vec3f, @location(1) nw: vec4f, @location(3) m: vec4u, @location(4) ii: u32, @location(5) uv: vec2f, @location(6) lod: vec4f, @location(7) pin: vec4f, @location(8) bend: vec4f) -> PO { let I = insts[ii]; let w = stands(thin(p, m, lod, pin, bend), nw.w, I, lod.w); return PO(view * vec4f(w, 1.), vec4f(uv * 16., lod.z, 1. / (min(lod.x, 1.) * lod.y * lod.y)), w, vec3u(cardOf(m, I.ca), m.y, I.flags >> 8u)); }
/** from the drone, roofs, walls, bridges and balloons open a window onto the boy: how much of this point stays */
fn windowed(wp: vec3f) -> f32 {
  let to = wp - F.cam.xyz; let ax = F.hole.xyz - F.cam.xyz; let L = max(length(ax), .1); let al = dot(to, ax) / L; let R = max(1.5, L * .085); let off = length(to - ax / L * al) * L / max(al, .1);
  let k = max(smoothstep(R * .7, R * 1.2, off), max(smoothstep(L - 1.8, L - .9, al), 1. - smoothstep(-.3, .1, wp.y - F.hole.y))); return mix(1., min(k, smoothstep(.2, .32, length(to) / L)), F.hole.w);   // beside, behind and below him everything stays; right at the lens nothing does
}
@fragment fn fsPre() { }
@fragment fn fsPreLeaf(i: PO) { gPix = i.pos.xy; if (i.uv.z < .999 && gone(i.uv.z)) { discard; }
  let q = F.res.x / F.out_.x; let dx = dpdx(i.uv.xy) * q; let dy = dpdy(i.uv.xy) * q; let k = i.card.x; let a0 = textureSampleGrad(leafC, rep, i.uv.xy, max(k, 1u) - 1u, dx, dy).a; let a = a0 * i.uv.w / (1. + a0 * (i.uv.w - 1.)); let e = abs(dot(normalize(cross(dpdx(i.wp), dpdy(i.wp))), normalize(F.cam.xyz - i.wp)));   // cards seen edge-on dissolve
  // sharp edges close by; farther off, where a leaf is smaller than a pixel, coverage is dithered and evens out over frames
  if (k > 0u) { let t = max(length(dx), length(dy)) * 512.; if (k < 7u && k != 5u && e < .10 + (.26 + .4 * smoothstep(5., 1.5, distance(i.wp, F.cam.xyz))) * ign(13.)) { discard; } if (a < mix(.5, .06 + .86 * ign(5.), smoothstep(.6, 2.5, t))) { discard; } }
  // leaves step aside when they stand between the camera and the boy
  if (k > 0u || i.card.y == 28u) { let to = i.wp - F.cam.xyz; let dc = length(to); var show = smoothstep(1., 1.24, dc / F.wind.w); if (F.hole.w >= 0.) { let ax = F.hole.xyz - F.cam.xyz; let L = max(length(ax), .1); let al = dot(to, ax) / L; if (al < L - .3) { let off = length(to - ax / L * al) / max(1., L / 10.); show = min(show, select(smoothstep(.70, .95, off), smoothstep(.28, .46, off), i.card.y == 28u)); } } if (show < ign(3.)) { discard; } } else if (F.hole.w > 0. && windowed(i.wp) < ign(3.)) { discard; }
}
@fragment fn fsPreCut(i: PO) { gPix = i.pos.xy; if ((i.uv.z < .999 && gone(i.uv.z)) || min(windowed(i.wp), 1. - f32(i.card.z) / 255.) < ign(3.)) { discard; } }   // solid things that are changing or in the way
struct LD { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) card: u32 };
@vertex fn vsLeafDepth(@location(0) p: vec3f, @location(1) nw: vec4f, @location(3) m: vec4u, @location(4) ii: u32, @location(5) uv: vec2f, @location(6) lod: vec4f, @location(7) pin: vec4f, @location(8) bend: vec4f) -> LD { let I = insts[ii]; return LD(view * vec4f(place(thin(p, m, lod, pin, bend) * lod.z, max(nw.w, 0.), I, lod.w), 1.), uv * 16., cardOf(m, I.ca)); }
@fragment fn fsLeafDepth(i: LD) { let a = textureSample(leafC, rep, i.uv, max(i.card, 1u) - 1u).a; if (i.card > 0u && a < .38) { discard; } }
@vertex fn vsDepth(@location(0) p: vec3f, @location(1) nw: vec4f, @location(4) ii: u32, @location(6) lod: vec4f) -> @builtin(position) vec4f { return view * vec4f(place(p * lod.z, max(nw.w, 0.), insts[ii], 0.), 1.); }

fn zig(x: f32) -> f32 { return abs(fract(x) * 2. - 1.); }
fn balloon(lp0: vec3f, st: Style, scale: f32, fy: f32) -> vec3f {
  let p = lp0 / scale; let a = atan2(p.z, p.x) / 6.2831853 + .5; let v = p.y / 2.42; let k = u32(st.k.x); let n = st.k.y; var c = st.c[0].rgb; let aa = fy / scale / 2.42 * 1.2 + .0004;
  if (k == 0u) { let g = a * n; let i = u32(floor(g)) % 6u; c = st.c[i].rgb; }
  else if (k == 1u) { let y = v * st.k.z + zig(a * n) * .55; let b = floor(y); let i = u32(b + 6.) % 6u; let f = fract(y); c = mix(st.c[(i + 1u) % 6u].rgb, st.c[i].rgb, smoothstep(0., aa * st.k.z, 1. - f)); if (f < .13) { c = vec3f(.95, .9, .8); } }
  else if (k == 2u) { let y = v * 6.4 + sin(a * n * 6.2831853) * .16 + sin(a * n * 12.566 + 1.) * .07; let i = u32(floor(y) + 6.) % 6u; c = st.c[i].rgb; if (fract(y) < .09) { c = vec3f(.95, .9, .8); } }
  else if (k == 3u) { let t = (a + v * st.k.z * .42) * n * 2.; let i = u32(floor(t) + 60.) % (u32(n) * 2u); let f = fract(t); if (i % 2u == 1u) { c = vec3f(.93, .86, .72); if (f > .35) { c = st.c[(i / 2u + 1u) % 3u].rgb; } } else { c = st.c[(i / 2u) % 3u].rgb; } }
  else if (k == 4u) { let y = v * 13.; let r = floor(y); let u = a * n * 2. + .5 * (r % 2.); let rr = length(p.xz); let d = vec2f((fract(u) - .5) * rr * 3.14159 / n * 2., (fract(y) - .5) * 2.42 / 13.); let on = smoothstep(.062, .055, length(d)); c = mix(select(st.c[0].rgb, st.c[2].rgb, r % 3. == 0. && st.base.w < .01), st.c[1].rgb, on * step(.16, v)); }
  else if (k == 5u) { let y = v * 7.5; let r = floor(y); let u = a * n + .5 * (r % 2.); let d = abs(fract(u) - .5) * 1.25 + abs(fract(y) - .5) * 1.05; c = mix(c, st.c[2].rgb, step(d, .43)); c = mix(c, st.c[1].rgb, step(d, .29)); }
  else { // the hero balloon, band by band
    let z = zig(a * 12.) * .092; let cream = st.c[3].rgb; let y = v + z - .046; let e = .007;
    if (v > .545 || y > .585) { let bands = array<f32, 6>(.60, .70, .735, .80, .845, .925); c = cream; if (y > bands[0] && y < bands[1]) { c = st.c[2].rgb; } else if (y > bands[2] - .015 && y < bands[3]) { c = st.c[2].rgb; } else if (y > bands[3] + .015 && y < bands[4] + .02) { c = st.c[1].rgb; } else if (y > bands[4] + .035 && y < bands[5]) { c = st.c[1].rgb; } else if (y >= bands[5]) { c = st.c[0].rgb; } if (abs(y - .652) < e * .8 || abs(y - .762) < e * .8) { c = cream; } }
    else if (v > .455) { c = st.c[2].rgb; let d = vec2f((fract(a * 24.) - .5) * 1.25, (v - .5) * 13.); if (length(d) < .33) { c = st.c[0].rgb; } if (v > .53 || v < .468) { c = st.c[5].rgb * 1.25; } }
    else { c = cream; let w = v - z + .046; if (w > .33 && w < .435) { c = st.c[0].rgb; } if (w > .19 && w <= .315) { c = st.c[1].rgb; } if (w > .075 && w <= .175) { c = st.c[2].rgb; } if (w <= .06) { c = st.c[0].rgb; } if (abs(w - .383) < e || abs(w - .25) < e || abs(w - .125) < e) { c = cream; } if (v < .05) { c = st.c[0].rgb; } }
  }
  if (st.band.y > 0. && abs(v - st.band.x) < st.band.y) { c = select(st.bandC[0].rgb, st.bandC[1].rgb, fract(a * 24.) > .5); }
  if (st.base.w > 0. && v < st.base.w) { c = st.base.rgb; }
  let seam = abs(fract(a * 24.) - .5) * 2.; return c * mix(.80, 1., smoothstep(1., .93, seam));
}
/** which side a surface is painted from: the axis it faces most, blended at the corners */
struct Side { uv: vec2f, dx: vec2f, dy: vec2f };
fn side(p: vec3f, n: vec3f, dx: vec3f, dy: vec3f) -> Side { let a = n * n * n * n; let w = a / (a.x + a.y + a.z); let r = ign(11.); if (r < w.x) { return Side(p.zy, dx.zy, dy.zy); } if (r < w.x + w.y) { return Side(p.xz, dx.xz, dy.xz); } return Side(p.xy, dx.xy, dy.xy); }
/** paint-box colours as they look on real things */
fn natural(c: vec3f) -> vec3f { let l = dot(c, vec3f(.3, .59, .11)); return mix(vec3f(l), c, .66) * mix(.52, .74, smoothstep(.12, .6, l)) * mix(1., .76, smoothstep(.05, .4, (c.g - max(c.r, c.b)) / (c.g + .001))); }
fn surface(i: VO, leafA: vec4f, leafB: vec4f) -> vec4f {
  let I = insts[i.ii]; let ca = unpack4x8unorm(I.ca); let cb = unpack4x8unorm(I.cb); var s: Surf; var n = normalize(i.n); let pat = i.mat.y; let lp = i.lp;
  s.alb = i.col.rgb; s.ao = i.col.a; s.rough = .85; s.spec = .4; s.trans = 0.; s.emi = vec3f(0); s.metal = 0.; let emi = f32(i.mat.z) / 255.; let an = abs(i.ln);
  var uv = lp.xy; if (an.x > an.z) { uv = lp.zy; } if (an.y > .85) { uv = lp.xz; } let fw = max(fwidth(uv.x), fwidth(uv.y)) + 1e-5; let night = F.sunDir.w; let fy = fwidth(lp.y); let px = dpdx(i.wp); let py = dpdy(i.wp); let lx = dpdx(lp); let ly = dpdy(lp); let ux = dpdx(i.uv); let uy = dpdy(i.uv); let own = fract(I.ps.xz * .371) * 7.;
  var h = 0.; let V = normalize(F.cam.xyz - i.wp); let near = smoothstep(.03, .004, fw); let mid = smoothstep(.12, .02, fw); var sky = vec4f(0.);   // h: micro height in metres
  switch pat {
    case 1u, 13u: { if (i.mat.z > 0u) { let t = tx(PLASTER, i.uv * vec2f(.4, .6) + floor(lp.xy * 3.) * .37, ux * .5, uy * .5); let f = tx(DIRT, lp.xy + lp.zy * .5, lx.xy, ly.xy); let e = min(i.uv, 1. - i.uv) * vec2f(.36, .6); let j = smoothstep(.004, .020, min(e.x, e.y)); s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .72) * .80 * t.c * (.55 + .5 * f.c.g) * mix(.55, 1., j); s.ao *= mix(.5, 1., j) * f.o; n = normalize(n + (vec3f(t.n.x, t.n.y, f.n.x) + f.n.xyy * .5) * .6); s.rough = .95; s.spec = .3; break; } let q = side(lp, i.ln, lx, ly); let t = tx(select(STONE, BRICK, pat == 13u), q.uv + own, q.dx, q.dy); s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .72) * select(.82, .70, pat == 13u); let g = noise3(lp * .9 + 3.); let damp = smoothstep(.55, .85, noise3(lp * .33 + 7.) * .7 + g * .3); s.alb *= t.c * mix(vec3f(1.04), vec3f(.62, .66, .56), damp * .75); n = tiltN(n, px, py, q.dx, q.dy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .4; }
    case 2u: { let t = tx(TILE, i.uv + own, ux, uy); let g = noise3(lp * .55 + own.x); s.alb = natural(s.alb) * t.c * (.72 + .56 * g); s.alb = mix(s.alb, vec3f(dot(s.alb, vec3f(.3, .6, .1))) * vec3f(1.08, 1.03, .94), .12 + .34 * smoothstep(.45, .8, noise3(lp * .8 + 9.))); n = tiltN(n, px, py, ux, uy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .4; }
    case 3u, 29u, 28u: { let l = select(select(PLANK, WOOD, pat == 3u), BARK, pat == 28u); let t = tx(l, i.uv * I.ps.w + own, ux * I.ps.w, uy * I.ps.w); if (pat == 3u) { s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))) * vec3f(1.12, 1., .88), s.alb, .52) * .78; } if (pat == 29u) { s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .74) * .82; } s.alb *= t.c * (.82 + .36 * noise3(lp * 1.3)); n = tiltN(n, px, py, ux, uy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .4; if (pat == 28u) { s.alb = mix(s.alb, s.alb * vec3f(.72, .92, .52), smoothstep(1.6, .1, lp.y) * smoothstep(.35, .65, noise3(i.wp * 1.9))); } }
    case 4u: { s.spec = .22; s.rough = .78; let g = noise3(i.wp * 1.3) * .6 + noise3(i.wp * .37) * .4; let own1 = hash1(floor(I.ps.xyz * 3.));
      if (i.mat.z > 0u) { let own_ = leafB.w; var c = natural(s.alb); if (i.mat.z == 5u) { c = mix(c, vec3f(dot(c, vec3f(.3, .59, .11))) * vec3f(.70, 1.08, .70), .66) * .9; } c *= mix(vec3f(.90, .94, 1.04), vec3f(1.10, 1.04, .86), g) * (.86 + .28 * own1); let rel = leafA.rgb * leafA.rgb * 2.5; s.alb = rel * mix(vec3f(1.), c, own_);
        var G = normalize(cross(px, py)); if (dot(G, V) < 0.) { G = -G; } let L = tiltN(G, px, py, ux, uy, leafB.xy * 2. - 1., 1.); s.ao *= leafB.z; s.trans = .35; if (i.mat.z == 6u || i.mat.z == 7u) { let deep = mix(.42, 1.15, smoothstep(.25, .7, noise3(i.wp * 1.9))); s.ao = min(s.ao * deep, 1.); s.alb *= mix(.8, 1.08, deep); } let bloom_ = i.mat.z == 4u || i.mat.z == 7u; let thru = clamp(-dot(L, F.sunDir.xyz) * .9 + .12, 0., 1.); s.thin = s.alb * mix(vec3f(1.25, 1.15, .45), vec3f(1.), select(0., 1., bloom_)) * thru * own_ * .9; n = normalize(mix(L, n, .62)); if (dot(n, V) < -.2) { n = normalize(n + V * .4); } }
      else { s.alb = natural(s.alb) * (.72 + .5 * g); s.trans = .4; } }
    case 5u: { s.alb = balloon(lp, styles[u32(I.param)], I.ps.w, fy); let r = I.ps.w; let w = noise3(lp * vec3f(1.1, .5, 1.1)); s.alb *= .90 + .12 * w; s.rough = .74; s.spec = .4; s.trans = .5; s.ao = .95; h = w * .08 + noise3(lp * vec3f(5., 1.2, 5.)) * .012; s.emi = s.alb * vec3f(1.25, .85, .5) * cb.a * night * 1.3 * smoothstep(1.35, .1, lp.y / r / 2.42 + .25); }
    case 6u: { s.rough = .06; s.spec = .75; let cell = hash1(floor(I.ps.xyz * .7) + floor(lp * .9)); let lit = step(.28, cell); if (emi > .5) { let cur = smoothstep(.42, .5, abs(fract(uv.x * 1.15 + .5) - .5) * 2. + .25 * sin(uv.x * 60.) * .1) ; s.alb = mix(vec3f(.018, .022, .028), vec3f(.30, .26, .20), cur * .55 * step(.4, cell)); s.emi = vec3f(2.0, .86, .2) * night * mix(.12, 1., lit) * mix(1., .7, cur); let wob = noise3(i.wp * 1.9); h = wob * .012; let rr = reflect(-V, normalize(n + vec3f(wob - .5, noise3(i.wp * 2.3 + 9.) - .5, wob - .5) * .05)); let line = .10 + .22 * noise3(rr * 3.1 + own.x) + .10 * noise3(rr * 13.); let out = mix(vec3f(.045, .058, .03) * (F.ambSky.rgb + F.sunCol.rgb * .22), skyBase(vec3f(rr.x, abs(rr.y), rr.z)), smoothstep(line - .015, line + .02, rr.y)); s.emi += out * (.055 + .6 * pow(1. - max(dot(n, V), 0.), 4.)); s.spec = .3; } }
    case 7u: { let l = clamp(dot(n, F.sunDir.xyz) * .5 + .5, 0., 1.); let nn = noise3(lp * 2.1) * .5 + noise3(lp * 5.3) * .3 + noise3(lp * 13.) * .2; let k = smoothstep(.1, .95, l * .7 + .28 * clamp(lp.y / I.sy * .9, 0., 1.) + (nn - .5) * .55); let c = mix(F.ambSky.rgb * .95 + F.fog.rgb * .45, F.sunCol.rgb * .62 + F.ambSky.rgb * .35, k); let e = clamp(dot(normalize(i.n), V) + (nn - .5) * .5, 0., 1.); sky = vec4f(mix(mix(c, F.fog.rgb, .18), skyColor(-V), smoothstep(.5, .04, e) * .92), 1.); }
    case 8u: { let q = side(lp, i.ln, lx, ly); let t = tx(PLASTER, q.uv + own, q.dx, q.dy); let g = noise3(lp * 1.7) * .6 + noise3(lp * 7.) * .4; let run = noise3(vec3f(lp.x * 4., lp.y * .30, lp.z * 4.)); s.alb *= t.c * .92 * mix(vec3f(.55, .52, .44), vec3f(1.), smoothstep(-.1, 1.0, lp.y + g * .9 - .25)) * mix(vec3f(1.), vec3f(.80, .78, .72), smoothstep(.52, .80, run) * .8); n = tiltN(n, px, py, q.dx, q.dy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .3; }
    case 9u: { let f = noise3(lp * vec3f(70., 26., 70.)); s.alb *= .80 + .36 * mix(.5, f, near) ; s.alb *= .92 + .16 * noise3(lp * 9.); s.trans = .22; h = f * .004 * near; s.spec = .3; }
    case 10u: { s.rough = .36; s.spec = .8; s.metal = .35; s.alb *= .92 + .12 * noise3(lp * 5.); }
    case 11u: { let g = noise3(lp * 3.1 + f32(I.mesh)) * .7 + noise3(lp * 8.) * .3; let f = noise3(lp * vec3f(60., 24., 60.)); s.alb = mix(s.alb, lin(cb.rgb), smoothstep(.565, .6, g + (f - .5) * .06)) * (.84 + .3 * mix(.5, f, near)); s.trans = .15; h = f * .003 * near; s.spec = .35; }
    case 12u: { s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))) * vec3f(1.15, 1., .8), s.alb, .5) * .8; let q = uv * vec2f(9., 26.); let row = floor(q.y); let bow = fract(q.y) * 2. - 1.; let over = cos((q.x + row * .5) * 6.2832); let w = sqrt(max(1. - bow * bow, 0.)) * (.62 + .38 * over); let k = smoothstep(.030, .008, fw); let cane = .8 + .4 * hash1(vec3f(row, floor(q.x + row * .5), 3.)); s.alb *= mix(.82, (.22 + .95 * w) * cane, k); h = w * .012 * k; s.rough = .62; }
    case 14u: { s.trans = .3; let f = noise3(lp * 15.); s.alb *= .88 + .18 * f; h = f * .004; s.spec = .2; }
    case 15u: { s.alb = mix(vec3f(.42, .40, .34) * (.8 + .4 * noise3(lp * 7.)), s.alb, max(night, step(s.alb.g, .3))); s.rough = .16; s.spec = .8; s.emi = s.alb * mix(.35, 3.2, night) * emi; s.trans = .5; }
    case 16u: { let g = noise3(lp * 30.); let f = noise3(lp * 230.); s.alb *= mix(vec3f(1.), vec3f(1.05, .95, .92), g) ; s.trans = .32; s.rough = .56; s.spec = .5; h = f * .0004 * smoothstep(.004, .0008, fw); }
    case 17u: { s.rough = .06; s.spec = 1.; }
    case 18u: { let k = smoothstep(.012, .002, fw); let g = noise3(lp * vec3f(120., 9., 120.)); s.alb *= mix(1., .55 + .85 * g, k); h = g * .0022 * k; s.rough = .60; s.spec = .4; s.trans = .1; }
    case 19u: { let k = smoothstep(.006, .001, fw); let w = sin(uv.x * 1500.) * sin(uv.y * 1500.); let fold = noise3(lp * vec3f(16., 7., 16.)); s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .80) * mix(1., .92 + .09 * w, k) * (.80 + .34 * fold); h = fold * .022 + noise3(lp * vec3f(41., 19., 41.)) * .004 + w * .00015 * k; s.rough = .92; s.spec = .3; s.trans = .16; s.alb += s.alb * pow(1. - max(dot(n, V), 0.), 3.) * .5; }
    case 20u: { let g = noise3(lp * 85.); let g2 = noise3(lp * 14.); s.alb *= .74 + .34 * g2 + .14 * g; h = (g * .0009 + g2 * .003) * smoothstep(.01, .002, fw); s.rough = .5; s.spec = .6; }
    case 21u: { let k = smoothstep(.012, .002, fw); let a = atan2(lp.z, lp.x) * 22.; let w = abs(sin(a)) * .6 + .4 * abs(sin(lp.y * 210. + abs(sin(a)) * 1.6)); s.alb *= mix(.95, .66 + .5 * w, k); h = w * .004 * k; s.rough = .97; s.spec = .15; s.trans = .2; }
    case 22u: { let r = length(lp.xz); let k = smoothstep(.012, .002, fw); let w = sin(r * 420.) * .5 + .5; let z = sin(atan2(lp.z, lp.x) * 60. + floor(r * 67.) * 1.5) * .5 + .5; s.alb *= mix(.92, .7 + .3 * w + .16 * z, k); h = w * .0015 * k; s.rough = .72; s.trans = .15; }
    case 23u: { s.metal = 1.; s.rough = .26; s.alb *= 1.05; s.emi = s.alb * emi * 1.1; }
    case 24u: { let q = side(i.wp, i.n, px, py); let t = tx(SOIL, q.uv, q.dx, q.dy); s.alb *= t.c; n = tiltN(n, px, py, q.dx, q.dy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .2; }
    case 25u: { let g = noise3(lp * vec3f(70., 9., 70.)); s.alb *= .86 + .24 * g; s.trans = .55; s.rough = .42; s.spec = .55; }
    case 26u: { let q = vec2f(lp.z * 60., lp.y * 60. + .5 * (floor(lp.z * 60.) % 2.)); let d = length(fract(q) - .5); s.alb *= .7 + .6 * smoothstep(.6, .2, d); s.rough = .28; s.spec = 1.; s.metal = .3; h = -d * .002; }
    case 27u: { let q = side(i.wp, i.n, px, py); let t = tx(ROCK, q.uv, q.dx, q.dy); let g = noise3(i.wp * .8); s.alb *= t.c * (.62 + .5 * g); let mo = smoothstep(.50, .78, noise3(i.wp * 1.4 + 4.) * .6 + i.n.y * .32 + (t.h - .5) * .3) * (1. - ca.a); s.alb = mix(s.alb, vec3f(.085, .115, .035) * (.6 + .8 * g), mo * .8); n = tiltN(n, px, py, q.dx, q.dy, t.n, 1.); s.rough = t.r; s.ao *= t.o; s.spec = .3; }
    default: { s.alb = mix(vec3f(dot(s.alb, vec3f(.3, .59, .11))), s.alb, .84) * (.90 + .16 * noise3(lp * 9.)); s.trans = .2 * smoothstep(-.35, .0, dot(i.n, F.sunDir.xyz)); s.spec = .3; if (i.mat.z > 0u) { s.trans = 0.; n = normalize(n - F.sunDir.xyz * (max(dot(n, F.sunDir.xyz), 0.) + .02)); } }   // an indoor ceiling never sees the sun
  }
  let hx = dpdxFine(h); let hy = dpdyFine(h); if (h != 0.) { n = bumpN(n, px, py, hx, hy); }
  // snow settles on anything facing up
  if (ca.a > 0. && i.mat.w > 0u && pat != 6u && pat != 5u && pat != 7u) {
    let m = f32(i.mat.w) / 255.; let g = noise3(i.wp * 1.15) * .58 + noise3(i.wp * 4.3) * .28 + noise3(i.wp * 21.) * .14; var up = i.n.y; if (pat == 4u) { up = i.n.y * .8 + .12; }
    let k = smoothstep(.0, .10, up * .62 - .36 + (ca.a - .5) * .9 + (g - .5) * .85) * smoothstep(.12, .38, up) * m; s.alb = mix(s.alb, vec3f(.80, .84, .91), k); s.ao = mix(s.ao, 1., k * .6); s.trans *= 1. - k * .6; s.rough = mix(s.rough, .7, k); s.spec = mix(s.spec, .5, k); s.metal *= 1. - k; n = normalize(mix(n, i.n, k * .7));
  }
  s.n = n; return select(vec4f(applyFog(shade(s, i.wp), i.wp), 1.), sky, sky.a > 0.);
}
@fragment fn fs(i: VO) -> Px { gPix = i.pos.xy; return Px(surface(i, vec4f(0.), vec4f(0.)), moved(i)); }
@fragment fn fsLeaf(i: VO) -> Px { gPix = i.pos.xy;
  let q = F.res.x / F.out_.x; let dx = dpdx(i.uv) * q; let dy = dpdy(i.uv) * q; let l = max(i.mat.z, 1u) - 1u; let A = textureSampleGrad(leafC, rep, i.uv, l, dx, dy); let B = textureSampleGrad(leafN, rep, i.uv, l, dx, dy);
  return Px(surface(i, A, B), moved(i));
}
