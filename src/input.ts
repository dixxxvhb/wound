import type { Input } from './sim';
export type Btn = 'w' | 'k' | 's' | 'q';
const K1: Record<string, string> = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyF: 'w', KeyG: 'k', KeyH: 's', KeyT: 'q' };
const K2: Record<string, string> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Comma: 'w', Period: 'k', Slash: 's', KeyM: 'q' };
const SOLO: Record<string, string> = { ...K1, ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyJ: 'w', KeyK: 'k', KeyL: 's', KeyZ: 'w', KeyX: 'k', KeyC: 's', Space: 'q', KeyV: 'q' };

/** Thumb stick and four buttons on glass, or a keyboard. Positions are in the game's own layout, already turned if the phone is upright. */
export class Controls {
  held = [new Set<string>(), new Set<string>()]; hit = [new Set<Btn>(), new Set<Btn>()]; two = false; touch = matchMedia('(pointer: coarse)').matches;
  stick = { id: -1, bx: 0, by: 0, x: 0, y: 0, on: false }; down = new Map<number, Btn>(); buttons: { b: Btn; x: number; y: number; r: number }[] = []; home = { x: 0, y: 0, r: 50 }; width = 1; onPause = () => {}; pauseAt = { x: 0, y: 0, r: 26 }; live = false;
  constructor(el: HTMLElement, private map: (e: PointerEvent) => { x: number; y: number }) {
    const key = (e: KeyboardEvent, d: boolean) => {
      if (!this.live) return; if (e.code === 'Escape' && d && !e.repeat) { this.onPause(); return; }
      const who = this.two && K2[e.code] ? 1 : 0, a = this.two ? (who ? K2 : K1)[e.code] : SOLO[e.code]; if (!a) return; e.preventDefault();
      if (d && !e.repeat && (a === 'w' || a === 'k' || a === 's' || a === 'q')) this.hit[who].add(a); if (d) this.held[who].add(a); else this.held[who].delete(a);
    };
    addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false)); addEventListener('blur', () => this.clear());
    el.addEventListener('pointerdown', e => {
      if (!this.live) return; const p = this.map(e); if (e.pointerType === 'touch') this.touch = true;
      if (Math.hypot(p.x - this.pauseAt.x, p.y - this.pauseAt.y) < this.pauseAt.r) { this.onPause(); return; }
      if (!this.touch) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* a made-up test pointer */ }
      if (p.x < this.width * 0.45) { if (this.stick.id < 0) { const r = this.home.r, near = Math.hypot(p.x - this.home.x, p.y - this.home.y) < r * 1.5; this.stick = { id: e.pointerId, bx: near ? this.home.x : p.x, by: near ? this.home.y : p.y, x: 0, y: 0, on: true }; this.drag(p); } return; }
      let best: Btn | null = null, bd = 1e9; for (const b of this.buttons) { const d = Math.hypot(p.x - b.x, p.y - b.y) - b.r; if (d < bd) { bd = d; best = b.b; } }
      if (best && bd < 26) { this.down.set(e.pointerId, best); this.hit[0].add(best); }
    });
    el.addEventListener('pointermove', e => { if (e.pointerId === this.stick.id) this.drag(this.map(e)); });
    const up = (e: PointerEvent) => { if (e.pointerId === this.stick.id) this.stick = { ...this.stick, id: -1, x: 0, y: 0, on: false }; this.down.delete(e.pointerId); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  private drag(p: { x: number; y: number }) { const s = this.stick, r = this.home.r; let dx = (p.x - s.bx) / r, dy = (p.y - s.by) / r; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } s.x = dx; s.y = -dy; }
  clear() { this.held.forEach(h => h.clear()); this.hit.forEach(h => h.clear()); this.stick = { ...this.stick, id: -1, x: 0, y: 0, on: false }; this.down.clear(); }
  read(i: 0 | 1): Input {
    const h = this.held[i], q = this.hit[i], x = (h.has('r') ? 1 : 0) - (h.has('l') ? 1 : 0), y = (h.has('u') ? 1 : 0) - (h.has('d') ? 1 : 0);
    const o = { x: x || (i ? 0 : this.stick.x), y: y || (i ? 0 : this.stick.y), w: q.has('w'), k: q.has('k'), s: q.has('s'), q: q.has('q') }; q.clear(); return o;
  }
}
