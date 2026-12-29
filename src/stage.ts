import { ROUND } from './sim';
type C = CanvasRenderingContext2D;
const load = (n: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `./art/${n}.webp`; });
export const CLOCK = { x: 0, y: 168, r: 142 };
export class Stage {
  private im: Record<string, HTMLImageElement> = {};
  async load() { const n = ['city', 'wall', 'floor', 'cog1', 'cog2', 'cog3'], r = await Promise.all(n.map(load)); n.forEach((k, i) => (this.im[k] = r[i])); }
  /** Everything behind the fighters. The origin is the floor under the middle of the room. */
  back(x: C, cam: number, w: number, top: number, t: number, left: number, final: number) {
    const at = (p: number) => cam * (1 - p);
    x.drawImage(this.im.city, at(0.1) - 560, -340, 1120, 430);
    // The clock is the timer. One trip around the face is the whole round.
    const cx = at(0.32), k = 1 - left / ROUND, a = k * Math.PI * 2 - Math.PI / 2; x.save(); x.translate(cx, -CLOCK.y);
    if (k > 0.001) { x.fillStyle = 'rgba(48,14,6,.5)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, CLOCK.r, -Math.PI / 2, a); x.fill(); }
    if (left < 600 && left > 0) { x.fillStyle = `rgba(255,70,20,${0.16 + 0.22 * (0.5 + 0.5 * Math.cos((left % 60) / 60 * Math.PI * 2))})`; x.beginPath(); x.arc(0, 0, CLOCK.r, 0, 7); x.fill(); }
    x.restore();
    const cog = (n: string, gx: number, gy: number, r: number, sp: number, p: number) => { x.save(); x.translate(at(p) + gx, -gy); x.rotate(t * sp); x.drawImage(this.im[n], -r, -r, r * 2, r * 2); x.restore(); };
    x.drawImage(this.im.wall, cx - 560, -340, 1120, 430);
    x.save(); x.translate(cx, -CLOCK.y);
    const hand = (ang: number, len: number, wd: number) => { x.save(); x.rotate(ang); x.fillStyle = '#1d0b06'; x.beginPath(); x.moveTo(-22, -wd * 0.6); x.lineTo(len * 0.62, -wd * 0.7); x.lineTo(len * 0.7, -wd * 2); x.lineTo(len, 0); x.lineTo(len * 0.7, wd * 2); x.lineTo(len * 0.62, wd * 0.7); x.lineTo(-22, wd * 0.6); x.fill(); x.restore(); };
    hand(a, CLOCK.r - 9, 4.4); const s = Math.floor(left / 60), f = 1 - Math.min(1, (60 - (left % 60)) / 5); hand((-(s + f) / 60) * Math.PI * 2 * 5 - Math.PI / 2, 74, 2.2);
    x.fillStyle = '#1d0b06'; x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill(); x.fillStyle = '#e0913f'; x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill();
    if (final > 0 && left > 0) { const q = (left % 60) / 60; x.globalAlpha = q; x.font = '800 150px "Grenze Gotisch"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff3d6'; x.fillText(String(final), 0, -6); x.globalAlpha = 1; }
    x.restore();
    cog('cog2', -238, 262, 52, 0.0072, 0.36); cog('cog3', -309, 214, 33, -0.0118, 0.36); cog('cog2', 246, 250, 56, -0.0066, 0.36); cog('cog3', 322, 300, 33, 0.0112, 0.36);
    // Furnaces breathe
    x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) { const fx = cx + s * 298, k = 0.34 + 0.1 * Math.sin(t / 11 + s) + 0.06 * Math.sin(t / 4.3 + s * 2), q = x.createRadialGradient(fx, -30, 3, fx, -30, 78); q.addColorStop(0, `rgba(255,140,40,${k})`); q.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = q; x.fillRect(fx - 80, -110, 160, 112); }
    // Light pouring out of the glass
    x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(cx, -CLOCK.y, 30, cx, -CLOCK.y, 400); g.addColorStop(0, 'rgba(255,196,110,.3)'); g.addColorStop(0.4, 'rgba(255,140,60,.13)'); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.fillRect(cam - w / 2, -top, w, top); x.globalCompositeOperation = 'source-over';
    x.drawImage(this.im.floor, -780, -1, 1560, 110);
    x.globalCompositeOperation = 'lighter'; const h = x.createLinearGradient(0, -86, 0, 0); h.addColorStop(0, 'rgba(255,150,70,0)'); h.addColorStop(1, 'rgba(255,150,70,.17)'); x.fillStyle = h; x.fillRect(cam - w / 2, -86, w, 86); x.globalCompositeOperation = 'source-over';
  }
  /** Big dark machinery close to the glass of the screen, only at the edges. */
  front(x: C, cam: number, t: number) {
    const at = -cam * 0.35, cog = (gx: number, gy: number, r: number, sp: number) => { x.save(); x.translate(at + gx, -gy); x.rotate(t * sp); x.filter = 'none'; x.drawImage(this.im.cog1, -r, -r, r * 2, r * 2); x.restore(); };
    cog(-640, 60, 120, 0.004); cog(640, 80, 130, -0.0037);
  }
}
