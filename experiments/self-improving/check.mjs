// Quick checks: with every switch of this trial off the engine does exactly what version 2.4.2 does, the memory never reads a table,
// and a fix that is taken out leaves nothing behind.
import assert from 'node:assert/strict';
import { base, engine } from './engine.mjs';
const page = new Function(base() + '\nreturn { newMap, runPass, PRACTICE, isRight };')(), off = engine(), says = E => { const m = E.newMap(7); return [0, 1, 2].flatMap(() => E.runPass(m, E.PRACTICE)).map(t => t.lines.map(l => l.sentence).join('|')); };
assert.deepEqual(says(off), says(page), 'with the switches off nothing may differ');

const E = engine({ fill: 'memory' }); E.useMemory(E.teach(E.newMemory(), E.PRACTICE.flatMap(E.examplesFrom)));
const map = E.newMap(7), p = E.PRACTICE[60], blind = { ...p, id: p.id + '-blind', answer: '?' }; Object.defineProperty(blind, 'table', { get() { throw new Error('the memory read the table'); } });
E.solve(map, blind, { learning: false });

const run = fixes => { const m = E.newMap(9); m.fixes = fixes; return E.HARDER.slice(0, 40).map(q => E.solve(m, q, { learning: false }).lines.map(l => l.sentence).join('|')); };
const plain = run([]); assert.notDeepEqual(run([{ step: 'answer', when: 'unused', of: null, change: 'hold it back' }]), plain); assert.deepEqual(run([]), plain);
console.log('All three checks pass.');
