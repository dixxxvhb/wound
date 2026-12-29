import { describe, expect, it } from 'vitest';
import { Brain } from '../src/ai';
import { ORDER, SPECS } from '../src/cast';
import type { FighterId } from '../src/moves';
import { climbSkill, FLOORS, ladder } from '../src/words';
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
      for (const j of JOINTS) { expect(Number.isFinite(b[j].x), `${s.id} ${m.id} ${j}`).toBe(true); expect(b[j].y, `${s.id} ${m.id} ${j}`).toBeGreaterThan(j === 'wp' ? -46 : -5); }
      expect(Math.hypot(b.knR.x - b.anR.x, b.knR.y - b.anR.y)).toBeLessThan(BONE.shin + 0.5);
    }
  });
  it('facing left is a mirror of facing right', () => { const s = SPECS.vane, a = solve(s.stance, 0, 0, 1, 80), b = solve(s.stance, 0, 0, -1, 80); for (const j of JOINTS) expect(a[j].x).toBeCloseTo(-b[j].x); });
});

describe('every attack can land', () => {
  for (const id of ORDER) for (const mv of Object.values(SPECS[id].moves)) {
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
  for (const id of ORDER) for (const b of ['w', 'k'] as const) it(`${id} jump ${b}`, () => {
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
  it('the crossbow has to wind before it shoots again', () => { const m = ready('odile', 'vane', 300), a = run(m, 34, once({ w: true }), into); expect(a.some(e => e.t === 'shoot')).toBe(true); expect(a.some(e => e.t === 'hit' && e.who === 1)).toBe(true); expect(run(m, 20, once({ w: true })).some(e => e.t === 'shoot')).toBe(false); expect(run(m, 110).some(e => e.t === 'loaded')).toBe(true); expect(run(m, 34, once({ w: true })).some(e => e.t === 'shoot')).toBe(true); });
  it('jumping clears a floor shake, standing does not', () => { for (const jump of [false, true]) { const m = ready('twelve', 'vane', 150), ev = run(m, 34, once({ k: true }), t => (jump && t > 1 && t < 5 ? i({ y: 1 }) : NONE)); expect(ev.some(e => e.t === 'hit' && e.who === 1), String(jump)).toBe(!jump); } });
  it('Twelve shrugs off a light cut mid-swing, not a heavy one', () => { for (const [b, x, shrug] of [['w', 0, true], ['k', -1, false]] as const) { const m = ready('vane', 'twelve', 96); m.f[1].set('move'); m.f[1].move = SPECS.twelve.moves.FW; const ev = run(m, 21, once({ [b]: true, x })); expect(ev.some(e => e.t === 'shrug'), b).toBe(shrug); } });
  it('half a gauge buys the small special, a full one the big one, forward picks the small one', () => {
    for (const id of ORDER) for (const [steam, x, want, left] of [[49, 0, null, 49], [50, 0, 'H', 0], [100, 0, 'S', 0], [100, 1, 'H', 50]] as const) { const m = ready(id, 'vane', 700); m.f[0].steam = steam; m.step(i({ s: true, x }), NONE); expect(m.f[0].move?.id ?? null, `${id} ${steam} ${x}`).toBe(want); expect(m.f[0].steam).toBe(left); }
  });
  it('the dash button goes forward, or back with the stick', () => { for (const id of ORDER) for (const x of [0, 1, -1]) { const m = ready(id, 'vane', 500), x0 = m.f[0].x; run(m, 18, once({ q: true, x })); const d = m.f[0].x - x0; expect(x < 0 ? -d : d, `${id} ${x}`).toBeGreaterThan(55); } });
  it('a back dash slips a hit that would have landed', () => { const go = (q: boolean) => { const m = ready('vane', 'juno', 74); m.f[0].set('move'); m.f[0].move = SPECS.vane.moves.K; return run(m, 20, () => NONE, t => (t === 5 ? i({ q, x: 1 }) : t < 5 ? into() : q ? NONE : into())).some(e => e.t === 'hit'); }; expect(go(false)).toBe(true); expect(go(true)).toBe(false); });
  it('one air dash a jump, never for Twelve', () => { for (const id of ORDER) { const m = ready(id, 'vane', 900), ev = run(m, 34, t => i({ y: t < 2 ? 1 : 0, q: t === 12 || t === 26 })); expect(ev.filter(e => e.t === 'dash' && e.y > 0).length, id).toBe(id === 'twelve' ? 0 : 1); } });
  it('stepping off the mark dodges the geyser, a block does not', () => { for (const move of [false, true]) { const m = ready('vane', 'juno', 260); m.f[0].steam = 50; expect(run(m, 60, once({ s: true }), t => (move && t === 24 ? i({ q: true, x: 1 }) : NONE)).some(e => e.t === 'hit'), String(move)).toBe(!move); } });
  it('the open parasol stops a cut from the front and sends a bolt back', () => {
    let m = ready('wren', 'vane', 90), ev = run(m, 30, once({ w: true, x: -1 }), t => (t === 2 ? i({ k: true, x: -1 }) : NONE)); expect(ev.some(e => e.t === 'hit' && e.who === 0)).toBe(false);
    m = ready('wren', 'odile', 400); m.f[1].set('move'); m.f[1].move = SPECS.odile.moves.W1; ev = run(m, 90, t => (t === 14 ? i({ w: true, x: -1 }) : HOLDF)); expect(ev.some(e => e.t === 'hit' && e.who === 0), 'she is safe').toBe(false); expect(ev.filter(e => e.t === 'hit' || e.t === 'block').some(e => (e as { who: number }).who === 1), 'it went back').toBe(true);
  });
  it('holding up in a jump floats Wren, and only Wren', () => { const air = (id: FighterId) => { const m = ready(id, 'vane', 900); let n = 0; for (let t = 0; t < 200; t++) { m.step(i({ y: t < 100 ? 1 : 0 }), NONE); if (t < 100 && m.f[0].y > 0) n++; if (t > 5 && m.f[0].y <= 0) break; } return n; }; expect(air('wren')).toBeGreaterThan(air('juno') * 1.4); });
  it('the shotgun hurts more up close and does not cross the room', () => { const shot = (gap: number) => { const m = ready('wren', 'vane', gap), e = run(m, 50, once({ w: true, x: 1 }), into).find(e => e.t === 'hit'); return e?.t === 'hit' ? e.dmg : 0; }; expect(shot(130)).toBeGreaterThan(shot(330)); expect(shot(330)).toBeGreaterThan(0); expect(shot(620)).toBe(0); });
  it('the climb has someone on every floor, never yourself, and Twelve last', () => { for (const id of ORDER) { const l = ladder(id); expect(l.length, id).toBe(FLOORS.length); expect(new Set([...l, id]).size, id).toBe(FLOORS.length + 1); if (id !== 'twelve') expect(l.at(-1)).toBe('twelve'); l.forEach((_, n) => expect(Number.isFinite(climbSkill(1, n))).toBe(true)); } });
  it('the saw wheel cuts more than once and comes home', () => { const m = ready('juno', 'vane', 150); m.f[0].steam = 50; const ev = run(m, 220, once({ s: true }), into); expect(ev.filter(e => e.t === 'hit' || e.t === 'block').length).toBeGreaterThan(2); expect(ev.some(e => e.t === 'catch')).toBe(true); });
  it('double tap dashes', () => { const m = ready('vane', 'juno', 400), x = m.f[0].x; run(m, 24, t => (t < 3 || (t > 5 && t < 9) ? HOLDF : NONE)); expect(m.f[0].x - x).toBeGreaterThan(70); });
  it('the clock ends a round and the healthier fighter takes it', () => { const m = ready(); m.f[1].hp = 40; m.left = 3; run(m, 5); expect(m.phase).toBe('ko'); expect(m.f[0].wins).toBe(1); expect(ROUND).toBe(7200); });
  it('a knocked-down fighter lands, lies still and gets up on the floor', () => { const m = ready(); run(m, 16, once({ k: true, y: -1 })); const seen = new Set<string>(); for (let t = 0; t < 160; t++) { m.step(NONE, NONE); seen.add(m.f[1].state); for (const j of JOINTS) expect(m.f[1].body[j].y).toBeGreaterThan(-6); } expect([...seen]).toEqual(expect.arrayContaining(['down', 'getup', 'free'])); });
});

const breathe = () => new Promise(r => setTimeout(r)); // lets the test runner hear from us during long runs
describe('whole fights', () => {
  const play = (la: 0 | 1 | 2, lb: 0 | 1 | 2, seed: number, a: FighterId, b: FighterId) => {
    const m = new Match(a, b, seed), A = new Brain(0, la), B = new Brain(1, lb); let n = 0, best = 0, blocks = 0, hits = 0;
    while (m.phase !== 'over' && n++ < 60 * 60 * 9) { m.step(A.think(m), B.think(m)); for (const e of m.ev.splice(0)) { if (e.t === 'hit') { hits++; best = Math.max(best, e.combo); } if (e.t === 'block') blocks++; } for (const f of m.f) { expect(Math.abs(f.x)).toBeLessThanOrEqual(EDGE); expect(Number.isFinite(f.body.head.x)).toBe(true); } }
    return { over: m.phase === 'over', w: m.f[0].wins > m.f[1].wins ? 0 : 1, secs: n / 60, rounds: m.round, best, blocks, hits };
  };
  it('always finish, and nobody is a sure win or a sure loss', async () => {
    const four = ORDER.filter(i => i !== 'twelve'), wins: Record<string, number> = {}, lines: string[] = [], N = 16; let games = 0;
    for (const a of four) for (const b of four) if (a < b) { await breathe(); let w = 0, secs = 0; for (let s = 1; s <= N; s++) { const r = play(1, 1, s, s % 2 ? a : b, s % 2 ? b : a); expect(r.over).toBe(true); const won = (r.w === 0) === (s % 2 === 1); if (won) w++; secs += r.secs / r.rounds; } wins[a] = (wins[a] ?? 0) + w; wins[b] = (wins[b] ?? 0) + N - w; games++; lines.push(`${a} ${w} - ${N - w} ${b}, ${(secs / N).toFixed(0)} s a round`); }
    console.log(lines.join('\n') + '\n' + JSON.stringify(wins) + ` of ${N * 4} each`); for (const i of four) { expect(wins[i], i).toBeGreaterThan(N * 4 * 0.3); expect(wins[i], i).toBeLessThan(N * 4 * 0.7); }
  }, 120000);
  it('Twelve is a real boss but can be beaten', async () => { let w = 0; const N = 60; for (let s = 1; s <= N; s++) { await breathe(); w += play(1, 1, s, ORDER[s % 5], 'twelve').w === 0 ? 1 : 0; } console.log(`beat Twelve ${w}/${N}`); expect(w).toBeGreaterThan(N * 0.12); expect(w).toBeLessThan(N * 0.6); }, 120000);
  it('Hard beats Easy', () => { let w = 0; for (let s = 1; s <= 16; s++) w += play(2, 0, s, s % 2 ? 'vane' : 'juno', s % 2 ? 'juno' : 'vane').w === 0 ? 1 : 0; console.log('Hard over Easy', w, '/ 16'); expect(w).toBeGreaterThan(12); }, 60000);
});
