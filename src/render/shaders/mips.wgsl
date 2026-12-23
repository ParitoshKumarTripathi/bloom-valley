// One step smaller, for both baked picture sets. Coverage-weighted, so leaf edges do not pick up the colour of the gaps.
struct Mode { leafy: u32 };
@group(0) @binding(0) var<uniform> P: Mode;
@group(0) @binding(1) var srcC: texture_2d<f32>;
@group(0) @binding(2) var srcN: texture_2d<f32>;
@group(0) @binding(3) var dstC: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var dstN: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  if (any(g.xy >= textureDimensions(dstC))) { return; } var c = vec3f(0.); var a = 0.; var w = 0.; var n = vec3f(0.); var r = 0.; var o = 0.;
  for (var k = 0u; k < 4u; k++) { let q = g.xy * 2u + vec2u(k & 1u, k >> 1u); let C = textureLoad(srcC, q, 0); let N = textureLoad(srcN, q, 0); let v = select(1., C.a + .004, P.leafy == 1u); let xy = N.xy * 2. - 1.; c += C.rgb * C.rgb * v; n += vec3f(xy, sqrt(max(1. - dot(xy, xy), 0.))) * v; r += N.z * v; o += N.w * v; a += C.a; w += v; }
  n /= w; let l = length(n); r /= w; if (P.leafy == 0u) { r = min(sqrt(sqrt(r * r * r * r + (1. - l) * .5)), 1.); } // bumps too fine to see become roughness
  textureStore(dstC, g.xy, vec4f(sqrt(c / w), a * .25)); textureStore(dstN, g.xy, vec4f(n.xy / max(l, .001) * .5 + .5, r, o / w));
}
