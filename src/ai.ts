import type { Input, Match } from './sim';
import { NONE } from './sim';

export type Level = 0 | 1 | 2;
export const LEVELS = ['Easy', 'Fair', 'Hard'];
/** The computer presses the same buttons a person does. It never reads your hands, it only reacts after a delay. */
const T = [{ react: 26, idle: 34, keen: 0.45, guard: 0.35, chain: 0.3, punish: 0.2 }, { react: 16, idle: 17, keen: 0.7, guard: 0.6, chain: 0.65, punish: 0.55 }, { react: 9, idle: 7, keen: 0.9, guard: 0.85, chain: 0.95, punish: 0.92 }];
/** Skill can sit between two levels, so the climb gets harder a little at a time. */
const skill = (v: number) => { const c = Math.max(0, Math.min(2, v)), i = Math.min(1, Math.floor(c)), t = c - i, a = T[i], b = T[i + 1]; return Object.fromEntries(Object.keys(a).map(k => [k, (a as Record<string, number>)[k] * (1 - t) + (b as Record<string, number>)[k] * t])) as (typeof T)[0]; };

export class Brain {
  private wait = 30; private held: Input = { ...NONE }; private hold = 0; private seen = ''; private seenAt = 0; private decided = false;
  private k: (typeof T)[0];
  constructor(private me: 0 | 1, level: number) { this.k = skill(level); }
  think(m: Match): Input {
    const f = m.f[this.me], o = m.f[1 - this.me], k = this.k, r = m.rand;
    if (m.phase !== 'fight') return NONE;
    const d = Math.abs(o.x - f.x), fwd = Math.sign(o.x - f.x) || 1, sig = o.state + (o.move?.id ?? '');
    if (sig !== this.seen) { this.seen = sig; this.seenAt = m.frame; this.decided = false; }
    const press = (b: 'w' | 'k' | 's' | 'q', x = 0, y = 0): Input => { this.hold = 0; return { x: x * fwd, y, w: b === 'w', k: b === 'k', s: b === 's', q: b === 'q' }; };
    // Keep a combo going when the last hit landed.
    if (f.state === 'move') { if (f.touched && f.t % 5 === 0 && r() < k.chain * 0.7) { if (f.steam >= 100 && r() < 0.35) return press('s'); if (f.steam >= 50 && f.steam < 100 && d < 130 && r() < 0.12) return press('s', 1); if (f.move!.next) return press(f.move!.id[0] === 'K' ? 'k' : 'w'); return press(r() < 0.5 ? 'k' : 'w', r() < 0.5 ? 1 : -1); } return NONE; }
    // React once to what the other fighter just did.
    if (!this.decided && m.frame - this.seenAt >= k.react) {
      this.decided = true;
      const mv = o.state === 'move' ? o.move! : null;
      if (mv && d < 175) {
        const last = mv.hits[mv.hits.length - 1]?.to ?? 0;
        if (o.t < last && d < 130 && r() < k.punish * 0.3) { this.wait = 12; return press('q', -1); }
        if (f.spec.id === 'wren' && f.armed && o.t < last && d < 130 && r() < k.punish * 0.35) { this.wait = 10; return press('w', -1); }
        if (o.t < last && r() < k.guard) { const low = mv.hits[0]?.level === 'low'; this.held = { ...NONE, x: low ? 0 : -fwd * 0.5, y: low ? -1 : 0 }; this.hold = last - o.t + 6; }
        else if (o.t >= last && r() < k.punish) { this.wait = 8; return d < 105 ? press(r() < 0.5 ? 'w' : 'k') : press('k', 1); }
      }
      if (o.vent && Math.abs(o.vent.x - f.x) < 60 && r() < k.guard) { this.wait = 12; return press('q', r() < 0.5 ? -1 : 1); }
      if (o.state === 'air' && d < 130 && r() < k.punish) { this.wait = 14; return press('w', -1); }
      if (o.state === 'dizzy') { this.wait = 6; if (d < 110) return press('w', r() < 0.4 ? 1 : 0); this.held = { ...NONE, x: fwd }; this.hold = 12; }
    }
    if (this.hold > 0) { this.hold--; return this.held; }
    if (--this.wait > 0) return NONE;
    this.wait = Math.round(k.idle * (0.5 + r()));
    if (o.state === 'down' || o.state === 'getup') { this.held = { ...NONE, x: d < 120 ? -fwd : 0 }; this.hold = 14; return this.held; }
    if (f.steam >= 100 && d < 190 && r() < 0.5) return press('s');
    if (f.steam >= 50 && f.steam < 100 && r() < 0.2 && ({ vane: d > 130 && d < 420, juno: d < 200, sol: d < 170, odile: d > 130, wren: d < 260, twelve: d < 130 && r() < 0.5 })[f.spec.id]) return press('s', 1);
    if (r() > k.keen) { this.held = { ...NONE, x: r() < 0.55 ? fwd : -fwd, y: r() < 0.12 ? -1 : 0 }; this.hold = 12 + r() * 16; return this.held; }
    const q = r(), juno = f.spec.id === 'juno', far = f.spec.id === 'odile', big = f.spec.id === 'twelve';
    if (far && f.armed) { // keep away, shoot when wound, kick when crowded
      if (f.reload <= 0 && d > 110) return q < 0.72 ? press('w') : q < 0.9 ? press('w', 0, -1) : press('w', -1);
      if (d < 110 && q < 0.4) return press('k', 1); if (d < 240 && q > 0.55 && Math.abs(f.x) < 420) { this.held = { ...NONE, x: -fwd }; this.hold = 16 + r() * 14; return this.held; }
    }
    if (f.spec.id === 'wren' && f.armed && f.reload <= 0 && d > 110 && d < 360 && q < 0.42) return press('w', 1);
    if (f.spec.id === 'vane' && f.armed && d > 105 && d < 190 && q < 0.4) return press('w', 1); // his reach is the point
    if (big && d < 210 && d > 120 && q < 0.5) return q < 0.2 ? press('k', 1) : q < 0.36 ? press('w', 1) : press('k');
    if (d > 200 && !far && r() < k.keen * 0.3) { this.wait = 9; return press('q', 1); }
    if (d > 240) { if (juno && f.armed && q < 0.4) return press('w', 1); this.held = { ...NONE, x: fwd, y: q > 0.93 ? 1 : 0 }; this.hold = 16 + r() * 18; return this.held; }
    if (d > 135) { if (q < 0.34) return press('k', 1); if (q < 0.55) return press('w', 1); if (q < 0.63) { this.held = { ...NONE, x: fwd, y: 1 }; this.hold = 3; this.wait = 16; return this.held; } this.held = { ...NONE, x: fwd }; this.hold = 8 + r() * 12; return this.held; }
    if (q < 0.3) return press('w'); if (q < 0.55) return press('k'); if (q < 0.66) return press('w', 0, -1); if (q < 0.76) return press('k', 0, -1); if (q < 0.86) return press('k', -1); if (q < 0.93) return press('k', 1);
    this.held = { ...NONE, x: -fwd }; this.hold = 12; return this.held;
  }
}
