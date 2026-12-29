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
  const inside = sel => p.evaluate(sel => { const e = [...document.querySelectorAll(sel)].filter(q => q.offsetParent); return e.length > 0 && e.every(q => { const r = q.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }); }, sel);
  const apart = sel => p.evaluate(sel => { const b = [...document.querySelectorAll(sel)].filter(q => q.offsetParent).map(q => q.getBoundingClientRect()); return b.every((r, i) => b.every((q, j) => i >= j || r.right <= q.left + 1 || q.right <= r.left + 1 || r.bottom <= q.top + 1 || q.bottom <= r.top + 1)); }, sel);
  const names = () => p.evaluate(() => [...document.querySelectorAll('#me h2, #them h2')].map(e => e.textContent).join()), all = new Set(); for (let i = 0; i < 5; i++) { const q = await names(); all.add(q.split(',')[0]); ok(`${name}: ${q} fits`, await inside('#pick button, #pick p, #pick h2') && await apart('#me, #mid, #them')); await p.locator('#me .step').last().tap(); }
  ok(`${name}: Twelve is locked at first`, !all.has('Twelve') && all.size === 5, [...all].join()); await p.locator('#room').tap(); ok(`${name}: the room changes`, (await p.locator('#room').textContent()) !== 'The clock room'); while ((await names()).split(',')[0] !== 'Vane') await p.locator('#me .step').last().tap();
  await p.locator('#go').tap(); await G(p, () => { window.__wound.brains = [null, null]; }); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 9000 });
  const c = await G(p, () => { const { home, buttons, pauseAt } = window.__wound.ctl; return { home, buttons, pauseAt }; }), x0 = await G(p, () => window.__wound.m.f[0].x);
  await touch('touchStart', [{ ...c.home, id: 1 }]); await touch('touchMove', [{ x: c.home.x + 50, y: c.home.y, id: 1 }]); await p.waitForTimeout(450); const x1 = await G(p, () => window.__wound.m.f[0].x); ok(`${name}: thumb right walks right`, x1 > x0 + 20, `${x0 | 0} to ${x1 | 0}`);
  ok(`${name}: four buttons, none touching, all on screen`, c.buttons.length === 4 && c.buttons.every((a, i) => a.x + a.r <= Math.max(vw, vh) && a.y + a.r <= Math.min(vw, vh) && c.buttons.every((b, j) => i >= j || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1)), c.buttons.map(b => b.b).join());
  { const q = c.buttons.find(b => b.b === 'q'), x1 = await G(p, () => window.__wound.m.f[0].x); await touch('touchStart', [{ x: q.x, y: q.y, id: 9 }]); await touch('touchEnd', []); await p.waitForTimeout(420); const x2 = await G(p, () => window.__wound.m.f[0].x); ok(`${name}: the dash button dashes`, x2 - x1 > 50, `${Math.round(x2 - x1)}`); }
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
  const p = await open(b, { viewport: { width: 1440, height: 810 } }); await p.locator('#duo').click(); await p.locator('#go').click(); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 9000 });
  const a = await G(p, () => window.__wound.m.f.map(f => f.x)); await p.keyboard.down('d'); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(300); await p.keyboard.up('d'); await p.keyboard.up('ArrowLeft'); const z = await G(p, () => window.__wound.m.f.map(f => f.x)); ok('two players: both walk in', z[0] > a[0] && z[1] < a[1]);
  await p.keyboard.press(','); await p.waitForTimeout(80); ok('two players: right side swings', await G(p, () => window.__wound.m.f[1].state === 'move')); await p.keyboard.press('Escape'); ok('Escape pauses', await p.locator('#pause').isVisible()); await p.context().close();
}
{
  const w = await webkit.launch(), p = await open(w, { ...devices['iPhone 15 landscape'] }); await p.locator('#solo').tap(); await p.locator('#go').tap(); await p.waitForFunction(() => window.__wound.m.phase === 'fight', null, { timeout: 15000 });
  // Let the computer play both sides to the very end, fast.
  const end = await G(p, () => { const w = window.__wound; let n = 0; w.m.f[0].hp = 30; while (w.mode === 'fight' && n++ < 60000) { if (n % 23 === 0) w.ctl.hit[0].add(['w', 'k'][n % 2]); w.step(); } w.render(); return { n, mode: w.mode }; }); ok('Safari engine: a match plays to the end', end.mode === 'over', JSON.stringify(end)); await p.waitForTimeout(200); await p.screenshot({ path: 'shots/qa-safari-over.png' });
  await p.locator('#over button').first().tap(); await p.waitForTimeout(200); ok('Safari engine: rematch starts', await G(p, () => window.__wound.mode === 'fight')); await w.close();
}
{
  // The whole climb: win every floor, leave halfway, come back, reach the end, unlock Twelve.
  const p = await open(b, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await p.waitForFunction(() => window.__wound.stage.has('heart'), null, { timeout: 20000 });
  const text = q => p.locator(q).innerText(), main = q => p.locator(`${q} button`).first().tap(), win = who => p.evaluate(who => { const w = window.__wound; w.brains = [null, null]; let n = 0; while (w.mode === 'fight' && n++ < 9000) { const f = w.m.f[1 - who]; if (w.m.phase === 'fight' && f.state === 'free') { f.hp = Math.min(f.hp, 1); f.low = false; const a = w.m.f[who]; a.x = f.x - a.face * 70; w.m.f[who].steam = 100; if (a.state === 'free') { a.set('move'); a.move = a.spec.moves.S; } } w.step(); } return w.mode; }, who);
  await p.locator('#climb').tap(); await p.locator('#go').tap(); const met = [];
  for (let f = 0; f < 5; f++) {
    met.push(await text('#card h2')); ok(`climb: floor ${f + 1} card fits`, await p.evaluate(() => [...document.querySelectorAll('#card *')].every(e => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1; }))); await main('#card');
    if (f === 1) { await win(1); ok('climb: losing keeps your place', (await text('#over')).includes('Your place is saved')); await main('#over'); }
    ok(`climb: floor ${f + 1} won`, (await win(0)) === 'over', (await text('#over h2'))); if (f === 0) { await p.reload(); await p.waitForFunction(() => window.__wound?.stage.has('heart')); await p.waitForTimeout(300); ok('climb: remembered after closing the game', (await text('#climb')) === 'Keep climbing'); await p.locator('#climb').tap(); } else if (f < 4) await main('#over');
  }
  ok('climb: five different fighters, Twelve last', new Set(met).size === 5 && met[4] === 'Twelve', met.join()); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/qa-ending.png' }); ok('climb: the ending shows', (await text('#over')).includes('The clock is wound') && (await text('#over')).includes('Twelve now'));
  await p.locator('#over button').last().tap(); await p.locator('#solo').tap(); const seen = []; for (let i = 0; i < 6; i++) { seen.push(await text('#me h2')); await p.locator('#me .step').last().tap(); } ok('climb: Twelve can be played now', seen.includes('Twelve'), seen.join()); await p.context().close();
}
ok('no errors', !errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exitCode = bad ? 1 : 0;
