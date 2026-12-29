import '@fontsource/grenze-gotisch/700.css'; import '@fontsource/grenze-gotisch/800.css'; import '@fontsource/grenze-gotisch/900.css';
import '@fontsource/grenze/500.css'; import '@fontsource/grenze/600.css'; import './style.css';
import { Brain, LEVELS, type Level } from './ai';
import { FighterArt, gearPath } from './art';
import { ORDER, SPECS } from './cast';
import { Sound } from './audio';
import { Fx } from './fx';
import { banner, drawControls, drawHud, layout, type Box } from './hud';
import { Controls } from './input';
import { clamp, lerp } from './math';
import type { FighterId } from './moves';
import { Match, NONE } from './sim';
import { ROOM_IDS, ROOMS, Stage, type RoomId } from './stage';
import { BOSS_TIP, climbSkill, FLOORS, ladder, WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = $('root'), cv = $<HTMLCanvasElement>('c'), x = cv.getContext('2d', { alpha: false })!;
const store = { get: (k: string) => { try { return localStorage.getItem('wound.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('wound.' + k, v); } catch { /* private window */ } } };
const box: Box = { w: 1, h: 1, l: 0, r: 0, b: 0, t: 0 }; let turned = false, res = 1;
const ctl = new Controls(cv, e => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }));
const stage = new Stage(), sound = new Sound(), fx = new Fx();

type Mode = 'title' | 'pick' | 'card' | 'fight' | 'pause' | 'over';
const PANELS = ['title', 'pick', 'card', 'pause', 'over'];
let mode: Mode = 'title', kind: 'climb' | 'one' | 'duo' = 'one', two = false, floor = 0, level = clamp(Number(store.get('level') ?? 1), 0, 2) as Level, mine: FighterId = 'vane', foe: FighterId = 'juno', room: RoomId = 'tower', m = new Match('vane', 'juno', 5), brains: (Brain | null)[] = [], big = { s: '', sub: '', t: 0, n: 0 }, tick = 0, final = 0;
let arts = m.f.map(f => new FighterArt(f)); const cam = { x: 0, h: 350, y: 0 };

/** On a phone held upright (or with rotation locked) the whole game is turned sideways instead of asking anyone to turn it. */
function size() {
  const W = innerWidth, H = innerHeight; turned = H > W && matchMedia('(pointer: coarse)').matches; box.w = turned ? H : W; box.h = turned ? W : H;
  const s = getComputedStyle($('safe')), [t, r, b, l] = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat); [box.l, box.r, box.t, box.b] = turned ? [t, b, r, l] : [l, r, t, b]; const side = Math.max(box.l, box.r); box.l = box.r = side;
  root.style.width = box.w + 'px'; root.style.height = box.h + 'px'; root.style.transform = turned ? `translateX(${W}px) rotate(90deg)` : ''; for (const k of ['l', 'r', 'b'] as const) root.style.setProperty('--' + k, box[k] + 'px');
  res = Math.min(devicePixelRatio || 1, 2.25, 1080 / box.h, 2200 / box.w); cv.width = Math.round(box.w * res); cv.height = Math.round(box.h * res); layout(ctl, box);
}
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));

function show(n: Mode) {
  mode = n; for (const id of PANELS) $(id).hidden = id !== n; ctl.live = n === 'fight'; ctl.clear(); if (n !== 'fight') $('hint').hidden = true;
  sound.playing = n === 'fight'; const first = document.querySelector<HTMLButtonElement>(`#${n} .main`); if (first && !ctl.touch) first.focus();
}
function fresh(a: FighterId, b: FighterId) { m = new Match(a, b, (Math.random() * 1e9) | 0); arts = m.f.map(f => new FighterArt(f)); fx.bits = []; fx.words = []; big.n = 0; final = 0; cam.x = 0; cam.h = 350; }
/** Every room but the first arrives after the game is already up. If one never does, the fight still happens in the clock room. */
function enter(r: RoomId) { room = r; if (stage.has(r)) { stage.room = r; return; } stage.load(r).then(() => { if (room === r) stage.room = r; }, () => {}); }
const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function demo() { const a = any(ORDER.filter(i => i !== 'twelve')), b = any(ORDER.filter(i => i !== 'twelve').filter(i => i !== a)); enter(any(ROOM_IDS.filter(r => stage.has(r) && r !== 'heart'))); fresh(a, b); brains = [new Brain(0, 1), new Brain(1, 1)]; }
const seen = (k: string, n: number) => { const c = Number(store.get('seen.' + k) ?? 0); store.set('seen.' + k, String(c + 1)); return c < n; };
let hintOff = 0;
function begin() {
  fresh(mine, foe); enter(room); brains = [null, two ? null : new Brain(1, kind === 'climb' ? climbSkill(level, floor) : level)]; ctl.two = two; show('fight');
  const say = two ? 'Left: W A S D, then F weapon, G kick, H steam, T dash.<br>Right: arrows, then comma weapon, period kick, slash steam, M dash.'
    : seen('how2', 2) ? (ctl.touch ? 'Let go of the stick and you block. The double arrow dashes, forward or back.' : 'Arrows to move, J weapon, K kick, L steam, Space dash.<br>Let go of the arrows and you block.')
    : foe === 'twelve' ? BOSS_TIP : seen(mine, 2) ? WORDS[mine].tip : '';
  $('hint').innerHTML = say; $('hint').hidden = !say; clearTimeout(hintOff); hintOff = window.setTimeout(() => ($('hint').hidden = true), two ? 9000 : 6500);
}
function pause() {
  if (mode !== 'fight') return; show('pause');
  const L: [string, string][] = [...WORDS[mine].moves, [WORDS[mine].half, 'steam at half'], ['Big steam hit', 'steam at blue'], ['Dash', ctl.touch ? 'arrows button' : two ? 'T, or M' : 'Space'], ['Air dash', 'dash in a jump'], ['Low hits', 'crouch to block']]; $('moves').innerHTML = L.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
}
ctl.onPause = () => { sound.click(); pause(); };
const tap = (id: string, fn: () => void) => $(id).addEventListener('click', () => { sound.start(); sound.click(); fn(); });
/** Two fighters standing still in a room, for the screens with words on them. */
function stand() { fresh(mine, foe); enter(room); for (const f of m.f) { f.set('free'); f.x = f.i ? 118 : -118; } brains = []; cam.h = 300; }
const open = () => ORDER.filter(i => i !== 'twelve' || store.get('twelve') === '1');
function pick() {
  if (!open().includes(mine)) mine = 'vane'; if (!open().includes(foe) || foe === mine) foe = open().find(i => i !== mine)!; const climb = kind === 'climb'; if (climb) { foe = ladder(mine)[0]; room = FLOORS[0].room; }
  show('pick'); stand(); $('them').hidden = climb; $('floors').hidden = !climb; $('room').hidden = climb; $('go').textContent = climb ? 'Start the climb' : 'Fight'; $('room').textContent = ROOMS[room].name;
  for (const [id, who] of [['me', mine], ['them', foe]] as const) { const a = $(id), q = a.querySelectorAll('p'); a.querySelector('h2')!.textContent = SPECS[who].name; q[0].textContent = `${SPECS[who].art}, ${{ saber: 'gear saber', wheel: 'clock wheel', blades: 'spring blades', crossbow: 'clock crossbow', parasol: 'parasol gun', pendulum: 'pendulum' }[SPECS[who].weapon]}`; q[1].textContent = WORDS[who].about; }
  $('floors').querySelector('ol')!.innerHTML = ladder(mine).map((i, n) => `<li><span>${FLOORS[n].name}</span><b>${SPECS[i].name}</b></li>`).reverse().join('');
}
document.querySelectorAll<HTMLElement>('.step').forEach(b => b.addEventListener('click', () => {
  sound.start(); sound.click(); const me = b.dataset.who === 'me', l = open(), cur = me ? mine : foe, n = l[(l.indexOf(cur) + Number(b.dataset.d) + l.length) % l.length]; if (me) { if (foe === n) foe = mine; mine = n; } else { if (mine === n) mine = foe; foe = n; } /* picking theirs swaps the two */ pick(); b.focus();
}));
tap('room', () => { room = ROOM_IDS[(ROOM_IDS.indexOf(room) + 1) % ROOM_IDS.length]; pick(); });

// The climb: a card before every floor, saved as you go.
const saved = (): { who: FighterId; floor: number } | null => { try { const c = JSON.parse(store.get('climb') ?? 'null'); return c && ORDER.includes(c.who) && c.floor > 0 && c.floor < FLOORS.length ? c : null; } catch { return null; } };
const save = () => store.set('climb', JSON.stringify({ who: mine, floor }));
function panel(id: 'card' | 'over', top: string, head: string, text: string, main: string, fn: () => void, second: string, fn2: () => void) {
  const p = $(id); p.querySelector('.top')!.textContent = top; p.querySelector('h2')!.textContent = head; p.querySelector('.text')!.textContent = text; const [a, b] = p.querySelectorAll('button'); a.textContent = main; b.textContent = second; a.onclick = () => { sound.start(); sound.click(); fn(); }; b.onclick = () => { sound.start(); sound.click(); fn2(); }; show(id);
}
function card() { foe = ladder(mine)[floor]; room = FLOORS[floor].room; stand(); void stage.load(FLOORS[Math.min(FLOORS.length - 1, floor + 1)].room).catch(() => {}); panel('card', `Floor ${floor + 1} of ${FLOORS.length}, ${FLOORS[floor].name.toLowerCase()}`, SPECS[foe].name, WORDS[foe].dare, 'Fight', begin, floor ? 'Change fighter' : 'Back', pick); }
function home() { show('title'); demo(); $('climb').textContent = saved() ? 'Keep climbing' : 'The climb'; }
function ended(w: number) {
  const f = m.f[w].spec, score = `${m.f[0].wins} to ${m.f[1].wins}`;
  if (kind !== 'climb') { panel('over', score, two ? `${f.name} wins` : w ? `${f.name} winds the clock` : 'You wind the clock', '', 'Rematch', begin, 'Change fighters', pick); return; }
  if (w) { panel('over', score, `${f.name} holds the floor`, 'Your place is saved.', 'Try again', begin, 'Leave', home); return; }
  floor++; if (floor < FLOORS.length) { save(); panel('over', score, `Floor ${floor} is yours`, '', 'Climb on', card, 'Leave', home); return; }
  const first = mine !== 'twelve' && store.get('twelve') !== '1'; store.set('climb', 'null'); store.set('twelve', '1'); sound.bell(true); panel('over', first ? 'You can play as Twelve now' : `${f.name} made it to the top`, 'The clock is wound', WORDS[mine].end, 'Climb again', () => { floor = 0; pick(); }, 'Leave', home);
}
tap('climb', () => { kind = 'climb'; two = false; const c = saved(); if (c) { mine = c.who; floor = c.floor; card(); } else { floor = 0; pick(); } });
tap('solo', () => { kind = 'one'; two = false; pick(); }); tap('duo', () => { kind = 'duo'; two = true; pick(); }); tap('back', home); tap('go', () => { if (kind === 'climb') { floor = 0; card(); } else begin(); });
tap('resume', () => show('fight')); tap('again', begin); tap('quit', home);
$('sound').addEventListener('click', () => { sound.start(); const on = sound.toggle(); store.set('sound', on ? '1' : '0'); $('sound').textContent = on ? 'Sound on' : 'Sound off'; }); if (store.get('sound') === '0') { sound.on = false; $('sound').textContent = 'Sound off'; }
LEVELS.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('role', 'radio'); b.onclick = () => { level = i as Level; store.set('level', String(i)); mark(); sound.click(); }; $('levels').append(b); });
const mark = () => [...$('levels').children].forEach((b, i) => b.setAttribute('aria-checked', String(i === level))); mark(); if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) $('duo').hidden = true;
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.sleep(true); } else sound.sleep(false); });

const say = (s: string, n: number, sub = '', wait = 0) => { big = { s, sub, t: -wait, n }; };
function events() {
  const loud = mode === 'fight' || mode === 'over';
  for (const e of m.ev.splice(0)) switch (e.t) {
    case 'hit': {
      const o = m.f[e.who], c = e.cold ? 1 : 0; fx.sparks(e.x, e.y, e.dir, e.heavy ? 22 : 11, c, e.heavy ? 1.25 : 0.9); fx.add('glow', e.x, e.y, 0, 0, 9, e.heavy ? 70 : 42, c ? 1 : 2); if (e.heavy) { fx.add('ring', e.x, e.y, 0, 0, 16, e.cold ? 130 : 78, c); fx.steam(e.x, e.y, 4, e.dir * 2, 1.4, 10); } if (e.cold) { fx.white = 0.55; fx.steam(e.x, e.y, 14, e.dir * 5, 2.4, 20); }
      fx.shake = Math.max(fx.shake, e.cold ? 13 : e.heavy ? 8 : 3.4); fx.punch = Math.max(fx.punch, e.heavy ? 0.055 : 0.02); arts[e.who].flash = 5; if (loud) sound.hit(e.heavy, e.limb === 'blade', e.cold);
      const top = o.body.head.y + 34; if (e.crit) fx.word('Critical', o.x, top, true); else if (e.head) fx.word('Head hit', o.x, top); if (e.combo > 1) fx.word(`${e.combo} hits`, m.f[1 - e.who].x, m.f[1 - e.who].body.head.y + 40, e.combo > 2, e.cold); break;
    }
    case 'block': fx.sparks(e.x, e.y, -e.dir, 7, 2, 0.7); fx.add('glow', e.x, e.y, 0, 0, 7, 30, 0); fx.shake = Math.max(fx.shake, 1.6); if (loud) sound.block(e.metal); break;
    case 'crush': fx.word('Guard broken', m.f[e.who].x, m.f[e.who].body.head.y + 34, true); fx.add('ring', e.x, e.y, 0, 0, 20, 110, 2); fx.sparks(e.x, e.y, 1, 16, 2); fx.sparks(e.x, e.y, -1, 16, 2); fx.shake = 8; if (loud) sound.crush(); break;
    case 'swing': if (loud) sound.swing(e.heavy, e.metal); break;
    case 'jump': fx.steam(e.x, 4, 3, 0, 0.6, 9); break;
    case 'land': fx.steam(e.x, 4, 4, 0, 0.5, 9); if (loud) sound.thud(2); break;
    case 'dash': fx.steam(e.x, e.y > 0 ? e.y + 50 : 6, 7, -Math.sign(m.f[e.who].vx) * 2, 0.7, 11); if (loud) sound.dash(); break;
    case 'step': if (loud) sound.step(); break;
    case 'fall': for (let i = 0; i < 8; i++) fx.add('dust', e.x + (Math.random() - 0.5) * 70, 4, (Math.random() - 0.5) * 5, Math.random() * 1.4, 40, 12); fx.shake = Math.max(fx.shake, 2 + e.hard * 0.5); if (loud) sound.thud(e.hard); break;
    case 'break': if (m.f[e.who].spec.weapon === 'blades') { const q = m.f[e.who].body; for (const a of [q.anR, q.anL]) fx.gears(a.x, a.y + 14, 6, -m.f[e.who].face); } else fx.gears(e.x, e.y, 13, -m.f[e.who].face); fx.sparks(e.x, e.y, 1, 14, 0); fx.word('Weapon broken', m.f[e.who].x, m.f[e.who].body.head.y + 60, true); if (loud) sound.broken(); break;
    case 'mend': { const b = m.f[e.who].body.haR; fx.sparks(b.x, b.y, 1, 8, 2, 0.6); fx.add('ring', b.x, b.y, 0, 0, 14, 46, 0); if (loud) sound.mend(); break; }
    case 'shoot': { const d = m.f[e.who].face; if (e.shot) { fx.sparks(e.x, e.y, d, 16, 1, 1.1); fx.steam(e.x, e.y, 9, d * 2.4, 0.8, 12); fx.add('glow', e.x, e.y, 0, 0, 7, 78, 0); fx.shake = Math.max(fx.shake, 7); if (loud) sound.shoot(false, true); break; } fx.sparks(e.x, e.y, d, e.cold ? 20 : 6, e.cold ? 1 : 0, e.cold ? 1.3 : 0.7); fx.add('glow', e.x, e.y, 0, 0, 7, e.cold ? 80 : 34, e.cold ? 1 : 0); if (e.cold) { fx.shake = 10; fx.steam(e.x, e.y, 12, -d * 3, 1, 14); } if (loud) sound.shoot(e.cold, e.shot); break; }
    case 'loaded': { const b = m.f[e.who].body.haR; if (m.f[e.who].armed) fx.sparks(b.x, b.y, m.f[e.who].face, 4, 2, 0.4); if (loud) sound.loaded(); break; }
    case 'quake': if (e.reach) { fx.quake(e.x, e.reach); fx.shake = Math.max(fx.shake, 13); if (loud) sound.quake(); } break;
    case 'shrug': fx.word("Won't stop", m.f[e.who].x, m.f[e.who].body.head.y + 30); fx.sparks(e.x, e.y, -m.f[e.who].face, 10, 2, 0.8); if (loud) sound.shrug(); break;
    case 'throw': if (loud) sound.dash(); break;
    case 'catch': { const b = m.f[e.who].body.haR; fx.sparks(b.x, b.y, 1, 5, 2, 0.5); if (loud) sound.block(true); break; }
    case 'steam': { const f = m.f[e.who]; fx.dim = e.big ? 1 : 0.4; fx.steam(f.x, 90, e.big ? 16 : 7, 0, 2.6, e.big ? 18 : 13); fx.add('ring', f.x, 100, 0, 0, e.big ? 24 : 16, e.big ? 150 : 95, e.big ? 1 : 0); if (loud) sound.steam(e.big); break; }
    case 'half': if (loud && (!e.who || two)) sound.half(); break;
    case 'mark': fx.add('glow', e.x, 4, 0, 0, 16, 50, 3); break;
    case 'burst': fx.geyser(e.x); fx.shake = Math.max(fx.shake, 9); if (loud) sound.geyser(); break;
    case 'full': if (loud && (!e.who || two)) sound.full(); break;
    case 'round': if (loud || mode === 'fight') say(e.n === 3 ? 'Last round' : `Round ${e.n}`, 62, e.n === 1 ? `${m.f[0].spec.name} against ${m.f[1].spec.name}` : ''); arts.forEach((a, i) => a.bind(m.f[i])); final = 0; break;
    case 'fight': if (loud) { say('Fight', 40); sound.bell(true); } break;
    case 'bell': final = e.left; if (loud) sound.bell(); break;
    case 'time': final = 0; if (loud) { say('Time', 120, m.winner < 0 ? 'Nobody winds the clock' : `${m.f[m.winner].spec.name} is ahead`); sound.bell(true); } break;
    case 'ko': { const f = m.f[e.who]; fx.white = 0.7; fx.shake = 15; if (loud) { say('Knockout', 120, '', 46); sound.bell(true); } if (f.spec.id === 'twelve') { fx.gears(f.body.hip.x, f.body.hip.y + 40, 34, -f.face); fx.steam(f.body.hip.x, f.body.hip.y + 40, 26, 0, 4, 24); } if (f.spec.id === 'vane') { arts[e.who].hat = false; fx.add('hat', f.body.head.x, f.body.head.y + 10, -f.face * 3.5, 8, 400, 3, 0, -f.face * 0.13); } break; }
    case 'over': if (mode === 'fight') ended(e.winner); else if (mode === 'title') demo(); break;
  }
}
function step() {
  if (mode === 'pick' || mode === 'card') { m.phase = 'intro'; m.t = 1; }
  if (mode !== 'pause') m.step(brains[0] ? brains[0].think(m) : mode === 'fight' ? ctl.read(0) : NONE, brains[1] ? brains[1].think(m) : mode === 'fight' && two ? ctl.read(1) : NONE);
  events(); tick++; arts.forEach((a, i) => { if (!m.stop) a.step(); const f = m.f[i], b = f.body; if (f.steam >= 100 && tick % 7 === 0) fx.steam(b.neck.x - f.face * 16, b.neck.y + 10, 1, -f.face * 0.5, 1.8, 7); if (f.spec.id === 'twelve' && f.state !== 'down' && tick % 11 === 0) fx.steam(b.neck.x - f.face * 20, b.neck.y + 44, 1, -f.face * 0.4, 1.5, 9); for (const q of f.bolts) if (!m.stop && q.t < 900) { if (q.cold) { fx.steam(q.x - q.vx, q.y, 1, 0, 0.5, 12); fx.sparks(q.x, q.y, -Math.sign(q.vx), 1, 1, 0.5); } else if (q.t % 2) fx.add('spark', q.x, q.y, q.vx * 0.2, 0.6, 12, 1.2, 0); } if (f.vent && f.vent.t > 0 && !m.stop) fx.steam(f.vent.x + (Math.random() - 0.5) * 50, 4, 1, 0, 1.4, 8); if (f.wheel?.saw && !m.stop && tick % 2) fx.sparks(f.wheel.x, f.wheel.y - 18, Math.random() < 0.5 ? 1 : -1, 1, 0, 0.7); if (f.wave && !m.stop) { for (let q = 0; q < 3; q++) fx.steam(f.wave.x, 20 + q * 48, 1, f.wave.dir * 3, 1.5, 15); fx.sparks(f.wave.x, 60 + Math.random() * 60, f.wave.dir, 2, 1, 0.6); } });
  fx.step(); fx.dim *= m.stop ? 1 : 0.93; if (tick % 9 === 0) fx.add('ember', cam.x + (Math.random() - 0.5) * 900, Math.random() * 40, (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.6, 420, 1 + Math.random() * 1.6);
  if (big.n && ++big.t > big.n) big.n = 0; sound.tense = m.phase === 'fight' && m.left < 900;
}

function render() {
  const [p, q] = m.f, vh = Math.min(box.h, box.w / 1.62), asp = box.w / vh, px = p.state === 'down' ? p.body.hip.x : p.x, qx = q.state === 'down' ? q.body.hip.x : q.x;
  let want = clamp((Math.abs(px - qx) + 330) / asp, 318, 420), mid = (px + qx) / 2; if (Math.max(p.spec.size, q.spec.size) > 1) want = Math.max(want, 388); if (mode === 'pick' || mode === 'card') { want = mode === 'card' ? 350 : 330; mid = 0; } if (m.phase === 'ko' && m.t < 100 && m.winner >= 0) { want = clamp((Math.abs(px - qx) + 300) / asp, 290, 420); mid = lerp(mid, m.winner ? px : qx, 0.25); }
  cam.h = lerp(cam.h, want, 0.07); const w = cam.h * asp, lim = Math.max(0, 585 - w / 2); cam.x = lerp(cam.x, clamp(mid, -lim, lim), 0.12);
  const z = (vh / cam.h) * (1 + fx.punch), s = z * res, sx = (Math.random() - 0.5) * fx.shake, sy = (Math.random() - 0.5) * fx.shake * 0.7, gy = vh * (mode === 'pick' ? 0.74 : mode === 'card' ? 0.72 : 0.79) + (box.h - vh) * 0.3;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0a0403'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(s, 0, 0, s, (box.w / 2) * res - (cam.x + sx) * s, gy * res + sy * s); const vw = box.w / z + 30, top = gy / z + 20;
  stage.back(x, cam.x, vw, top, tick, m.left, m.phase === 'fight' ? final : 0);
  if (fx.dim > 0.02) { x.fillStyle = `rgba(6,10,22,${fx.dim * 0.62})`; x.fillRect(cam.x - vw / 2, -top, vw, top + 200); }
  for (const f of m.f) { const b = f.body, X = b.hip.x; x.fillStyle = `rgba(6,2,1,${0.5 * clamp(1 - f.y / 220, 0.3, 1)})`; x.beginPath(); x.ellipse(X, 5, 40 * f.spec.size ** 2 + Math.abs(b.anR.x - b.anL.x) * 0.3, 6, 0, 0, 7); x.fill(); }
  const order = p.state === 'move' ? [1, 0] : [0, 1], light = cam.x * 0.68; for (const i of order) arts[i].draw(x, s, light);
  x.globalCompositeOperation = 'lighter'; for (const i of order) arts[i].ribbons(x); x.globalCompositeOperation = 'source-over';
  for (const f of m.f) {
    if (f.vent && f.vent.t > 0) { const q = f.vent, k = 1 - q.t / 16; x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,150,60,${0.35 + 0.4 * k})`; x.beginPath(); x.ellipse(q.x, 5, 44, 7, 0, 0, 7); x.fill(); x.strokeStyle = '#ffe6b0'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(q.x, 5, 46 * (1.6 - 0.6 * k), 8 * (1.6 - 0.6 * k), 0, 0, 7); x.stroke(); x.globalCompositeOperation = 'source-over'; }
    if (f.wheel) { const k = f.wheel, back = k.vx * f.face < 0 ? 1 : -1; for (let n = 4; n >= 0; n--) { x.globalAlpha = n ? 0.16 : 1; arts[f.i].wheel(x, k.x - k.vx * n * 0.8, k.y, k.rot - n * 0.3, k.rot); } x.globalAlpha = 1; void back; }
    for (const q of f.bolts) if (q.t < 900 && (q.shot || q.rain)) { // buckshot spreads as it flies; rain comes down blue
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      if (q.rain) { const g = x.createLinearGradient(0, -q.y - 90, 0, -q.y); g.addColorStop(0, 'rgba(110,205,255,0)'); g.addColorStop(1, 'rgba(225,247,255,.95)'); x.strokeStyle = g; x.lineWidth = 5; x.beginPath(); x.moveTo(q.x, -q.y - 90); x.lineTo(q.x, -q.y); x.stroke(); }
      else for (let i = -2; i <= 2; i++) { const L = Math.hypot(q.vx, q.vy) || 1, nx = -q.vy / L, ny = q.vx / L, o = i * (2 + q.t * 0.9), px = q.x + nx * o - (q.vx / L) * Math.abs(i) * 7, py = q.y + ny * o - (q.vy / L) * Math.abs(i) * 7; x.strokeStyle = `rgba(255,214,140,${Math.max(0, 1 - q.t / 24)})`; x.lineWidth = 3; x.beginPath(); x.moveTo(px - (q.vx / L) * 26, -(py - (q.vy / L) * 26)); x.lineTo(px, -py); x.stroke(); }
      x.restore();
    } else if (q.t < 900) { const a = Math.atan2(-q.vy, q.vx); x.save(); x.translate(q.x, -q.y); x.rotate(a); x.globalCompositeOperation = 'lighter'; const L = q.cold ? 230 : 70, g = x.createLinearGradient(-L, 0, 0, 0); g.addColorStop(0, q.cold ? 'rgba(80,190,255,0)' : 'rgba(255,190,90,0)'); g.addColorStop(1, q.cold ? 'rgba(200,240,255,.95)' : 'rgba(255,226,160,.7)'); x.fillStyle = g; x.beginPath(); x.moveTo(-L, 0); x.lineTo(-6, q.cold ? -13 : -3); x.lineTo(4, 0); x.lineTo(-6, q.cold ? 13 : 3); x.fill(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0a0403'; x.fillRect(-36, -2.6, 38, 5.2); x.fillStyle = q.cold ? '#d8f6ff' : '#ffe2ae'; x.beginPath(); x.moveTo(12, 0); x.lineTo(-2, -5.5); x.lineTo(-2, 5.5); x.fill(); x.fillRect(-34, -1, 30, 2); x.beginPath(); x.moveTo(-40, -6); x.lineTo(-28, 0); x.lineTo(-40, 6); x.lineTo(-35, 0); x.fill(); x.restore(); }
    if (f.wave) { const v = f.wave, k = 1 - v.t / 36; x.globalCompositeOperation = 'lighter'; for (let n = 0; n < 5; n++) { x.globalAlpha = k * (1 - n * 0.19); x.strokeStyle = n ? '#4bb8ea' : '#f0fcff'; x.lineWidth = n ? 15 - n * 2 : 6; x.beginPath(); x.ellipse(v.x - v.dir * (52 + n * 13), -88, 58, 92, 0, v.dir > 0 ? -1.25 : Math.PI - 1.25, v.dir > 0 ? 1.25 : Math.PI + 1.25); x.stroke(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (f.broken > 0 && f.broken < 50 && f.state !== 'down') { const h = f.body.haR, k = f.broken / 50; x.fillStyle = '#d98c3c'; for (let n = 0; n < 7; n++) { const a = n * 0.9 + k * 5; gearPath(x, h.x + Math.cos(a) * k * 90, -h.y + Math.sin(a) * k * 90, 6, 8, a * 3, 3, 0.24); x.fill('evenodd'); } }
  }
  fx.draw(x); stage.front(x, cam.x, tick, vw, top); fx.text(x);
  x.setTransform(res, 0, 0, res, 0, 0); x.drawImage(vignette(), 0, 0, box.w, box.h); if (fx.white > 0.02) { x.fillStyle = `rgba(255,244,222,${fx.white * 0.6})`; x.fillRect(0, 0, box.w, box.h); }
  if (mode === 'fight' || mode === 'pause') { drawHud(x, m, box, tick, two); if (big.n && big.t > 0) banner(x, box, big.s, big.t, big.sub); if (mode === 'fight') drawControls(x, ctl, m, tick, ctl.touch); }
}
let vig: HTMLCanvasElement | null = null;
function vignette() { if (vig) return vig; vig = document.createElement('canvas'); vig.width = 256; vig.height = 128; const g = vig.getContext('2d')!; g.scale(2, 1); const q = g.createRadialGradient(64, 60, 34, 64, 60, 92); q.addColorStop(0, 'rgba(96,26,6,0)'); q.addColorStop(0.55, 'rgba(84,22,6,.3)'); q.addColorStop(1, 'rgba(20,5,3,.78)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return vig; }

let last = 0, bank = 0;
function loop(now: number) { const dt = Math.min(80, now - last); last = now; bank += dt * (m.stop ? 1 : m.slow); let n = 0; while (bank >= 16.6 && n++ < 5) { bank -= 1000 / 60; step(); } if (n > 5) bank = 0; render(); requestAnimationFrame(loop); }
size();
Object.assign(window, { __wound: { stage, enter, set foe(i: FighterId) { foe = i; }, set mine(i: FighterId) { mine = i; }, get floor() { return floor; }, get m() { return m; }, get mode() { return mode; }, ctl, step, render, box, fx, begin, set brains(b: (Brain | null)[]) { brains = b; } } });
void Promise.all([stage.load('tower'), document.fonts.load('800 30px "Grenze Gotisch"'), document.fonts.load('900 30px "Grenze Gotisch"')]).then(() => { home(); last = performance.now(); requestAnimationFrame(loop); for (const r of ROOM_IDS) void stage.load(r).catch(() => {}); });
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js');
