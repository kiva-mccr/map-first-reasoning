// With no habit nothing differs from src/, every lesson is well formed, and random steps can solve each puzzle. node check.mjs [final]
import assert from 'node:assert/strict';
import { read } from '../../parts.mjs';
import { engine } from './engine.mjs';
import { HABITS } from './habits.mjs';
import { choosing } from './puzzles.mjs';
const plain = new Function(read('src/engine.js') + '\nreturn { SET, MEM, PRACTICE, newMap, runPass };')(), none = engine(); Object.assign(plain.SET, { fill: 'memory', starter: 'all' });
const a = plain.newMap(5), b = none.start(5, false); plain.runPass(a, plain.PRACTICE); for (const p of none.shuffled(none.PRACTICE, 5, 0)) none.solve(b, p); assert.equal(JSON.stringify(a.links), JSON.stringify(b.links)); console.log('with no habit: same as src/');
const E = engine(Object.keys(HABITS)), map = E.start(1);
const luck = p => { let r = 0; const N = 150; for (let i = 0; i < N; i++) { const q = E.solve(Object.assign(map, { puzzlesSeen: i * 7 }), p, { learning: false, noise: 'fixed' }); r += E.isRight(q); } return r / N; };
E.SET.fixedNoise = 50;
const by = {}; for (const p of [...E.taught, ...choosing()]) (by[p.family + ' ' + (p.held || 'practice')] ??= []).push(luck(p));
for (const [k, l] of Object.entries(by)) console.log(k.padEnd(24), 'by luck', (100 * E.average(l)).toFixed(0) + '%', 'never solved', l.filter(x => !x).length, 'of', l.length);
