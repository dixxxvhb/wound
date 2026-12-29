// Every move as a strip of frames, to judge the poses. Usage: node scripts/strips.mjs vane|juno|sol|odile|wren|twelve
import { chromium } from 'playwright';
const who = process.argv[2] || 'vane', b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage(); p.on('pageerror', e => console.log(e.message));
await p.goto('http://localhost:5195/'); await p.waitForTimeout(500);
const d = await p.evaluate(async who => {
  const { Match, NONE } = await import('/src/sim.ts'), { FighterArt } = await import('/src/art.ts'); const { SPECS } = await import('/src/cast.ts'), ids = ['W0', 'W1', 'W2', 'W3', 'FW', 'BW', 'DW', 'K', 'K2', 'K3', 'FK', 'BK', 'DK', 'H', 'S', 'FS', 'AW', 'AS', 'AK'].filter(i => SPECS[who].moves[i]), big = SPECS[who].size > 1 ? 0.55 : 0.72;
  const N = 9, cw = 190, ch = 176, c = document.createElement('canvas'); c.width = N * cw; c.height = ids.length * ch; const x = c.getContext('2d'); x.fillStyle = '#e89a4c'; x.fillRect(0, 0, c.width, c.height);
  ids.forEach((id, r) => {
    const m = new Match(who, who, 1); while (m.phase !== 'fight') m.step(NONE, NONE); const f = m.f[0]; m.f[1].x = 480; f.x = -300; const art = new FighterArt(f); for (let i = 0; i < 30; i++) { m.step(NONE, NONE); art.step(); }
    f.set('move'); f.move = f.spec.moves[id]; if (f.move.air) { f.y = 30; f.vy = 7; } if (id[0] === 'P') f.broken = 999; const x0 = f.x, T = f.move.air ? 24 : f.move.total;
    let k = 0; const at = Array.from({ length: N }, (_, i) => Math.round(1 + (i / (N - 1)) * Math.min(T - 1, (f.move.hits.at(-1)?.to ?? f.move.shoot?.at ?? 14) + 9)));
    for (let t = 1; t <= T && k < N; t++) { m.stop = 0; m.step(NONE, NONE); art.step(); while (at[k] === t) { x.save(); x.beginPath(); x.rect(k * cw, r * ch, cw, ch); x.clip(); x.translate(k * cw + 78, r * ch + ch - 14); x.scale(big, big); x.fillStyle = '#7a3a19'; x.fillRect(-150, 0, 400, 40); x.translate(-x0 - (f.x - x0) * 0.7, 0); art.draw(x, 1.4, x0 + 300); art.ribbons(x); x.restore(); x.fillStyle = '#200'; x.font = '12px sans-serif'; x.fillText((k ? '' : id + ' ') + t, k * cw + 4, r * ch + 14); k++; } }
  }); return c.toDataURL('image/png');
}, who);
const { writeFileSync } = await import('node:fs'); writeFileSync(`shots/strip-${who}.png`, Buffer.from(d.split(',')[1], 'base64')); await b.close();
