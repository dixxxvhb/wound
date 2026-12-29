import { describe, expect, it } from 'vitest';
import { Brain } from '../src/ai';
import { SPECS, type FighterId } from '../src/moves';
import { EDGE, Match, NONE, ROUND, type Ev, type Input } from '../src/sim';
import { BONE, JOINTS, solve } from '../src/skeleton';

const i = (p: Partial<Input>): Input => ({ ...NONE, ...p });
const HOLDF = i({ x: 1 }); // the fighter being hit walks into it, so it is not blocking
function ready(a: FighterId = 'vane', b: FighterId = 'juno', gap = 80) {
  const m = new Match(a, b, 3); while (m.phase !== 'fight') m.step(NONE, NONE);
  m.f[0].x = -gap / 2; m.f[1].x = gap / 2; m.ev.length = 0; return m;
}
function run(m: Match, n: number, a: (t: number) => Input = () => NONE, b: (t: number) => Input = () => NONE) { const ev: Ev[] = []; for (let t = 0; t < n; t++) { m.step(a(t), b(t)); ev.push(...m.ev.splice(0)); } return ev; }
const once = (p: Partial<Input>) => (t: number) => (t === 0 ? i(p) : NONE);
const into = () => i({ x: -0.4 }); // right-hand fighter presses forward

describe('skeleton', () => {
  it('feet stay on the floor and limbs keep their length in every move', () => {
    for (const s of Object.values(SPECS)) for (const m of Object.values(s.moves)) for (const p of m.clip.pose) {
      const b = solve(p, 0, 0, 1, s.len);
      for (const j of JOINTS) { expect(Number.isFinite(b[j].x), `${s.id} ${m.id} ${j}`).toBe(true); expect(b[j].y, `${s.id} ${m.id} ${j}`).toBeGreaterThan(j === 'wp' ? -28 : -4); }
      expect(Math.hypot(b.knR.x - b.anR.x, b.knR.y - b.anR.y)).toBeLessThan(BONE.shin + 0.5);
    }
  });
  it('facing left is a mirror of facing right', () => { const s = SPECS.vane, a = solve(s.stance, 0, 0, 1, 80), b = solve(s.stance, 0, 0, -1, 80); for (const j of JOINTS) expect(a[j].x).toBeCloseTo(-b[j].x); });
});

describe('every attack can land', () => {
  for (const id of ['vane', 'juno'] as FighterId[]) for (const mv of Object.values(SPECS[id].moves)) {
    if (mv.air) continue;
    it(`${id} ${mv.id}`, () => {
      const reachable = [60, 80, 100, 120].filter(gap => {
        const m = ready(id, id === 'vane' ? 'juno' : 'vane', gap), f = m.f[0]; if (mv.id[0] === 'P') f.broken = 400; f.steam = 100;
        f.set('move'); f.move = mv; f.landed.clear();
        return run(m, 90, () => NONE, into).some(e => e.t === 'hit' && e.who === 1);
      });
      expect(reachable.length, `gaps that work: ${reachable}`).toBeGreaterThanOrEqual(2);
    });
  }
  for (const id of ['vane', 'juno'] as FighterId[]) for (const b of ['w', 'k'] as const) it(`${id} jump ${b}`, () => {
    const ok = [170, 210, 250, 290].flatMap(gap => [12, 18, 23].map(at => { const m = ready(id, 'vane', gap); return run(m, 60, t => (t < 2 ? i({ x: 1, y: 1 }) : t === at ? i({ [b]: true }) : NONE), into).some(e => e.t === 'hit' && e.who === 1); })).filter(Boolean).length >= 3;
    expect(ok).toBe(true);
  });
});

describe('rules', () => {
  it('doing nothing blocks a plain hit', () => { const m = ready(), ev = run(m, 30, once({ w: true })); expect(ev.some(e => e.t === 'block')).toBe(true); expect(m.f[1].hp).toBe(m.f[1].spec.hp); });
  it('a low sweep beats a standing block, a crouch stops it', () => {
    let m = ready(); expect(run(m, 40, once({ k: true, y: -1 })).some(e => e.t === 'hit')).toBe(true);
    m = ready(); expect(run(m, 40, once({ k: true, y: -1 }), () => i({ y: -1 })).some(e => e.t === 'hit')).toBe(false);
  });
  it('an axe kick beats a crouching block', () => { const m = ready('juno', 'vane', 70); expect(run(m, 40, once({ k: true, x: -1 }), () => i({ y: -1 })).some(e => e.t === 'hit')).toBe(true); });
  it('blocking forever breaks the guard', () => { const m = ready(); let ev: Ev[] = []; for (let n = 0; n < 9; n++) { m.f[0].x = m.f[1].x - 90; ev = ev.concat(run(m, 34, once({ w: true, x: 1 }))); } expect(ev.some(e => e.t === 'crush')).toBe(true); });
  it('three taps make a three-hit combo that cannot be escaped', () => {
    for (const [id, b] of [['vane', 'w'], ['juno', 'w'], ['juno', 'k']] as const) {
      const m = ready(id, 'vane', 70), ev = run(m, 90, t => i({ [b]: t % 6 === 0 && t < 60 }), t => (t < 14 ? into() : NONE));
      expect(Math.max(0, ...ev.map(e => (e.t === 'hit' ? e.combo : 0))), `${id} ${b}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('hitting someone mid-swing is a critical', () => { const m = ready('juno', 'vane', 80); m.f[1].set('move'); m.f[1].move = SPECS.vane.moves.S; m.f[1].t = 1; expect(run(m, 14, once({ w: true })).some(e => e.t === 'hit' && e.crit)).toBe(true); });
  it('a broken weapon comes back', () => {
    const m = ready(); m.f[1].grip = 1; const ev = run(m, 40, once({ k: true, y: -1 })); expect(ev.some(e => e.t === 'break')).toBe(true); expect(m.f[1].armed).toBe(false);
    expect(run(m, 560).some(e => e.t === 'mend')).toBe(true); expect(m.f[1].armed).toBe(true);
  });
  it('the thrown wheel comes back to the hand', () => { for (const gap of [150, 420, 900]) { const m = ready('juno', 'vane', gap), ev = run(m, 200, once({ w: true, x: 1 })); expect(ev.some(e => e.t === 'throw')).toBe(true); expect(ev.some(e => e.t === 'catch'), `gap ${gap}`).toBe(true); expect(m.f[0].armed).toBe(true); } });
  it('steam needs a full gauge', () => { const m = ready(); expect(run(m, 10, once({ s: true })).some(e => e.t === 'steam')).toBe(false); m.f[0].steam = 100; expect(run(m, 10, once({ s: true })).some(e => e.t === 'steam')).toBe(true); expect(m.f[0].steam).toBeLessThan(100); });
  it('double tap dashes', () => { const m = ready('vane', 'juno', 400), x = m.f[0].x; run(m, 24, t => (t < 3 || (t > 5 && t < 9) ? HOLDF : NONE)); expect(m.f[0].x - x).toBeGreaterThan(70); });
  it('the clock ends a round and the healthier fighter takes it', () => { const m = ready(); m.f[1].hp = 40; m.left = 3; run(m, 5); expect(m.phase).toBe('ko'); expect(m.f[0].wins).toBe(1); expect(ROUND).toBe(7200); });
  it('a knocked-down fighter lands, lies still and gets up on the floor', () => { const m = ready(); run(m, 16, once({ k: true, y: -1 })); const seen = new Set<string>(); for (let t = 0; t < 160; t++) { m.step(NONE, NONE); seen.add(m.f[1].state); for (const j of JOINTS) expect(m.f[1].body[j].y).toBeGreaterThan(-6); } expect([...seen]).toEqual(expect.arrayContaining(['down', 'getup', 'free'])); });
});

describe('whole fights', () => {
  const play = (la: 0 | 1 | 2, lb: 0 | 1 | 2, seed: number, a: FighterId, b: FighterId) => {
    const m = new Match(a, b, seed), A = new Brain(0, la), B = new Brain(1, lb); let n = 0, best = 0, blocks = 0, hits = 0;
    while (m.phase !== 'over' && n++ < 60 * 60 * 9) { m.step(A.think(m), B.think(m)); for (const e of m.ev.splice(0)) { if (e.t === 'hit') { hits++; best = Math.max(best, e.combo); } if (e.t === 'block') blocks++; } for (const f of m.f) { expect(Math.abs(f.x)).toBeLessThanOrEqual(EDGE); expect(Number.isFinite(f.body.head.x)).toBe(true); } }
    return { over: m.phase === 'over', w: m.f[0].wins > m.f[1].wins ? 0 : 1, secs: n / 60, rounds: m.round, best, blocks, hits };
  };
  it('always finish, and neither fighter is a sure win', () => { let vane = 0; const secs: number[] = [], N = 40; for (let s = 1; s <= N; s++) { const r = play(1, 1, s, 'vane', 'juno'); expect(r.over).toBe(true); vane += r.w === 0 ? 1 : 0; secs.push(r.secs / r.rounds); if (s < 4) console.log(r); } console.log(`Vane wins ${vane}/${N}, seconds a round ${(secs.reduce((a, b) => a + b) / N).toFixed(0)}`); expect(vane).toBeGreaterThan(N * 0.25); expect(vane).toBeLessThan(N * 0.75); }, 60000);
  it('Hard beats Easy', () => { let w = 0; for (let s = 1; s <= 16; s++) w += play(2, 0, s, s % 2 ? 'vane' : 'juno', s % 2 ? 'juno' : 'vane').w === 0 ? 1 : 0; console.log('Hard over Easy', w, '/ 16'); expect(w).toBeGreaterThan(12); }, 60000);
});
