// Plays the built game with thumbs, a keyboard, and in Safari's engine. Usage: node scripts/qa.mjs [url]
import { chromium, webkit, devices } from 'playwright';
const base = process.argv[2] || 'http://localhost:5196/'; let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu'] }), errs = [];
const open = async (br, o) => { const p = await (await br.newContext(o)).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('requestfailed', r => errs.push('failed ' + r.url())); await p.goto(base); await p.waitForFunction(() => window.__wound); await p.waitForTimeout(900); return p; };
const G = (p, f) => p.evaluate(f);
for (const [name, vw, vh] of [['sideways', 844, 390], ['upright', 390, 844]]) {
  const p = await open(b, { viewport: { width: vw, height: vh }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), up = vh > vw, cdp = await p.context().newCDPSession(p);
  const at = (x, y) => (up ? { x: vw - y, y: x } : { x, y }); // game layout to glass
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ ...at(q.x, q.y), id: q.id ?? i })) });
  await p.locator('#solo').tap(); await p.waitForTimeout(300); ok(`${name}: choose screen`, await p.locator('#pick').isVisible());
  const box = await p.getByRole('button', { name: 'Play as Juno' }).boundingBox(); ok(`${name}: button is on screen`, box && box.x >= 0 && box.y >= 0 && box.x + box.width <= vw + 1 && box.y + box.height <= vh + 1);
  await p.getByRole('button', { name: 'Play as Vane' }).tap(); await G(p, () => { window.__wound.brains = [null, null]; }); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 9000 });
  const c = await G(p, () => { const { home, buttons, pauseAt } = window.__wound.ctl; return { home, buttons, pauseAt }; }), x0 = await G(p, () => window.__wound.m.f[0].x);
  await touch('touchStart', [{ ...c.home, id: 1 }]); await touch('touchMove', [{ x: c.home.x + 50, y: c.home.y, id: 1 }]); await p.waitForTimeout(450); const x1 = await G(p, () => window.__wound.m.f[0].x); ok(`${name}: thumb right walks right`, x1 > x0 + 20, `${x0 | 0} to ${x1 | 0}`);
  const w = c.buttons.find(q => q.b === 'w'); await G(p, () => { window.__log = []; const m = window.__wound.m, st = m.f[0].start; window.__iv = setInterval(() => window.__log.push(m.f[0].move?.id), 8); });
  await touch('touchStart', [{ x: c.home.x + 50, y: c.home.y, id: 1 }, { x: w.x, y: w.y, id: 2 }]); await p.waitForTimeout(250); await touch('touchEnd', [{ x: c.home.x + 50, y: c.home.y, id: 1 }]); ok(`${name}: forward + weapon with two thumbs is a lunge`, (await G(p, () => window.__log)).includes('FW')); await touch('touchEnd', []); await p.waitForTimeout(900);
  await touch('touchStart', [{ ...c.home, id: 3 }]); await touch('touchMove', [{ x: c.home.x, y: c.home.y - 50, id: 3 }]); await p.waitForTimeout(160); ok(`${name}: thumb up jumps`, await G(p, () => window.__wound.m.f[0].y > 5)); await touch('touchEnd', []); await p.waitForTimeout(700);
  const x2 = await G(p, () => window.__wound.m.f[0].x); await p.waitForTimeout(200); ok(`${name}: letting go stops`, Math.abs(x2 - (await G(p, () => window.__wound.m.f[0].x))) < 1);
  await touch('touchStart', [{ ...c.pauseAt, id: 4 }]); await touch('touchEnd', []); await p.waitForTimeout(150); ok(`${name}: pause opens`, await p.locator('#pause').isVisible());
  const fit = await G(p, () => { const r = [...document.querySelectorAll('#pause *')].map(e => e.getBoundingClientRect()); return r.every(q => q.left >= -1 && q.top >= -1 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1); }); ok(`${name}: the move list fits`, fit); await p.screenshot({ path: `shots/qa-${name}-pause.png` });
  await p.locator('#resume').tap(); await p.waitForTimeout(150); await p.screenshot({ path: `shots/qa-${name}.png` });
  const fps = await G(p, () => { const w = window.__wound, t = performance.now(); for (let i = 0; i < 120; i++) { w.step(); w.render(); } document.getElementById('c').getContext('2d').getImageData(0, 0, 1, 1); return (performance.now() - t) / 120; }); ok(`${name}: a frame is quick to draw`, fps < 12, fps.toFixed(1) + ' ms'); await p.context().close();
}
{
  const p = await open(b, { viewport: { width: 1440, height: 810 } }); await p.locator('#duo').click(); await p.getByRole('button', { name: 'Play as Vane' }).click(); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 9000 });
  const a = await G(p, () => window.__wound.m.f.map(f => f.x)); await p.keyboard.down('d'); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(300); await p.keyboard.up('d'); await p.keyboard.up('ArrowLeft'); const z = await G(p, () => window.__wound.m.f.map(f => f.x)); ok('two players: both walk in', z[0] > a[0] && z[1] < a[1]);
  await p.keyboard.press(','); await p.waitForTimeout(80); ok('two players: right side swings', await G(p, () => window.__wound.m.f[1].state === 'move')); await p.keyboard.press('Escape'); ok('Escape pauses', await p.locator('#pause').isVisible()); await p.context().close();
}
{
  const w = await webkit.launch(), p = await open(w, { ...devices['iPhone 15 landscape'] }); await p.locator('#solo').tap(); await p.getByRole('button', { name: 'Play as Juno' }).tap(); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 15000 });
  // Let the computer play both sides to the very end, fast.
  const end = await G(p, () => { const w = window.__wound; let n = 0; w.m.f[0].hp = 30; while (w.mode === 'fight' && n++ < 60000) { if (n % 23 === 0) w.ctl.hit[0].add(['w', 'k'][n % 2]); w.step(); } w.render(); return { n, mode: w.mode }; }); ok('Safari engine: a match plays to the end', end.mode === 'over', JSON.stringify(end)); await p.waitForTimeout(200); await p.screenshot({ path: 'shots/qa-safari-over.png' });
  await p.locator('#rematch').tap(); await p.waitForTimeout(200); ok('Safari engine: rematch starts', await G(p, () => window.__wound.mode === 'fight')); await w.close();
}
ok('no errors', !errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exitCode = bad ? 1 : 0;
