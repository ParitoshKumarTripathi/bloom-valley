// GPU-driven culling: frustum + distance + LOD for every instance, once per view.
struct Inst { ps: vec4f, sy: f32, param: f32, mesh: u32, flags: u32, q: vec2u, ca: u32, cb: u32 };
struct Mesh { bs: vec4f, lim: vec4f, off: vec4u, far: vec4f }; // far.x = d2         // cy, r, d0, d1 | dmax, castsShadow, nlod, bin0 | per-LOD offsets
struct View { planes: array<vec4f, 5>, cam: vec4f, info: vec4u }; // cam.w = zoom factor; info.x = instance count, info.y = shadow pass index
@group(0) @binding(0) var<storage, read> insts: array<Inst>;
@group(0) @binding(1) var<storage, read> meshes: array<Mesh>;
@group(0) @binding(2) var<uniform> V: View;
@group(0) @binding(3) var<storage, read_write> visible: array<u32>;
@group(0) @binding(4) var<storage, read_write> args: array<atomic<u32>>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x; if (i >= V.info.x) { return; } let I = insts[i]; if (I.ps.w <= 0.) { return; } let M = meshes[I.mesh]; let s = max(I.ps.w, I.sy);
  if (V.info.y > 0u && M.lim.y < .5) { return; } let c = I.ps.xyz + vec3f(0., M.bs.x * I.sy, 0.); let r = M.bs.y * s + abs(M.bs.x) * .02 * s;
  let d = distance(c, V.cam.xyz) * V.cam.w; let ds = d / clamp(s, .5, 3.); if (ds > M.lim.x) { return; } if (V.info.y > 0u && r * 260. < d) { return; }
  for (var p = 0u; p < 5u; p++) { if (dot(V.planes[p].xyz, c) + V.planes[p].w < -r) { return; } }
  var l = 0u; if (ds > M.bs.z) { l = 1u; } if (ds > M.bs.w) { l = 2u; } if (ds > M.far.x) { l = 3u; } if (V.info.y > 0u) { l += 1u; } l = min(l, u32(M.lim.z) - 1u);
  let k = atomicAdd(&args[(u32(M.lim.w) + l) * 5u + 1u], 1u); visible[M.off[l] + k] = i;
}
