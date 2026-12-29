// The ways alone, without the map's own steps: how often each could answer, and how often it was right, after some rounds of practice.
import { readFileSync } from 'node:fs';
import { newMap, shuffled } from '../improver/mind.mjs';
import * as S from '../improver/story.mjs';
import { WAYS } from './ways.mjs';
const all = JSON.parse(readFileSync(process.env.PUZZLES, 'utf8')).puzzles.map((p, i) => ({ ...p, id: 'p' + i })).filter(p => p.role !== 'test');
const tr = [], te = [];
for (let k = 1; k <= 20; k++) { const l = shuffled(all.filter(p => p.task === k), 4242, k); te.push(...l.slice(0, 40)); tr.push(...l.slice(40, 90)); }
const map = newMap(1); let t = Date.now();
for (let r = 0; r < 3; r++) for (const p of shuffled(tr, 1, r)) WAYS.learn(map, p);
console.log('learn ms a puzzle', (Date.now() - t) / tr.length / 3, '| things', map.ways.key); t = Date.now();
const got = {};
for (const p of te) for (const o of WAYS.options(map, S.start(p) && Object.assign(S.start(p), { style: [] }))) { const r = ((got[o.id] ??= {})[p.task] ??= [0, 0]); r[1]++; if (S.isRight({ answer: o.f.text, puzzle: p })) r[0]++; }
console.log('think ms a puzzle', (Date.now() - t) / te.length);
for (const id in got) console.log(id.padEnd(18), Object.entries(got[id]).map(([k, [a, b]]) => `${k}:${a}/${b}`).join(' '));
if (process.env.WORDS) for (const [x, r] of Object.entries(map.ways.words)) console.log(x, r.n, (r.told / r.n).toFixed(2), Math.max(...Object.keys(r.in).map(f => r.in[f] / map.ways.asks[f])).toFixed(2), map.ways.thing[x] ? 'thing' : '');
