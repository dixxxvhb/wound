# Wound

A 2D steampunk fighting game for a phone or a keyboard. Five fighters, four rooms, two minutes a round, and a climb to the top of the clock. No accounts, no ads, no timers, nothing to buy.

- `src/sim.ts` the fight itself, 60 steps a second, knows nothing about drawing. `src/moves.ts` the first two fighters and how a move is built, `src/cast.ts` the other three: poses, timing, damage. `src/words.ts` everything they say, their move lists, and the climb. `src/skeleton.ts` 3D poses flattened to a side view. `src/ragdoll.ts` falls. `src/ai.ts` the computer opponent, which presses the same buttons a person does.
- `src/art.ts` the fighters, `src/stage.ts` the rooms, each with its own clock, `src/fx.ts` sparks and steam, `src/hud.ts` gauges and thumb controls, `src/audio.ts` sound made on the spot.
- `art/paint.js` paints the background; run `node scripts/bake.mjs` after changing it.

`npm test` checks that every attack can land, the blocking rules, combos, and about 136 whole computer fights (balance prints at the end). `npm run dev` (port 5195), then `node scripts/strips.mjs vane` lays every move out frame by frame in `shots/`. `npm run build && npm run preview`, then `node scripts/qa.mjs [url]` plays it with thumbs, keys and Safari's engine. `bash scripts/deploy.sh` puts it live.

Adding a fighter: a stance and moves in `cast.ts` (and its id in `ORDER`), a drawing in `art.ts`, words in `words.ts`, an icon in `hud.ts`. The tests pick up every move on their own.
