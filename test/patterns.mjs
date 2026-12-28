// The patterns in how a map thinks, which only the 3D picture uses: node test/patterns.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const P = new Function(read('views/patterns.js') + '\nreturn ThoughtPatterns;')();
const E = new Function(
  read('src/engine.js') + '\nreturn { SET, PRACTICE, HELD, newMap, saveMap, loadMap, runPass, solve };'
)();

/* Two habits put in by hand come out again, and nothing comes out of too little. */
const made = {};
for (const [asks, links] of [
  ['abcdef', ['s>1', '1>2', '2>9']],
  ['uvwxyz', ['s>5', '5>6', '6>9']]
])
  for (const a of asks)
    links.forEach((l, i) => {
      made[`who ${a}|${l}`] = 5 + i;
    });
const two = P.find(made);
const sides = two
  .filter(p => p.share > 0.05)
  .map(p =>
    Object.keys(p.links)
      .filter(l => p.links[l] > 0.3)
      .sort()
      .join()
  );
assert.ok(
  sides.every(s => s === '' || !(/1>2|2>9/.test(s) && /5>6|6>9/.test(s))),
  sides.join(' and ')
);
assert.deepEqual(P.find({ 'who|s>1': 4 }), []);
assert.deepEqual(P.find({}), []);
assert.ok(Math.abs(two.reduce((n, p) => n + p.share, 0) - 1) < 1e-9);

/* A real map: the same count gives the same patterns, and each keeps its place while the map learns on. */
{
  const m = E.newMap(3);
  E.runPass(m, E.PRACTICE, {});
  assert.equal(m.taken, undefined, 'off, nothing is counted');
}
E.SET.patterns = 'on';
const map = E.newMap(3);
const how = {};
const alike = (a, b) => {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (const l of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[l] ?? 0;
    const y = b[l] ?? 0;
    ab += x * y;
    aa += x * x;
    bb += y * y;
  }
  return ab / Math.sqrt(aa * bb);
};
for (let i = 0; i < 4; i++) E.runPass(map, E.PRACTICE, how);
const was = P.find(map.taken);
assert.equal(was.length, 6);
assert.deepEqual(P.find(map.taken), was);
for (let i = 0; i < 2; i++) E.runPass(map, E.PRACTICE, how);
const next = P.find(map.taken, was);
next.forEach((p, i) =>
  assert.ok(
    alike(p.links, was[i].links) > 0.8,
    `pattern ${i + 1} stays itself (${alike(p.links, was[i].links).toFixed(2)})`
  )
);
const names = P.name(next, ask => ({ [ask.split(' ')[0]]: 1, all: 0.1 }))
  .map(p => p.name)
  .filter(n => n !== 'Mixed');
assert.equal(new Set(names).size, names.length, 'no two share a name');

/* The count is saved with the map, steers nothing, and is not touched by puzzles that must not teach. */
const again = E.loadMap(E.saveMap(map));
assert.deepEqual(again.taken, map.taken);
const bare = E.loadMap(E.saveMap(map));
delete bare.taken;
E.runPass(again, E.PRACTICE, how);
E.runPass(bare, E.PRACTICE, how);
delete again.taken;
delete bare.taken;
assert.equal(E.saveMap(again), E.saveMap(bare));
const still = JSON.stringify(map.taken);
E.solve(map, E.HELD('mix')[0], { learning: false });
assert.equal(JSON.stringify(map.taken), still);

/* Trunks: every step has a home, and every way starts and ends at the right hub, by way of others only. */
const at = Object.fromEntries(
  Array.from({ length: 25 }, (_, i) => ['n' + i, [100 * Math.sin(i * 7), 100 * Math.cos(i * 3), 100 * Math.sin(i * 5)]])
);
const ids = Object.keys(at);
const { lobes, way } = P.trunks(ids, id => at[id]);
assert.equal(lobes.length, 6);
assert.deepEqual(lobes.flat().sort(), [...ids].sort());
for (const a of ids)
  for (const b of ids) {
    const w = way(a, b);
    assert.ok(
      lobes[w[0]].includes(a) && lobes[w.at(-1)].includes(b) && new Set(w).size === w.length,
      `${a} to ${b}: ${w}`
    );
  }
console.log('Patterns: all checks pass.');
