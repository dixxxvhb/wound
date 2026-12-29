import { add, clamp, dot, len, lerp, lerp3, mul, norm, RAD, sub, type P2, type V3 } from './math';

/**
 * A pose is written in 3D and only flattened to a side view at the end, which is why a spinning kick
 * turns instead of sliding. x is toward the opponent, y is up, z is toward the player's screen.
 * Hands are measured from the base of the neck, feet from the spot on the floor under the fighter.
 */
export interface Pose {
  h: V3; yaw: number; tw: number; lean: number; side: number; hd: number;
  R: V3; L: V3; RF: V3; LF: V3; RT: number; LT: number;
  kR: V3; kL: V3; eR: V3; eL: V3; b: V3; spin: number; flip: number;
}
export const BONE = { thigh: 47, shin: 46, spine: 50, upper: 30, fore: 29, sho: 17, hip: 9, foot: 19, head: 19 };
const NUM = ['yaw', 'tw', 'lean', 'side', 'hd', 'RT', 'LT', 'spin', 'flip'] as const;
const VEC = ['h', 'R', 'L', 'RF', 'LF', 'kR', 'kL', 'eR', 'eL', 'b'] as const;

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = {} as Pose;
  for (const k of NUM) o[k] = lerp(a[k], b[k], t);
  for (const k of VEC) o[k] = lerp3(a[k], b[k], t);
  return o;
}

export const JOINTS = ['hip', 'neck', 'head', 'shR', 'shL', 'elR', 'elL', 'haR', 'haL', 'hpR', 'hpL', 'knR', 'knL', 'anR', 'anL', 'toR', 'toL', 'wp'] as const;
export type JointName = (typeof JOINTS)[number];
export type Body = Record<JointName, P2>;

const turn = (v: V3, deg: number): V3 => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };

/** Two-bone reach: where the elbow or knee goes so the hand or foot lands on target. */
function reach(root: V3, target: V3, l1: number, l2: number, pole: V3): [V3, V3] {
  let d = sub(target, root); let L = len(d);
  const max = (l1 + l2) * 0.998;
  if (L > max) { d = mul(d, max / L); L = max; }
  const min = Math.abs(l1 - l2) + 6;
  if (L < min) { d = mul(norm(L < 0.01 ? [0, -1, 0] : d), min); L = min; }
  const n = mul(d, 1 / L);
  const a = clamp((l1 * l1 + L * L - l2 * l2) / (2 * L), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = sub(pole, mul(n, dot(pole, n))); p = len(p) < 0.01 ? [0, 1, 0] : norm(p);
  return [add(add(root, mul(n, a)), mul(p, h)), add(root, d)];
}

export function solve(p: Pose, x: number, y: number, face: number, weaponLen: number, size = 1): Body {
  const chestUp: V3 = [Math.sin(p.lean * RAD), Math.cos(p.lean * RAD) * Math.cos(p.side * RAD), Math.sin(p.side * RAD)];
  const hip = p.h, neck = add(hip, mul(chestUp, BONE.spine));
  const hipSide = turn([0, 0, BONE.hip], p.yaw), shSide = turn([0, 0, BONE.sho], p.tw);
  const hpR = add(hip, hipSide), hpL = sub(hip, hipSide);
  const drop = mul(chestUp, -5), shR = add(add(neck, shSide), drop), shL = add(sub(neck, shSide), drop);
  const headDir = norm(add(chestUp, [Math.sin(p.hd * RAD) * 0.9, 0, 0])), head = add(neck, mul(headDir, BONE.head));
  const [elR, haR] = reach(shR, add(neck, p.R), BONE.upper, BONE.fore, p.eR);
  const [elL, haL] = reach(shL, add(neck, p.L), BONE.upper, BONE.fore, p.eL);
  const [knR, anR] = reach(hpR, p.RF, BONE.thigh, BONE.shin, p.kR);
  const [knL, anL] = reach(hpL, p.LF, BONE.thigh, BONE.shin, p.kL);
  // Toes: 0 is flat to the floor; more points the toe away along the shin.
  const toe = (kn: V3, an: V3, t: number): V3 => {
    const shin = norm(sub(an, kn)), flat: V3 = [1, -0.12, 0], k = clamp(t / 90, -1, 1);
    const up: V3 = [0.25, 1, 0];
    return add(an, mul(norm(k >= 0 ? lerp3(flat, shin, k) : lerp3(flat, up, -k)), BONE.foot));
  };
  const wp = add(haR, mul(norm(p.b), weaponLen));
  const pts: Record<JointName, V3> = { hip, neck, head, shR, shL, elR, elL, haR, haL, hpR, hpL, knR, knL, anR, anL, toR: toe(knR, anR, p.RT), toL: toe(knL, anL, p.LT), wp };
  const out = {} as Body, cf = Math.cos(p.flip * RAD), sf = Math.sin(p.flip * RAD);
  for (const k of JOINTS) {
    let v = pts[k];
    if (p.spin) v = turn(v, p.spin);
    if (p.flip) { const hx = p.h[0], hy = p.h[1], dx = v[0] - hx, dy = v[1] - hy; v = [hx + dx * cf + dy * sf, hy - dx * sf + dy * cf, v[2]]; }
    out[k] = { x: x + v[0] * face * size, y: y + v[1] * size };
  }
  return out;
}

export function mixBody(a: Body, b: Body, t: number): Body {
  const o = {} as Body;
  for (const k of JOINTS) o[k] = { x: lerp(a[k].x, b[k].x, t), y: lerp(a[k].y, b[k].y, t) };
  return o;
}
