import { clamp, lerp, rng, segSeg, type P2 } from './math';
import { mixBody, mixPose, solve, type Body, type JointName, type Pose } from './skeleton';
import { SPECS } from './cast';
import { sample, type FighterId, type Hit, type Move, type Spec } from './moves';
import { Ragdoll } from './ragdoll';

export const EDGE = 500, SPREAD = 720, ROUND = 120 * 60, WINS = 2, GRAV = 0.62;
export interface Input { x: number; y: number; w: boolean; k: boolean; s: boolean; /** dash */ q: boolean }
export const NONE: Input = { x: 0, y: 0, w: false, k: false, s: false, q: false };
export type State = 'intro' | 'free' | 'air' | 'land' | 'move' | 'block' | 'hit' | 'dizzy' | 'down' | 'getup' | 'dash' | 'back' | 'win' | 'lose';
export type Ev =
  | { t: 'hit'; x: number; y: number; dir: number; dmg: number; heavy: boolean; head: boolean; crit: boolean; cold: boolean; limb: string; who: number; combo: number }
  | { t: 'block'; x: number; y: number; dir: number; who: number; metal: boolean } | { t: 'crush'; x: number; y: number; who: number }
  | { t: 'swing'; who: number; heavy: boolean; metal: boolean } | { t: 'jump' | 'land' | 'step'; who: number; x: number } | { t: 'dash'; who: number; x: number; y: number }
  | { t: 'fall'; who: number; x: number; hard: number } | { t: 'break'; who: number; x: number; y: number } | { t: 'mend'; who: number }
  | { t: 'throw' | 'catch'; who: number } | { t: 'steam'; who: number; big: boolean } | { t: 'half'; who: number } | { t: 'mark' | 'burst'; who: number; x: number } | { t: 'full'; who: number }
  | { t: 'shoot'; who: number; cold: boolean; shot: boolean; x: number; y: number } | { t: 'loaded'; who: number } | { t: 'quake'; who: number; x: number; reach: number } | { t: 'shrug'; who: number; x: number; y: number }
  | { t: 'round'; n: number } | { t: 'fight' } | { t: 'ko'; who: number } | { t: 'time' } | { t: 'bell'; left: number } | { t: 'over'; winner: number };

type Btn = 'w' | 'k' | 's';
const CHUNK: [JointName, JointName, number, 'head' | 'body' | 'legs'][] = [['head', 'head', 13, 'head'], ['hip', 'neck', 15, 'body'], ['hpR', 'knR', 9, 'legs'], ['knR', 'anR', 7, 'legs'], ['hpL', 'knL', 9, 'legs'], ['knL', 'anL', 7, 'legs']];

export class Fighter {
  spec: Spec; x = 0; y = 0; vx = 0; vy = 0; face = 1; state: State = 'intro'; t = 0; hp: number; shown: number; steam = 0; grip = 100; broken = 0; guard = 100;
  move: Move | null = null; landed = new Set<number>(); touched = false; pose: Pose; from: Pose; body: Body; last: Body; rag: Ragdoll | null = null; ragBody: Body | null = null;
  buf: { b: Btn; x: number; y: number; n: number } | null = null; stun = 0; combo = 0; reel: 'hitHead' | 'hitBody' | 'hitLow' = 'hitBody'; low = false; phase = 0; wins = 0; safe = 0;
  wheel: { x: number; y: number; vx: number; t: number; hit: number; rot: number; saw: number } | null = null; vent: { x: number; t: number; hit: boolean } | null = null; dashing: { dir: number; n: number } | null = null; hover = 0; flew = false; wave: { x: number; dir: number; t: number; hit: boolean } | null = null;
  bolts: { x: number; y: number; vx: number; vy: number; t: number; cold: boolean; dmg: number; level: Hit['level']; hit: boolean; shot?: boolean; rain?: boolean }[] = []; reload = 0; floating = false;
  tap = { dir: 0, t: 99, prev: 0 }; inp: Input = NONE; clock = 0;
  constructor(id: FighterId, public i: number) {
    this.spec = SPECS[id]; this.hp = this.shown = this.spec.hp; this.pose = this.from = this.spec.stance; this.face = i ? -1 : 1; this.x = i ? 120 : -120;
    this.body = this.last = this.solve(this.pose);
  }
  get armed() { return !this.broken && !this.wheel; }
  /** Is the parasol open? */
  get shade() { const o = this.move?.open; return this.spec.weapon === 'parasol' && this.armed && (this.state === 'block' || this.state === 'win' || (this.state === 'intro' && this.t < 60) || this.floating || (!!o && this.t >= o[0] && this.t <= o[1])); }
  get rooted() { return this.state === 'free'; }
  get crouching() { return this.low && (this.state === 'free' || this.state === 'block'); }
  solve(p: Pose) {
    const b = solve(p, this.x, this.y, this.face, this.spec.len, this.spec.size);
    if (this.spec.weapon === 'pendulum' && b.wp.y < 24) { const dy = Math.max(24 - b.haR.y, -1e3), L = Math.hypot(b.wp.x - b.haR.x, b.wp.y - b.haR.y); if (Math.abs(dy) < L) b.wp = { x: b.haR.x + (Math.sign(b.wp.x - b.haR.x) || this.face) * Math.sqrt(L * L - dy * dy), y: 24 }; } // the weight drags on the floor, not through it
    return b;
  }
  set(s: State) { this.state = s; this.t = 0; const sp = this.pose.spin; this.from = { ...this.pose, spin: sp - 360 * Math.round(sp / 360), flip: this.pose.flip - 360 * Math.round(this.pose.flip / 360) }; if (s !== 'move') this.move = null; }
}

export class Match {
  f: [Fighter, Fighter]; phase: 'intro' | 'fight' | 'ko' | 'over' = 'intro'; t = 0; left = ROUND; round = 1; stop = 0; ev: Ev[] = []; rand: () => number; frame = 0; winner = -1; slow = 1;
  constructor(a: FighterId, b: FighterId, seed = 7) { this.f = [new Fighter(a, 0), new Fighter(b, 1)]; this.rand = rng(seed); this.ev.push({ t: 'round', n: 1 }); }

  private reset() {
    this.f = this.f.map((o, i) => { const n = new Fighter(o.spec.id, i); n.wins = o.wins; n.steam = Math.min(60, o.steam); n.set('free'); return n; }) as [Fighter, Fighter];
    this.phase = 'intro'; this.t = 30; this.left = ROUND; this.round++; this.winner = -1; this.ev.push({ t: 'round', n: this.round });
  }

  step(a: Input, b: Input) {
    this.frame++;
    const inp = [a, b];
    this.f.forEach((f, i) => this.read(f, this.phase === 'fight' ? inp[i] : NONE));
    for (const f of this.f) f.shown = f.shown > f.hp ? Math.max(f.hp, f.shown - (f.combo ? 0.12 : 0.7)) : f.hp;
    if (this.stop > 0) { this.stop--; return; }
    this.t++; this.slow = 1;
    if (this.phase === 'intro' && this.t >= 100) { this.phase = 'fight'; this.t = 0; for (const f of this.f) if (f.state === 'intro') f.set('free'); this.ev.push({ t: 'fight' }); }
    if (this.phase === 'fight') {
      this.left--;
      if (this.left <= 600 && this.left > 0 && this.left % 60 === 0) this.ev.push({ t: 'bell', left: this.left / 60 });
      if (this.left <= 0) { this.ev.push({ t: 'time' }); const [p, q] = this.f, d = p.hp / p.spec.hp - q.hp / q.spec.hp; this.finish(Math.abs(d) < 0.001 ? -1 : d > 0 ? 0 : 1); }
    }
    if (this.phase === 'ko') {
      if (this.t < 70) this.slow = 0.28; else if (this.t < 90) this.slow = lerp(0.28, 1, (this.t - 70) / 20);
      if (this.t === 95 && this.winner >= 0 && this.f[this.winner].y <= 0) this.f[this.winner].set('win');
      if (this.t >= 230) { const done = this.f.findIndex(f => f.wins >= WINS); if (done >= 0) { this.phase = 'over'; this.ev.push({ t: 'over', winner: done }); } else this.reset(); }
    }
    for (const f of this.f) this.act(f, this.f[1 - f.i]);
    this.apart();
    for (const f of this.f) { f.last = f.body; this.animate(f); }
    for (const f of this.f) this.strike(f, this.f[1 - f.i]);
    for (const f of this.f) this.flying(f, this.f[1 - f.i]);
  }

  private finish(w: number) {
    if (this.phase !== 'fight') return;
    this.phase = 'ko'; this.t = 0; this.winner = w;
    if (w >= 0) this.f[w].wins++; else for (const f of this.f) f.wins = Math.min(WINS - 1, f.wins + 1);
  }

  private read(f: Fighter, i: Input) {
    const sx = Math.abs(i.x) > 0.35 ? Math.sign(i.x) * f.face : 0;
    f.tap.t++;
    if (sx !== f.tap.prev) { if (sx) { if (sx === f.tap.dir && f.tap.t < 15) { f.tap.dir = 0; f.tap.t = 99; f.dashing = { dir: sx, n: 2 }; } else { f.tap.dir = sx; f.tap.t = 0; } } f.tap.prev = sx; }
    if (i.q) f.dashing = { dir: sx || 1, n: 9 }; else if (f.dashing && --f.dashing.n <= 0) f.dashing = null;
    const b: Btn | null = i.s ? 's' : i.w ? 'w' : i.k ? 'k' : null;
    if (b) f.buf = { b, x: sx, y: Math.abs(i.y) > 0.4 ? Math.sign(i.y) : 0, n: 10 }; else if (f.buf && --f.buf.n <= 0) f.buf = null;
    f.inp = i;
  }
  /** On the ground any time, in the air once a jump. The first moment of a back dash cannot be hit. Twelve only lumbers. */
  private dash(f: Fighter): boolean {
    const d = f.dashing; if (!d) return false; const big = f.spec.size > 1;
    if (f.state === 'air') { if (f.flew || big) return false; f.flew = true; f.hover = 11; f.vx = f.face * d.dir * 11.5; f.vy = 0; }
    else { f.set(d.dir > 0 ? 'dash' : 'back'); f.vx = f.face * d.dir * (big ? 8.5 : d.dir > 0 ? 12 : 11); if (d.dir < 0 && !big) f.safe = Math.max(f.safe, 9); }
    f.dashing = null; this.ev.push({ t: 'dash', who: f.i, x: f.x, y: f.y }); return true;
  }

  private pick(f: Fighter): Move | null {
    const b = f.buf; if (!b) return null; const m = f.spec.moves;
    if (b.b === 's') { if (f.steam < 50 || !f.armed || f.y > 0) return null; return f.steam >= 100 && b.x <= 0 ? m.S : m.H; }
    if (f.y > 0) return b.b === 'w' && f.armed ? this.loaded(f, m.AW) : m.AK;
    if (b.b === 'w' && !f.armed) return m.P1;
    const d = b.y < 0 ? 'D' : b.x > 0 ? 'F' : b.x < 0 ? 'B' : '';
    return this.loaded(f, m[d + b.b.toUpperCase()] ?? m[b.b === 'w' ? 'W1' : 'K']);
  }
  private loaded(f: Fighter, m: Move) { return m.shoot && f.reload > 0 && m.tier < 2.5 ? f.spec.moves[m.shoot.else] : m; }
  private start(f: Fighter, m: Move) {
    f.set('move'); f.move = m; f.landed.clear(); f.touched = false; f.buf = null; if (!m.air) f.vx = 0;
    if (m.tier === 3) { f.steam = 0; this.ev.push({ t: 'steam', who: f.i, big: true }); this.stop = 16; }
    if (m.tier === 2.5) { f.steam -= 50; this.ev.push({ t: 'steam', who: f.i, big: false }); this.stop = 7; }
  }

  private act(f: Fighter, o: Fighter) {
    f.floating = false;
    f.t++; f.clock++; f.safe = Math.max(0, f.safe - 1);
    if (f.broken && --f.broken === 0) { f.grip = 100; this.ev.push({ t: 'mend', who: f.i }); }
    if (f.reload && --f.reload === 0) this.ev.push({ t: 'loaded', who: f.i });
    if (f.state !== 'block') f.guard = Math.min(100, f.guard + 0.35);
    if (f.state !== 'hit' && f.state !== 'down' && f.state !== 'dizzy') f.combo = 0;
    const turnable = f.state === 'free' || f.state === 'land' || (f.state === 'getup' && f.t < 4);
    if (turnable && Math.abs(o.x - f.x) > 4) f.face = o.x > f.x ? 1 : -1;
    const wantX = Math.abs(f.inp.x) > 0.35 ? Math.sign(f.inp.x) : 0, down = f.inp.y < -0.5;
    switch (f.state) {
      case 'intro': case 'win': case 'lose': f.vx = 0; break;
      case 'free': {
        f.low = down; f.flew = false; f.hover = 0;
        if (this.dash(f)) break;
        const m = this.pick(f); if (m) { this.start(f, m); break; }
        if (f.inp.y > 0.55) { f.set('air'); f.vy = f.spec.jump; f.vx = wantX * 4.4; f.y = 0.01; this.ev.push({ t: 'jump', who: f.i, x: f.x }); break; }
        const go = wantX * f.face; f.vx = down || !wantX ? 0 : wantX * (go > 0 ? f.spec.walk : f.spec.back);
        const old = f.phase; f.phase = f.vx ? f.phase + (Math.abs(f.vx) / 46) * go : Math.round(f.phase * 2) / 2;
        if (f.vx && Math.floor(old * 2) !== Math.floor(f.phase * 2)) this.ev.push({ t: 'step', who: f.i, x: f.x });
        break;
      }
      case 'air': { if (this.dash(f)) break; const m = this.pick(f); if (m?.air) { const vy = f.vy; this.start(f, m); f.vy = vy; } break; }
      case 'land': f.vx = 0; if (f.t >= 5) f.set('free'); break;
      case 'dash': case 'back': f.vx *= 0.9; if (f.t > 5) { const m = this.pick(f); if (m) { this.start(f, m); break; } } if (f.t >= (f.state === 'dash' ? 15 : 17)) f.set('free'); break;
      case 'block': f.vx *= 0.85; f.low = down; if (f.t >= f.stun) f.set('free'); break;
      case 'hit': f.vx *= 0.87; if (f.t >= f.stun) f.set('free'); break;
      case 'dizzy': f.vx *= 0.85; if (f.t >= f.stun) { f.guard = 100; f.set('free'); } break;
      case 'down': {
        f.rag!.step(-EDGE - 30, EDGE + 30); if (f.rag!.hardLanding) this.ev.push({ t: 'fall', who: f.i, x: f.rag!.p.hip.x, hard: f.rag!.hardLanding });
        f.x = clamp(f.rag!.p.hip.x, -EDGE, EDGE); f.y = 0; f.vx = 0;
        if (f.hp > 0 && f.rag!.landed && f.t > 52) { f.ragBody = f.body; f.rag = null; f.pose = f.spec.kneel; f.face = o.x > f.x ? 1 : -1; f.set('getup'); f.safe = 44; }
        break;
      }
      case 'getup': if (f.t >= 30) f.set('free'); break;
      case 'move': this.moving(f); break;
    }
    if (f.y > 0 && f.state !== 'down') {
      if (f.hover > 0) { f.vy = 0; if (--f.hover === 0) f.vx *= 0.42; } else f.vy -= GRAV;
      if (f.spec.glide && f.armed && f.state === 'air' && f.inp.y > 0.4 && f.vy < -1.5) { f.vy = -1.5; f.floating = true; f.vx = lerp(f.vx, wantX * 4, 0.08); }
      f.y += f.vy;
      if (f.y <= 0) { f.y = 0; f.vy = 0; this.ev.push({ t: 'land', who: f.i, x: f.x }); f.set('land'); }
    }
    f.x = clamp(f.x + f.vx, -EDGE, EDGE);
  }

  private moving(f: Fighter) {
    const m = f.move!;
    if (!m.air) { f.vx = 0; for (const [a, b, d] of m.dx) if (f.t > a && f.t <= b) f.vx = (f.face * d) / (b - a); }
    const first = m.hits[0]?.from ?? m.throwAt ?? m.shoot?.at ?? 0;
    if (f.t === Math.max(1, first - 3)) this.ev.push({ t: 'swing', who: f.i, heavy: !!m.heavy, metal: m.hits[0]?.limb === 'blade' || !!m.throwAt });
    if (m.throwAt === f.t) { f.wheel = { x: f.body.wp.x, y: 122, vx: f.face * 15, t: 0, hit: 0, rot: 0, saw: m.saw ? 58 : 0 }; this.ev.push({ t: 'throw', who: f.i }); }
    if (m.vent && f.t === m.vent.at) { const o = this.f[1 - f.i], far = clamp((o.x - f.x) * f.face, 46, 460); f.vent = { x: clamp(f.x + f.face * far, -EDGE, EDGE), t: m.vent.burst - m.vent.at, hit: false }; this.ev.push({ t: 'mark', who: f.i, x: f.vent.x }); }
    if (m.shoot && (m.shoot.at === f.t || m.volley?.includes(f.t))) { const h = f.body.haR, v = m.shoot.cold ? 21 : 17; f.bolts.push({ x: h.x + f.face * 34, y: h.y + (m.air ? -14 : 2), vx: f.face * (m.shoot.vy ? v * 0.8 : v), vy: m.shoot.vy, t: 0, cold: !!m.shoot.cold, dmg: m.volley ? 5 : 8, level: m.shoot.level, hit: !!m.rain, shot: m.shoot.shot }); if (m.rain) { const b = f.bolts[f.bolts.length - 1]; b.x = f.body.wp.x; b.y = f.body.wp.y; b.vx = 0; b.vy = 24; } if (m.shoot.shot && m.air) f.vy = 6; /* the kick throws her back up */ f.reload = f.spec.wind ?? 0; this.ev.push({ t: 'shoot', who: f.i, cold: !!m.shoot.cold, shot: !!m.shoot.shot, x: m.shoot.shot || m.rain ? f.body.wp.x : h.x + f.face * 36, y: m.shoot.shot || m.rain ? f.body.wp.y : h.y }); }
    if (m.rain) { const k = (f.t - m.rain.from) / m.rain.every; if (k >= 0 && k < m.rain.n && Number.isInteger(k)) f.bolts.push({ x: this.f[1 - f.i].x + [0, 26, -22, 12, -30, 18, 0][k % 7], y: 460, vx: 0, vy: -20, t: 0, cold: false, dmg: k === m.rain.n - 1 ? 9 : 5, level: 'crush', hit: false, rain: true }); }
    if (m.quake && m.quake.at === f.t) this.quake(f, m.quake);
    if (m.waveAt === f.t) f.wave = { x: f.x + f.face * 85, dir: f.face, t: 0, hit: false };
    // Landing a move lets you flow into the next one: same button for the chain, a bigger move to finish.
    if (f.buf && f.t > first) {
      const b = f.buf, base = m.id[0] === 'P' ? 'w' : m.id[m.id.length - 1] === 'K' || m.id[0] === 'K' ? 'k' : 'w', still = !b.x && !b.y;
      const last = m.hits[m.hits.length - 1]?.to ?? 0;
      if (m.next && b.b === base && (still || b.x > 0) && (f.touched || f.t > last + 2) && f.t < m.total - 2) { this.start(f, f.spec.moves[m.next]); return; }
      if (f.touched && !m.air) { const n = this.pick(f); if (n && n.tier > m.tier) { this.start(f, n); return; } }
    }
    if (!m.air && f.t >= m.total) f.set('free');
  }

  private quake(f: Fighter, q: NonNullable<Move['quake']>) {
    const o = this.f[1 - f.i], x = f.x + f.face * 30; this.ev.push({ t: 'quake', who: f.i, x, reach: q.reach });
    if (this.phase === 'fight' && this.open(o) && o.y <= 4 && Math.abs(o.x - x) < q.reach && o.state !== 'hit') this.land(f, o, { from: 0, to: 0, limb: 'RF', dmg: q.dmg, level: 'low', stun: 24, kb: 5, knock: true, stop: 8 }, { part: 'legs', x: o.x, y: 12 });
  }

  /** Bodies cannot stand inside each other, or walk so far apart that both cannot be on screen. */
  private apart() {
    const [a, b] = this.f, wide = Math.abs(b.x - a.x) - SPREAD;
    if (wide > 0) for (const f of this.f) { const out = Math.sign(f.x - this.f[1 - f.i].x); if (f.vx * out > 0) f.x -= out * wide; }
    if ([a, b].some(f => f.state === 'down' || f.state === 'getup') || Math.abs(a.y - b.y) > 95) return;
    const gap = 22 * (a.spec.size + b.spec.size) + (a.spec.size + b.spec.size - 2) * 30, d = b.x - a.x, s = Math.sign(d) || (a.face > 0 ? 1 : -1);
    if (Math.abs(d) >= gap) return;
    const push = (gap - Math.abs(d)) / 2; a.x = clamp(a.x - s * push, -EDGE, EDGE); b.x = clamp(b.x + s * push, -EDGE, EDGE);
    if (Math.abs(b.x - a.x) < gap - 0.01) { if (Math.abs(a.x) >= EDGE) b.x = a.x + s * gap; else a.x = b.x - s * gap; }
  }

  private animate(f: Fighter) {
    const s = f.spec; let p: Pose = f.pose; const ease = (n: number) => { const t = clamp(f.t / n, 0, 1); return t * t * (3 - 2 * t); };
    switch (f.state) {
      case 'intro': p = sample(s.intro, f.t, f.from); break;
      case 'win': p = sample(s.win, f.t, f.from); break;
      case 'free': {
        const c = f.clock, g = f.low ? s.crouch : s.sway && !f.vx ? mixPose(s.stance, s.sway, 0.5 - 0.5 * Math.cos(c / s.bounce)) : s.stance; p = { ...g };
        if (!f.low) {
          const juno = s.id === 'juno', br = Math.sin(c / s.bounce), up = juno ? Math.abs(br) * 4 - 2 : br * 1.3;
          p.h = [g.h[0], g.h[1] + up, 0]; p.R = [g.R[0], g.R[1] + br * (juno ? 1 : 1.6), g.R[2]]; p.L = [g.L[0] + (juno ? br * 1.5 : 0), g.L[1] - br, g.L[2]];
          if (f.vx) {
            const foot = (ph: number): [number, number] => { const q = ph - Math.floor(ph), A = 14; return q < 0.62 ? [A - (2 * A * q) / 0.62, 0] : [-A + (2 * A * (q - 0.62)) / 0.38, Math.sin(((q - 0.62) / 0.38) * Math.PI) * 8]; };
            const r = foot(f.phase), l = foot(f.phase + 0.5), w = Math.sin(f.phase * Math.PI * 4);
            p.RF = [g.RF[0] + r[0], g.RF[1] + r[1], g.RF[2]]; p.LF = [g.LF[0] + l[0], g.LF[1] + l[1], g.LF[2]]; p.RT = r[1] * 2.5; p.LT = l[1] * 2.5; p.h = [g.h[0], g.h[1] + w * 1.4 - 1, 0]; p.lean = g.lean + (f.vx * f.face > 0 ? 5 : -3);
          }
        }
        p = mixPose(f.from, p, ease(8)); break;
      }
      case 'air': { if (f.hover > 0) { p = mixPose(f.from, s.dash, ease(4)); if (f.vx * f.face < 0) p = mixPose(f.from, { ...s.fall, lean: 16 }, ease(4)); break; } const k = clamp((f.vy + 3) / -7 + 0.5, 0, 1); p = mixPose(f.from, mixPose(s.rise, s.fall, k), ease(7)); break; }
      case 'land': p = mixPose(f.from, { ...s.crouch, h: [s.crouch.h[0], s.crouch.h[1] + 16, 0] }, ease(4)); break;
      case 'dash': p = f.t < 10 ? mixPose(f.from, s.dash, ease(5)) : mixPose(s.dash, s.stance, clamp((f.t - 10) / 5, 0, 1)); break;
      case 'back': p = mixPose(f.from, { ...s.fall, h: [-4, s.stance.h[1] - 8, 0], lean: 10, R: s.stance.R, b: s.stance.b }, f.t < 9 ? ease(5) : clamp(1 - (f.t - 9) / 8, 0, 1)); if (f.t >= 9) p = mixPose(p, s.stance, clamp((f.t - 9) / 8, 0, 1)); break;
      case 'block': { const g = f.low ? s.blockLow : s.block, k = Math.exp(-f.t / 5) * 7; p = mixPose(f.from, { ...g, h: [g.h[0] - k, g.h[1], 0], lean: g.lean - k }, ease(3)); break; }
      case 'hit': { const g = s[f.reel], k = f.t / f.stun; p = f.t < 4 ? mixPose(f.from, g, f.t / 3) : mixPose(g, s.stance, k * k * (3 - 2 * k)); break; }
      case 'dizzy': p = mixPose(f.from, { ...s.dizzy, side: Math.sin(f.t / 9) * 9, lean: s.dizzy.lean + Math.sin(f.t / 13) * 7 }, ease(10)); break;
      case 'getup': p = f.t < 14 ? s.kneel : mixPose(s.kneel, s.stance, clamp((f.t - 14) / 16, 0, 1)); break;
      case 'move': {
        const m = f.move!; p = sample(m.clip, f.t, f.from);
        if (m.hop) { const [a, b, H] = m.hop, k = clamp((f.t - a) / (b - a), 0, 1), up = Math.sin(k * Math.PI) * H; if (up > 0) p = { ...p, h: [p.h[0], p.h[1] + up, p.h[2]], RF: [p.RF[0], p.RF[1] + up, p.RF[2]], LF: [p.LF[0], p.LF[1] + up, p.LF[2]] }; }
        break;
      }
    }
    if (f.state === 'down') { f.body = f.rag!.body(f.body); return; }
    f.pose = p; f.body = f.solve(p);
    if (f.state === 'getup' && f.ragBody && f.t < 14) { const t = f.t / 14; f.body = mixBody(f.ragBody, f.body, t * t * (3 - 2 * t)); }
  }

  limb(f: Fighter, l: Hit['limb'], b = f.body): [P2, P2, number] {
    if (l === 'blade') { const w = f.spec.weapon, d = Math.hypot(b.wp.x - b.haR.x, b.wp.y - b.haR.y) || 1, e = w === 'wheel' ? 14 : 0; return [b.haR, { x: b.wp.x + ((b.wp.x - b.haR.x) / d) * e, y: b.wp.y + ((b.wp.y - b.haR.y) / d) * e }, w === 'wheel' ? 20 : w === 'pendulum' ? 17 : w === 'crossbow' ? 9 : f.shade ? 26 : 6]; }
    if (l === 'RS' || l === 'LS') { const k = l === 'RS' ? b.knR : b.knL, t = l === 'RS' ? b.toR : b.toL, d = Math.hypot(t.x - k.x, t.y - k.y) || 1; return [k, { x: t.x + ((t.x - k.x) / d) * 16, y: t.y + ((t.y - k.y) / d) * 16 }, 11]; }
    if (l === 'RF') return [b.knR, b.toR, 9]; if (l === 'LF') return [b.knL, b.toL, 9];
    return l === 'RH' ? [b.elR, b.haR, 11] : [b.elL, b.haL, 11];
  }
  /** Where the swing touches the other body, if it does. Checks between frames so a fast blade cannot skip through. */
  private touch(a0: P2, a1: P2, b0: P2, b1: P2, r: number, o: Fighter): { part: 'head' | 'body' | 'legs'; x: number; y: number } | null {
    for (const [j, k, w, part] of CHUNK) for (let s = 1; s <= 4; s++) {
      const t = s / 4, p = { x: lerp(a0.x, b0.x, t), y: lerp(a0.y, b0.y, t) }, q = { x: lerp(a1.x, b1.x, t), y: lerp(a1.y, b1.y, t) }, h = segSeg(p, q, o.body[j], o.body[k]);
      if (h.d < r + w * o.spec.size) return { part, x: h.x, y: h.y };
    }
    return null;
  }
  private strike(f: Fighter, o: Fighter) {
    if (f.state !== 'move' || this.phase !== 'fight') return;
    f.move!.hits.forEach((h, n) => {
      if (f.t < h.from || f.t > h.to || f.landed.has(n) || !this.open(o)) return;
      if ((h.limb === 'blade' || h.limb === 'RS' || h.limb === 'LS') && !f.armed) return;
      const [p0, q0] = this.limb(f, h.limb, f.last), [p, q, r] = this.limb(f, h.limb), c = this.touch(p0, q0, p, q, r, o);
      if (c) { f.landed.add(n); f.touched = true; this.land(f, o, h, c); }
    });
  }
  private open(o: Fighter) { return o.state !== 'down' && o.state !== 'getup' && o.state !== 'intro' && o.safe <= 0 && o.hp > 0; }

  private flying(f: Fighter, o: Fighter) {
    const w = f.wheel;
    if (w && w.saw > 0) {
      w.t++; w.rot += 0.9; w.saw--; w.vx *= 0.86; w.x = clamp(w.x + w.vx, -EDGE, EDGE); w.y = lerp(w.y, 104, 0.2);
      if (w.saw % 11 === 0 && this.phase === 'fight' && this.open(o)) { const p = { x: w.x, y: w.y }, c = this.touch(p, p, p, p, 34, o); if (c) this.land(f, o, { from: 0, to: 0, limb: 'blade', dmg: 4, level: 'mid', stun: 23, kb: 0.8, stop: 4 }, c, Math.sign(w.vx) || f.face); }
      if (!w.saw) { w.t = 17; w.vx = 0; w.hit = 1; }
    } else if (w) {
      w.t++; w.rot += 0.5; const home = f.body.haR, dir = Math.sign(home.x - w.x) || 1;
      if (w.t > 16) { w.vx += dir * 0.95; w.vx = clamp(w.vx, -17, 17); if (w.t > 40) w.y = lerp(w.y, Math.max(40, home.y), 0.14); }
      w.x += w.vx; if (Math.abs(w.x) > EDGE + 60) { w.x = Math.sign(w.x) * (EDGE + 60); w.vx *= -0.4; }
      const back = w.vx * f.face < 0, stage = back ? 1 : 0;
      if (this.phase === 'fight' && !(w.hit & (1 << stage)) && this.open(o)) {
        const p = { x: w.x, y: w.y }, c = this.touch({ x: w.x - w.vx, y: w.y }, { x: w.x - w.vx, y: w.y }, p, p, 26, o);
        if (c) { w.hit |= 1 << stage; const s = Math.sign(w.vx); this.land(f, o, { from: 0, to: 0, limb: 'blade', dmg: back ? 5 : 8, level: 'mid', stun: 24, kb: back ? 3 : 7, stop: 7 }, c, s); if (!back) w.vx *= 0.5; }
      }
      if (w.t > 22 && Math.hypot(w.x - home.x, w.y - home.y) < 34) { f.wheel = null; this.ev.push({ t: 'catch', who: f.i }); }
      else if (w.t > 150) f.wheel = null;
    }
    for (const b of f.bolts) {
      b.t++; const px = b.x, py = b.y; b.x += b.vx; b.y += b.vy;
      if (b.shot && b.t > 20) b.t = 999;
      if (!b.hit && this.phase === 'fight' && this.open(o)) {
        const L = b.cold ? 60 : 30, u = { x: px - Math.sign(b.vx) * L, y: py }, c = this.touch(u, { x: px, y: py }, { x: b.x - Math.sign(b.vx) * L, y: b.y }, { x: b.x, y: b.y }, b.cold ? 13 : b.shot || b.rain ? 11 : 4, o);
        if (c && o.shade && (b.rain || b.vx * o.face < 0) && (b.rain || o.move?.shield)) { b.hit = true; b.t = 999; if (!b.rain) o.bolts.push({ ...b, vx: -b.vx, vy: Math.abs(b.vy) * 0.3, t: 0, hit: false }); this.stop = 5; this.ev.push({ t: 'block', x: c.x, y: c.y, dir: Math.sign(b.vx), who: o.i, metal: true }); }
        else if (c && b.rain) { b.hit = true; b.t = 999; const last = b.dmg > 8; this.land(f, o, { from: 0, to: 0, limb: 'blade', dmg: b.dmg, level: 'crush', stun: 34, kb: last ? 6 : 0.6, knock: last, stop: last ? 14 : 4, super: true }, c, f.face); }
        else if (c && b.shot) { b.hit = true; const near = b.t < 8; b.t = 999; this.land(f, o, { from: 0, to: 0, limb: 'blade', dmg: near ? 10 : 6, level: b.level, stun: 25, kb: near ? 15 : 8, stop: near ? 11 : 7 }, c, Math.sign(b.vx)); }
        else if (c) { b.hit = true; this.land(f, o, b.cold ? { from: 0, to: 0, limb: 'blade', dmg: 24, level: 'crush', stun: 40, kb: 13, knock: true, stop: 18, super: true } : { from: 0, to: 0, limb: 'blade', dmg: b.dmg, level: b.level, stun: 24, kb: b.dmg < 8 ? 3 : 7, stop: b.dmg < 8 ? 4 : 7 }, c, Math.sign(b.vx)); if (!b.cold) b.t = 999; }
      }
      if (b.y < 3 && b.t < 900) b.t = 999;
    }
    f.bolts = f.bolts.filter(b => b.t < 90);
    const e = f.vent;
    if (e) {
      e.t--; if (e.t > 0 && f.state !== 'move') f.vent = null; // knock Vane off it and nothing comes up
      if (e.t === 0) this.ev.push({ t: 'burst', who: f.i, x: e.x });
      if (e.t <= 0 && !e.hit && this.phase === 'fight' && this.open(o) && Math.abs(o.x - e.x) < 52 && o.y < 130) { e.hit = true; this.land(f, o, { from: 0, to: 0, limb: 'RF', dmg: 11, level: 'crush', stun: 36, kb: 3, lift: 11.5, knock: true, stop: 11 }, { part: 'body', x: o.x, y: o.y + 60 }, f.face); }
      if (e.t < -16) f.vent = null;
    }
    const v = f.wave;
    if (v) {
      v.t++; v.x += v.dir * 11;
      if (!v.hit && this.phase === 'fight' && this.open(o) && Math.abs(o.x - v.x) < 34 && o.y < 95) { v.hit = true; this.land(f, o, { from: 0, to: 0, limb: 'blade', dmg: 12, level: 'crush', stun: 40, kb: 12, knock: true, stop: 14, super: true }, { part: 'body', x: o.x, y: o.y + 100 }, v.dir); }
      if (v.t > 34) f.wave = null;
    }
  }

  private land(f: Fighter, o: Fighter, h: Hit, c: { part: 'head' | 'body' | 'legs'; x: number; y: number }, dir = Math.sign(o.x - f.x) || f.face) {
    // Standing still or stepping back blocks on its own, the way Shadow Fight does it.
    const away = o.inp.x * o.face < 0.35, guarding = (o.state === 'free' && away) || o.state === 'block';
    if (o.move?.shield && o.shade && dir * o.face < 0 && h.level !== 'crush') { o.steam = this.fill(o, 4); if (f.y <= 0) f.x = clamp(f.x + dir * -8, -EDGE, EDGE); this.stop = 7; this.ev.push({ t: 'block', x: c.x, y: c.y, dir, who: o.i, metal: true }); return; }
    const can = guarding && h.level !== 'crush' && !(h.level === 'low' && !o.low) && !(h.level === 'over' && o.low);
    if (can) {
      o.guard -= h.dmg * 3.1; f.steam = this.fill(f, 3); o.steam = this.fill(o, 2);
      if (o.guard > 0) { o.stun = 13 + (h.dmg >= 9 ? 5 : 0); const low = o.low; o.set('block'); o.low = low; o.vx = dir * (3 + h.kb * 0.35); if (Math.abs(o.x) > EDGE - 6 && !f.wheel) f.vx = -dir * 4; this.stop = 4; this.ev.push({ t: 'block', x: c.x, y: c.y, dir, who: o.i, metal: h.limb === 'blade' }); return; }
      o.guard = 0; o.set('dizzy'); o.stun = 75; o.vx = dir * 4; this.stop = 12; this.ev.push({ t: 'crush', x: c.x, y: c.y, who: o.i }); return;
    }
    const spent = o.move ? o.t > (o.move.hits[o.move.hits.length - 1]?.to ?? 0) : true, tough = !!o.move?.armor && !spent && o.armed && h.dmg < 9 && !h.super && !h.lift;
    const counter = o.state === 'move' && !tough, head = c.part === 'head', crit = counter && !h.super;
    const n = o.combo, dmg = Math.max(1, h.dmg * (head ? 1.3 : c.part === 'legs' ? 0.9 : 1) * (crit ? 1.35 : 1) * Math.pow(0.86, n));
    o.combo++; o.hp = Math.max(0, o.hp - dmg); f.steam = this.fill(f, dmg * 1.5 + 2); o.steam = this.fill(o, dmg * 0.9);
    this.ev.push({ t: 'hit', x: c.x, y: c.y, dir, dmg, heavy: h.dmg >= 9 || crit, head, crit, cold: !!h.super, limb: h.limb, who: o.i, combo: o.combo });
    this.stop = (h.stop ?? 7) + (crit ? 4 : 0);
    if (!o.broken) { o.grip -= (crit ? 38 : 0) + (head ? 12 : 0) + (h.super ? 60 : 0) + (h.knock ? 8 : 0); if (o.grip <= 0 && !o.wheel) { o.broken = 480; this.ev.push({ t: 'break', who: o.i, x: o.body.haR.x, y: o.body.haR.y }); } }
    if (tough && o.hp > 0) { o.combo = 0; this.stop = 5; this.ev.push({ t: 'shrug', who: o.i, x: c.x, y: c.y }); return; }
    if (o.hp <= 0 || h.knock || o.y > 0) {
      const dead = o.hp <= 0, up = h.lift ?? (dead ? 6.5 : 4.2), push = dir * (h.kb * (h.lift ? 0.5 : dead ? 0.3 : 0.42) + (dead ? 1.8 : 1));
      o.rag = new Ragdoll(o.body, o.last, push / o.spec.size, up / o.spec.size, c, dead ? 9 : 5, o.spec.size); o.set('down');
      if (dead) { this.stop = 20; this.ev.push({ t: 'ko', who: o.i }); this.finish(f.i); }
      return;
    }
    o.reel = head ? 'hitHead' : c.part === 'legs' ? 'hitLow' : 'hitBody'; o.stun = h.stun + (crit ? 6 : 0); o.set('hit'); o.vx = dir * h.kb * 0.62;
    if (Math.abs(o.x) > EDGE - 6 && !f.wheel) f.x = clamp(f.x - dir * 10, -EDGE, EDGE);
  }
  private fill(f: Fighter, n: number) { const v = Math.min(100, f.steam + n); if (v >= 100 && f.steam < 100) this.ev.push({ t: 'full', who: f.i }); else if (v >= 50 && f.steam < 50) this.ev.push({ t: 'half', who: f.i }); return v; }
}
