// Is a mended thought also true, or right by luck? Judged by ../made-up/truth.mjs. node sound.mjs <maps> <first map>
import { standIn } from '../../test/lifeline.mjs';
import { FREE } from '../made-up/engine.mjs';
import { bads } from '../made-up/trial.mjs';
import { load, mend } from './look-back.mjs';
const [, , maps, first] = process.argv;
const free = new Set(FREE);
let n = 0;
let untrue = 0;
for (let seed = +first; seed < +first + +maps; seed++) {
  const E = load();
  const map = E.newMap(seed);
  const teacher = standIn(E, 0.3);
  for (let r = 0; r < 5; r++)
    for (const p of E.shuffled(E.PRACTICE, seed, r)) {
      const t = E.solve(map, p, { help: true, back: true, teacher });
      const end = r === 4 && !E.isRight(t) && mend(E, map, t);
      if (!end) continue;
      n++;
      untrue += bads(E, end, free).bad.size > 0;
    }
}
console.log(`${n} mended thoughts, ${untrue} hold a false claim`);
