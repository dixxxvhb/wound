import type { Pose } from './skeleton';
import { mixPose } from './skeleton';

/** RS and LS are the shins with blades on: longer reach than a bare foot, gone when the weapon is broken. */
export type Limb = 'blade' | 'RF' | 'LF' | 'RH' | 'LH' | 'RS' | 'LS';
/** high/mid: any block. low: only a crouching block. over: only a standing block. crush: opens any block. */
export type Level = 'mid' | 'low' | 'over' | 'crush';
export interface Hit { from: number; to: number; limb: Limb; dmg: number; level: Level; stun: number; kb: number; knock?: boolean; lift?: number; stop?: number; super?: boolean }
export type Ease = 'lin' | 'in' | 'out' | 'io';
type Key = [number, Partial<Pose> | 'S', Ease?];
export interface Move {
  id: string; total: number; clip: Clip; hits: Hit[]; dx: [number, number, number][]; tier: number;
  next?: string; air?: boolean; throwAt?: number; waveAt?: number; heavy?: boolean; hop?: [number, number, number];
  /** Fires a bolt on frame `at`. `else` is what the button does while the crossbow is winding. */
  shoot?: { at: number; y: number; vy: number; level: Level; cold?: boolean; /** a shotgun blast: strong up close, gone by 400 */ shot?: boolean; else: string };
  /** The parasol is open between these frames. With `shield`, it stops hits from the front and sends shots back. */
  open?: [number, number]; shield?: boolean;
  /** Fired at the sky, comes down on the other fighter: `n` drops, one every `every` frames. */
  rain?: { from: number; n: number; every: number };
  /** Shakes the floor on this frame: anyone near and not in the air is hit low. */
  quake?: { at: number; reach: number; dmg: number };
  /** More bolts after the first, on these frames. */
  volley?: number[];
  /** Marks the floor under the other fighter on `at`; it blows open on `burst`. Walk, dash or jump off the mark. */
  vent?: { at: number; burst: number };
  /** The wheel is thrown a short way and stays there, cutting. */
  saw?: boolean;
  /** Small hits hurt but do not stop it, until the swing is spent. */
  armor?: boolean;
}
export interface Clip { at: number[]; pose: Pose[]; ease: Ease[] }

const E: Record<Ease, (t: number) => number> = { lin: t => t, in: t => t * t, out: t => 1 - (1 - t) ** 3, io: t => t * t * (3 - 2 * t) };
export function compile(stance: Pose, keys: Key[]): Clip {
  let cur = stance; const c: Clip = { at: [], pose: [], ease: [] };
  let spin = 0, flip = 0;
  for (const [f, p, e] of keys) {
    if (p !== 'S') { spin = p.spin ?? spin; flip = p.flip ?? flip; }
    cur = p === 'S' ? { ...stance, spin: Math.round(spin / 360) * 360, flip: Math.round(flip / 360) * 360 } : { ...cur, ...p };
    c.at.push(f); c.pose.push(cur); c.ease.push(e ?? 'io');
  }
  return c;
}
export function sample(c: Clip, f: number, from: Pose): Pose {
  let i = 0; while (i < c.at.length && c.at[i] < f) i++;
  if (i >= c.at.length) return c.pose[c.pose.length - 1];
  const a = i ? c.pose[i - 1] : from, t0 = i ? c.at[i - 1] : 0, span = c.at[i] - t0;
  return mixPose(a, c.pose[i], span <= 0 ? 1 : E[c.ease[i]]((f - t0) / span));
}

export const base: Pose = {
  h: [0, 82, 0], yaw: 0, tw: 0, lean: 5, side: 0, hd: 10, R: [28, -20, 10], L: [24, -20, -10], RF: [14, 8, 8], LF: [-14, 8, -8], RT: 0, LT: 0,
  kR: [1, 0.15, 0.35], kL: [1, 0.15, -0.35], eR: [-0.35, -1, 0.5], eL: [-0.35, -1, -0.5], b: [1, 0.3, 0], spin: 0, flip: 0,
};
export type FighterId = 'vane' | 'juno' | 'sol' | 'odile' | 'wren' | 'twelve';
export interface Spec {
  id: FighterId; name: string; art: string; weapon: 'saber' | 'wheel' | 'blades' | 'crossbow' | 'pendulum' | 'parasol'; size: number; bounce: number; sway?: Pose; wind?: number; /** hold up in the air to float */ glide?: boolean; len: number; wr: number; walk: number; back: number; jump: number; hp: number;
  stance: Pose; crouch: Pose; block: Pose; blockLow: Pose; rise: Pose; fall: Pose; hitHead: Pose; hitBody: Pose; hitLow: Pose; dizzy: Pose; kneel: Pose; dash: Pose; win: Clip; intro: Clip;
  moves: Record<string, Move>;
}

export function build(stance: Pose, defs: Record<string, Omit<Move, 'id' | 'clip' | 'total' | 'dx'> & { keys: Key[]; dx?: Move['dx'] }>): Record<string, Move> {
  const out: Record<string, Move> = {};
  for (const [id, d] of Object.entries(defs)) { const { keys, dx, ...r } = d; out[id] = { id, clip: compile(stance, keys), total: keys[keys.length - 1][0], dx: dx ?? [], ...r }; }
  return out;
}

// ───────── Vane: karate, gear saber. Right side leads; deep, still, straight lines. ─────────
const V: Pose = { ...base, h: [-3, 77, 0], yaw: -48, tw: -40, lean: 5, hd: 8, R: [33, -24, 8], b: [0.82, 0.62, 0], L: [-13, -38, -12], eL: [-1, -0.1, -0.5], RF: [28, 8, 7], LF: [-32, 8, -9] };
const vaneMoves = build(V, {
  W1: { tier: 1, next: 'W2', hits: [{ from: 8, to: 11, limb: 'blade', dmg: 7, level: 'mid', stun: 21, kb: 4 }], dx: [[5, 10, 14]], keys: [
    [5, { R: [-4, 12, 14], b: [-0.5, 1, 0.2], lean: -3, tw: 5, L: [18, -18, -14] }, 'out'], [10, { R: [62, -12, 4], b: [1, -0.15, 0], lean: 15, tw: -60, h: [6, 74, 0], L: [-14, -36, -14] }, 'in'], [14, { R: [34, -42, 2], b: [0.72, -0.8, 0] }, 'out'], [27, 'S']] },
  W2: { tier: 1, next: 'W3', hits: [{ from: 8, to: 11, limb: 'blade', dmg: 7, level: 'mid', stun: 23, kb: 4 }], dx: [[4, 10, 18]], keys: [
    [4, { R: [14, -48, -8], b: [0.2, -1, 0], lean: 14, tw: -10, h: [2, 70, 0] }, 'out'], [10, { R: [60, 2, 6], b: [1, 0.5, 0], lean: 2, tw: -66, h: [8, 78, 0], L: [-20, -30, -14] }, 'in'], [14, { R: [28, 34, 8], b: [0.2, 1, 0] }, 'out'], [28, 'S']] },
  W3: { tier: 2, heavy: true, hits: [{ from: 13, to: 17, limb: 'blade', dmg: 11, level: 'mid', stun: 28, kb: 9, knock: true, stop: 11 }], dx: [[7, 14, 34]], keys: [
    [9, { R: [-2, 36, 6], L: [2, 34, -6], b: [-0.75, 0.8, 0], lean: -10, tw: -10, h: [-2, 84, 0], RF: [34, 26, 7] }, 'out'], [15, { R: [58, -14, 3], L: [46, -20, -4], b: [1, -0.3, 0], lean: 24, h: [14, 64, 0], RF: [46, 8, 7], LF: [-40, 8, -9] }, 'in'], [22, { R: [40, -40, 3], L: [32, -42, -4], b: [0.8, -0.72, 0], h: [14, 60, 0] }, 'out'], [40, 'S']] },
  FW: { tier: 2, heavy: true, hits: [{ from: 13, to: 17, limb: 'blade', dmg: 11, level: 'mid', stun: 24, kb: 8, stop: 10 }], dx: [[8, 14, 66]], keys: [
    [8, { R: [-8, -14, 12], b: [1, 0.02, 0], lean: 0, tw: 12, h: [-10, 74, 0], L: [26, -8, -8] }, 'out'], [14, { R: [76, -8, 0], b: [1, 0, 0], lean: 20, tw: -80, h: [16, 58, 0], RF: [58, 8, 6], LF: [-52, 8, -9], L: [-36, -12, -10] }, 'in'], [22, {}, 'lin'], [38, 'S']] },
  BW: { tier: 2, heavy: true, hits: [{ from: 9, to: 14, limb: 'blade', dmg: 9, level: 'mid', stun: 30, kb: 3, lift: 10.5, knock: true, stop: 9 }], keys: [
    [6, { R: [16, -52, 0], b: [0.5, -0.9, 0], h: [0, 56, 0], lean: 20, tw: -10 }, 'out'], [13, { R: [30, 44, 0], b: [0.55, 1, 0], h: [6, 90, 0], lean: -6, tw: -70, L: [-24, -30, -12] }, 'in'], [20, { R: [14, 50, 0], b: [-0.1, 1, 0] }, 'out'], [40, 'S']] },
  DW: { tier: 1, hits: [{ from: 9, to: 12, limb: 'blade', dmg: 6, level: 'low', stun: 20, kb: 5 }], dx: [[6, 11, 10]], keys: [
    [5, { R: [-4, -20, 14], b: [-0.7, 0.5, 0], h: [-4, 48, 0], lean: 18, tw: 0 }, 'out'], [11, { R: [48, -46, 2], b: [1, -0.32, 0], h: [6, 44, 0], lean: 30, tw: -60, RF: [40, 8, 7] }, 'in'], [16, { R: [40, -50, -8], b: [0.7, -0.3, 0] }, 'out'], [29, 'S']] },
  K: { tier: 1, hits: [{ from: 9, to: 12, limb: 'LF', dmg: 7, level: 'mid', stun: 21, kb: 7 }], dx: [[4, 9, 12]], keys: [
    [5, { LF: [16, 66, -5], LT: 40, h: [8, 84, 0], yaw: 0, lean: 0, kL: [1, 0.7, 0], RF: [12, 8, 6] }, 'out'], [10, { LF: [96, 112, 0], LT: -60, h: [14, 88, 0], lean: -18, yaw: 30 }, 'in'], [13, {}, 'lin'], [18, { LF: [24, 62, -5], LT: 40, lean: 0 }, 'out'], [29, 'S']] },
  FK: { tier: 2, heavy: true, hits: [{ from: 12, to: 16, limb: 'RF', dmg: 10, level: 'mid', stun: 24, kb: 13, stop: 10 }], dx: [[4, 12, 54]], keys: [
    [7, { RF: [18, 74, 6], RT: 10, h: [0, 86, 0], yaw: -80, lean: -8, LF: [-4, 8, -6], kR: [0.8, 1, 0] }, 'out'], [13, { RF: [98, 114, 0], RT: -80, h: [4, 88, 0], yaw: -100, lean: -36, hd: 34, LF: [-6, 8, -6] }, 'in'], [18, {}, 'lin'], [25, { RF: [26, 60, 6], RT: 10, lean: -10 }, 'out'], [38, 'S']] },
  BK: { tier: 2, heavy: true, hits: [{ from: 16, to: 20, limb: 'LF', dmg: 14, level: 'mid', stun: 30, kb: 14, knock: true, stop: 13 }], dx: [[6, 16, 34]], keys: [
    [8, { spin: 170, RF: [4, 8, 4], LF: [14, 52, -6], LT: 20, h: [0, 82, 0], lean: 8, R: [16, -22, 8], b: [0.2, 1, 0] }, 'io'], [17, { spin: 350, LF: [98, 116, 0], LT: -70, h: [2, 87, 0], lean: -34, hd: 30, R: [-14, -26, 10], b: [-0.5, -0.8, 0] }, 'io'], [22, { spin: 364 }, 'out'], [30, { LF: [10, 40, -6], lean: 0, spin: 360 }, 'io'], [42, 'S']] },
  DK: { tier: 2, hits: [{ from: 10, to: 15, limb: 'LF', dmg: 7, level: 'low', stun: 24, kb: 5, knock: true }], keys: [
    [6, { h: [0, 44, 0], RF: [6, 8, 4], LF: [-50, 12, -8], lean: 26, R: [30, -30, 8], b: [0.4, 0.9, 0] }, 'out'], [12, { spin: 180, LF: [-88, 10, 0], LT: 30, h: [0, 42, 0], lean: 30, kL: [0, 1, 0] }, 'in'], [18, { spin: 300 }, 'lin'], [26, { spin: 360, LF: [-40, 8, -8] }, 'out'], [38, 'S']] },
  AW: { tier: 1, air: true, hits: [{ from: 6, to: 20, limb: 'blade', dmg: 9, level: 'over', stun: 25, kb: 6 }], keys: [
    [4, { R: [-2, 36, 6], L: [2, 32, -6], b: [-0.7, 0.8, 0], lean: -8, RF: [16, 44, 7], LF: [-18, 34, -9], LT: 50, RT: 30 }, 'out'], [9, { R: [40, -26, 3], L: [28, -30, -4], b: [0.75, -0.8, 0], lean: 28 }, 'in'], [40, {}]] },
  AK: { tier: 1, air: true, hits: [{ from: 6, to: 18, limb: 'RF', dmg: 8, level: 'over', stun: 23, kb: 8 }], keys: [
    [6, { RF: [80, 52, 0], RT: -50, LF: [0, 58, -9], LT: 60, h: [0, 84, 0], lean: -10, yaw: -80, kL: [1, 0.8, 0] }, 'in'], [40, {}]] },
  H: { tier: 2.5, heavy: true, vent: { at: 12, burst: 32 }, hits: [], keys: [
    [9, { R: [22, 34, 4], L: [16, 32, -4], b: [0.1, -1, 0], lean: -6, tw: -20, h: [0, 86, 0], RF: [30, 22, 7] }, 'out'], [14, { R: [36, -34, 3], L: [30, -30, -4], b: [0.25, -1, 0], lean: 26, h: [6, 54, 0], RF: [36, 8, 7], LF: [-40, 8, -9] }, 'in'], [31, {}, 'lin'], [44, 'S']] },
  S: { tier: 3, heavy: true, waveAt: 26, hits: [{ from: 25, to: 29, limb: 'blade', dmg: 16, level: 'crush', stun: 40, kb: 12, knock: true, stop: 18, super: true }], dx: [[22, 28, 30]], keys: [
    [10, { R: [-22, -30, 14], L: [-10, -34, 2], b: [-1, -0.25, 0], lean: 22, h: [-10, 56, 0], tw: 30, RF: [36, 8, 7], LF: [-40, 8, -9] }, 'out'], [22, { R: [-26, -26, 14], h: [-12, 52, 0] }, 'lin'], [28, { R: [52, 6, 0], L: [20, -10, -10], b: [1, 0.35, 0], lean: 4, tw: -80, h: [14, 66, 0], RF: [52, 8, 7] }, 'in'], [34, { R: [20, 40, 0], b: [-0.1, 1, 0] }, 'out'], [48, {}, 'lin'], [62, 'S']] },
  P1: { tier: 1, next: 'P2', hits: [{ from: 6, to: 9, limb: 'RH', dmg: 4, level: 'mid', stun: 18, kb: 4 }], dx: [[3, 7, 12]], keys: [[7, { R: [76, -4, 0], tw: -80, lean: 12, h: [6, 75, 0] }, 'in'], [10, {}], [21, 'S']] },
  P2: { tier: 1, next: 'K', hits: [{ from: 8, to: 11, limb: 'LH', dmg: 6, level: 'mid', stun: 22, kb: 6 }], dx: [[4, 9, 16]], keys: [[4, { L: [-18, -22, -10], tw: -50 }, 'out'], [9, { L: [74, -4, 0], R: [-10, -36, 10], tw: 60, yaw: 30, lean: 14, h: [10, 74, 0] }, 'in'], [13, {}], [25, 'S']] },
});

// ───────── Juno: tae kwon do, clock wheel. Left side leads; upright, bouncing, kicks in chains. ─────────
const J: Pose = { ...base, h: [0, 87, 0], yaw: 50, tw: 46, lean: 2, hd: 8, L: [27, -10, -4], R: [-2, -30, 16], b: [0.35, -0.9, 0], LF: [19, 8, -6], RF: [-22, 15, 7], RT: 34, eR: [-1, -0.4, 0.4] };
const junoMoves = build(J, {
  W1: { tier: 1, next: 'W2', hits: [{ from: 7, to: 10, limb: 'blade', dmg: 5, level: 'mid', stun: 20, kb: 4 }], dx: [[4, 9, 16]], keys: [
    [4, { R: [-22, 8, 14], b: [-0.6, 0.8, 0], tw: 70, lean: -4 }, 'out'], [9, { R: [66, -8, 0], b: [1, -0.1, 0], tw: -40, yaw: 0, lean: 13, h: [6, 83, 0], L: [-10, -30, -10] }, 'in'], [12, { R: [36, -30, -8], b: [0.7, -0.7, 0] }, 'out'], [24, 'S']] },
  W2: { tier: 1, next: 'W3', hits: [{ from: 7, to: 10, limb: 'blade', dmg: 5, level: 'mid', stun: 22, kb: 4 }], dx: [[4, 9, 18]], keys: [
    [4, { R: [16, -40, -16], b: [0.1, -1, 0], tw: -40, lean: 12 }, 'out'], [9, { R: [60, 10, 4], b: [0.9, 0.6, 0], tw: -30, lean: 2, h: [8, 86, 0], L: [-14, -24, -12] }, 'in'], [12, { R: [24, 38, 8], b: [0.1, 1, 0] }, 'out'], [25, 'S']] },
  W3: { tier: 2, heavy: true, hits: [{ from: 13, to: 18, limb: 'blade', dmg: 10, level: 'mid', stun: 28, kb: 9, knock: true, stop: 11 }], dx: [[4, 15, 36]], keys: [
    [7, { spin: -160, R: [-30, -10, 10], b: [-1, 0, 0], LF: [4, 8, -6], RF: [-6, 20, 8], RT: 10, h: [0, 86, 0] }, 'io'], [16, { spin: -370, R: [55, -4, 0], b: [1, 0.05, 0], lean: 12, LF: [20, 8, -6], RF: [-30, 8, 7], RT: 0 }, 'io'], [20, { spin: -385 }, 'out'], [38, 'S']] },
  FW: { tier: 2, throwAt: 11, hits: [], keys: [
    [7, { R: [-34, 14, 12], b: [-0.7, 0.7, 0], lean: -10, tw: 80, h: [-8, 84, 0], L: [36, 0, -6] }, 'out'], [12, { R: [72, 0, 0], b: [1, 0, 0], lean: 18, tw: -50, yaw: 0, h: [12, 78, 0], L: [-22, -28, -10], LF: [34, 8, -6] }, 'in'], [18, {}, 'lin'], [30, 'S']] },
  BW: { tier: 2, heavy: true, hits: [{ from: 9, to: 14, limb: 'blade', dmg: 8, level: 'mid', stun: 30, kb: 3, lift: 10.5, knock: true, stop: 9 }], dx: [[6, 11, 12]], keys: [
    [6, { R: [14, -54, 4], b: [0.4, -1, 0], h: [0, 58, 0], lean: 18, tw: 60 }, 'out'], [13, { R: [30, 42, 0], b: [0.5, 1, 0], h: [6, 94, 0], lean: -8, tw: -30, L: [-20, -30, -10] }, 'in'], [19, {}, 'lin'], [38, 'S']] },
  DW: { tier: 1, hits: [{ from: 8, to: 11, limb: 'blade', dmg: 5, level: 'low', stun: 20, kb: 5 }], dx: [[5, 9, 10]], keys: [
    [4, { R: [-20, -24, 14], b: [-0.8, 0, 0], h: [0, 54, 0], lean: 18 }, 'out'], [10, { R: [48, -48, 0], b: [1, -0.5, 0], h: [6, 48, 0], lean: 28, tw: -30 }, 'in'], [14, {}, 'lin'], [26, 'S']] },
  K: { tier: 1, next: 'K2', hits: [{ from: 8, to: 11, limb: 'RF', dmg: 6, level: 'mid', stun: 21, kb: 4 }], dx: [[3, 8, 14]], keys: [
    [5, { RF: [14, 68, 18], RT: 60, kR: [1, 0.6, 0.6], yaw: 0, h: [4, 89, 0], lean: -4, LF: [4, 8, -6] }, 'out'], [9, { RF: [94, 112, 0], RT: 60, yaw: -70, tw: -30, lean: -22, hd: 22, h: [6, 91, 0], R: [-24, -34, 12] }, 'in'], [12, {}, 'lin'], [17, { RF: [20, 70, 12], lean: -8 }, 'out'], [27, 'S']] },
  K2: { tier: 1, next: 'K3', hits: [{ from: 8, to: 11, limb: 'RF', dmg: 7, level: 'mid', stun: 23, kb: 4 }], dx: [[3, 8, 16]], keys: [
    [4, { RF: [26, 82, 8], RT: 60, kR: [1, 0.9, 0.4], yaw: -40, h: [4, 90, 0], lean: -16, LF: [4, 8, -6] }, 'out'], [9, { RF: [84, 150, 0], RT: 50, yaw: -80, tw: -30, lean: -36, hd: 34, h: [6, 92, 0], R: [-30, -34, 12] }, 'in'], [12, {}, 'lin'], [18, { RF: [20, 70, 12], lean: -8 }, 'out'], [28, 'S']] },
  K3: { tier: 2, heavy: true, hits: [{ from: 13, to: 18, limb: 'RF', dmg: 11, level: 'mid', stun: 30, kb: 11, knock: true, stop: 12 }], dx: [[4, 14, 26]], keys: [
    [7, { spin: 180, LF: [2, 8, -4], RF: [16, 60, 8], RT: 30, h: [0, 88, 0], lean: -6, R: [10, -26, 12] }, 'io'], [15, { spin: 350, RF: [88, 144, 0], RT: 30, h: [2, 92, 0], lean: -38, hd: 30, L: [-20, -20, -12] }, 'io'], [19, { spin: 410 }, 'lin'], [26, { spin: 370, RF: [0, 40, 8], lean: -4 }, 'out'], [38, 'S']] },
  FK: { tier: 2, heavy: true, hits: [{ from: 12, to: 16, limb: 'LF', dmg: 9, level: 'mid', stun: 24, kb: 13, stop: 10 }], dx: [[3, 13, 72]], keys: [
    [7, { LF: [20, 78, -4], LT: 10, h: [0, 92, 0], yaw: 90, lean: -8, RF: [-2, 14, 6], RT: 30, kL: [0.8, 1, 0] }, 'out'], [13, { LF: [100, 116, 0], LT: -80, h: [6, 92, 0], yaw: 100, lean: -38, hd: 36, RF: [-6, 8, 6], RT: 10 }, 'in'], [17, {}, 'lin'], [24, { LF: [26, 60, -4], LT: 10, lean: -8 }, 'out'], [36, 'S']] },
  BK: { tier: 2, heavy: true, hits: [{ from: 13, to: 18, limb: 'RF', dmg: 11, level: 'over', stun: 28, kb: 5, knock: true, stop: 11 }], dx: [[4, 14, 30]], keys: [
    [10, { RF: [42, 176, 2], RT: 10, h: [4, 93, 0], yaw: 10, lean: -22, hd: 24, LF: [4, 8, -6], R: [-24, -30, 14], L: [-14, -20, -12] }, 'out'], [17, { RF: [84, 60, 0], RT: 40, h: [8, 88, 0], lean: 6, hd: 0 }, 'in'], [21, { RF: [44, 10, 4], RT: 0, h: [12, 80, 0], lean: 14 }, 'out'], [36, 'S']] },
  DK: { tier: 2, hits: [{ from: 9, to: 14, limb: 'RF', dmg: 6, level: 'low', stun: 24, kb: 5, knock: true }], keys: [
    [5, { h: [0, 46, 0], LF: [6, 8, -4], RF: [-46, 12, 8], lean: 24, R: [-10, -40, 12] }, 'out'], [11, { spin: -180, RF: [-90, 10, 0], RT: 30, h: [0, 43, 0], lean: 30, kR: [0, 1, 0] }, 'in'], [17, { spin: -300 }, 'lin'], [24, { spin: -360, RF: [-36, 8, 8] }, 'out'], [35, 'S']] },
  AW: { tier: 1, air: true, hits: [{ from: 5, to: 19, limb: 'blade', dmg: 8, level: 'over', stun: 25, kb: 6 }], keys: [
    [3, { R: [-8, 36, 10], b: [-0.5, 0.9, 0], lean: -8, RF: [-20, 40, 7], LF: [14, 46, -6], LT: 40, RT: 60 }, 'out'], [8, { R: [42, -32, 0], b: [0.7, -0.8, 0], lean: 28, tw: -40 }, 'in'], [40, {}]] },
  AK: { tier: 1, air: true, hits: [{ from: 6, to: 20, limb: 'RF', dmg: 9, level: 'over', stun: 24, kb: 9 }], keys: [
    [6, { RF: [90, 72, 0], RT: -60, LF: [8, 62, -4], LT: 70, h: [0, 88, 0], lean: -14, hd: 20, yaw: -80, R: [-28, -20, 12], kL: [1, 0.8, 0] }, 'in'], [40, {}]] },
  H: { tier: 2.5, throwAt: 11, saw: true, hits: [], keys: [
    [6, { R: [-22, 4, 16], b: [-1, 0.2, 0], tw: 60, lean: -6, h: [-6, 80, 0] }, 'out'], [12, { R: [58, -4, 0], b: [1, 0, 0], tw: -60, lean: 14, h: [8, 78, 0], L: [-18, -20, -14] }, 'in'], [16, {}, 'lin'], [27, 'S']] },
  S: { tier: 3, heavy: true, hop: [14, 56, 34], hits: [
    { from: 20, to: 25, limb: 'RF', dmg: 7, level: 'crush', stun: 40, kb: 3, stop: 9, super: true }, { from: 29, to: 34, limb: 'blade', dmg: 7, level: 'crush', stun: 40, kb: 3, stop: 9, super: true }, { from: 40, to: 46, limb: 'RF', dmg: 13, level: 'crush', stun: 40, kb: 14, knock: true, stop: 18, super: true }], dx: [[14, 46, 96]], keys: [
    [12, { h: [0, 60, 0], lean: 20, tw: 80, R: [-34, -20, 14], b: [-1, -0.2, 0], L: [20, -30, -8] }, 'out'], [22, { spin: 340, h: [0, 92, 0], RF: [90, 116, 0], RT: 40, LF: [0, 30, -4], LT: 50, lean: -30, hd: 26, R: [-52, 4, 6], b: [-1, 0.1, 0] }, 'io'], [32, { spin: 540, RF: [20, 60, 6], R: [-56, -2, 0], lean: -10 }, 'lin'], [43, { spin: 705, RF: [90, 138, 0], lean: -36 }, 'lin'], [49, { spin: 740 }, 'out'], [58, { spin: 720, RF: [-20, 20, 8], LF: [16, 8, -6], LT: 0, lean: 12, h: [0, 74, 0] }, 'io'], [70, 'S']] },
  P1: { tier: 1, next: 'P2', hits: [{ from: 5, to: 8, limb: 'LH', dmg: 4, level: 'mid', stun: 18, kb: 4 }], dx: [[3, 6, 12]], keys: [[6, { L: [76, -2, 0], tw: 85, lean: 10, h: [6, 85, 0] }, 'in'], [9, {}], [19, 'S']] },
  P2: { tier: 1, next: 'K', hits: [{ from: 7, to: 10, limb: 'RH', dmg: 5, level: 'mid', stun: 21, kb: 5 }], dx: [[3, 8, 14]], keys: [[8, { R: [73, -2, 0], L: [4, -18, -10], tw: -50, yaw: 0, lean: 12, h: [8, 84, 0] }, 'in'], [11, {}], [23, 'S']] },
});

export const reel = (s: Pose) => ({
  hitHead: { ...s, lean: -26, hd: -50, h: [s.h[0] - 10, s.h[1] - 3, 0], R: [2, -14, 20], L: [-4, -22, -20], b: [0.2, 1, 0] } as Pose,
  hitBody: { ...s, lean: 34, hd: 30, h: [s.h[0] - 16, s.h[1] - 8, 0], R: [26, -40, 8], L: [20, -42, -6], b: [0.7, -0.5, 0] } as Pose,
  hitLow: { ...s, lean: 28, hd: 10, h: [s.h[0] - 4, s.h[1] - 22, 0], R: [34, -30, 14], L: [6, -44, -14], b: [0.9, 0.2, 0] } as Pose,
  dizzy: { ...s, lean: 18, hd: 40, h: [s.h[0] - 6, s.h[1] - 14, 0], R: [8, -56, 14], L: [2, -56, -14], b: [0.6, -1, 0] } as Pose,
  kneel: { ...s, lean: 34, hd: 10, h: [-6, 40, 0], RF: [24, 8, 8], LF: [-38, 12, -8], LT: -40, R: [24, -52, 10], L: [-10, -48, -12], b: [1, -0.05, 0] } as Pose,
});
export const FIRST: Record<'vane' | 'juno', Spec> = {
  vane: {
    id: 'vane', name: 'Vane', art: 'Karate', weapon: 'saber', size: 1, bounce: 24, len: 84, wr: 5, walk: 2.9, back: 2.4, jump: 11.4, hp: 110, stance: V, moves: vaneMoves, ...reel(V),
    crouch: { ...V, h: [-6, 46, 0], lean: 20, R: [32, -24, 8], RF: [30, 8, 7], LF: [-28, 10, -9], LT: -25 },
    block: { ...V, h: [-8, 74, 0], lean: -4, R: [26, -10, 6], b: [0.18, 1, 0], L: [18, 4, -6], eL: [-0.2, -1, -0.5], tw: -30 },
    blockLow: { ...V, h: [-10, 46, 0], lean: 10, R: [30, -16, 6], b: [0.3, -1, 0], L: [16, -4, -6], LF: [-30, 10, -9], LT: -25 },
    rise: { ...V, RF: [22, 32, 7], LF: [-14, 14, -9], LT: 70, RT: 40, lean: 8, h: [0, 84, 0], R: [30, -14, 10] },
    fall: { ...V, RF: [20, 14, 7], LF: [-20, 22, -9], LT: 50, RT: 20, lean: 12, h: [0, 82, 0], R: [22, 4, 14], b: [0.4, 1, 0], L: [-22, -8, -16] },
    dash: { ...V, lean: 30, h: [12, 70, 0], RF: [44, 12, 7], LF: [-52, 16, -9], LT: 60, R: [-16, -40, 14], b: [-1, -0.05, 0], L: [20, -20, -10] },
    win: compile(V, [[22, { R: [6, 40, 8], b: [0.1, 1, 0], lean: -4, h: [0, 88, 0], RF: [12, 8, 7], LF: [-14, 8, -9], hd: -6 }], [60, {}], [80, { R: [24, -50, 10], b: [0.75, -0.85, 0], L: [-12, -48, -12], hd: 14 }]]),
    intro: compile(V, [[1, { h: [0, 88, 0], RF: [10, 8, 7], LF: [-12, 8, -9], R: [2, -54, 14], L: [-6, -54, -12], b: [0.5, -1, 0], lean: 0, hd: 18 }], [44, {}], [62, { R: [10, 30, 8], b: [0.2, 1, 0], hd: 0 }], [84, 'S']]),
  },
  juno: {
    id: 'juno', name: 'Juno', art: 'Tae kwon do', weapon: 'wheel', size: 1, bounce: 7, len: 20, wr: 33, walk: 3.2, back: 2.6, jump: 12.2, hp: 89, stance: J, moves: junoMoves, ...reel(J),
    crouch: { ...J, h: [-4, 50, 0], lean: 18, LF: [22, 8, -6], RF: [-24, 12, 7], RT: -20 },
    block: { ...J, h: [-8, 84, 0], lean: -6, R: [24, -6, 6], b: [0.5, 0.6, 0], L: [22, 0, -6], tw: 10 },
    blockLow: { ...J, h: [-8, 50, 0], lean: 12, R: [26, -24, 6], b: [0.6, -0.8, 0], L: [18, -6, -6], RF: [-26, 12, 7], RT: -20 },
    rise: { ...J, LF: [20, 40, -6], RF: [-10, 20, 7], RT: 70, LT: 40, lean: 6, h: [0, 90, 0], L: [24, 0, -10] },
    fall: { ...J, LF: [16, 14, -6], RF: [-22, 26, 7], RT: 60, LT: 20, lean: 10, h: [0, 88, 0], L: [16, 22, -18], R: [-24, 10, 18], b: [-0.6, 0.7, 0] },
    dash: { ...J, lean: 32, h: [12, 80, 0], LF: [42, 14, -6], RF: [-50, 20, 7], RT: 60, R: [-34, -30, 14], b: [-1, 0, 0], L: [14, -24, -10] },
    win: compile(J, [[16, { R: [30, 34, 4], b: [0.2, 1, 0], lean: -6, h: [0, 91, 0], hd: -8, RF: [-14, 8, 7], RT: 0 }], [70, {}], [90, { L: [-8, -44, -14], R: [4, 24, 16], b: [-0.8, 0.5, 0], hd: 12 }]]),
    intro: compile(J, [[1, { R: [26, -10, 12], b: [0.6, 0.8, 0], lean: -4, h: [0, 90, 0], RF: [-12, 8, 7], RT: 0, LF: [10, 8, -6], hd: 26, L: [-10, -46, -14] }], [40, {}], [54, { R: [8, 40, 10], b: [0, 1, 0], hd: -20 }], [84, 'S']]),
  },
};
