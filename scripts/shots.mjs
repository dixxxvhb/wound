// Screens to look at, on a sideways phone. Usage: node scripts/shots.mjs [url]
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://localhost:5195/', b = await chromium.launch(), errs = [];
const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(base); await p.waitForFunction(() => window.__wound?.stage.has('heart')); await p.waitForTimeout(1500); const shot = n => p.screenshot({ path: `shots/${n}.png` });
await shot('1-title'); await p.locator('#solo').tap(); await p.waitForTimeout(500); await shot('2-pick'); await p.locator('#back').tap(); await p.locator('#climb').tap(); await p.waitForTimeout(400); await shot('3-climb'); await p.locator('#go').tap(); await p.waitForTimeout(500); await shot('4-card');
// Freeze exact moments by stepping the game by hand.
await p.evaluate(() => {
  const w = window.__wound; window.requestAnimationFrame = () => 0;
  window.scene = (a, b, room, gap, act, frames, steam = 0) => { w.mine = a; w.foe = b; w.begin(); w.enter(room); w.brains = [null, null]; while (w.m.phase !== 'fight') w.step(); const [p, q] = w.m.f; p.x = -gap / 2; q.x = gap / 2; p.steam = steam; for (let i = 0; i < 45; i++) w.step(); q.set('move'); q.move = q.spec.moves.S; q.t = 60; act(w, p, q); for (let i = 0; i < frames; i++) w.step(); for (let i = 0; i < 40; i++) w.render(); document.getElementById('hint').hidden = true; };
});
const S = async (n, js) => { await p.evaluate(js); await shot(n); };
const go = (f, id) => { f.set('move'); f.move = f.spec.moves[id]; };
await S('5-sol-works', () => scene('sol', 'vane', 'works', 120, (w, p) => { p.set('move'); p.move = p.spec.moves.W3; }, 14));
await S('6-odile-roofs', () => scene('odile', 'juno', 'roofs', 330, (w, p) => { p.set('move'); p.move = p.spec.moves.W1; }, 17));
await S('7-twelve-heart', () => scene('vane', 'twelve', 'heart', 210, (w, p, q) => { q.set('move'); q.move = q.spec.moves.FW; }, 21));
await S('8-quake', () => scene('sol', 'twelve', 'heart', 170, (w, p, q) => { q.set('move'); q.move = q.spec.moves.K; }, 24));
await S('9-lance', () => scene('odile', 'sol', 'tower', 380, (w, p) => { p.steam = 100; p.set('move'); p.move = p.spec.moves.S; }, 33));
await S('10-stand', () => scene('sol', 'odile', 'roofs', 200, (w, p, q) => { q.set('free'); }, 20));
await S('11-wren-shot', () => scene('wren', 'sol', 'rain', 210, (w, p) => { p.set('move'); p.move = p.spec.moves.FW; }, 15));
await S('12-wren-rain', () => scene('wren', 'odile', 'rain', 330, (w, p) => { p.steam = 100; p.set('move'); p.move = p.spec.moves.S; }, 60));
await S('13-wren-charge', () => scene('vane', 'wren', 'works', 230, (w, p, q) => { q.set('move'); q.move = q.spec.moves.H; }, 26));
await S('14-geyser', () => scene('vane', 'juno', 'tower', 300, (w, p) => { p.set('move'); p.move = p.spec.moves.H; }, 38));
await S('15-saw', () => scene('juno', 'odile', 'tower', 190, (w, p) => { p.set('move'); p.move = p.spec.moves.H; }, 30));
await S('16-dash', () => scene('sol', 'wren', 'rain', 330, (w, p, q) => { q.set('free'); p.dashing = { dir: 1, n: 9 }; }, 7));
console.log(errs.length ? errs : 'no errors'); await b.close();
