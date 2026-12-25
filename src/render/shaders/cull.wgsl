// GPU-driven culling: frustum, distance and level of detail for every instance, once per view.
struct Inst { ps: vec4f, sy: f32, param: f32, mesh: u32, flags: u32, q: vec2u, ca: u32, cb: u32 };
struct Mesh {
  bs: vec4f,               // middle height, radius, drawn up to, starts to fade at
  info: vec4u,             // versions, first list, instances (0: fading ones share the list), throws a shadow
  nest: vec4f,             // plants that thin out: complete up to, power, least share, swell; x = 0: separate models
  d: array<vec4f, 2>,      // where each version ends
  off: array<vec4u, 2>,    // start of each version's list
  flat_: vec4f,            // x: where the cards of a plant have become flat
};
struct View { planes: array<vec4f, 5>, cam: vec4f, info: vec4u }; // cam.w = zoom factor; info.x = instance count, info.y = shadow pass index
@group(0) @binding(0) var<storage, read> insts: array<Inst>;
@group(0) @binding(1) var<storage, read> meshes: array<Mesh>;
@group(0) @binding(2) var<uniform> V: View;
@group(0) @binding(3) var<storage, read_write> visible: array<u32>;   // three words each: instance | share kept, swell | how solid, how flat
@group(0) @binding(4) var<storage, read_write> args: array<atomic<u32>>;
/** solid: 0..1 of its pixels; below 0: exactly the pixels that a version with -solid leaves free */
fn put(m: u32, l: u32, i: u32, thin: vec2f, solid: f32, flat_: f32, shadow: bool) {
  var list = meshes[m].info.y + l; var at = meshes[m].off[l / 4u][l % 4u]; if (!shadow && meshes[m].info.z > 0u && solid < 1.) { list += meshes[m].info.x; at += meshes[m].info.z; }
  let k = (at + atomicAdd(&args[list * 5u + 1u], 1u)) * 3u; visible[k] = i; visible[k + 1u] = pack2x16float(thin); visible[k + 2u] = pack2x16float(vec2f(solid, flat_));
}
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x; if (i >= V.info.x) { return; } let I = insts[i]; let shadow = V.info.y > 0u; if (I.ps.w <= 0. || (!shadow && (I.flags & 1u) == 1u)) { return; } let m = I.mesh; let bs = meshes[m].bs; let info = meshes[m].info; let s = max(I.ps.w, I.sy);
  if (shadow && info.w == 0u) { return; } let c = I.ps.xyz + vec3f(0., bs.x * I.sy, 0.); let r = bs.y * s + abs(bs.x) * .02 * s;
  let d = distance(c, V.cam.xyz) * V.cam.w; let ds = d / clamp(s, .5, 3.); var solid = 1. - smoothstep(bs.w, bs.z, ds); if (shadow) { solid = min(solid, 1. - smoothstep(r * 200., r * 260., d)); } if (solid <= .004) { return; }   // small shadows shrink away, things at the end of their range dissolve
  for (var p = 0u; p < 5u; p++) { if (dot(V.planes[p].xyz, c) + V.planes[p].w < -r) { return; } }
  let last = info.x - 1u; let nest = meshes[m].nest; var l = 0u;
  if (nest.x > 0.) {
    let e = ds * select(1., 2.4, shadow); while (l < last && e > meshes[m].d[l / 4u][l % 4u]) { l++; } let keep = clamp(pow(nest.x / max(e, .01), nest.y), nest.z, 1.45); put(m, l, i, vec2f(keep, pow(min(keep, 1.), -nest.w)), solid, smoothstep(.5, .97, e / meshes[m].flat_.x), shadow); return;
  }
  if (shadow) { while (l < last && ds > meshes[m].d[l / 4u][l % 4u]) { l++; } put(m, min(l + 1u, last), i, vec2f(1.45, 1.), solid, 0., true); return; }
  while (l < last && ds > meshes[m].d[l / 4u][l % 4u] * 1.12) { l++; } if (l < last) { let t = (ds / meshes[m].d[l / 4u][l % 4u] - .88) / .24; if (t > .004) { put(m, l, i, vec2f(1.45, 1.), (1. - t) * solid, 0., false); put(m, l + 1u, i, vec2f(1.45, 1.), -max(1. - t, .004), 0., false); return; } }
  put(m, l, i, vec2f(1.45, 1.), solid, 0., false);
}
