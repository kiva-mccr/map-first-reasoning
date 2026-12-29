// Makes the map that the page can open: an improver goes through some lives, then builds one map for all twenty kinds.
// node page/train.mjs <built page> <out.json> <lives> <rounds> <seed>. It practises on the page's own puzzles, and the ones the page tests on are never practised.
import { readFileSync, writeFileSync } from 'node:fs'; import { handle } from './engine.mjs';
const [, , page, out, lives = 6, rounds = 500, seed = 1] = process.argv, data = JSON.parse(readFileSync(page, 'utf8').match(/<script type="application\/json" id="data">(.*?)<\/script>/s)[1]);
handle({ is: 'load', data, seed: +seed }); for (let i = 0; i < +lives; i++) { for (let r = 0; r < 60; r++) handle({ is: 'step' }); if (i + 1 < +lives) handle({ is: 'blank', part: (i + 1) % 2 }); }
let s = handle({ is: 'blank', part: 2 })[0]; for (let r = 0; r < +rounds; r++) { handle({ is: 'step' }); if ((r + 1) % 50 === 0) { const [x] = handle({ is: 'save' }); writeFileSync(out, x.text); console.log(r + 1, JSON.parse(x.text).curve.at(-1), Object.keys(JSON.parse(x.text).map.steps).length); } }
