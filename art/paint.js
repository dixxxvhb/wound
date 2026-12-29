// Paints the clock tower. Runs in a browser page (scripts/bake.mjs) and hands back finished layers.
const S = 2.4, W = 1120, H = 430, G = 340; // units; G is the floor line
let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + (b - a) * R();
function cv(w = W, h = H) { const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(S, S); return [c, x]; }
const hex = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
export const CX = W / 2, CY = G - 168, CR = 142;

/** Repaint a finished drawing in brush strokes, big first, then small ones only where there is detail. */
function brush(src, { passes = [[24, 1], [11, 1.1], [5, 1.4], [2.6, 1.2]], flow, keepAlpha = false, jit = 16 }) {
  const w = src.width, h = src.height, sx = src.getContext('2d'), im = sx.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d'); if (!keepAlpha) o.drawImage(src, 0, 0);
  else { o.drawImage(src, 0, 0); }
  const at = (x, y) => { x = Math.max(0, Math.min(w - 1, x | 0)); y = Math.max(0, Math.min(h - 1, y | 0)); const i = (y * w + x) * 4; return [im[i], im[i + 1], im[i + 2], im[i + 3]]; };
  const lum = c => c[0] * 0.4 + c[1] * 0.45 + c[2] * 0.15;
  passes.forEach(([size, density], p) => {
    const s = size * S, step = s / density;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const px = x + rr(-step, step), py = y + rr(-step, step), c = at(px, py); if (c[3] < 200) continue;
      const d = Math.abs(lum(at(px - s * 0.6, py)) - lum(at(px + s * 0.6, py))) + Math.abs(lum(at(px, py - s * 0.6)) - lum(at(px, py + s * 0.6)));
      if (p === 0 && d > 26) continue; if (p >= 2 && d < 9 && R() > 0.12) continue; if (p === 1 && d > 60) continue;
      const g = flow ? flow(px / S, py / S) : 0, gx = lum(at(px + 4, py)) - lum(at(px - 4, py)), gy = lum(at(px, py + 4)) - lum(at(px, py - 4));
      const a = p >= 1 && Math.hypot(gx, gy) > 6 ? Math.atan2(gy, gx) + Math.PI / 2 : g + rr(-0.35, 0.35), L = s * rr(1.4, 3.2);
      const k = rr(-jit, jit) * (0.35 + lum(c) / 190), warm = rr(-7, 7);
      o.globalAlpha = p === 0 ? 0.55 : p === 1 ? 0.5 : 0.62; o.strokeStyle = hex(c[0] + k + warm, c[1] + k, c[2] + k - warm); o.lineWidth = s * rr(0.35, 0.8); o.lineCap = 'round';
      const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, bend = rr(-0.25, 0.25) * L;
      o.beginPath(); o.moveTo(px - dx, py - dy); o.quadraticCurveTo(px + dy * 0.2 + bend * 0.3, py - dx * 0.2 + bend * 0.3, px + dx, py + dy); o.stroke();
    }
  });
  o.globalAlpha = 1;
  if (keepAlpha) { o.globalCompositeOperation = 'destination-in'; o.drawImage(src, 0, 0); o.globalCompositeOperation = 'source-over'; }
  return out;
}

function gear(x, cx, cy, r, teeth, depth, { hole = 0.3, spokes = 5, rim = 0.2, rot = 0 } = {}) {
  x.beginPath(); const n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = rot + (i / n) * Math.PI * 2, q = i % 4, rad = q === 1 || q === 2 ? r : r - depth; x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } x.closePath();
  const ri = (r - depth) * (1 - rim), rh = r * hole;
  if (spokes) for (let i = 0; i < spokes; i++) { const a0 = rot + (i / spokes) * Math.PI * 2 + 0.16, a1 = rot + ((i + 1) / spokes) * Math.PI * 2 - 0.16; x.moveTo(cx + Math.cos(a1) * ri, cy + Math.sin(a1) * ri); x.arc(cx, cy, ri, a1, a0, true); x.lineTo(cx + Math.cos(a0 + 0.12) * rh, cy + Math.sin(a0 + 0.12) * rh); x.arc(cx, cy, rh, a0 + 0.12, a1 - 0.12); x.closePath(); }
  x.moveTo(cx + r * 0.1, cy); x.arc(cx, cy, r * 0.1, 0, Math.PI * 2, true);
}

export function city() {
  const [c, x] = cv(); let g = x.createLinearGradient(0, 0, 0, G);
  [[0, '#4a2016'], [0.25, '#8f3a1b'], [0.5, '#d8692a'], [0.72, '#f6a548'], [0.9, '#ffdc94'], [1, '#ffe9b8']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Sun, low and swollen by smoke
  g = x.createRadialGradient(CX + 34, G - 96, 8, CX + 34, G - 96, 260); g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.13, 'rgba(255,240,190,.95)'); g.addColorStop(0.3, 'rgba(255,206,120,.55)'); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Smoke banks
  for (let i = 0; i < 46; i++) { const y = rr(20, G - 70), px = rr(0, W), w = rr(60, 200), up = y / G; x.fillStyle = `rgba(${up > 0.5 ? '255,196,120' : '92,38,24'},${rr(0.05, 0.16)})`; for (let k = 0; k < 7; k++) { x.beginPath(); x.ellipse(px + rr(-w, w) * 0.6, y + rr(-9, 9), rr(20, w * 0.5), rr(5, 15), 0, 0, 7); x.fill(); } }
  g = x.createRadialGradient(CX + 30, G - 118, 10, CX + 30, G - 118, 210); g.addColorStop(0, 'rgba(255,252,232,1)'); g.addColorStop(0.17, 'rgba(255,244,200,.92)'); g.addColorStop(0.45, 'rgba(255,205,112,.5)'); g.addColorStop(1, 'rgba(255,160,70,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const bands = [[G - 74, [236, 150, 78], 0.7], [G - 58, [205, 112, 54], 0.9], [G - 38, [158, 74, 36], 1.15], [G - 16, [98, 42, 24], 1.45]];
  bands.forEach(([base, col, k], bi) => {
    const f = hex(...col); x.fillStyle = f; let px = -20;
    while (px < W + 30) {
      const w = rr(13, 34) * k, h = rr(10, 58) * k * (0.75 + 0.5 * Math.abs(px - CX) / CX), t = R(), top = base - h; x.fillRect(px, top, w + 0.6, H);
      if (t < 0.2) { x.beginPath(); x.moveTo(px, top); x.lineTo(px + w / 2, top - w * 1.5); x.lineTo(px + w, top); x.fill(); x.fillRect(px + w / 2 - 0.5, top - w * 1.5 - 10 * k, 1, 12 * k); }
      else if (t < 0.38) { x.beginPath(); x.arc(px + w / 2, top, w * 0.48, Math.PI, 0); x.fill(); x.fillRect(px + w / 2 - 1.4 * k, top - w * 0.8, 2.8 * k, w * 0.5); }
      else if (t < 0.66) { for (let n = 0; n < 1 + R() * 3; n++) { const cx = px + rr(2, w - 5), ch = rr(18, 46) * k; x.fillRect(cx, top - ch, 4 * k, ch); x.fillRect(cx - 0.8 * k, top - ch, 5.6 * k, 3 * k); const s = x.globalAlpha; for (let q = 0; q < 12; q++) { x.globalAlpha = 0.13 * (1 - q / 13); x.beginPath(); x.arc(cx + 2 + q * q * 0.5 * k, top - ch - q * 5 * k, (3 + q * 1.6) * k, 0, 7); x.fill(); } x.globalAlpha = s; } }
      else if (t < 0.76) { gear(x, px + w / 2, top, w * 0.55, 12, w * 0.08); x.fill('evenodd'); }
      else { x.beginPath(); x.moveTo(px - 1, top); x.lineTo(px + w * 0.25, top - w * 0.4); x.lineTo(px + w * 0.75, top - w * 0.4); x.lineTo(px + w + 1, top); x.fill(); }
      if (bi > 0) { const s = x.fillStyle; x.fillStyle = `rgba(255,226,150,${0.35 + bi * 0.12})`; for (let n = 0; n < 5 * k; n++) if (R() < 0.5) x.fillRect(px + rr(2, w - 3), rr(top + 5, base), 1.5 * k, 2.4 * k); x.fillStyle = s; }
      px += w * rr(0.75, 1.05);
    }
    g = x.createLinearGradient(0, base - 40, 0, base + 40); g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(1, `rgba(255,206,130,${0.5 - bi * 0.13})`); x.fillStyle = g; x.fillRect(0, base - 40, W, 120);
  });
  // Airships
  const ship = (sx, sy, k, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(sx, sy, 42 * k, 12 * k, -0.04, 0, 7); x.fill(); x.fillRect(sx - 13 * k, sy + 13 * k, 26 * k, 6 * k); x.beginPath(); x.moveTo(sx - 34 * k, sy); x.lineTo(sx - 52 * k, sy - 13 * k); x.lineTo(sx - 50 * k, sy + 12 * k); x.fill(); x.strokeStyle = col; x.lineWidth = k; for (const q of [-12, 0, 12]) { x.beginPath(); x.moveTo(sx + q * k * 1.6, sy + 8 * k); x.lineTo(sx + q * k, sy + 14 * k); x.stroke(); } x.fillStyle = 'rgba(255,214,140,.5)'; x.beginPath(); x.ellipse(sx + 4 * k, sy + 7 * k, 32 * k, 3 * k, -0.04, 0, 7); x.fill(); };
  ship(CX - 62, G - 236, 0.8, '#7a3219'); ship(CX + 92, G - 190, 0.5, '#b35a2a'); ship(CX - 330, G - 200, 0.6, '#a04c25');
  return brush(c, { flow: (px, py) => Math.sin(px / 90 + py / 60) * 0.35 });
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
export function wall() {
  const [c, x] = cv(); let g = x.createRadialGradient(CX, CY, CR, CX, CY, 560); g.addColorStop(0, '#e08a40'); g.addColorStop(0.2, '#b8622b'); g.addColorStop(0.5, '#87421e'); g.addColorStop(1, '#4a2212'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Iron ribs fanning out of the clock, and riveted plates between them
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + 0.13, l = Math.cos(a), m = Math.sin(a); x.strokeStyle = 'rgba(16,6,3,.75)'; x.lineWidth = 9; x.beginPath(); x.moveTo(CX + l * (CR + 22), CY + m * (CR + 22)); x.lineTo(CX + l * 700, CY + m * 700); x.stroke(); x.strokeStyle = 'rgba(214,118,52,.35)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(CX + l * (CR + 22) - m * 5, CY + m * (CR + 22) + l * 5); x.lineTo(CX + l * 420 - m * 5, CY + m * 420 + l * 5); x.stroke(); }
  for (const r of [CR + 74, CR + 150, CR + 236]) { x.strokeStyle = 'rgba(14,6,3,.8)'; x.lineWidth = 7; x.beginPath(); x.arc(CX, CY, r, 0, 7); x.stroke(); x.strokeStyle = `rgba(226,128,58,${0.5 - (r - CR) / 700})`; x.lineWidth = 1.5; x.beginPath(); x.arc(CX, CY, r - 4, 0, 7); x.stroke(); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; x.fillStyle = 'rgba(230,140,70,.42)'; x.beginPath(); x.arc(CX + Math.cos(a) * (r + 9), CY + Math.sin(a) * (r + 9), 1.5, 0, 7); x.fill(); } }
  // Pipes
  const pipe = (px, w, y0, y1, hot) => { const q = x.createLinearGradient(px, 0, px + w, 0), side = px < CX; q.addColorStop(0, '#120704'); q.addColorStop(side ? 0.78 : 0.22, hot ? '#b3602a' : '#6e3417'); q.addColorStop(side ? 0.9 : 0.1, hot ? '#ffb765' : '#b8662f'); q.addColorStop(1, '#1b0b06'); x.fillStyle = q; x.fillRect(px, y0, w, y1 - y0); for (let y = y0 + rr(10, 40); y < y1; y += rr(60, 100)) { x.fillRect(px - 2.5, y, w + 5, 8); x.fillStyle = 'rgba(10,4,2,.6)'; x.fillRect(px - 2.5, y + 8, w + 5, 2.5); x.fillStyle = q; } };
  pipe(60, 20, 0, H, 0); pipe(88, 11, 0, H, 1); pipe(170, 26, 0, H, 1); pipe(204, 9, 0, H, 0); pipe(W - 90, 22, 0, H, 1); pipe(W - 118, 11, 0, H, 0); pipe(W - 214, 24, 0, H, 0); pipe(W - 184, 9, 0, H, 1); pipe(12, 26, 0, H, 0); pipe(W - 40, 24, 0, H, 0);
  // Furnace mouths low on both sides
  for (const fx of [262, W - 262]) { g = x.createRadialGradient(fx, G - 26, 4, fx, G - 26, 92); g.addColorStop(0, 'rgba(255,180,80,.95)'); g.addColorStop(0.25, 'rgba(255,120,40,.6)'); g.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = g; x.fillRect(fx - 100, G - 130, 200, 140); x.fillStyle = '#160805'; x.beginPath(); x.arc(fx, G - 30, 33, 0, 7); x.fill(); x.fillStyle = '#ff9a34'; x.beginPath(); x.arc(fx, G - 30, 24, 0, 7); x.fill(); x.fillStyle = '#ff5a14'; x.beginPath(); x.ellipse(fx, G - 18, 21, 11, 0, 0, 7); x.fill(); x.fillStyle = '#160805'; for (let k = -2; k <= 2; k++) x.fillRect(fx + k * 9 - 1.7, G - 56, 3.4, 52); }
  // Clock ring, brass and thick
  const ring = (r0, r1, stops) => { const q = x.createRadialGradient(CX, CY, r0, CX, CY, r1); stops.forEach(([a, b]) => q.addColorStop(a, b)); x.fillStyle = q; x.beginPath(); x.arc(CX, CY, r1, 0, 7); x.arc(CX, CY, r0, 0, 7, true); x.fill(); };
  ring(CR, CR + 24, [[0, '#ffdf9c'], [0.12, '#e08a3a'], [0.3, '#8a4318'], [0.55, '#5a290f'], [0.7, '#c87730'], [0.8, '#6a3214'], [1, '#1c0b06']]);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, bx = CX + Math.cos(a) * (CR + 13), by = CY + Math.sin(a) * (CR + 13); x.fillStyle = '#1d0c06'; x.beginPath(); x.arc(bx, by, 3.8, 0, 7); x.fill(); x.fillStyle = '#f0a551'; x.beginPath(); x.arc(bx - 1, by - 1, 1.8, 0, 7); x.fill(); }
  // The glass itself is open, so the city shows
  x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(CX, CY, CR, 0, 7); x.fill(); x.restore();
  const p = brush(c, { flow: (px, py) => Math.atan2(py - CY, px - CX) + Math.PI / 2, keepAlpha: true, jit: 12 }), y = p.getContext('2d'); y.setTransform(S, 0, 0, S, 0, 0);
  // Ironwork over the glass
  y.fillStyle = 'rgba(255,214,140,.16)'; y.beginPath(); y.arc(CX, CY, CR, 0, 7); y.fill();
  y.strokeStyle = '#2a120a'; y.lineWidth = 3; y.beginPath(); y.arc(CX, CY, CR - 5, 0, 7); y.stroke(); y.lineWidth = 2.2; y.beginPath(); y.arc(CX, CY, CR - 38, 0, 7); y.stroke(); y.lineWidth = 1.4; y.beginPath(); y.arc(CX, CY, CR - 14, 0, 7); y.stroke();
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2 - Math.PI / 2, big = i % 5 === 0; y.lineWidth = big ? 4.2 : 1.5; y.beginPath(); y.moveTo(CX + Math.cos(a) * (CR - 14), CY + Math.sin(a) * (CR - 14)); y.lineTo(CX + Math.cos(a) * (CR - 5), CY + Math.sin(a) * (CR - 5)); y.stroke(); }
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2 - Math.PI / 2; y.lineWidth = 1.3; y.beginPath(); y.moveTo(CX + Math.cos(a) * 26, CY + Math.sin(a) * 26); y.lineTo(CX + Math.cos(a) * (CR - 38), CY + Math.sin(a) * (CR - 38)); y.stroke(); }
  y.fillStyle = '#241008'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.font = '800 26px "Grenze Gotisch"';
  ROMAN.forEach((n, i) => { const a = (i / 12) * Math.PI * 2; y.save(); y.translate(CX, CY); y.rotate(a); y.fillText(n, 0, -(CR - 25)); y.restore(); });
  return p;
}

export function floor() {
  const FW = 1560, [c, x] = cv(FW, 110); let g = x.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, '#7a3a19'); g.addColorStop(0.1, '#4a2110'); g.addColorStop(0.3, '#1f0d07'); g.addColorStop(0.6, '#0b0503'); g.addColorStop(1, '#060302'); x.fillStyle = g; x.fillRect(0, 0, FW, 110);
  g = x.createRadialGradient(FW / 2, 4, 5, FW / 2, 4, 430); g.addColorStop(0, 'rgba(255,190,96,.85)'); g.addColorStop(0.4, 'rgba(230,116,44,.35)'); g.addColorStop(1, 'rgba(200,80,20,0)'); x.save(); x.scale(1, 0.09); x.translate(0, 12); x.fillStyle = g; x.fillRect(0, -300, FW, 1500); x.restore();
  for (let i = -26; i <= 26; i++) { x.strokeStyle = 'rgba(8,3,2,.65)'; x.lineWidth = 2; x.beginPath(); x.moveTo(FW / 2 + i * 34, 0); x.lineTo(FW / 2 + i * 58, 60); x.stroke(); }
  for (const y of [9, 22, 42]) { x.fillStyle = 'rgba(8,3,2,.6)'; x.fillRect(0, y, FW, 1.8); x.fillStyle = 'rgba(255,170,90,.16)'; x.fillRect(0, y + 1.8, FW, 0.9); }
  const p = brush(c, { passes: [[9, 1.1], [4, 1.2], [2.2, 1]], jit: 9 }), y = p.getContext('2d'); y.setTransform(S, 0, 0, S, 0, 0);
  g = y.createLinearGradient(0, 0, 0, 5); g.addColorStop(0, 'rgba(255,214,140,.9)'); g.addColorStop(1, 'rgba(255,150,70,0)'); y.fillStyle = g; y.fillRect(0, 0, FW, 5);
  return p;
}

export function cog(r, teeth, spokes, tone) {
  const D = r * 2 + 8, [c, x] = cv(D, D), m = D / 2; gear(x, m, m, r, teeth, r * 0.12, { spokes, hole: 0.26, rim: 0.22 });
  const g = x.createLinearGradient(0, 0, 0, D); g.addColorStop(0, tone[0]); g.addColorStop(1, tone[1]); x.fillStyle = g; x.fill('evenodd');
  x.lineWidth = 1.6; x.strokeStyle = tone[2]; x.stroke(); x.beginPath(); x.arc(m, m, r * 0.18, 0, 7); x.strokeStyle = tone[2]; x.lineWidth = 2; x.stroke();
  for (let i = 0; i < teeth; i += 2) { const a = (i / teeth) * Math.PI * 2; x.fillStyle = tone[2]; x.beginPath(); x.arc(m + Math.cos(a) * r * 0.78, m + Math.sin(a) * r * 0.78, 1.3, 0, 7); x.fill(); }
  return brush(c, { passes: [[7, 1.1], [3.4, 1.3]], flow: (px, py) => Math.atan2(py - m, px - m) + Math.PI / 2, keepAlpha: true, jit: 11 });
}
