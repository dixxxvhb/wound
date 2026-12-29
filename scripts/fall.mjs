// A knockout as a sheet of frames.
import { chromium } from 'playwright'; import { writeFileSync } from 'node:fs';
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:5195/'); await p.waitForTimeout(900);
const d = await p.evaluate(() => {
  const w = window.__wound; window.requestAnimationFrame = () => 0; const s = document.createElement('canvas'); s.width = 1688; s.height = 390 * 4; const x = s.getContext('2d'), cv = document.getElementById('c'); let k = 0;
  const run = (atk, dir) => { w.begin(); w.brains = [null, null]; while (w.m.phase !== 'fight') w.step(); const [a, z] = w.m.f; a.x = -40; z.x = 40; z.hp = 4; z.set('move'); z.move = z.spec.moves.S; if (dir) w.ctl.held[0].add(dir); w.ctl.hit[0].add(atk); w.step(); w.ctl.clear(); let n = 0; while (w.m.phase !== 'ko' && n++ < 80) w.step(); for (const at of [4, 26, 12, 16]) { for (let i = 0; i < at; i++) { w.step(); w.m.stop = 0; } w.render(); x.drawImage(cv, (k % 2) * 844, (k / 2 | 0) * 390, 844, 390); k++; } };
  run('k', 'l'); run('w', 'l'); return s.toDataURL('image/jpeg', 0.85);
}); writeFileSync('shots/fall.jpg', Buffer.from(d.split(',')[1], 'base64')); await b.close();
