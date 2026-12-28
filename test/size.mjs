// What an answer costs: steps a puzzle and links in use. node test/size.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const E = new Function(
  read('src/engine.js') + read('src/size.js') + '\nreturn { PRACTICE, newMap, solve, linksInUse, stepsIn, costSays };'
)();
const map = E.newMap(1);
assert.equal(E.linksInUse(map), 0, 'a new map has used nothing');
const seen = { one: 0, back: 0 };
for (const p of E.PRACTICE) {
  const t = E.solve(map, p, { back: true, slips: 'mixed' });
  if (!t.first) {
    assert.equal(E.stepsIn(t), t.hops.length);
    seen.one++;
    continue;
  }
  const kept = t.first.hops.filter(h => t.hops.includes(h)).length;
  assert.equal(E.stepsIn(t), t.first.hops.length + t.hops.length - kept);
  if (kept) seen.back++;
}
assert.ok(seen.one && seen.back, 'both kinds of puzzle came up');
const used = E.linksInUse(map);
assert.ok(used > 0 && used < Object.keys(map.links).length);
Object.values(map.links).find(l => l.uses).cut = true;
assert.equal(E.linksInUse(map), used - 1, 'a link switched off does not count');
assert.equal(E.costSays({ steps: 5.24, links: 1204 }), '5.2 steps a puzzle, 1,204 links in use.');
assert.equal(E.costSays({ all: 1 }), '', 'points from older pages have none');
console.log('PASS steps a puzzle and links in use');
