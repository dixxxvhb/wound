// Screens to look at. Usage: node scripts/shots.mjs [url]
import { chromium, webkit, devices } from 'playwright';
const base = process.argv[2] || 'http://localhost:5195/', b = await chromium.launch(), errs = [];
const page = async (o, br = b) => { const c = await br.newContext(o), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(base); await p.waitForTimeout(900); return p; };
const phone = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const p = await page(phone); await p.waitForTimeout(2600); await p.screenshot({ path: 'shots/1-title.png' });
await p.locator('#solo').tap(); await p.waitForTimeout(700); await p.screenshot({ path: 'shots/2-pick.png' });
await p.getByRole('button', { name: 'Play as Vane' }).tap(); await p.waitForTimeout(800); await p.screenshot({ path: 'shots/3-round.png' }); await p.waitForTimeout(1300);
// Freeze exact moments by stepping the game by hand.
const pose = async (name, js) => { await p.evaluate(js); await p.screenshot({ path: `shots/${name}.png` }); };
await p.evaluate(() => { const w = window.__wound; w.brains = [null, null]; window.requestAnimationFrame = () => 0; window.go = (n, inp) => { for (let i = 0; i < n; i++) { if (inp && i === 0) w.ctl.hit[0].add(inp); w.step(); } w.render(); }; window.set = (gap, o = {}) => { const [a, b] = w.m.f; w.m.stop = 0; for (const f of [a, b]) { f.hp = f.spec.hp; f.shown = f.hp; f.rag = null; f.pose = f.spec.stance; f.set('free'); f.y = 0; f.combo = 0; f.safe = 0; f.broken = 0; f.guard = 100; } a.x = -gap / 2; b.x = gap / 2; Object.assign(a, o); w.fx.bits = []; w.fx.words = []; for (let i = 0; i < 40; i++) w.step(); document.getElementById('hint').hidden = true; }; });
await pose('4-stance', () => { set(170); go(1); }); await pose('5-cut', () => { set(110); go(12, 'w'); }); await pose('6-kick', () => { set(105); window.__wound.ctl.held[0].add('r'); go(1, 'k'); window.__wound.ctl.held[0].clear(); go(13); });
await pose('7-steam', () => { set(190, { steam: 100 }); go(50, 's'); }); await pose('8-ko', () => { set(100); window.__wound.m.f[1].hp = 3; window.__wound.m.f[1].set('move'); window.__wound.m.f[1].move = window.__wound.m.f[1].spec.moves.W3; go(1, 'w'); for (let i = 0; i < 200 && window.__wound.m.phase !== 'ko'; i++) go(1); go(34); });
console.log(errs.length ? errs : 'no errors'); await b.close();
