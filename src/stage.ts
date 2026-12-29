import { ROUND } from './sim';
type C = CanvasRenderingContext2D;
export type RoomId = 'tower' | 'works' | 'roofs' | 'rain' | 'heart';
/** Every room keeps the round's time on its own clock. `p` is how much the clock slides when the camera moves. */
export const ROOMS: Record<RoomId, { name: string; art: string[]; clock: { y: number; r: number; p: number } }> = {
  works: { name: 'The works', art: ['works-far', 'works-wall', 'works-floor', 'cog1', 'cog2'], clock: { y: 178, r: 104, p: 0.36 } },
  roofs: { name: 'The rooftops', art: ['roofs-far', 'roofs-wall', 'roofs-near', 'roofs-floor', 'cog1'], clock: { y: 186, r: 74, p: 0.2 } },
  rain: { name: 'The rain', art: ['roofs-far', 'roofs-wall', 'roofs-near', 'roofs-floor', 'cog1'], clock: { y: 186, r: 74, p: 0.2 } },
  tower: { name: 'The clock room', art: ['city', 'wall', 'floor', 'cog1', 'cog2', 'cog3'], clock: { y: 168, r: 142, p: 0.32 } },
  heart: { name: 'The heart', art: ['heart-far', 'heart-wall', 'heart-floor', 'ring', 'cog1', 'cog2', 'cog3'], clock: { y: 176, r: 118, p: 0.3 } },
};
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];
const DARK = '#1d0b06';

export class Stage {
  private im: Record<string, HTMLImageElement> = {}; private wait: Record<string, Promise<void>> = {}; room: RoomId = 'tower';
  private one(n: string) { return (this.wait[n] ??= new Promise<void>((ok, no) => { const i = new Image(); i.onload = () => { this.im[n] = i; ok(); }; i.onerror = () => { delete this.wait[n]; no(new Error('no picture ' + n)); }; i.src = `./art/${n}.webp`; })); }
  async load(r: RoomId) { await Promise.all(ROOMS[r].art.map(n => this.one(n))); }
  has(r: RoomId) { return ROOMS[r].art.every(n => this.im[n]); }

  /** Everything behind the fighters. The origin is the floor under the middle of the room. */
  back(x: C, cam: number, w: number, top: number, t: number, left: number, final: number) {
    const at = (p: number) => cam * (1 - p), layer = (n: string, p: number) => x.drawImage(this.im[n], at(p) - 560, -340, 1120, 430);
    const cog = (n: string, gx: number, gy: number, r: number, sp: number, p: number) => { x.save(); x.translate(at(p) + gx, -gy); x.rotate(t * sp); x.drawImage(this.im[n], -r, -r, r * 2, r * 2); x.restore(); };
    const glow = (gx: number, gy: number, r: number, c: string, a: number) => { const g = x.createRadialGradient(gx, -gy, 2, gx, -gy, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(gx - r, -gy - r, r * 2, r * 2); };
    const { clock: k } = ROOMS[this.room], cx = at(k.p), flick = (n: number) => 0.1 * Math.sin(t / 11 + n) + 0.06 * Math.sin(t / 4.3 + n * 2);
    switch (this.room) {
      case 'tower':
        layer('city', 0.1); this.spent(x, cx, k.y, k.r, left); layer('wall', k.p); this.hands(x, cx, k.y, k.r, left, final);
        cog('cog2', -238, 262, 52, 0.0072, 0.36); cog('cog3', -309, 214, 33, -0.0118, 0.36); cog('cog2', 246, 250, 56, -0.0066, 0.36); cog('cog3', 322, 300, 33, 0.0112, 0.36);
        x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) glow(cx + s * 298, 30, 78, '255,130,40', 0.34 + flick(s)); break;
      case 'works': {
        layer('works-far', 0.14); layer('works-wall', k.p); this.spent(x, cx, k.y, k.r, left); this.hands(x, cx, k.y, k.r, left, final, true);
        // Two flywheels under the gauge, joined by a rod, always turning
        const a = t * 0.045, wx = at(0.42), rod = (s: number) => [wx + s * 60 + Math.cos(a) * 22, -(26 + Math.sin(a) * -22)] as const; for (const s of [-1, 1]) { x.save(); x.translate(wx + s * 60, -26); x.rotate(a); x.drawImage(this.im.cog1, -44, -44, 88, 88); x.restore(); }
        x.lineCap = 'round'; for (const [c, lw] of [[DARK, 11], ['#c8783a', 5]] as const) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.moveTo(...rod(-1)); x.lineTo(...rod(1)); x.stroke(); }
        x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) glow(cx + s * 330, 70, 210, '255,140,50', 0.3 + flick(s)); glow(cx, 10, 240, '255,120,40', 0.2 + flick(3) * 0.5); break;
      }
      case 'roofs': case 'rain': { const wet = this.room === 'rain';
        layer('roofs-far', 0.06); // Airships cross behind the tower
        if (!wet) for (const [y, s, sp, o] of [[268, 0.85, 0.16, 0], [214, 0.5, -0.09, 500]] as const) { const q = ((t * sp + o) % 1300 + 1300) % 1300 - 650; this.ship(x, at(0.1) + q, y + Math.sin(t / 90 + o) * 4, s, Math.sign(sp)); }
        layer('roofs-wall', k.p); this.spent(x, cx, k.y, k.r, left); this.hands(x, cx, k.y, k.r, left, final);
        for (const [gx, gy, o] of [[-481, 217, 0], [-283, 139, 40], [505, 241, 20], [285, 155, 70]] as const) for (let i = 0; i < 6; i++) { const q = ((t * 0.5 + o + i * 25) % 150) / 150, r = 7 + q * 26; x.globalAlpha = 0.26 * (1 - q) * Math.min(1, q * 8); x.fillStyle = '#7a3a20'; x.beginPath(); x.arc(at(0.5) + gx + q * q * 60, -(gy + q * 90), r, 0, 7); x.fill(); } x.globalAlpha = 1;
        layer('roofs-near', 0.5);
        if (wet) { // the same roofs after dark, in the wet: everything sinks but the clock and the windows
          x.globalCompositeOperation = 'multiply'; x.fillStyle = '#7d4a44'; x.fillRect(cam - w / 2, -top, w, top + 10); x.globalCompositeOperation = 'lighter'; glow(cx, k.y, 190, '255,190,110', 0.62); glow(cx, 40, 170, '255,150,60', 0.3 + flick(1)); x.globalCompositeOperation = 'source-over'; this.drops(x, cam, w, top, t, 60, 0.6, 0.3); }
        x.globalCompositeOperation = 'lighter'; glow(at(0.06) - 250, 82, 300, '255,150,70', 0.12); break;
      }
      case 'heart': {
        layer('heart-far', 0.12); cog('cog1', -300, 70, 118, 0.0032, 0.22); cog('cog1', 318, 96, 128, -0.0029, 0.22); cog('cog2', -196, 268, 58, -0.007, 0.26); cog('cog2', 214, 286, 62, 0.0062, 0.26); cog('cog3', -118, 316, 34, 0.0118, 0.26);
        this.spent(x, cx, k.y, k.r, left); x.save(); x.translate(cx, -k.y); x.rotate(t * 0.0035); x.drawImage(this.im.ring, -154, -154, 308, 308); x.restore(); this.hands(x, cx, k.y, k.r, left, final);
        // An empty socket where the heart goes
        if (!final) { x.fillStyle = DARK; x.beginPath(); x.arc(cx, -k.y, 24, 0, 7); x.fill(); x.strokeStyle = '#e0913f'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#3c140a'; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(cx + Math.cos(i * Math.PI / 3) * 14, -k.y + Math.sin(i * Math.PI / 3) * 14); x.fill(); }
        layer('heart-wall', 0.4);
        const sw = Math.sin(t / 60 * Math.PI) * 0.62; x.save(); x.translate(at(0.45), -352); x.rotate(sw); x.fillStyle = 'rgba(40,16,8,.92)'; x.fillRect(-4, 0, 8, 262); x.fillStyle = '#c8783a'; x.fillRect(-1, 0, 2.4, 262); x.fillStyle = '#2a1008'; x.beginPath(); x.arc(0, 274, 34, 0, 7); x.fill(); x.fillStyle = '#d8883c'; x.beginPath(); x.arc(0, 274, 28, 0, 7); x.fill(); x.fillStyle = '#f6bd6c'; x.beginPath(); x.arc(-5, 268, 17, 0, 7); x.fill(); x.fillStyle = '#d8883c'; x.beginPath(); x.arc(-1, 272, 16, 0, 7); x.fill(); x.restore();
        x.globalCompositeOperation = 'lighter'; glow(cx, k.y, 250, '255,150,80', 0.08 + 0.1 * Math.abs(Math.cos(t / 60 * Math.PI))); break;
      }
    }
    // Light pouring out of the clock, and off the floor
    x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(cx, -k.y, 30, cx, -k.y, 400); const lit = this.room === 'tower' ? 1 : 0.4; g.addColorStop(0, `rgba(255,176,100,${0.3 * lit})`); g.addColorStop(0.4, `rgba(255,130,60,${0.13 * lit})`); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.fillRect(cam - w / 2, -top, w, top); x.globalCompositeOperation = 'source-over';
    x.drawImage(this.im[this.room === 'tower' ? 'floor' : this.room === 'rain' ? 'roofs-floor' : this.room + '-floor'], -780, -1, 1560, 110);
    x.globalCompositeOperation = 'lighter'; const h = x.createLinearGradient(0, -86, 0, 0); h.addColorStop(0, 'rgba(255,150,70,0)'); h.addColorStop(1, 'rgba(255,150,70,.17)'); x.fillStyle = h; x.fillRect(cam - w / 2, -86, w, 86); x.globalCompositeOperation = 'source-over';
  }
  /** One trip around the face is the whole round: the shaded part is time already gone. */
  private spent(x: C, cx: number, cy: number, r: number, left: number) {
    const k = 1 - left / ROUND; x.save(); x.translate(cx, -cy);
    if (k > 0.001) { x.fillStyle = 'rgba(48,14,6,.5)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, -Math.PI / 2, k * Math.PI * 2 - Math.PI / 2); x.fill(); }
    if (left < 600 && left > 0) { x.fillStyle = `rgba(255,70,20,${0.16 + 0.22 * (0.5 + 0.5 * Math.cos((left % 60) / 60 * Math.PI * 2))})`; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }
    x.restore();
  }
  private hands(x: C, cx: number, cy: number, r: number, left: number, final: number, needle = false) {
    const z = r / 142, a = (1 - left / ROUND) * Math.PI * 2 - Math.PI / 2; x.save(); x.translate(cx, -cy);
    const hand = (ang: number, len: number, wd: number) => { x.save(); x.rotate(ang); x.fillStyle = DARK; x.beginPath(); if (needle) { x.moveTo(-26 * z, -wd * 1.5); x.lineTo(len, 0); x.lineTo(-26 * z, wd * 1.5); } else { x.moveTo(-22 * z, -wd * 0.6); x.lineTo(len * 0.62, -wd * 0.7); x.lineTo(len * 0.7, -wd * 2); x.lineTo(len, 0); x.lineTo(len * 0.7, wd * 2); x.lineTo(len * 0.62, wd * 0.7); x.lineTo(-22 * z, wd * 0.6); } x.fill(); x.restore(); };
    hand(a, r - 9 * z, Math.max(3, 4.4 * z)); if (!needle) { const s = Math.floor(left / 60), f = 1 - Math.min(1, (60 - (left % 60)) / 5); hand((-(s + f) / 60) * Math.PI * 2 * 5 - Math.PI / 2, 74 * z, Math.max(1.6, 2.2 * z)); }
    x.fillStyle = DARK; x.beginPath(); x.arc(0, 0, 13 * z, 0, 7); x.fill(); x.fillStyle = '#e0913f'; x.beginPath(); x.arc(0, 0, 6 * z, 0, 7); x.fill();
    if (final > 0 && left > 0) { x.globalAlpha = (left % 60) / 60; x.font = `800 ${Math.max(120, 150 * z)}px "Grenze Gotisch"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = 'rgba(40,12,6,.7)'; x.strokeText(String(final), 0, -6); x.fillStyle = '#fff3d6'; x.fillText(String(final), 0, -6); x.globalAlpha = 1; }
    x.restore();
  }
  private ship(x: C, sx: number, y: number, k: number, d: number) {
    x.save(); x.translate(sx, -y); x.scale(k * d, k); x.fillStyle = '#7a3219'; x.beginPath(); x.ellipse(0, 0, 44, 13, 0, 0, 7); x.fill(); x.fillRect(-13, 14, 27, 6.5); x.beginPath(); x.moveTo(-34, 0); x.lineTo(-54, -14); x.lineTo(-51, 13); x.fill(); x.strokeStyle = '#7a3219'; x.lineWidth = 1; for (const q of [-12, 0, 12]) { x.beginPath(); x.moveTo(q * 1.6, 9); x.lineTo(q, 15); x.stroke(); }
    x.fillStyle = 'rgba(255,206,128,.55)'; x.beginPath(); x.ellipse(4, 7, 33, 3.2, 0, 0, 7); x.fill(); x.fillStyle = '#ffe2a0'; for (const q of [-8, 0, 8]) x.fillRect(q - 1.4, 16, 2.8, 2.6); x.restore();
  }
  /** Rain, lit by the clock. Every drop is worked out from the time, so nothing has to be remembered. */
  private drops(x: C, cam: number, w: number, top: number, t: number, n: number, k: number, a: number) {
    x.strokeStyle = `rgba(255,214,160,${a})`; x.lineWidth = 1.5 * k; x.lineCap = 'round'; x.beginPath(); const H = top + 40;
    for (let i = 0; i < n; i++) { const s = (i * 0.618034) % 1, v = (13 + (i % 5) * 2.2) * k, y = (t * v + s * 977) % H, gx = cam - w / 2 + (((i * 0.754877) % 1) * (w + 120) - y * 0.16 + 80); x.moveTo(gx, -top + y); x.lineTo(gx - 4.5 * k, -top + y + 28 * k); } x.stroke();
  }
  /** Big dark machinery close to the glass of the screen, only at the edges. */
  front(x: C, cam: number, t: number, w = 900, top = 420) {
    if (this.room === 'rain') { this.drops(x, cam, w, top, t, 70, 1.15, 0.34); x.strokeStyle = 'rgba(255,220,170,.5)'; x.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const c = t / 16 + i * 0.37, q = c % 1, gx = cam - w / 2 + ((i * 0.618 + Math.floor(c) * 0.377) % 1) * w; x.globalAlpha = 1 - q; x.beginPath(); x.ellipse(gx, 4 + (i % 5) * 6, 2 + q * 9, 0.6 + q * 2.2, 0, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    const at = -cam * 0.35, cog = (gx: number, gy: number, r: number, sp: number) => { x.save(); x.translate(at + gx, -gy); x.rotate(t * sp); x.drawImage(this.im.cog1, -r, -r, r * 2, r * 2); x.restore(); };
    if (this.room !== 'roofs' && this.room !== 'rain') { cog(-640, 60, 120, 0.004); cog(640, 80, 130, -0.0037); }
  }
}
