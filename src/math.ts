export type V3 = [number, number, number];
export type P2 = { x: number; y: number };
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const RAD = Math.PI / 180;

/** Closest distance between two 2D segments, and roughly where they meet. */
export function segSeg(a: P2, b: P2, c: P2, d: P2): { d: number; x: number; y: number } {
  const cross = (o: P2, p: P2, q: P2) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) {
    const t = d1 / (d1 - d2);
    return { d: 0, x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  }
  let best = { d: Infinity, x: a.x, y: a.y };
  const pt = (p: P2, s: P2, e: P2) => {
    const vx = e.x - s.x, vy = e.y - s.y, t = clamp(((p.x - s.x) * vx + (p.y - s.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    const qx = s.x + vx * t, qy = s.y + vy * t, dd = Math.hypot(p.x - qx, p.y - qy);
    if (dd < best.d) best = { d: dd, x: (p.x + qx) / 2, y: (p.y + qy) / 2 };
  };
  pt(a, c, d); pt(b, c, d); pt(c, a, b); pt(d, a, b);
  return best;
}

/** Small seeded random, so a fight can be replayed exactly in a test. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
