import { clamp } from './math';
import { BONE, JOINTS, type Body, type JointName } from './skeleton';

type J = Exclude<JointName, 'wp'>;
const NAMES = JOINTS.filter(j => j !== 'wp') as J[];
const LINKS: [J, J, number][] = [
  ['hip', 'neck', BONE.spine], ['neck', 'head', BONE.head], ['hip', 'head', BONE.spine + BONE.head - 2],
  ['shR', 'elR', BONE.upper], ['elR', 'haR', BONE.fore], ['shL', 'elL', BONE.upper], ['elL', 'haL', BONE.fore],
  ['hpR', 'knR', BONE.thigh], ['knR', 'anR', BONE.shin], ['hpL', 'knL', BONE.thigh], ['knL', 'anL', BONE.shin],
  ['anR', 'toR', BONE.foot], ['anL', 'toL', BONE.foot],
];
/** Joints that ride with the trunk: kept near, not at a fixed length, because the side view flattens them. */
const HUG: [J, J, number][] = [['neck', 'shR', 10], ['neck', 'shL', 10], ['hip', 'hpR', 6], ['hip', 'hpL', 6]];
/** Never fold closer than this, so knees and elbows do not collapse. */
const APART: [J, J, number][] = [['hpR', 'anR', 40], ['hpL', 'anL', 40], ['shR', 'haR', 20], ['shL', 'haL', 20], ['neck', 'knR', 42], ['neck', 'knL', 42], ['knR', 'toR', 44], ['knL', 'toL', 44]];
const FLOOR: Partial<Record<J, number>> = { head: 11, neck: 9, hip: 11, shR: 8, shL: 8, hpR: 10, hpL: 10, knR: 7, knL: 7 };

/** The body goes limp: points joined by sticks, pushed by the hit and left to gravity. */
export class Ragdoll {
  p = {} as Record<J, { x: number; y: number; ox: number; oy: number }>;
  landed = false; hardLanding = 0;
  constructor(body: Body, vel: Body | null, vx: number, vy: number, at?: { x: number; y: number }, kick = 0, private size = 1) {
    for (const n of NAMES) {
      let ux = vx, uy = vy;
      if (vel) { ux += clamp((body[n].x - vel[n].x) * 0.35, -4, 4); uy += clamp((body[n].y - vel[n].y) * 0.35, -4, 4); }
      if (at) { const d = Math.hypot(body[n].x - at.x, body[n].y - at.y), k = Math.max(0, 1 - d / 70); ux += Math.sign(vx || 1) * kick * k; uy += kick * 0.35 * k; }
      this.p[n] = { x: body[n].x, y: body[n].y, ox: body[n].x - ux, oy: body[n].y - uy };
    }
  }
  step(minX: number, maxX: number) {
    const P = this.p; let low = 0;
    for (const n of NAMES) {
      const q = P[n], vx = (q.x - q.ox) * 0.99, vy = (q.y - q.oy) * 0.99 - 0.56;
      q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy; low = Math.min(low, q.y < (FLOOR[n] ?? 5) ? vy : 0);
    }
    this.hardLanding = !this.landed && (P.hip.y < 24 || P.neck.y < 24) ? -low : 0;
    if (this.hardLanding) this.landed = true;
    const pull = (a: J, b: J, L: number, stiff: number, mode: 0 | 1 | -1) => {
      const A = P[a], B = P[b]; let dx = B.x - A.x, dy = B.y - A.y; const d = Math.hypot(dx, dy) || 0.01;
      if ((mode === 1 && d <= L) || (mode === -1 && d >= L)) return;
      const k = ((d - L) / d) * 0.5 * stiff; dx *= k; dy *= k; A.x += dx; A.y += dy; B.x -= dx; B.y -= dy;
    };
    for (let i = 0; i < 9; i++) {
      for (const [a, b, L] of LINKS) pull(a, b, L * this.size, 1, 0);
      for (const [a, b, L] of HUG) pull(a, b, L * this.size, 1, 1);
      for (const [a, b, L] of APART) pull(a, b, L * this.size, 0.6, -1);
      for (const n of NAMES) {
        const q = P[n], f = (FLOOR[n] ?? 5) * this.size;
        if (q.y < f) { q.y = f; const s = q.x - q.ox; q.ox = q.x - s * 0.9; if (q.oy > q.y) q.oy = q.y + (q.oy - q.y) * 0.2 * -1; }
        q.x = clamp(q.x, minX, maxX);
      }
    }
  }
  body(wpFrom: Body): Body {
    const o = {} as Body; for (const n of NAMES) o[n] = { x: this.p[n].x, y: this.p[n].y };
    // The weapon stays in the hand, pointing where the forearm points, and lies on the floor when it gets there.
    const L = Math.hypot(wpFrom.wp.x - wpFrom.haR.x, wpFrom.wp.y - wpFrom.haR.y) || 20;
    let dx = o.haR.x - o.elR.x, dy = o.haR.y - o.elR.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    let y = o.haR.y + dy * L; if (y < 5) { y = 5; const r = Math.sqrt(Math.max(0, L * L - (o.haR.y - 5) ** 2)); dx = (Math.sign(dx) || 1) * (r / L); }
    o.wp = { x: o.haR.x + dx * L, y };
    return o;
  }
}
