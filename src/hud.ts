import { gearPath } from './art';
import type { Controls } from './input';
import type { Fighter, Match } from './sim';
type C = CanvasRenderingContext2D;
const F = '"Grenze Gotisch"';
export interface Box { w: number; h: number; l: number; r: number; b: number; t: number }

export function drawHud(x: C, m: Match, v: Box, t: number, two: boolean) {
  const w = v.w, u = Math.min(1.25, Math.max(0.8, v.h / 390)), pad = 14 * u, bar = (w - v.l - v.r) * 0.355, y = v.t + 13 * u;
  m.f.forEach((f, i) => {
    const s = i ? -1 : 1, x0 = i ? w - v.r - pad : v.l + pad; x.save(); x.translate(x0, y); x.scale(s, 1);
    dial(x, f, 24 * u, t, u); const bx = 45 * u, bh = 15 * u, hp = f.hp / f.spec.hp, ghost = f.shown / f.spec.hp;
    // Health is a glass tube of furnace light in a brass sleeve
    x.fillStyle = 'rgba(20,8,4,.86)'; tube(x, bx - 3 * u, 5 * u, bar + 6 * u, bh + 6 * u); x.fill(); x.strokeStyle = '#d98c3c'; x.lineWidth = 2 * u; x.stroke();
    x.save(); tube(x, bx, 8 * u, bar, bh); x.clip(); const len = (k: number) => bar * k, start = (k: number) => bx + bar - len(k);
    x.fillStyle = '#fff0d0'; x.fillRect(start(ghost), 8 * u, len(ghost), bh); const g = x.createLinearGradient(0, 8 * u, 0, 8 * u + bh), low = hp < 0.25 ? 0.5 + 0.5 * Math.sin(t / 5) : 0; g.addColorStop(0, low > 0.5 ? '#ff9a6a' : '#ffd587'); g.addColorStop(0.45, low > 0.5 ? '#e2401c' : '#f08a2c'); g.addColorStop(1, '#8a3410'); x.fillStyle = g; x.fillRect(start(hp), 8 * u, len(hp), bh); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(start(hp), 10 * u, len(hp), 2.5 * u);
    x.restore(); x.fillStyle = '#b8702e'; for (const k of [0, 0.25, 0.5, 0.75, 1]) x.fillRect(bx + bar * k - 2 * u, 4 * u, 4 * u, bh + 8 * u);
    for (let n = 0; n < 2; n++) { x.fillStyle = f.wins > n ? '#ffd587' : 'rgba(30,12,6,.8)'; gearPath(x, bx + bar - (12 + n * 24) * u, 40 * u, 9.5 * u, 9, t * 0.02 * (f.wins > n ? 1 : 0), 3, 0.24); x.fill('evenodd'); x.strokeStyle = '#d98c3c'; x.lineWidth = 1.2 * u; x.stroke(); }
    x.restore();
    x.font = `700 ${21 * u}px ${F}`; x.textBaseline = 'middle'; x.textAlign = i ? 'right' : 'left'; const nm = f.spec.name + (two ? '' : i ? '' : ' (you)'), nx = x0 + s * 46 * u; x.lineWidth = 4 * u; x.lineJoin = 'round'; x.strokeStyle = 'rgba(20,8,4,.8)'; x.strokeText(nm, nx, y + 40 * u); x.fillStyle = '#ffe6bd'; x.fillText(nm, nx, y + 40 * u);
  });
}
const tube = (x: C, a: number, b: number, w: number, h: number) => { x.beginPath(); x.roundRect(a, b, w, h, h / 2); };
/** Steam pressure, read like a real gauge: needle climbs to the cold blue end. */
function dial(x: C, f: Fighter, r: number, t: number, u: number) {
  const cx = 20 * u, cy = 18 * u, k = f.steam / 100, full = k >= 1, a = (q: number) => Math.PI * (0.8 + q * 1.4);
  x.fillStyle = 'rgba(20,8,4,.9)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = full ? '#8fe0ff' : '#d98c3c'; x.lineWidth = 2.4 * u; x.stroke();
  x.lineWidth = 5 * u; x.strokeStyle = '#4a2412'; x.beginPath(); x.arc(cx, cy, r * 0.7, a(0), a(1)); x.stroke(); if (k > 0.01) { x.strokeStyle = full ? (Math.sin(t / 5) > 0 ? '#d8f6ff' : '#5fc4f0') : '#f59b3c'; x.beginPath(); x.arc(cx, cy, r * 0.7, a(0), a(k)); x.stroke(); }
  x.strokeStyle = k >= 0.5 ? '#fff0cd' : '#d98c3c'; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(cx + Math.cos(a(0.5)) * r * 0.5, cy + Math.sin(a(0.5)) * r * 0.5); x.lineTo(cx + Math.cos(a(0.5)) * r * 0.9, cy + Math.sin(a(0.5)) * r * 0.9); x.stroke();
  const j = full ? Math.sin(t) * 0.03 : 0; x.strokeStyle = '#ffe6bd'; x.lineWidth = 2.2 * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a(k + j)) * r * 0.62, cy + Math.sin(a(k + j)) * r * 0.62); x.stroke(); x.fillStyle = '#d98c3c'; x.beginPath(); x.arc(cx, cy, 3 * u, 0, 7); x.fill();
}

export function layout(c: Controls, v: Box) {
  const u = Math.min(1.3, Math.max(0.82, Math.min(v.h / 390, v.w / 760))), r = 37 * u, R = v.w - v.r - 20 * u, B = v.h - v.b - 18 * u;
  c.width = v.w; c.home = { x: v.l + 88 * u, y: B - 66 * u, r: 52 * u }; c.pauseAt = { x: v.w / 2, y: v.t + 26 * u, r: 24 * u };
  c.buttons = [{ b: 'k', x: R - r - 4 * u, y: B - r, r }, { b: 'w', x: R - r * 3.1, y: B - r * 1.15, r }, { b: 's', x: R - r * 3, y: B - r * 3.24, r: r * 0.92 }, { b: 'q', x: R - r * 0.98, y: B - r * 3.12, r: r * 0.92 }];
}
export function drawControls(x: C, c: Controls, m: Match, t: number, touch: boolean) {
  const p = c.pauseAt; x.fillStyle = 'rgba(20,8,4,.72)'; x.beginPath(); x.arc(p.x, p.y, p.r * 0.8, 0, 7); x.fill(); x.strokeStyle = '#d98c3c'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#ffe6bd'; x.fillRect(p.x - p.r * 0.3, p.y - p.r * 0.32, p.r * 0.2, p.r * 0.64); x.fillRect(p.x + p.r * 0.1, p.y - p.r * 0.32, p.r * 0.2, p.r * 0.64);
  if (!touch) return; const f = m.f[0], s = c.stick, bx = s.on ? s.bx : c.home.x, by = s.on ? s.by : c.home.y, r = c.home.r;
  x.globalAlpha = s.on ? 0.95 : 0.7; x.fillStyle = 'rgba(20,8,4,.42)'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.strokeStyle = '#d98c3c'; x.lineWidth = 2.5; x.stroke(); x.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, k = i % 6 ? 0.92 : 0.84; x.beginPath(); x.moveTo(bx + Math.cos(a) * r * k, by + Math.sin(a) * r * k); x.lineTo(bx + Math.cos(a) * r * 0.98, by + Math.sin(a) * r * 0.98); x.stroke(); }
  const kx = bx + s.x * r * 0.62, ky = by - s.y * r * 0.62; const g = x.createRadialGradient(kx - r * 0.1, ky - r * 0.14, 2, kx, ky, r * 0.44); g.addColorStop(0, '#ffcf86'); g.addColorStop(0.5, '#c4702a'); g.addColorStop(1, '#4a2110'); x.fillStyle = g; x.beginPath(); x.arc(kx, ky, r * 0.42, 0, 7); x.fill(); x.globalAlpha = 1;
  for (const b of c.buttons) {
    const on = [...c.down.values()].includes(b.b), full = f.steam >= 100, half = f.steam >= 50, ready = b.b !== 's' || (half && f.armed), k = on ? 0.92 : 1; x.save(); x.translate(b.x, b.y); x.scale(k, k); x.globalAlpha = ready ? 0.96 : 0.5;
    x.fillStyle = on ? 'rgba(217,140,60,.6)' : b.b === 's' && full ? 'rgba(20,70,95,.75)' : b.b === 's' && half ? 'rgba(170,84,22,.8)' : 'rgba(20,8,4,.52)'; x.beginPath(); x.arc(0, 0, b.r, 0, 7); x.fill(); x.strokeStyle = b.b === 's' && full ? (Math.sin(t / 6) > 0 ? '#d8f6ff' : '#5fc4f0') : '#d98c3c'; x.lineWidth = 3; x.stroke();
    if (b.b === 's' && !full) { x.strokeStyle = '#ffc46a'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, b.r - 5, -Math.PI / 2, -Math.PI / 2 + (f.steam / 100) * Math.PI * 2); x.stroke(); }
    if (b.b === 'w' && f.reload > 0 && f.armed) { x.strokeStyle = '#ffc46a'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, b.r - 5, -Math.PI / 2, -Math.PI / 2 + (1 - f.reload / (f.spec.wind || 1)) * Math.PI * 2); x.stroke(); x.globalAlpha = 0.6; }
    x.scale(b.r / 37, b.r / 37); x.fillStyle = x.strokeStyle = b.b === 's' && full ? '#e4f9ff' : '#ffe6bd'; x.lineCap = x.lineJoin = 'round'; icon(x, b.b === 'w' ? (f.armed ? f.spec.weapon : 'fist') : b.b === 'k' ? 'kick' : b.b === 'q' ? 'dash' : 'steam'); x.restore();
  }
  x.globalAlpha = 1;
}
function icon(x: C, n: string) {
  if (n === 'saber') { x.beginPath(); x.moveTo(-14, 14); x.quadraticCurveTo(6, 2, 19, -19); x.lineTo(12, -16); x.quadraticCurveTo(0, 0, -17, 10); x.fill(); x.lineWidth = 4; x.beginPath(); x.moveTo(-18, 5); x.lineTo(-9, 17); x.moveTo(-14, 12); x.lineTo(-20, 19); x.stroke(); }
  else if (n === 'wheel') { gearPath(x, 0, 0, 18, 12, 0, 0, 0.16); x.moveTo(12, 0); x.arc(0, 0, 12, 0, 7, true); x.fill('evenodd'); x.lineWidth = 3.5; x.beginPath(); x.moveTo(0, 7); x.lineTo(0, -10); x.moveTo(-2, 0); x.lineTo(8, 4); x.stroke(); }
  else if (n === 'blades') { for (const [a, b] of [[-8, -4], [7, 5]]) { x.beginPath(); x.moveTo(a - 4, b - 15); x.quadraticCurveTo(a + 13, b - 2, a + 3, b + 17); x.quadraticCurveTo(a + 4, b - 1, a - 4, b - 15); x.closePath(); x.lineWidth = 2.5; x.stroke(); x.fill(); } }
  else if (n === 'crossbow') { x.lineWidth = 5; x.beginPath(); x.moveTo(-19, 1); x.lineTo(17, 1); x.moveTo(-15, 2); x.lineTo(-18, 13); x.stroke(); x.lineWidth = 3.4; x.beginPath(); x.moveTo(4, -17); x.quadraticCurveTo(17, -9, 13, 1); x.quadraticCurveTo(17, 10, 4, 18); x.stroke(); x.lineWidth = 1.6; x.beginPath(); x.moveTo(4, -17); x.lineTo(-8, 1); x.lineTo(4, 18); x.stroke(); }
  else if (n === 'pendulum') { x.lineWidth = 4.5; x.beginPath(); x.moveTo(-15, -18); x.lineTo(5, 5); x.stroke(); x.beginPath(); x.arc(7, 8, 11.5, 0, 7); x.fill(); }
  else if (n === 'parasol') { x.save(); x.rotate(-0.35); x.beginPath(); x.moveTo(-21, -1); x.quadraticCurveTo(-15, -20, 0, -20); x.quadraticCurveTo(15, -20, 21, -1); for (let q = 14; q >= -21; q -= 7) x.quadraticCurveTo(q + 3.5, -7, q, -1); x.fill(); x.lineWidth = 3; x.beginPath(); x.moveTo(0, -4); x.lineTo(0, 10); x.stroke(); x.beginPath(); x.moveTo(-2.5, 7); x.lineTo(2.5, 7); x.lineTo(9, 21); x.lineTo(1, 22); x.fill(); x.restore(); }
  else if (n === 'dash') { x.lineWidth = 5.5; for (const q of [-9, 5]) { x.beginPath(); x.moveTo(q - 5, -13); x.lineTo(q + 7, 0); x.lineTo(q - 5, 13); x.stroke(); } }
  else if (n === 'fist') { x.beginPath(); x.roundRect(-14, -10, 27, 20, 7); x.fill(); x.fillRect(-10, 6, 18, 11); x.strokeStyle = '#3a1a0c'; x.lineWidth = 2; for (const q of [-7, -0.5, 6]) { x.beginPath(); x.moveTo(q, -8); x.lineTo(q, 1); x.stroke(); } }
  else if (n === 'kick') { x.beginPath(); x.moveTo(-15, -19); x.lineTo(-1, -19); x.lineTo(1, 0); x.quadraticCurveTo(4, 5, 14, 6); x.quadraticCurveTo(21, 8, 20, 15); x.lineTo(-5, 15); x.lineTo(-6, 11); x.lineTo(-9, 15); x.lineTo(-16, 15); x.closePath(); x.fill(); }
  else { x.lineWidth = 4; for (const q of [-10, 0, 10]) { x.beginPath(); x.moveTo(q, 16); x.bezierCurveTo(q - 9, 7, q + 9, -3, q, -15); x.stroke(); } }
}
/** Big words across the middle: the round, the start, the knockout. */
export function banner(x: C, v: Box, s: string, t: number, sub = '') {
  const u = v.h / 390, k = t < 8 ? 1.9 - t * 0.11 : 1 + t * 0.0009; x.save(); x.globalAlpha = Math.min(1, t / 5); x.translate(v.w / 2, v.h * 0.4); x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = `900 ${88 * u}px ${F}`; x.strokeStyle = '#190804'; x.lineWidth = 15 * u; x.strokeText(s, 0, 0);
  const g = x.createLinearGradient(0, -40 * u, 0, 40 * u); g.addColorStop(0, '#fff3d6'); g.addColorStop(0.5, '#ffc062'); g.addColorStop(1, '#d06a22'); x.fillStyle = g; x.fillText(s, 0, 0); if (sub) { x.font = `700 ${25 * u}px ${F}`; x.lineWidth = 7 * u; x.strokeText(sub, 0, 62 * u); x.fillStyle = '#ffe6bd'; x.fillText(sub, 0, 62 * u); } x.restore();
}
