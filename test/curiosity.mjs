// Curiosity: a step hardly tried for this kind of question gets an extra pull, only while practising. node
// test/curiosity.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, PRACTICE, HELD, newMap, saveMap, loadMap, runPass, solve, options, startThread, mistakeKey };'
)();
const how = { back: true, slips: 'mixed', repeat: 'check' };
const on = { ...how, curious: 1 };
const strengths = (m, p, more) => Object.fromEntries(E.options(m, E.startThread(p), more).map(o => [o.id, o.strength]));

/* Off, no trace is left. */
assert.equal(E.SET.curious, 0);
const off = E.newMap(3);
E.runPass(off, E.PRACTICE, how);
assert.ok(!E.saveMap(off).includes('"tried"'));

/* The pull halves after one try, and is gone in a test and on a puzzle that is held back. */
const p = E.PRACTICE[0];
const m = E.newMap(3);
const plain = strengths(m, p, {});
const id = Object.keys(plain)[0];
const key = E.mistakeKey(p, 'start>' + id);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
near(strengths(m, p, { curious: 1 })[id], plain[id] + 1);
m.tried = { [key]: 1 };
near(strengths(m, p, { curious: 1 })[id], plain[id] + 0.5);
m.tried[key] = 3;
near(strengths(m, p, { curious: 1 })[id], plain[id] + 0.25);
assert.deepEqual(strengths(m, p, { curious: 1, learning: false }), plain);
const held = E.HELD('mix')[0];
assert.deepEqual(strengths(m, held, { curious: 1 }), strengths(m, held, {}));

/* A curious map tries more, and it goes on exactly the same after saving and loading. */
const curious = E.newMap(3);
const dull = E.newMap(3);
const used = m => Object.values(m.links).filter(l => l.uses).length;
for (let i = 0; i < 4; i++) {
  E.runPass(curious, E.PRACTICE, on);
  E.runPass(dull, E.PRACTICE, how);
}
assert.ok(used(curious) > used(dull) * 1.1, `${used(curious)} links tried, against ${used(dull)}`);
const again = E.loadMap(E.saveMap(curious));
assert.deepEqual(again.tried, curious.tried);
E.runPass(again, E.PRACTICE, on);
E.runPass(curious, E.PRACTICE, on);
assert.equal(E.saveMap(again), E.saveMap(curious));
console.log('Curiosity: all checks pass.');
