// The "postcard" camera. Everything in layout.js is authored in reference-picture pixels (1768×998)
// and projected into the world through this camera, so the opening view lines up with the artwork.
export const REF = { w: 1768, h: 998, eye: [0, 65, 170], pitch: -14.3 * Math.PI / 180, fovy: 40 * Math.PI / 180 };
const F = REF.h / 2 / Math.tan(REF.fovy / 2), C = Math.cos(-REF.pitch), S = Math.sin(-REF.pitch);
/** unnormalised ray direction (depth 1) through a reference pixel */
export const refRay = (px, py) => { const dx = (px - REF.w / 2) / F, dy = (REF.h / 2 - py) / F; return [dx, dy * C - S, -C - dy * S]; };
export const refPoint = (px, py, depth) => { const d = refRay(px, py); return [REF.eye[0] + d[0] * depth, REF.eye[1] + d[1] * depth, REF.eye[2] + d[2] * depth]; };
export const refProject = (x, y, z) => {
  const dx = x - REF.eye[0], dy = y - REF.eye[1], dz = z - REF.eye[2];
  const depth = -(dy * S + dz * C), up = dy * C - dz * S;
  const d = Math.max(depth, 45);
  return [REF.w / 2 + F * dx / d, REF.h / 2 - F * up / d, depth];
};
export const refPxToWorld = (px, depth) => px * depth / F;
