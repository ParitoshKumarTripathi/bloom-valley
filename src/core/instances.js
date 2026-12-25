// 48-byte GPU instance records. Same byte layout in JS, WGSL and (later) Rust #[repr(C)].
export const INSTANCE_BYTES = 48;
export class InstanceList {
  constructor(cap = 1024) { this.count = 0; this.alloc(cap); }
  alloc(cap) {
    const buf = new ArrayBuffer(cap * INSTANCE_BYTES);
    if (this.u8) new Uint8Array(buf).set(this.u8.subarray(0, this.count * INSTANCE_BYTES));
    this.cap = cap; this.f = new Float32Array(buf); this.u = new Uint32Array(buf); this.i16 = new Int16Array(buf); this.u8 = new Uint8Array(buf);
  }
  push(mesh, x, y, z, o) { if (this.count === this.cap) this.alloc(this.cap * 2); const i = this.count++; this.write(i, mesh, x, y, z, o); return i; }
  /** flags: 1 = not in the camera's own picture. o: {s | sx,sy | q | yaw, a:hex tint A, b:hex tint B, snow:0..1, glow:0..1, param} */
  write(i, mesh, x, y, z, o = {}) {
    const k = i * 12, f = this.f, u = this.u, s = o.s ?? 1;
    f[k] = x; f[k + 1] = y; f[k + 2] = z; f[k + 3] = o.sx ?? s; f[k + 4] = o.sy ?? s; f[k + 5] = o.param ?? 0; u[k + 6] = mesh; u[k + 7] = o.flags ?? 0;
    this.rot(i, o.q || (o.yaw ? [0, Math.sin(o.yaw / 2), 0, Math.cos(o.yaw / 2)] : [0, 0, 0, 1]));
    u[k + 10] = pack(o.a ?? 0xffffff, o.snow ?? 0); u[k + 11] = pack(o.b ?? 0xffffff, o.glow ?? 0);
  }
  rot(i, q) { const h = i * 24 + 16; for (let j = 0; j < 4; j++) this.i16[h + j] = q[j] * 32767; }
  move(i, x, y, z, q) { const k = i * 12; this.f[k] = x; this.f[k + 1] = y; this.f[k + 2] = z; if (q) this.rot(i, q); }
  scale(i, s, sy = s) { this.f[i * 12 + 3] = s; this.f[i * 12 + 4] = sy; }
  /** leave this one out of the camera's own picture; it still throws a shadow */
  unseen(i, on) { this.u[i * 12 + 7] = on ? 1 : 0; }
  /** 0 = solid, 1 = faded away (only while the renderer is cutting windows for the drone) */
  fade(i, v) { this.u[i * 12 + 7] = v * 255 << 8; }
  glow(i, g) { this.u8[i * 48 + 47] = g * 255; }
  tint(i, a) { const s = this.u8[i * 48 + 43]; this.u[i * 12 + 10] = pack(a, s / 255); }
}
const pack = (h, a) => ((h >> 16 & 255) | (h & 0xff00) | (h & 255) << 16 | (a * 255 & 255) << 24) >>> 0;
