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

// ───────── The works: furnaces, boilers, and a pressure gauge as tall as a house ─────────
const arch = (x, ax, w, top) => { x.beginPath(); x.moveTo(ax - w, G + 2); x.lineTo(ax - w, top + w); x.arc(ax, top + w, w, Math.PI, 0); x.lineTo(ax + w, G + 2); x.closePath(); };
export const WORKS = { y: G - 178, r: 104 };
export function worksFar() {
  seed = 77; const [c, x] = cv(); let g = x.createLinearGradient(0, 0, 0, G); [[0, '#4a160a'], [0.3, '#8f2c0e'], [0.6, '#e0621c'], [0.85, '#ffb04a'], [1, '#ffe08e']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const ax of [CX - 330, CX, CX + 330]) { g = x.createRadialGradient(ax, G - 60, 10, ax, G - 60, 230); g.addColorStop(0, 'rgba(255,246,206,1)'); g.addColorStop(0.3, 'rgba(255,196,96,.75)'); g.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  // Rows of boilers and chimneys fading back into the heat
  for (const [base, col, k] of [[G - 70, '#f09040', 0.7], [G - 38, '#c45a22', 1], [G - 6, '#7a2c10', 1.4]]) { x.fillStyle = col; for (let px = -20; px < W + 40; px += rr(50, 92) * k) { const w = rr(26, 44) * k, h = rr(40, 84) * k; x.beginPath(); x.roundRect(px, base - h, w, h + 60, w * 0.46); x.fill(); x.fillRect(px + w * 0.4, base - h - rr(40, 130) * k, 7 * k, 140 * k); if (R() < 0.6) { x.fillRect(px + w, base - h * 0.5, 40 * k, 5 * k); } if (R() < 0.5) { x.save(); x.fillStyle = 'rgba(255,240,190,.8)'; x.beginPath(); x.arc(px + w / 2, base - h * 0.55, 4.5 * k, 0, 7); x.fill(); x.restore(); } } g = x.createLinearGradient(0, base - 50, 0, base + 40); g.addColorStop(0, 'rgba(255,170,80,0)'); g.addColorStop(1, 'rgba(255,196,110,.42)'); x.fillStyle = g; x.fillRect(0, base - 50, W, 120); }
  for (let i = 0; i < 40; i++) { const px = rr(0, W), y = rr(0, G - 60); x.fillStyle = `rgba(${y < 110 ? '70,20,8' : '255,190,110'},${rr(0.05, 0.13)})`; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(px + rr(-60, 60), y + rr(-14, 14), rr(20, 70), rr(8, 22), 0, 0, 7); x.fill(); } }
  return brush(c, { flow: (px, py) => -Math.PI / 2 + Math.sin(px / 70) * 0.5 });
}
export function worksWall() {
  seed = 41; const [c, x] = cv(); let g = x.createRadialGradient(CX, WORKS.y, 80, CX, WORKS.y + 40, 620); g.addColorStop(0, '#c46a30'); g.addColorStop(0.4, '#8a3f1b'); g.addColorStop(1, '#3a170b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Brick courses
  for (let y = 0, r = 0; y < G; y += 13, r++) for (let px = (r % 2) * -14; px < W; px += 28) { const k = rr(-1, 1); x.fillStyle = k > 0 ? `rgba(255,150,80,${k * 0.13})` : `rgba(30,8,3,${-k * 0.26})`; x.fillRect(px + 1, y + 1, 26, 11); }
  // Girders
  const beam = (x0, y0, x1, y1, w) => { x.strokeStyle = '#1a0a05'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = 'rgba(236,140,66,.55)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(x0, y0 + w * 0.36); x.lineTo(x1, y1 + w * 0.36); x.stroke(); };
  beam(0, 38, W, 38, 17); for (let px = 20; px < W; px += 72) { beam(px, 30, px + 36, 0, 6); beam(px + 36, 0, px + 72, 30, 6); }
  for (const px of [CX - 172, CX + 172, CX - 488, CX + 488]) { x.fillStyle = '#1a0a05'; x.fillRect(px - 13, 40, 26, G); x.fillStyle = 'rgba(240,150,70,.6)'; x.fillRect(px + (px < CX ? 9 : -11), 40, 2, G); for (let y = 60; y < G; y += 26) { x.fillStyle = 'rgba(240,150,70,.6)'; x.beginPath(); x.arc(px, y, 2, 0, 7); x.fill(); } }
  // Pipes that meet at the gauge
  for (const s of [-1, 1]) for (const [dy, w] of [[-34, 13], [6, 19], [42, 11]]) { const q = x.createLinearGradient(0, WORKS.y + dy - w / 2, 0, WORKS.y + dy + w / 2); q.addColorStop(0, '#ffb765'); q.addColorStop(0.3, '#b3602a'); q.addColorStop(1, '#1b0b06'); x.fillStyle = q; x.fillRect(s > 0 ? CX + 90 : CX - 172, WORKS.y + dy - w / 2, 82, w); x.fillRect(CX + s * 140 - 5, WORKS.y + dy - w / 2 - 3, 10, w + 6); }
  // Arches: trim first, then cut the openings
  for (const ax of [CX - 330, CX + 330]) { x.fillStyle = '#1a0a05'; arch(x, ax, 122, 66); x.fill(); x.strokeStyle = '#e08a3a'; x.lineWidth = 3; arch(x, ax, 116, 72); x.stroke(); for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; x.strokeStyle = 'rgba(224,138,58,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(ax + Math.cos(a) * 109, 188 + Math.sin(a) * 109); x.lineTo(ax + Math.cos(a) * 121, 188 + Math.sin(a) * 121); x.stroke(); } }
  // Gauge housing and face, all painted
  x.fillStyle = '#1a0a05'; x.beginPath(); x.arc(CX, WORKS.y, WORKS.r + 24, 0, 7); x.fill();
  g = x.createRadialGradient(CX, WORKS.y, WORKS.r, CX, WORKS.y, WORKS.r + 20); [[0, '#ffdf9c'], [0.2, '#e08a3a'], [0.5, '#7a3a16'], [0.75, '#d0823a'], [1, '#2a1008']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.beginPath(); x.arc(CX, WORKS.y, WORKS.r + 20, 0, 7); x.fill();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; x.fillStyle = '#1d0c06'; x.beginPath(); x.arc(CX + Math.cos(a) * (WORKS.r + 11), WORKS.y + Math.sin(a) * (WORKS.r + 11), 3.6, 0, 7); x.fill(); }
  g = x.createRadialGradient(CX, WORKS.y + 20, 10, CX, WORKS.y, WORKS.r); g.addColorStop(0, '#fff2cc'); g.addColorStop(0.6, '#ffd28a'); g.addColorStop(1, '#e59a4c'); x.fillStyle = g; x.beginPath(); x.arc(CX, WORKS.y, WORKS.r, 0, 7); x.fill();
  x.save(); x.globalCompositeOperation = 'destination-out'; for (const ax of [CX - 330, CX + 330]) { arch(x, ax, 109, 79); x.fill(); } x.restore();
  const p = brush(c, { keepAlpha: true, jit: 12, flow: () => 0 }), y = p.getContext('2d'); y.setTransform(S, 0, 0, S, 0, 0);
  // Bars across the arches, dial marks
  y.fillStyle = '#1d0b05'; for (const ax of [CX - 330, CX + 330]) { for (const k of [-55, 0, 55]) y.fillRect(ax + k - 2.4, 79 + 109 - Math.sqrt(109 * 109 - k * k), 4.8, G); y.fillRect(ax - 109, 200, 218, 4.8); }
  y.strokeStyle = '#2a120a'; y.lineWidth = 2.4; y.beginPath(); y.arc(CX, WORKS.y, WORKS.r - 5, 0, 7); y.stroke(); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2 - Math.PI / 2, big = i % 5 === 0; y.lineWidth = big ? 4 : 1.4; y.beginPath(); y.moveTo(CX + Math.cos(a) * (WORKS.r - (big ? 17 : 12)), WORKS.y + Math.sin(a) * (WORKS.r - (big ? 17 : 12))); y.lineTo(CX + Math.cos(a) * (WORKS.r - 5), WORKS.y + Math.sin(a) * (WORKS.r - 5)); y.stroke(); }
  y.strokeStyle = '#d23a14'; y.lineWidth = 8; y.beginPath(); y.arc(CX, WORKS.y, WORKS.r - 23, -Math.PI / 2 - Math.PI / 6, -Math.PI / 2 - 0.03); y.stroke();
  y.fillStyle = '#241008'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.font = '800 21px "Grenze Gotisch"'; for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; if (i % 2 === 0) y.fillText(String(i * 10), CX + Math.cos(a) * (WORKS.r - 34), WORKS.y + Math.sin(a) * (WORKS.r - 34)); }
  return p;
}

// ───────── The rooftops: evening, the whole city, the great clock across the street ─────────
export const ROOFS = { y: G - 186, r: 74 };
export function roofsFar() {
  seed = 205; const [c, x] = cv(); let g = x.createLinearGradient(0, 0, 0, G); [[0, '#5e2418'], [0.22, '#a8431d'], [0.45, '#e8792c'], [0.7, '#ffbd5e'], [0.88, '#ffe6a6'], [1, '#fff0c6']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(CX - 250, G - 82, 6, CX - 250, G - 82, 330); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.1, 'rgba(255,248,214,.96)'); g.addColorStop(0.3, 'rgba(255,220,140,.5)'); g.addColorStop(1, 'rgba(255,160,70,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Long evening clouds, lit from below
  for (let i = 0; i < 34; i++) { const y = rr(8, 210), px = rr(-40, W + 40), w = rr(80, 250), th = rr(6, 17); for (let k = 0; k < 9; k++) { const ex = px + rr(-w, w) * 0.6, ey = y + rr(-th, th) * 0.6, a = rr(20, w * 0.42); x.fillStyle = `rgba(122,44,26,${0.09 + 0.05 * R()})`; x.beginPath(); x.ellipse(ex, ey, a, th, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,214,140,.13)'; x.beginPath(); x.ellipse(ex, ey + th * 0.7, a * 0.9, th * 0.4, 0, 0, 7); x.fill(); } }
  for (const [base, col, k] of [[G - 60, '#f0a85a', 0.6], [G - 42, '#d47e3a', 0.85], [G - 20, '#a55226', 1.15]]) { x.fillStyle = col; let px = -20; while (px < W + 30) { const w = rr(14, 34) * k, h = rr(8, 46) * k, top = base - h, t = R(); x.fillRect(px, top, w + 0.6, H); if (t < 0.35) { x.beginPath(); x.moveTo(px - 2, top); x.lineTo(px + w / 2, top - w * 0.7); x.lineTo(px + w + 2, top); x.fill(); } else if (t < 0.5) { x.beginPath(); x.moveTo(px, top); x.lineTo(px + w / 2, top - w * 1.7); x.lineTo(px + w, top); x.fill(); } else if (t < 0.75) { x.fillRect(px + w * 0.3, top - 20 * k, 4 * k, 22 * k); } px += w * rr(0.8, 1.1); } g = x.createLinearGradient(0, base - 40, 0, base + 40); g.addColorStop(0, 'rgba(255,224,150,0)'); g.addColorStop(1, 'rgba(255,224,150,.4)'); x.fillStyle = g; x.fillRect(0, base - 40, W, 110); }
  return brush(c, { flow: (px, py) => Math.sin(px / 130) * 0.16 });
}
/** The clock's own tower, on its own layer so it slides against the sky. */
export function roofsWall() {
  seed = 91; const [c, x] = cv(), T = ROOFS, w = 104; const box = (a, b, ww, h, col) => { x.fillStyle = col; x.fillRect(a, b, ww, h); };
  const stone = x.createLinearGradient(CX - w, 0, CX + w, 0); [[0, '#e39a52'], [0.25, '#a85f2e'], [0.7, '#7c3e1d'], [1, '#54260f']].forEach(([a, b]) => stone.addColorStop(a, b));
  // Spire is above the frame; the belfry, the drum and the shaft are not
  x.fillStyle = stone; x.fillRect(CX - w + 12, 0, (w - 12) * 2, G + 20); x.fillRect(CX - w, T.y - T.r - 32, w * 2, T.r * 2 + 62); box(CX - w - 9, T.y - T.r - 40, w * 2 + 18, 11, '#c67a3a'); box(CX - w - 9, T.y + T.r + 26, w * 2 + 18, 12, '#c67a3a'); box(CX - w - 9, T.y + T.r + 36, w * 2 + 18, 4, '#3a180b'); box(CX - w - 9, T.y - T.r - 30, w * 2 + 18, 4, '#3a180b');
  for (let y = T.y + T.r + 44; y < G + 10; y += 15) for (let px = CX - w + 14; px < CX + w - 14; px += 26) { x.fillStyle = `rgba(${R() > 0.5 ? '255,180,100' : '40,14,6'},${rr(0.04, 0.16)})`; x.fillRect(px + (y % 2) * 6, y, 24, 13); }
  for (const s of [-1, 0, 1]) { x.fillStyle = '#ffcf7a'; const ax = CX + s * 50; x.beginPath(); x.moveTo(ax - 11, G + 6); x.lineTo(ax - 11, G - 50); x.arc(ax, G - 50, 11, Math.PI, 0); x.lineTo(ax + 11, G + 6); x.fill(); x.fillStyle = '#4a2010'; x.fillRect(ax - 1.2, G - 62, 2.4, 70); x.fillRect(ax - 11, G - 40, 22, 2); }
  for (const s of [-1, 1]) { gear(x, CX + s * (w - 15), T.y - T.r - 10, 13, 12, 2.4); x.fillStyle = '#e39a52'; x.fill('evenodd'); gear(x, CX + s * (w - 15), T.y + T.r + 10, 13, 12, 2.4); x.fill('evenodd'); }
  // Face
  let g = x.createRadialGradient(CX, T.y, T.r, CX, T.y, T.r + 14); [[0, '#ffe2a4'], [0.3, '#d8843a'], [0.65, '#6a3014'], [1, '#c67a3a']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.beginPath(); x.arc(CX, T.y, T.r + 14, 0, 7); x.fill();
  g = x.createRadialGradient(CX, T.y, 6, CX, T.y, T.r); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.55, '#ffe9b0'); g.addColorStop(1, '#ffc46c'); x.fillStyle = g; x.beginPath(); x.arc(CX, T.y, T.r, 0, 7); x.fill();
  const p = brush(c, { keepAlpha: true, passes: [[14, 1.1], [6, 1.3], [3, 1.3]], jit: 11, flow: () => Math.PI / 2 }), y = p.getContext('2d'); y.setTransform(S, 0, 0, S, 0, 0);
  y.strokeStyle = '#2a120a'; y.lineWidth = 2.4; y.beginPath(); y.arc(CX, T.y, T.r - 3, 0, 7); y.stroke(); y.lineWidth = 1.2; y.beginPath(); y.arc(CX, T.y, T.r - 26, 0, 7); y.stroke(); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, b = i % 5 === 0; y.lineWidth = b ? 2.8 : 1; y.beginPath(); y.moveTo(CX + Math.cos(a) * (T.r - 9), T.y + Math.sin(a) * (T.r - 9)); y.lineTo(CX + Math.cos(a) * (T.r - 3), T.y + Math.sin(a) * (T.r - 3)); y.stroke(); }
  y.fillStyle = '#241008'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.font = '800 17px "Grenze Gotisch"'; ROMAN.forEach((n, i) => { y.save(); y.translate(CX, T.y); y.rotate((i / 12) * Math.PI * 2); y.fillText(n, 0, -(T.r - 17)); y.restore(); });
  return p;
}
/** Chimney pots and a parapet between the fighters and the drop. */
export function roofsNear() {
  seed = 63; const [c, x] = cv(); let g;
  const stack = (px, w, h, pots) => { g = x.createLinearGradient(px, 0, px + w, 0); g.addColorStop(0, px < CX ? '#6a3216' : '#9a5426'); g.addColorStop(1, px < CX ? '#9a5426' : '#5a2810'); x.fillStyle = g; x.fillRect(px, G - h, w, h); x.fillStyle = '#c07436'; x.fillRect(px - 4, G - h, w + 8, 7); x.fillStyle = 'rgba(30,10,4,.6)'; x.fillRect(px - 4, G - h + 7, w + 8, 3); for (let y = G - h + 14; y < G; y += 9) for (let q = px + ((y | 0) % 2) * 5; q < px + w - 4; q += 13) { x.fillStyle = `rgba(${R() > 0.5 ? '255,170,90' : '20,6,2'},${rr(0.05, 0.22)})`; x.fillRect(q, y, 11, 7); } for (let i = 0; i < pots; i++) { const q = px + (w / pots) * (i + 0.5); x.fillStyle = '#7a3a18'; x.beginPath(); x.moveTo(q - 7, G - h); x.lineTo(q - 5, G - h - 24); x.lineTo(q + 5, G - h - 24); x.lineTo(q + 7, G - h); x.fill(); x.fillStyle = '#d08440'; x.fillRect(q - 7, G - h - 27, 14, 4); } };
  stack(40, 78, 190, 3); stack(252, 54, 112, 2); stack(W - 132, 84, 214, 3); stack(W - 312, 50, 128, 2);
  // Railing: posts, a rail, a little gear in each panel
  x.fillStyle = '#5a2810'; x.fillRect(0, G - 47, W, 5); x.fillRect(0, G - 9, W, 9); x.fillStyle = '#d08440'; x.fillRect(0, G - 47, W, 1.6); for (let px = 14; px < W; px += 54) { x.fillStyle = '#5a2810'; x.fillRect(px - 3, G - 52, 6, 52); x.beginPath(); x.arc(px, G - 55, 5, 0, 7); x.fill(); gear(x, px + 27, G - 27, 15, 12, 2.6, { spokes: 4 }); x.fillStyle = '#7a3c1a'; x.fill('evenodd'); }
  return brush(c, { keepAlpha: true, passes: [[8, 1.1], [4, 1.4], [2.4, 1]], jit: 10 });
}

// ───────── The heart: inside the great clock, behind its face ─────────
export const HEART = { y: G - 176, r: 118 };
export function heartFar() {
  seed = 12; const [c, x] = cv(); let g = x.createRadialGradient(CX, HEART.y, 10, CX, HEART.y, 560); [[0, '#fff3cf'], [0.16, '#ffd07a'], [0.34, '#ec8a34'], [0.6, '#8f3c18'], [1, '#2c0f08']].forEach(([a, b]) => g.addColorStop(a, b)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Gear behind gear behind gear
  for (const [n, a0, r0, r1] of [[26, 0.2, 40, 90], [18, 0.34, 50, 120], [12, 0.6, 60, 150]]) for (let i = 0; i < n; i++) { const px = rr(-30, W + 30), py = rr(-20, G + 10), r = rr(r0, r1), d = Math.min(1, Math.hypot(px - CX, py - HEART.y) / 420); if (Math.hypot(px - CX, py - HEART.y) < r + 60) continue; gear(x, px, py, r, Math.round(r / 3.4), r * 0.09, { spokes: 4 + (i % 3), rot: R() * 6, rim: 0.16 }); x.fillStyle = `rgba(${(120 - 80 * d) | 0},${(46 - 30 * d) | 0},${(20 - 12 * d) | 0},${a0})`; x.fill('evenodd'); x.strokeStyle = `rgba(255,186,100,${a0 * (1 - d) * 0.9})`; x.lineWidth = 1.6; x.stroke(); }
  for (let i = 0; i < 22; i++) { const a = rr(0, 6.28); x.fillStyle = 'rgba(255,226,160,.035)'; x.beginPath(); x.moveTo(CX, HEART.y); x.lineTo(CX + Math.cos(a) * 800, HEART.y + Math.sin(a) * 800); x.lineTo(CX + Math.cos(a + 0.09) * 800, HEART.y + Math.sin(a + 0.09) * 800); x.fill(); }
  return brush(c, { flow: (px, py) => Math.atan2(py - HEART.y, px - CX) + Math.PI / 2 });
}
export function heartWall() {
  seed = 8; const [c, x] = cv(); const col = (px, w) => { const q = x.createLinearGradient(px, 0, px + w, 0), l = px < CX; q.addColorStop(0, l ? '#1a0a05' : '#ffbe6a'); q.addColorStop(0.18, l ? '#3c1a0c' : '#b4622a'); q.addColorStop(0.82, l ? '#b4622a' : '#3c1a0c'); q.addColorStop(1, l ? '#ffbe6a' : '#1a0a05'); return q; };
  // Two iron columns either side and a beam: the frame that holds the works
  for (const [px, w] of [[150, 44], [W - 194, 44], [6, 60], [W - 66, 60]]) { x.fillStyle = col(px, w); x.fillRect(px, 0, w, G); for (const y of [40, 150, 260, G - 26]) { x.fillStyle = col(px - 7, w + 14); x.fillRect(px - 7, y, w + 14, 15); x.fillStyle = 'rgba(14,5,2,.6)'; x.fillRect(px - 7, y + 15, w + 14, 3); } }
  x.fillStyle = '#2c120a'; x.fillRect(0, 0, W, 24); x.fillStyle = '#d8843a'; x.fillRect(0, 22, W, 2.4);
  // Drive shafts to the middle
  for (const s of [-1, 1]) for (const dy of [-20, 20]) { const g = x.createLinearGradient(0, HEART.y + dy - 6, 0, HEART.y + dy + 6); g.addColorStop(0, '#ffcf86'); g.addColorStop(0.4, '#c06a2c'); g.addColorStop(1, '#2a1008'); x.fillStyle = g; x.fillRect(s > 0 ? CX + HEART.r + 6 : 194, HEART.y + dy - 6, CX - HEART.r - 200, 12); }
  return brush(c, { keepAlpha: true, passes: [[9, 1.1], [4.4, 1.4], [2.4, 1]], jit: 11, flow: () => Math.PI / 2 });
}
/** The clock's biggest wheel, with nothing in the middle where the heart should be. */
export function ring() {
  seed = 30; const r = 150, D = r * 2 + 8, [c, x] = cv(D, D), m = D / 2; gear(x, m, m, r, 48, 11, { spokes: 0, rim: 0.2 }); const g = x.createLinearGradient(0, 0, D, D); g.addColorStop(0, '#f0a550'); g.addColorStop(0.5, '#9a4c1e'); g.addColorStop(1, '#4a200e'); x.fillStyle = g; x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(m, m, 117, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
  x.strokeStyle = '#ffd08a'; x.lineWidth = 2; x.beginPath(); x.arc(m, m, 119, 0, 7); x.stroke(); x.strokeStyle = 'rgba(30,10,4,.7)'; x.lineWidth = 3; x.beginPath(); x.arc(m, m, 134, 0, 7); x.stroke(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; x.fillStyle = '#2a1008'; x.beginPath(); x.arc(m + Math.cos(a) * 126, m + Math.sin(a) * 126, 3.2, 0, 7); x.fill(); }
  return brush(c, { passes: [[7, 1.1], [3.4, 1.4]], keepAlpha: true, jit: 12, flow: (px, py) => Math.atan2(py - m, px - m) + Math.PI / 2 });
}

/** A floor for each room: the same planks of light, different ground. */
export function ground(kind) {
  seed = 55; const FW = 1560, [c, x] = cv(FW, 110), T = { works: ['#8a3512', '#4a1a0a', '#200a05', '#ff8a34'], roofs: ['#b86a30', '#6e3516', '#2a1108', '#ffd48a'], heart: ['#9a5420', '#4e250f', '#1f0d06', '#ffc870'] }[kind];
  let g = x.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, T[0]); g.addColorStop(0.14, T[1]); g.addColorStop(0.42, T[2]); g.addColorStop(1, '#060302'); x.fillStyle = g; x.fillRect(0, 0, FW, 110);
  g = x.createRadialGradient(FW / 2, 4, 5, FW / 2, 4, 460); g.addColorStop(0, T[3]); g.addColorStop(1, 'rgba(200,80,20,0)'); x.save(); x.globalAlpha = 0.6; x.scale(1, 0.09); x.translate(0, 12); x.fillStyle = g; x.fillRect(0, -300, FW, 1500); x.restore();
  if (kind === 'works') { for (let i = -60; i <= 60; i++) { x.fillStyle = i % 2 ? 'rgba(255,140,50,.5)' : 'rgba(10,3,1,.75)'; x.beginPath(); x.moveTo(FW / 2 + i * 14, 8); x.lineTo(FW / 2 + i * 14 + 7, 8); x.lineTo(FW / 2 + i * 21 + 9, 34); x.lineTo(FW / 2 + i * 21, 34); x.fill(); } x.fillStyle = '#1a0805'; x.fillRect(0, 5, FW, 4); x.fillRect(0, 33, FW, 7); x.fillRect(0, 19, FW, 2.4); }
  if (kind === 'roofs') for (const [y, h, n] of [[5, 10, 15], [15, 14, 19], [29, 20, 25], [49, 26, 33]]) for (let i = -60; i <= 60; i++) { const px = FW / 2 + (i + (y % 2) * 0.5) * n * 1.4; x.fillStyle = `rgba(${R() > 0.5 ? '255,176,96' : '20,6,2'},${rr(0.05, 0.24)})`; x.beginPath(); x.moveTo(px, y); x.lineTo(px + n * 1.3, y); x.lineTo(px + n * 1.3, y + h * 0.6); x.quadraticCurveTo(px + n * 0.65, y + h * 1.2, px, y + h * 0.6); x.fill(); x.strokeStyle = 'rgba(16,5,2,.55)'; x.lineWidth = 1.4; x.stroke(); }
  if (kind === 'heart') { for (let i = -13; i <= 13; i++) { x.save(); x.translate(FW / 2 + i * 62, 26); x.scale(1, 0.32); gear(x, 0, 0, 33, 16, 5, { spokes: 5, rot: i % 2 ? 0.2 : 0 }); x.fillStyle = i % 2 ? 'rgba(255,186,96,.32)' : 'rgba(255,150,60,.2)'; x.fill('evenodd'); x.restore(); } x.fillStyle = 'rgba(10,4,2,.6)'; x.fillRect(0, 8, FW, 2); x.fillRect(0, 44, FW, 3); }
  const p = brush(c, { passes: [[7, 1], [3.6, 1.2], [2.2, 1]], jit: 9 }), y = p.getContext('2d'); y.setTransform(S, 0, 0, S, 0, 0); g = y.createLinearGradient(0, 0, 0, 5); g.addColorStop(0, 'rgba(255,220,150,.9)'); g.addColorStop(1, 'rgba(255,150,70,0)'); y.fillStyle = g; y.fillRect(0, 0, FW, 5); return p;
}
