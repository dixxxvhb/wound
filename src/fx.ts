import { gearPath, type FighterArt } from './art';
import { clamp } from './math';
type C = CanvasRenderingContext2D;
interface Bit { k: 'spark' | 'steam' | 'gear' | 'ring' | 'glow' | 'ember' | 'hat' | 'dust'; x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; a: number; va: number; col: number }
const COLS = ['255,206,128', '143,224,255', '255,244,220', '255,120,40'];
const soft = (col: string) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.4, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };

export class Fx {
  bits: Bit[] = []; words: { s: string; x: number; y: number; t: number; big: boolean; cold: boolean }[] = []; shake = 0; punch = 0; white = 0; dim = 0; private puff = COLS.map(soft); private smoke = soft('236,190,140');
  add(k: Bit['k'], x: number, y: number, vx: number, vy: number, life: number, r: number, col = 0, va = 0) { if (this.bits.length < 420) this.bits.push({ k, x, y, vx, vy, t: 0, life, r, a: Math.random() * 6, va, col }); }
  sparks(x: number, y: number, dir: number, n: number, col = 0, pow = 1) { for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2.2 + (dir > 0 ? 0 : Math.PI), v = (3 + Math.random() * 9) * pow; this.add('spark', x, y, Math.cos(a) * v, Math.sin(a) * v + 2, 12 + Math.random() * 16, 1 + Math.random() * 1.6, col); } }
  steam(x: number, y: number, n: number, vx = 0, vy = 1.6, r = 12) { for (let i = 0; i < n; i++) this.add('steam', x + (Math.random() - 0.5) * 10, y, vx + (Math.random() - 0.5) * 2, vy * (0.5 + Math.random()), 40 + Math.random() * 40, r * (0.6 + Math.random() * 0.8)); }
  gears(x: number, y: number, n: number, dir: number) { for (let i = 0; i < n; i++) this.add('gear', x, y, dir * (1 + Math.random() * 6) + (Math.random() - 0.5) * 6, 4 + Math.random() * 8, 150 + Math.random() * 60, 4 + Math.random() * 7, 0, (Math.random() - 0.5) * 0.5); }
  geyser(x: number) { for (let i = 0; i < 30; i++) this.add('steam', x + (Math.random() - 0.5) * 26, Math.random() * 30, (Math.random() - 0.5) * 1.6, 4 + Math.random() * 11, 26 + Math.random() * 26, 10 + Math.random() * 10); for (let i = 0; i < 26; i++) this.add('spark', x + (Math.random() - 0.5) * 24, 4, (Math.random() - 0.5) * 4, 6 + Math.random() * 13, 22 + Math.random() * 14, 1.4 + Math.random() * 1.6, i % 3 ? 0 : 2); this.add('glow', x, 40, 0, 3, 14, 110, 0); this.add('ring', x, 6, 0, 0, 16, 90, 0); }
  quake(x: number, reach: number) { for (let i = 0; i < 34; i++) { const d = Math.random() < 0.5 ? -1 : 1; this.add('dust', x + d * Math.random() * reach, 4, d * (1 + Math.random() * 5), 0.6 + Math.random() * 3.4, 34 + Math.random() * 26, 9 + Math.random() * 9); } for (let i = 0; i < 12; i++) this.sparks(x + (Math.random() - 0.5) * reach * 1.6, 3, Math.random() < 0.5 ? 1 : -1, 1, 2, 0.8); }
  word(s: string, x: number, y: number, big = false, cold = false) { y = Math.min(y, 184); this.words = this.words.filter(w => Math.abs(w.x - x) > 60 || w.t > 20); this.words.push({ s, x, y, t: 0, big, cold }); }
  step() {
    this.shake *= 0.86; this.punch *= 0.88; this.white *= 0.8;
    for (const b of this.bits) {
      b.t++; b.x += b.vx; b.y += b.vy; b.a += b.va;
      if (b.k === 'spark') { b.vy -= 0.45; b.vx *= 0.95; if (b.y < 1) { b.y = 1; b.vy *= -0.4; } }
      else if (b.k === 'steam' || b.k === 'dust') { b.vx *= 0.95; b.vy = b.vy * 0.97 + (b.k === 'steam' ? 0.02 : 0); b.r += b.k === 'steam' ? 0.55 : 0.35; }
      else if (b.k === 'gear' || b.k === 'hat') { b.vy -= b.k === 'hat' ? 0.3 : 0.5; if (b.y < b.r) { b.y = b.r; b.vy *= -0.45; b.vx *= 0.75; b.va = b.k === 'hat' ? b.va * 0.4 : -b.vx * 0.09; } }
      else if (b.k === 'ember') { b.vx += Math.sin((b.t + b.a * 20) / 19) * 0.02; }
    }
    this.bits = this.bits.filter(b => b.t < b.life); for (const w of this.words) w.t++; this.words = this.words.filter(w => w.t < 52);
  }
  draw(x: C, wheel?: FighterArt) {
    void wheel;
    for (const b of this.bits) {
      const q = 1 - b.t / b.life;
      if (b.k === 'steam' || b.k === 'dust') { x.globalAlpha = Math.min(1, b.t / 6) * q * (b.k === 'steam' ? 0.3 : 0.24); x.drawImage(this.smoke, b.x - b.r, -b.y - b.r, b.r * 2, b.r * 2); }
      else if (b.k === 'gear') { x.globalAlpha = Math.min(1, q * 4); x.fillStyle = '#d98c3c'; gearPath(x, b.x, -b.y, b.r, 8, b.a, 3, 0.24); x.fill('evenodd'); }
      else if (b.k === 'hat') { x.globalAlpha = 1; x.save(); x.translate(b.x, -b.y); x.rotate(b.a); x.fillStyle = '#0a0403'; x.fillRect(-10, -19, 20, 19); x.beginPath(); x.ellipse(0, 0, 23, 3, 0, 0, 7); x.fill(); x.fillStyle = '#d98c3c'; x.fillRect(-10, -6, 20, 2.6); x.restore(); }
    }
    x.globalCompositeOperation = 'lighter';
    for (const b of this.bits) {
      const q = 1 - b.t / b.life;
      if (b.k === 'spark') { x.globalAlpha = Math.min(1, q * 1.6); x.strokeStyle = `rgb(${COLS[b.col]})`; x.lineWidth = b.r * q + 0.3; x.beginPath(); x.moveTo(b.x, -b.y); x.lineTo(b.x - b.vx * 1.7, -(b.y - b.vy * 1.7)); x.stroke(); }
      else if (b.k === 'ring') { const r = b.r * (1 - q * q); x.globalAlpha = q; x.strokeStyle = `rgb(${COLS[b.col]})`; x.lineWidth = 9 * q; x.beginPath(); x.arc(b.x, -b.y, r, 0, 7); x.stroke(); }
      else if (b.k === 'glow') { x.globalAlpha = q; const r = b.r * (1.2 - q * 0.4); x.drawImage(this.puff[b.col], b.x - r, -b.y - r, r * 2, r * 2); }
      else if (b.k === 'ember') { x.globalAlpha = Math.min(1, b.t / 30) * Math.min(1, q * 3) * (0.55 + 0.45 * Math.sin(b.t / 7 + b.a)); x.fillStyle = 'rgb(255,170,80)'; x.fillRect(b.x, -b.y, b.r, b.r); }
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  }
  text(x: C) {
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const w of this.words) { const p = w.t < 7 ? 1.7 - w.t * 0.1 : 1, o = clamp((52 - w.t) / 14, 0, 1); x.save(); x.globalAlpha = o; x.translate(w.x, -w.y - w.t * 0.35); x.scale(p, p); x.rotate(-0.05); x.font = `800 ${w.big ? 30 : 21}px "Grenze Gotisch"`; x.strokeStyle = '#1a0905'; x.lineWidth = 6; x.strokeText(w.s, 0, 0); x.fillStyle = w.cold ? '#b9edff' : w.big ? '#fff0cd' : '#ffc46a'; x.fillText(w.s, 0, 0); x.restore(); }
  }
}
