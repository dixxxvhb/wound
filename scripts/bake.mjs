// Paints the background layers into public/art. Run after changing art/paint.js. Usage: node scripts/bake.mjs [name starts with]
import { chromium } from 'playwright'; import { createServer } from 'vite'; import { writeFileSync, mkdirSync } from 'node:fs';
const s = await createServer({ server: { port: 5197 }, logLevel: 'error' }); await s.listen();
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); mkdirSync('public/art', { recursive: true });
await p.goto('http://localhost:5197/art/bake.html'); await p.waitForFunction(() => window.ready);
for (const [name, call, q] of [['city', 'P.city()', 0.86], ['wall', 'P.wall()', 0.88], ['floor', 'P.floor()', 0.86], ['cog1', `P.cog(86,28,6,['#4a2110','#1d0c06','#d07a34'])`, 0.86], ['cog2', `P.cog(56,20,5,['#7a3a18','#351608','#f0a04c'])`, 0.86], ['cog3', `P.cog(34,14,4,['#a8571f','#5a270f','#ffc470'])`, 0.86],
  ['works-far', 'P.worksFar()', 0.8], ['works-wall', 'P.worksWall()', 0.84], ['works-floor', `P.ground('works')`, 0.82], ['roofs-far', 'P.roofsFar()', 0.82], ['roofs-wall', 'P.roofsWall()', 0.86], ['roofs-near', 'P.roofsNear()', 0.84], ['roofs-floor', `P.ground('roofs')`, 0.82], ['heart-far', 'P.heartFar()', 0.82], ['heart-wall', 'P.heartWall()', 0.84], ['heart-floor', `P.ground('heart')`, 0.82], ['ring', 'P.ring()', 0.86]].filter(([n]) => !process.argv[2] || n.startsWith(process.argv[2]))) {
  const d = await p.evaluate(([c, q]) => { const P = window.P; return eval(c).toDataURL('image/webp', q); }, [call, q]); const buf = Buffer.from(d.split(',')[1], 'base64'); writeFileSync(`public/art/${name}.webp`, buf); console.log(name, (buf.length / 1024 | 0) + ' KB');
}
await b.close(); await s.close();
