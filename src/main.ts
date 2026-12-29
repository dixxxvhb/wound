import '@fontsource/grenze-gotisch/700.css'; import '@fontsource/grenze-gotisch/800.css'; import '@fontsource/grenze-gotisch/900.css';
import '@fontsource/grenze/500.css'; import '@fontsource/grenze/600.css'; import './style.css';
import { Brain, LEVELS, type Level } from './ai';
import { FighterArt, gearPath } from './art';
import { Sound } from './audio';
import { Fx } from './fx';
import { banner, drawControls, drawHud, layout, type Box } from './hud';
import { Controls } from './input';
import { clamp, lerp } from './math';
import type { FighterId } from './moves';
import { Match, NONE } from './sim';
import { Stage } from './stage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = $('root'), cv = $<HTMLCanvasElement>('c'), x = cv.getContext('2d', { alpha: false })!;
const store = { get: (k: string) => { try { return localStorage.getItem('wound.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('wound.' + k, v); } catch { /* private window */ } } };
const box: Box = { w: 1, h: 1, l: 0, r: 0, b: 0, t: 0 }; let turned = false, res = 1;
const ctl = new Controls(cv, e => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }));
const stage = new Stage(), sound = new Sound(), fx = new Fx();

type Mode = 'title' | 'pick' | 'fight' | 'pause' | 'over';
let mode: Mode = 'title', two = false, level = clamp(Number(store.get('level') ?? 1), 0, 2) as Level, mine: FighterId = 'vane', m = new Match('vane', 'juno', 5), brains: (Brain | null)[] = [], big = { s: '', sub: '', t: 0, n: 0 }, tick = 0, final = 0;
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
  mode = n; for (const id of ['title', 'pick', 'pause', 'over']) $(id).hidden = id !== n; ctl.live = n === 'fight'; ctl.clear(); if (n !== 'fight') $('hint').hidden = true;
  sound.playing = n === 'fight'; const first = document.querySelector<HTMLButtonElement>(`#${n} .main`); if (first && !ctl.touch) first.focus();
}
function fresh(a: FighterId, b: FighterId) { m = new Match(a, b, (Math.random() * 1e9) | 0); arts = m.f.map(f => new FighterArt(f)); fx.bits = []; fx.words = []; big.n = 0; final = 0; cam.x = 0; cam.h = 350; }
function demo() { fresh('vane', 'juno'); brains = [new Brain(0, 1), new Brain(1, 1)]; }
function begin() {
  fresh(mine, mine === 'vane' ? 'juno' : 'vane'); brains = [null, two ? null : new Brain(1, level)]; ctl.two = two; show('fight');
  const h = $('hint'); h.innerHTML = two ? 'Left: W A S D, then F weapon, G kick, H steam.<br>Right: arrows, then comma weapon, period kick, slash steam.' : ctl.touch ? 'Let go of the stick and you block. Double tap a direction to dash.' : 'Arrows to move, J weapon, K kick, L steam.<br>Let go of the arrows and you block.'; h.hidden = !two && Number(store.get('seen') ?? 0) > 2; if (!two) store.set('seen', String(Number(store.get('seen') ?? 0) + 1)); setTimeout(() => (h.hidden = true), two ? 9000 : 6500);
}
function pause() {
  if (mode !== 'fight') return; show('pause'); const v = m.f[0].spec.id === 'vane';
  const L: [string, string][] = v
    ? [['Three cuts', 'weapon ×3'], ['Lunge', 'forward + weapon'], ['Rising cut, launches', 'back + weapon'], ['Low cut', 'down + weapon'], ['Front kick', 'kick'], ['Side kick', 'forward + kick'], ['Spinning back kick', 'back + kick'], ['Sweep', 'down + kick']]
    : [['Three wheel cuts', 'weapon ×3'], ['Throw the wheel', 'forward + weapon'], ['Rising wheel, launches', 'back + weapon'], ['Low cut', 'down + weapon'], ['Three-kick chain', 'kick ×3'], ['Flying side kick', 'forward + kick'], ['Axe kick, beats a crouch', 'back + kick'], ['Sweep', 'down + kick']];
  L.push(['Steam, breaks any block', 'when the gauge is blue'], ['Low hits', 'block by crouching']); $('moves').innerHTML = L.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
}
ctl.onPause = () => { sound.click(); pause(); };
const tap = (id: string, fn: () => void) => $(id).addEventListener('click', () => { sound.start(); sound.click(); fn(); });
function pick() { show('pick'); fresh('vane', 'juno'); for (const f of m.f) { f.set('free'); f.x = f.i ? 118 : -118; } brains = []; cam.h = 300; }
tap('solo', () => { two = false; pick(); }); tap('duo', () => { two = true; pick(); }); tap('back', () => { show('title'); demo(); });
document.querySelectorAll<HTMLElement>('#pick article').forEach(a => a.querySelector('button')!.addEventListener('click', () => { sound.start(); sound.click(); mine = a.dataset.id as FighterId; begin(); }));
tap('resume', () => show('fight')); tap('again', begin); tap('rematch', begin); tap('swap', pick); tap('quit', () => { show('title'); demo(); });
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
    case 'dash': fx.steam(e.x, 6, 6, -Math.sign(m.f[e.who].vx) * 2, 0.7, 11); if (loud) sound.dash(); break;
    case 'step': if (loud) sound.step(); break;
    case 'fall': for (let i = 0; i < 8; i++) fx.add('dust', e.x + (Math.random() - 0.5) * 70, 4, (Math.random() - 0.5) * 5, Math.random() * 1.4, 40, 12); fx.shake = Math.max(fx.shake, 2 + e.hard * 0.5); if (loud) sound.thud(e.hard); break;
    case 'break': fx.gears(e.x, e.y, 13, -m.f[e.who].face); fx.sparks(e.x, e.y, 1, 14, 0); fx.word('Weapon broken', m.f[e.who].x, m.f[e.who].body.head.y + 60, true); if (loud) sound.broken(); break;
    case 'mend': { const b = m.f[e.who].body.haR; fx.sparks(b.x, b.y, 1, 8, 2, 0.6); fx.add('ring', b.x, b.y, 0, 0, 14, 46, 0); if (loud) sound.mend(); break; }
    case 'throw': if (loud) sound.dash(); break;
    case 'catch': { const b = m.f[e.who].body.haR; fx.sparks(b.x, b.y, 1, 5, 2, 0.5); if (loud) sound.block(true); break; }
    case 'steam': { const f = m.f[e.who]; fx.dim = 1; fx.steam(f.x, 90, 16, 0, 2.6, 18); fx.add('ring', f.x, 100, 0, 0, 24, 150, 1); if (loud) sound.steam(); break; }
    case 'full': if (loud && (!e.who || two)) sound.full(); break;
    case 'round': if (loud || mode === 'fight') say(e.n === 3 ? 'Last round' : `Round ${e.n}`, 62, e.n === 1 ? `${m.f[0].spec.name} against ${m.f[1].spec.name}` : ''); arts.forEach((a, i) => a.bind(m.f[i])); final = 0; break;
    case 'fight': if (loud) { say('Fight', 40); sound.bell(true); } break;
    case 'bell': final = e.left; if (loud) sound.bell(); break;
    case 'time': final = 0; if (loud) { say('Time', 120, m.winner < 0 ? 'Nobody winds the clock' : `${m.f[m.winner].spec.name} is ahead`); sound.bell(true); } break;
    case 'ko': { const f = m.f[e.who]; fx.white = 0.7; fx.shake = 15; if (loud) { say('Knockout', 120, '', 46); sound.bell(true); } if (f.spec.id === 'vane') { arts[e.who].hat = false; fx.add('hat', f.body.head.x, f.body.head.y + 10, -f.face * 3.5, 8, 400, 3, 0, -f.face * 0.13); } break; }
    case 'over': if (mode === 'fight') { const w = m.f[e.winner]; $('won').textContent = two ? `${w.spec.name} wins` : e.winner ? `${w.spec.name} winds the clock` : 'You wind the clock'; $('wonsub').textContent = `${m.f[0].wins} to ${m.f[1].wins}`; show('over'); } else if (mode === 'title') demo(); break;
  }
}
function step() {
  if (mode === 'pick') { m.phase = 'intro'; m.t = 1; }
  if (mode !== 'pause') m.step(brains[0] ? brains[0].think(m) : mode === 'fight' ? ctl.read(0) : NONE, brains[1] ? brains[1].think(m) : mode === 'fight' && two ? ctl.read(1) : NONE);
  events(); tick++; arts.forEach((a, i) => { if (!m.stop) a.step(); const f = m.f[i], b = f.body; if (f.steam >= 100 && tick % 7 === 0) fx.steam(b.neck.x - f.face * 16, b.neck.y + 10, 1, -f.face * 0.5, 1.8, 7); if (f.wave && !m.stop) { for (let q = 0; q < 3; q++) fx.steam(f.wave.x, 20 + q * 48, 1, f.wave.dir * 3, 1.5, 15); fx.sparks(f.wave.x, 60 + Math.random() * 60, f.wave.dir, 2, 1, 0.6); } });
  fx.step(); fx.dim *= m.stop ? 1 : 0.93; if (tick % 9 === 0) fx.add('ember', cam.x + (Math.random() - 0.5) * 900, Math.random() * 40, (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.6, 420, 1 + Math.random() * 1.6);
  if (big.n && ++big.t > big.n) big.n = 0; sound.tense = m.phase === 'fight' && m.left < 900;
}

function render() {
  const [p, q] = m.f, vh = Math.min(box.h, box.w / 1.62), asp = box.w / vh, px = p.state === 'down' ? p.body.hip.x : p.x, qx = q.state === 'down' ? q.body.hip.x : q.x;
  let want = clamp((Math.abs(px - qx) + 330) / asp, 318, 420), mid = (px + qx) / 2; if (mode === 'pick') { want = 330; mid = 0; } if (m.phase === 'ko' && m.t < 100 && m.winner >= 0) { want = clamp((Math.abs(px - qx) + 300) / asp, 290, 420); mid = lerp(mid, m.winner ? px : qx, 0.25); }
  cam.h = lerp(cam.h, want, 0.07); const w = cam.h * asp, lim = Math.max(0, 585 - w / 2); cam.x = lerp(cam.x, clamp(mid, -lim, lim), 0.12);
  const z = (vh / cam.h) * (1 + fx.punch), s = z * res, sx = (Math.random() - 0.5) * fx.shake, sy = (Math.random() - 0.5) * fx.shake * 0.7, gy = vh * (mode === 'pick' ? 0.74 : 0.79) + (box.h - vh) * 0.3;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0a0403'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(s, 0, 0, s, (box.w / 2) * res - (cam.x + sx) * s, gy * res + sy * s); const vw = box.w / z + 30, top = gy / z + 20;
  stage.back(x, cam.x, vw, top, tick, m.left, m.phase === 'fight' ? final : 0);
  if (fx.dim > 0.02) { x.fillStyle = `rgba(6,10,22,${fx.dim * 0.62})`; x.fillRect(cam.x - vw / 2, -top, vw, top + 200); }
  for (const f of m.f) { const b = f.body, X = b.hip.x; x.fillStyle = `rgba(6,2,1,${0.5 * clamp(1 - f.y / 220, 0.3, 1)})`; x.beginPath(); x.ellipse(X, 5, 40 + Math.abs(b.anR.x - b.anL.x) * 0.3, 6, 0, 0, 7); x.fill(); }
  const order = p.state === 'move' ? [1, 0] : [0, 1], light = cam.x * 0.68; for (const i of order) arts[i].draw(x, s, light);
  x.globalCompositeOperation = 'lighter'; for (const i of order) arts[i].ribbons(x); x.globalCompositeOperation = 'source-over';
  for (const f of m.f) {
    if (f.wheel) { const k = f.wheel, back = k.vx * f.face < 0 ? 1 : -1; for (let n = 4; n >= 0; n--) { x.globalAlpha = n ? 0.16 : 1; arts[f.i].wheel(x, k.x - k.vx * n * 0.8, k.y, k.rot - n * 0.3, k.rot); } x.globalAlpha = 1; void back; }
    if (f.wave) { const v = f.wave, k = 1 - v.t / 36; x.globalCompositeOperation = 'lighter'; for (let n = 0; n < 5; n++) { x.globalAlpha = k * (1 - n * 0.19); x.strokeStyle = n ? '#4bb8ea' : '#f0fcff'; x.lineWidth = n ? 15 - n * 2 : 6; x.beginPath(); x.ellipse(v.x - v.dir * (52 + n * 13), -88, 58, 92, 0, v.dir > 0 ? -1.25 : Math.PI - 1.25, v.dir > 0 ? 1.25 : Math.PI + 1.25); x.stroke(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (f.broken > 0 && f.broken < 50 && f.state !== 'down') { const h = f.body.haR, k = f.broken / 50; x.fillStyle = '#d98c3c'; for (let n = 0; n < 7; n++) { const a = n * 0.9 + k * 5; gearPath(x, h.x + Math.cos(a) * k * 90, -h.y + Math.sin(a) * k * 90, 6, 8, a * 3, 3, 0.24); x.fill('evenodd'); } }
  }
  fx.draw(x); stage.front(x, cam.x, tick); fx.text(x);
  x.setTransform(res, 0, 0, res, 0, 0); x.drawImage(vignette(), 0, 0, box.w, box.h); if (fx.white > 0.02) { x.fillStyle = `rgba(255,244,222,${fx.white * 0.6})`; x.fillRect(0, 0, box.w, box.h); }
  if (mode === 'fight' || mode === 'pause') { drawHud(x, m, box, tick, two); if (big.n && big.t > 0) banner(x, box, big.s, big.t, big.sub); if (mode === 'fight') drawControls(x, ctl, m, tick, ctl.touch); }
}
let vig: HTMLCanvasElement | null = null;
function vignette() { if (vig) return vig; vig = document.createElement('canvas'); vig.width = 256; vig.height = 128; const g = vig.getContext('2d')!; g.scale(2, 1); const q = g.createRadialGradient(64, 60, 34, 64, 60, 92); q.addColorStop(0, 'rgba(10,4,3,0)'); q.addColorStop(1, 'rgba(10,4,3,.72)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return vig; }

let last = 0, bank = 0;
function loop(now: number) { const dt = Math.min(80, now - last); last = now; bank += dt * (m.stop ? 1 : m.slow); let n = 0; while (bank >= 16.6 && n++ < 5) { bank -= 1000 / 60; step(); } if (n > 5) bank = 0; render(); requestAnimationFrame(loop); }
size(); demo(); show('title');
Object.assign(window, { __wound: { get m() { return m; }, get mode() { return mode; }, ctl, step, render, box, fx, begin, set brains(b: (Brain | null)[]) { brains = b; } } });
void Promise.all([stage.load(), document.fonts.load('800 30px "Grenze Gotisch"'), document.fonts.load('900 30px "Grenze Gotisch"')]).then(() => { last = performance.now(); requestAnimationFrame(loop); });
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js');
