import { clamp, lerp, type P2 } from './math';
import type { Fighter } from './sim';
import type { Body } from './skeleton';

const INK = '#0a0403', FAR = '#1c0b06', BRASS = '#d98c3c', PALE = '#ffd591', COLD = '#8fe0ff';
type C = CanvasRenderingContext2D;
const BUF = 500; // units across the fighter's own canvas

export function gearPath(x: C, cx: number, cy: number, r: number, teeth: number, rot: number, spokes = 4, depth = 0.17) {
  const n = teeth * 4; x.beginPath();
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2, q = i % 4, k = q === 1 || q === 2 ? r : r * (1 - depth); x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } x.closePath();
  const ro = r * (1 - depth) * 0.78, ri = r * 0.3, gap = 0.22;
  for (let i = 0; i < spokes; i++) { const a0 = rot + (i / spokes) * Math.PI * 2 + gap, a1 = rot + ((i + 1) / spokes) * Math.PI * 2 - gap; x.moveTo(cx + Math.cos(a0) * ro, cy + Math.sin(a0) * ro); x.arc(cx, cy, ro, a0, a1); x.arc(cx, cy, ri, a1, a0, true); x.closePath(); }
}

/** Cloth and hair: a string of points that trails behind whatever it is pinned to. */
class Chain {
  p: { x: number; y: number; ox: number; oy: number }[] = [];
  constructor(private n: number, private seg: number, private drag: number, private drop: number) {}
  step(a: P2, wind: number, floor = 3) {
    if (!this.p.length || Math.hypot(this.p[0].x - a.x, this.p[0].y - a.y) > 160) this.p = Array.from({ length: this.n }, (_, i) => ({ x: a.x, y: a.y - i * this.seg, ox: a.x, oy: a.y - i * this.seg }));
    this.p.forEach((q, i) => { if (!i) return; const vx = (q.x - q.ox) * this.drag, vy = (q.y - q.oy) * this.drag; q.ox = q.x; q.oy = q.y; q.x += vx + wind * (i / this.n); q.y += vy - this.drop; });
    this.p[0].x = a.x; this.p[0].y = a.y;
    for (let k = 0; k < 4; k++) for (let i = 1; i < this.n; i++) { const u = this.p[i - 1], v = this.p[i], dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 0.01, s = (d - this.seg) / d; if (i === 1) { v.x -= dx * s; v.y -= dy * s; } else { u.x += dx * s * 0.5; u.y += dy * s * 0.5; v.x -= dx * s * 0.5; v.y -= dy * s * 0.5; } if (v.y < floor) { v.y = floor; v.ox = lerp(v.x, v.ox, 0.6); } }
  }
}

export class FighterArt {
  private c = document.createElement('canvas'); private m = document.createElement('canvas'); private k = 0;
  private a = new Chain(6, 12, 0.89, 0.6); private b = new Chain(6, 11, 0.88, 0.6); private d = new Chain(8, 9, 0.93, 0.45);
  private spin = 0; hat = true; trail: { a: P2; b: P2; cold: boolean; on: boolean }[] = []; foot: { a: P2; b: P2; cold: boolean; on: boolean }[] = []; flash = 0; glow = 0; private t = 0;
  constructor(private f: Fighter) {}
  bind(f: Fighter) { this.f = f; this.hat = true; this.trail = []; this.foot = []; }

  step() {
    const f = this.f, b = f.body, back = -this.way, vane = f.spec.id === 'vane'; this.t++;
    const wind = Math.sin(this.t / 40) * 0.05 + back * 0.06;
    if (vane) { this.a.step({ x: b.hip.x + back * 8, y: b.hip.y + 6 }, wind); this.b.step({ x: b.hip.x - back * 2, y: b.hip.y + 4 }, wind); this.d.step({ x: b.neck.x + back * 6, y: b.neck.y + 3 }, wind * 2); }
    else { this.a.step({ x: b.hip.x + back * 7, y: b.hip.y + 9 }, wind * 1.5); const q = this.frame(b)(-16, 13); this.d.step({ x: q[0], y: -q[1] }, wind); }
    this.spin += 0.03 + f.steam * 0.0009 + (f.state === 'move' ? 0.16 : 0) + Math.abs(f.vx) * 0.02;
    this.flash = Math.max(0, this.flash - 1); this.glow = lerp(this.glow, f.steam >= 100 ? 1 : 0, 0.1);
    const mv = f.state === 'move' ? f.move! : null, cold = mv?.tier === 3;
    const live = (l: 'blade' | 'foot') => !!mv && mv.hits.some(h => (l === 'blade') === (h.limb === 'blade') && f.t >= h.from - 4 && f.t <= h.to + 3);
    const L = Math.hypot(b.wp.x - b.haR.x, b.wp.y - b.haR.y) || 1, e = vane ? 0 : 1.5, tip = { x: b.wp.x + (b.wp.x - b.haR.x) * e, y: b.wp.y + (b.wp.y - b.haR.y) * e };
    this.trail.push({ a: { x: lerp(b.haR.x, tip.x, vane ? 0.45 : 0.3), y: lerp(b.haR.y, tip.y, vane ? 0.45 : 0.3) }, b: tip, cold, on: L > 1 && f.armed && live('blade') }); if (this.trail.length > 11) this.trail.shift();
    const h = mv?.hits.find(q => q.limb === 'LF' || q.limb === 'RF' || q.limb === 'LH' || q.limb === 'RH'), [p, q] = h?.limb === 'LF' ? [b.anL, b.toL] : h?.limb === 'LH' ? [b.elL, b.haL] : h?.limb === 'RH' ? [b.elR, b.haR] : [b.anR, b.toR];
    this.foot.push({ a: p, b: q, cold, on: live('foot') && !!h }); if (this.foot.length > 9) this.foot.shift();
  }

  /** The bright ribbon a blade or a foot leaves in the air. */
  ribbons(x: C) {
    const draw = (t: typeof this.trail, max: number, w: number) => {
      const cr = (p: number, q: number, r: number, z: number, k: number) => 0.5 * (2 * q + (r - p) * k + (2 * p - 5 * q + 4 * r - z) * k * k + (3 * q - p - 3 * r + z) * k * k * k), n = t.length;
      for (let i = 1; i < n; i++) {
        const u = t[i - 1], v = t[i]; if (!u.on || !v.on) continue;
        const o = i > 1 && t[i - 2].on ? t[i - 2] : u, z = i < n - 1 && t[i + 1].on ? t[i + 1] : v, col = v.cold ? '130,215,255' : '255,206,128';
        const at = (k: number) => ({ a: { x: cr(o.a.x, u.a.x, v.a.x, z.a.x, k), y: cr(o.a.y, u.a.y, v.a.y, z.a.y, k) }, b: { x: cr(o.b.x, u.b.x, v.b.x, z.b.x, k), y: cr(o.b.y, u.b.y, v.b.y, z.b.y, k) } });
        let p = at(0); for (let j = 1; j <= 4; j++) {
          const q = at(j / 4), k = ((i - 1 + j / 4) / n) ** 2.2;
          for (const [s, al] of [[0, 0.4], [0.35, 0.4], [0.7, 0.8]] as const) { x.fillStyle = `rgba(${col},${k * max * al})`; x.beginPath(); x.moveTo(lerp(p.a.x, p.b.x, s), -lerp(p.a.y, p.b.y, s)); x.lineTo(p.b.x, -p.b.y); x.lineTo(q.b.x, -q.b.y); x.lineTo(lerp(q.a.x, q.b.x, s), -lerp(q.a.y, q.b.y, s)); x.fill(); }
          x.strokeStyle = `rgba(255,250,235,${k * max})`; x.lineWidth = w * k + 0.2; x.beginPath(); x.moveTo(p.b.x, -p.b.y); x.lineTo(q.b.x, -q.b.y); x.stroke(); p = q;
        }
      }
    };
    draw(this.trail, 0.75, 3); draw(this.foot, 0.45, 2);
  }

  draw(x: C, scale: number, lightX: number) {
    const f = this.f, B = f.body, cx = B.hip.x, cy = Math.max(B.hip.y, 60), k = Math.min(scale, 2.6), px = Math.ceil(BUF * k);
    if (this.k !== k) { this.k = k; this.c.width = this.c.height = this.m.width = this.m.height = px; }
    const g = this.c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, px, px);
    g.setTransform(k, 0, 0, k, (BUF / 2 - cx) * k, (BUF / 2 + cy) * k); g.lineCap = g.lineJoin = 'round';
    if (f.spec.id === 'vane') this.vane(g, B); else this.juno(g, B);
    // Light from the clock catches the edge that faces it.
    const h = this.m.getContext('2d')!; h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, px, px); h.drawImage(this.c, 0, 0);
    h.globalCompositeOperation = 'source-in'; h.fillStyle = this.flash ? '#fff4dc' : this.glow > 0.05 && Math.sin(this.t / 5) > 0 ? COLD : '#ffab52'; h.fillRect(0, 0, px, px);
    const X = cx - BUF / 2, Y = -cy - BUF / 2, side = clamp((lightX - cx) / 120, -1, 1);
    x.globalAlpha = 0.95; x.drawImage(this.m, X + side * 1.5, Y - 1.3, BUF, BUF); x.globalAlpha = 1; x.drawImage(this.c, X, Y, BUF, BUF);
    if (this.flash > 0) { x.globalAlpha = this.flash / 7; x.drawImage(this.m, X, Y, BUF, BUF); x.globalAlpha = 1; }
  }

  // ── shapes ──
  private limb(g: C, a: P2, b: P2, ra: number, rb: number, bulge: number, col: string, at = 0.35) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, nx = -dy / d, ny = dx / d, mx = lerp(a.x, b.x, at), my = lerp(a.y, b.y, at), w = lerp(ra, rb, at) + bulge;
    g.fillStyle = col; g.beginPath(); g.moveTo(a.x + nx * ra, -(a.y + ny * ra)); g.quadraticCurveTo(mx + nx * w * 1.08, -(my + ny * w * 1.08), b.x + nx * rb, -(b.y + ny * rb)); g.lineTo(b.x - nx * rb, -(b.y - ny * rb)); g.quadraticCurveTo(mx - nx * w, -(my - ny * w), a.x - nx * ra, -(a.y - ny * ra)); g.fill();
    g.beginPath(); g.arc(a.x, -a.y, ra, 0, 7); g.arc(b.x, -b.y, rb, 0, 7); g.fill();
  }
  private boot(g: C, kn: P2, an: P2, to: P2, col: string, heel: number) {
    const dx = to.x - an.x, dy = to.y - an.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, sx = kn.x - an.x, sy = kn.y - an.y; let nx = uy, ny = -ux; if (nx * sx + ny * sy > 0) { nx = -nx; ny = -ny; } // n points to the sole
    g.fillStyle = col; const P = (f: number, s: number) => [an.x + ux * f + nx * s, -(an.y + uy * f + ny * s)] as const;
    g.beginPath(); g.moveTo(...P(-6, -5)); g.lineTo(...P(-7.5, 7.5)); g.lineTo(...P(-1.5, 7.5)); g.lineTo(...P(1, 7.5 - heel)); g.lineTo(...P(10, 7)); g.lineTo(...P(20, 7)); g.quadraticCurveTo(...P(24.5, 5), ...P(20.5, 0.5)); g.quadraticCurveTo(...P(11, -2.5), ...P(5.5, -7)); g.closePath(); g.fill();
  }
  private torso(g: C, B: Body, top: number, waist: number, hip: number) {
    const a = B.neck, b = B.hip, m = { x: lerp(a.x, b.x, 0.68), y: lerp(a.y, b.y, 0.68) }; this.limb(g, a, m, top, waist, 1.5, INK, 0.3); this.limb(g, m, b, waist, hip, 0, INK);
    g.beginPath(); g.moveTo(B.shR.x, -B.shR.y); g.lineTo(B.shL.x, -B.shL.y); g.lineTo(m.x, -m.y); g.fill(); g.lineWidth = 17; g.strokeStyle = INK; g.beginPath(); g.moveTo(B.shR.x, -B.shR.y); g.lineTo(B.shL.x, -B.shL.y); g.stroke();
    this.limb(g, B.hpR, B.hpL, 11, 10, 0, INK);
  }
  /** Punch a hole right through the body and set a turning gear in it, lit from inside. */
  private works(g: C, x: number, y: number, r: number, teeth: number, dir: number, heat = 0.75) {
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, -y, r, 0, 7); g.fill(); g.restore();
    const cold = this.f.steam >= 100, q = g.createRadialGradient(x, -y, 0, x, -y, r); q.addColorStop(0, cold ? `rgba(190,240,255,${heat})` : `rgba(255,214,130,${heat})`); q.addColorStop(1, cold ? `rgba(60,160,220,${heat * 0.6})` : `rgba(255,120,30,${heat * 0.55})`); g.fillStyle = q; g.beginPath(); g.arc(x, -y, r, 0, 7); g.fill();
    g.fillStyle = INK; gearPath(g, x, -y, r * 0.93, teeth, this.spin * dir, 4); g.fill('evenodd');
  }
  private get way() { return this.f.face * clamp(Math.cos((this.f.state === 'down' ? 0 : this.f.pose.spin) * Math.PI / 180) * 1.6, -1, 1); }
  private frame(B: Body) { const w = this.way, ux = B.head.x - B.neck.x, uy = B.head.y - B.neck.y, d = Math.hypot(ux, uy) || 1, u = { x: ux / d, y: uy / d }; const fx = w * u.y, fy = -w * u.x; return (a: number, h: number) => [B.head.x + fx * a + u.x * h, -(B.head.y + fy * a + u.y * h)] as const; }
  private ribbon(g: C, c: { x: number; y: number }[], w0: number, w1: number, col: string, tip = true) {
    if (c.length < 2) return; const L: P2[] = [], R: P2[] = [];
    c.forEach((p, i) => { const q = c[Math.min(i + 1, c.length - 1)], o = c[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / (c.length - 1)); L.push({ x: p.x - (dy / d) * w, y: p.y + (dx / d) * w }); R.push({ x: p.x + (dy / d) * w, y: p.y - (dx / d) * w }); });
    g.fillStyle = col; g.beginPath(); g.moveTo(L[0].x, -L[0].y); for (const p of L.slice(1)) g.lineTo(p.x, -p.y); if (tip) { const z = c[c.length - 1], y = c[c.length - 2]; g.lineTo(z.x + (z.x - y.x) * 0.7, -(z.y + (z.y - y.y) * 0.7)); } for (const p of R.reverse()) g.lineTo(p.x, -p.y); g.closePath(); g.fill();
  }
  private lens(g: C, x: number, y: number, r: number) { const q = g.createRadialGradient(x, y, 0, x, y, r * 2.4); q.addColorStop(0, 'rgba(255,226,150,1)'); q.addColorStop(0.4, 'rgba(255,170,70,.75)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 2.4, 0, 7); g.fill(); g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.fill(); }

  private vane(g: C, B: Body) {
    const s = this.way, F = this.frame(B);
    // Far side
    this.limb(g, B.hpL, B.knL, 11.5, 8, 1.5, FAR); this.limb(g, B.knL, B.anL, 8, 5.5, 2, FAR, 0.3); this.boot(g, B.knL, B.anL, B.toL, FAR, 2.5);
    this.limb(g, B.shL, B.elL, 8.5, 6.5, 1.5, FAR); this.limb(g, B.elL, B.haL, 7.5, 6, 1, FAR); g.beginPath(); g.arc(B.haL.x, -B.haL.y, 6.2, 0, 7); g.fill();
    // Coat tails
    this.ribbon(g, this.b.p, 9, 13, FAR); this.ribbon(g, this.a.p, 10, 15, INK);
    // Boiler on the back, with two stacks
    const bx = lerp(B.neck.x, B.hip.x, 0.42), by = lerp(B.neck.y, B.hip.y, 0.42), ax = (B.neck.x - B.hip.x) / 50, ay = (B.neck.y - B.hip.y) / 50, ox = -s * ay * 17, oy = s * ax * 17, cx = bx + ox, cy = by + oy;
    g.strokeStyle = INK; g.lineCap = 'butt'; for (const [q, w, h] of [[-5, 4.5, 31], [4, 4.5, 25]] as const) { g.lineWidth = w; g.beginPath(); g.moveTo(cx - s * ay * q * -1, -(cy + s * ax * q * -1)); g.lineTo(cx + s * ay * q + ax * h, -(cy - s * ax * q + ay * h)); g.stroke(); g.lineWidth = w + 3; g.beginPath(); g.moveTo(cx + s * ay * q + ax * (h - 3), -(cy - s * ax * q + ay * (h - 3))); g.lineTo(cx + s * ay * q + ax * (h + 1), -(cy - s * ax * q + ay * (h + 1))); g.stroke(); } g.lineCap = 'round';
    this.limb(g, { x: cx + ax * 14, y: cy + ay * 14 }, { x: cx - ax * 14, y: cy - ay * 14 }, 11, 11, 0.5, INK);
    // Trunk, near leg
    this.torso(g, B, 16, 12.5, 13); this.limb(g, B.hpR, B.knR, 12.5, 8.8, 2, INK); this.limb(g, B.knR, B.anR, 8.8, 5.8, 2.4, INK, 0.3); this.boot(g, B.knR, B.anR, B.toR, INK, 2.5);
    this.limb(g, { x: B.knR.x, y: B.knR.y }, { x: lerp(B.knR.x, B.anR.x, 0.12), y: lerp(B.knR.y, B.anR.y, 0.12) }, 9.5, 9, 0, INK);
    // Head: high collar, short beard, flat-brimmed hat, one lit eyepiece
    this.limb(g, B.neck, B.head, 8.5, 7, 0, INK); g.fillStyle = INK; g.beginPath(); g.ellipse(B.head.x, -B.head.y, 10.4, 11.8, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(...F(-13, -26)); g.lineTo(...F(-15, -4)); g.lineTo(...F(-3, -11)); g.lineTo(...F(9, -9)); g.lineTo(...F(13, -24)); g.fill();
    g.beginPath(); g.moveTo(...F(8, 3)); g.lineTo(...F(13.2, -1.5)); g.lineTo(...F(10, -3)); g.lineTo(...F(12.5, -13)); g.lineTo(...F(3, -10)); g.fill();
    if (this.hat) { g.beginPath(); g.moveTo(...F(-21, 5)); g.quadraticCurveTo(...F(-6, 8.5), ...F(-10, 9)); g.lineTo(...F(-11.5, 27)); g.quadraticCurveTo(...F(0, 30), ...F(10.5, 25.5)); g.lineTo(...F(10.5, 8.5)); g.quadraticCurveTo(...F(16, 7), ...F(24, 3)); g.quadraticCurveTo(...F(4, 4), ...F(-21, 5)); g.fill(); g.strokeStyle = BRASS; g.lineWidth = 2.6; g.beginPath(); g.moveTo(...F(-10, 12)); g.lineTo(...F(10.2, 11)); g.stroke(); }
    else { g.beginPath(); g.moveTo(...F(9, 8)); g.quadraticCurveTo(...F(2, 17), ...F(-9, 11)); g.quadraticCurveTo(...F(-19, 9), ...F(-16, -4)); g.lineTo(...F(-6, 0)); g.fill(); }
    const e = F(8.2, 1.2); this.lens(g, e[0], e[1], 2.5);
    this.works(g, cx, cy, 8.4, 9, -1);
    // Near arm and saber
    const gx = B.shR.x, gy = B.shR.y; this.limb(g, B.shR, B.elR, 10, 7, 2, INK); g.beginPath(); g.arc(gx, -gy - 1, 11.5, 0, 7); g.fill();
    if (this.f.armed) this.saber(g, B);
    this.limb(g, B.elR, B.haR, 8.2, 6.2, 1.4, INK); g.beginPath(); g.arc(B.haR.x, -B.haR.y, 6.6, 0, 7); g.fill();
    this.works(g, gx, gy + 1, 7.2, 8, 1);
  }
  private saber(g: C, B: Body) {
    const h = B.haR, dx = B.wp.x - h.x, dy = B.wp.y - h.y, L = Math.hypot(dx, dy); if (L < 6) return; const full = this.f.spec.len, k = L / full, cold = this.f.steam >= 100 || this.f.move?.tier === 3, s = this.f.face;
    g.save(); g.translate(h.x, -h.y); g.rotate(-Math.atan2(dy, dx)); if (s < 0) g.scale(1, -1);
    // Blade: one long shallow curve with a cut-back tip
    const e = full * k; g.strokeStyle = INK; g.lineWidth = 3.4; g.fillStyle = '#2b1a14'; g.beginPath(); g.moveTo(6 * k, -4.4); g.quadraticCurveTo(e * 0.55, -8.5, e + 5 * k, -5); g.lineTo(e - 9 * k, 3.4); g.quadraticCurveTo(e * 0.5, 0.4, 6 * k, 4.4); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = cold ? '#d8f6ff' : '#f7dcae'; g.beginPath(); g.moveTo(6 * k, 1.6); g.quadraticCurveTo(e * 0.5, -2.2, e + 5 * k, -5); g.lineTo(e - 9 * k, 3.4); g.quadraticCurveTo(e * 0.5, 0.6, 6 * k, 4.4); g.fill();
    // Copper steam line up the back, gears in the guard
    const cogs = (pad: boolean) => { const p = (c: string) => { if (pad) { g.strokeStyle = INK; g.lineWidth = 3.2; g.stroke(); } else { g.fillStyle = c; g.fill('evenodd'); } }; gearPath(g, 13 * k, 9, 11.5, 11, this.spin * 1.3, 4, 0.2); p('#e09440'); gearPath(g, 1 * k, 17, 6.6, 8, -this.spin * 2.4, 3, 0.24); p(PALE); gearPath(g, -20 * k, 0, 6.6, 8, this.spin * 2, 3, 0.24); p('#e09440'); };
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(-2 * k, -9); g.lineTo(30 * k, -8.6); g.stroke(); g.beginPath(); g.ellipse(4 * k, 0, 15 * k, 15.5, 0, 0.35, 5.2); g.stroke(); cogs(true);
    g.strokeStyle = cold ? COLD : '#e08a3c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-2 * k, -9); g.lineTo(30 * k, -8.6); g.stroke(); g.fillStyle = '#e08a3c'; g.fillRect(28 * k, -11.5, 9 * k, 5.6);
    g.strokeStyle = BRASS; g.lineWidth = 2.4; g.beginPath(); g.ellipse(4 * k, 0, 15 * k, 15.5, 0, 0.35, 5.2); g.stroke();
    g.fillStyle = INK; g.fillRect(-19 * k, -3, 26 * k, 6); cogs(false); g.restore();
  }

  private juno(g: C, B: Body) {
    const F = this.frame(B);
    this.limb(g, B.hpL, B.knL, 10.5, 7.2, 1.6, FAR); this.limb(g, B.knL, B.anL, 7.2, 4.6, 2, FAR, 0.3); this.boot(g, B.knL, B.anL, B.toL, FAR, 3.5);
    this.limb(g, B.shL, B.elL, 6.8, 5, 1, FAR); this.limb(g, B.elL, B.haL, 6.2, 4.6, 0.8, FAR); g.beginPath(); g.arc(B.haL.x, -B.haL.y, 5.2, 0, 7); g.fill();
    this.ribbon(g, this.a.p, 4, 7, INK, false);
    this.torso(g, B, 12.5, 9, 11);
    // Short jacket with a flared hem, belt light
    const w = { x: lerp(B.neck.x, B.hip.x, 0.86), y: lerp(B.neck.y, B.hip.y, 0.86) }, ux = (B.neck.x - B.hip.x) / 50, uy = (B.neck.y - B.hip.y) / 50; g.fillStyle = INK; g.beginPath(); g.moveTo(w.x + uy * 9 + ux * 9, -(w.y - ux * 9 + uy * 9)); g.lineTo(w.x + uy * 17 - ux * 8, -(w.y - ux * 17 - uy * 8)); g.lineTo(w.x - uy * 18 - ux * 10, -(w.y + ux * 18 - uy * 10)); g.lineTo(w.x - uy * 9 + ux * 9, -(w.y + ux * 9 + uy * 9)); g.fill();
    // Near leg is brass and pistons from the knee down
    this.limb(g, B.hpR, B.knR, 11.2, 8, 1.8, INK);
    const kx = B.knR.x, ky = B.knR.y, ax = B.anR.x, ay = B.anR.y, d = Math.hypot(ax - kx, ay - ky) || 1, nx = -(ay - ky) / d, ny = (ax - kx) / d;
    for (const [q, lw] of [[-4.6, 4.4], [4.6, 3.4]] as const) { g.strokeStyle = INK; g.lineWidth = lw; g.beginPath(); g.moveTo(kx + nx * q, -(ky + ny * q)); g.lineTo(ax + nx * q * 0.8, -(ay + ny * q * 0.8)); g.stroke(); }
    g.strokeStyle = this.f.steam >= 100 ? COLD : BRASS; g.lineWidth = 1.7; g.beginPath(); g.moveTo(lerp(kx, ax, 0.2), -lerp(ky, ay, 0.2)); g.lineTo(lerp(kx, ax, 0.9), -lerp(ky, ay, 0.9)); g.stroke();
    this.limb(g, { x: lerp(kx, ax, 0.52), y: lerp(ky, ay, 0.52) }, { x: lerp(kx, ax, 0.62), y: lerp(ky, ay, 0.62) }, 6.6, 6.2, 0, INK); this.limb(g, { x: lerp(kx, ax, 0.88), y: lerp(ky, ay, 0.88) }, B.anR, 6, 5.4, 0, INK); this.boot(g, B.knR, B.anR, B.toR, INK, 3.5);
    g.fillStyle = INK; g.beginPath(); g.arc(kx, -ky, 10.4, 0, 7); g.fill(); this.works(g, kx, ky, 7.6, 9, 1.4);
    // Head: goggles pushed up, thick braid
    this.limb(g, B.neck, B.head, 6, 5.5, 0, INK); g.fillStyle = INK; g.beginPath(); g.ellipse(B.head.x, -B.head.y, 9.6, 11, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(...F(8, 2)); g.lineTo(...F(12, -2)); g.lineTo(...F(9.2, -3.6)); g.lineTo(...F(9.4, -9.5)); g.lineTo(...F(1, -10)); g.fill();
    g.beginPath(); g.moveTo(...F(12.5, 3)); g.quadraticCurveTo(...F(15, 11), ...F(9, 15)); g.quadraticCurveTo(...F(1, 20), ...F(-8, 16)); g.quadraticCurveTo(...F(-18, 10), ...F(-15, -3)); g.lineTo(...F(-18, -9)); g.quadraticCurveTo(...F(-10, -8), ...F(-5, -7)); g.fill(); g.beginPath(); g.moveTo(...F(-4, 17)); g.quadraticCurveTo(...F(-15, 21), ...F(-20, 11)); g.lineTo(...F(-13, 5)); g.fill();
    const br = this.d.p; br.forEach((p, i) => { if (!i) return; const r = 7.6 - i * 0.62; g.beginPath(); g.ellipse(p.x, -p.y, r, r * 0.86, 0, 0, 7); g.fill(); }); this.ribbon(g, br, 5, 2.5, INK); if (br.length > 6) { g.fillStyle = BRASS; g.beginPath(); g.arc(br[6].x, -br[6].y, 2.6, 0, 7); g.fill(); g.fillStyle = INK; }
    g.beginPath(); g.moveTo(...F(-9, -20)); g.lineTo(...F(-10, -9)); g.lineTo(...F(7, -12)); g.lineTo(...F(9, -21)); g.fill();
    g.strokeStyle = BRASS; g.lineWidth = 2; g.beginPath(); g.moveTo(...F(-14, 7)); g.lineTo(...F(12, 9.4)); g.stroke(); const e = F(11, 9.2); this.lens(g, e[0], e[1], 3.1);
    // Near arm and wheel
    if (this.f.armed) this.wheel(g, B.wp.x, B.wp.y, Math.atan2(B.wp.y - B.haR.y, B.wp.x - B.haR.x));
    this.limb(g, B.shR, B.elR, 7.4, 5.2, 1.2, INK); g.fillStyle = INK; g.beginPath(); g.arc(B.shR.x, -B.shR.y, 9, 0, 7); g.fill(); this.limb(g, B.elR, B.haR, 6.4, 4.8, 1, INK); g.beginPath(); g.arc(B.haR.x, -B.haR.y, 5.6, 0, 7); g.fill();
  }
  /** A clock you can hit someone with: toothed rim, twelve marks, two hands that stick out past the edge as blades. */
  wheel(g: C, x: number, y: number, a: number, spin = this.spin) {
    const R = 23, cold = this.f.steam >= 100 || this.f.move?.tier === 3; g.save(); g.translate(x, -y); g.rotate(-a);
    g.fillStyle = cold ? 'rgba(143,224,255,.3)' : 'rgba(255,206,120,.28)'; g.beginPath(); g.arc(0, 0, R - 3, 0, 7); g.fill();
    g.fillStyle = '#1d0c06'; g.save(); g.rotate(spin * 0.8); g.beginPath(); for (let i = 0; i < 72; i++) { const t = (i / 72) * Math.PI * 2, q = i % 4; g.lineTo(Math.cos(t) * (q === 1 || q === 2 ? R + 4 : R), Math.sin(t) * (q === 1 || q === 2 ? R + 4 : R)); } g.closePath(); g.moveTo(R - 5.5, 0); g.arc(0, 0, R - 5.5, 0, Math.PI * 2, true); g.fill('evenodd'); g.restore();
    g.strokeStyle = BRASS; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, R - 5, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R - 0.4, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 1.1 : 2.2; g.beginPath(); g.moveTo(Math.cos(t) * (R - 6), Math.sin(t) * (R - 6)); g.lineTo(Math.cos(t) * (R - 10), Math.sin(t) * (R - 10)); g.stroke(); }
    const hand = (len: number, w: number, r: number) => { g.save(); g.rotate(r); g.fillStyle = cold ? '#d8f6ff' : '#ffe2ae'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(3, -w * 0.5); g.lineTo(len * 0.55, -w); g.lineTo(len, 0); g.lineTo(len * 0.55, w); g.lineTo(3, w * 0.5); g.closePath(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); g.fill(); g.restore(); };
    hand(R + 17, 4, 0); hand(R + 10, 3.4, Math.PI * 0.72); g.fillStyle = BRASS; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 1.7, 0, 7); g.fill(); g.restore();
  }
}
