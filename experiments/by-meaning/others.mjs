// Sentences written by other people: the bAbI "where is it" stories (Weston and others, 2015).
import { E } from './lines.mjs'; import { follows } from './scorers.mjs'; import { match } from './whole.mjs'; import { mean } from '../self-improving/pool.mjs';
/* These puzzles mark every line as a fact. A line in a known wording is marked the way that wording is in the practice stories. */
const tag = s => / (picked up|went to|put down) the /.test(s) ? 'question' : 'fact', score = await follows('MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33'), ps = [...E.SHORT, ...E.FRESH].filter(p => /babi2-/.test(p.id)), said = new Map(), then = [];
for (const p of ps) { const now = await match(p.story.map(([s]) => s), score, undefined, x => said.set(x.line, x.said)); then.push({ ...p, id: p.id + '-then', story: now.map(l => [l, tag(l)]) }); }
for (const [a, b] of new Map([...said].map(([a, b]) => [a.replace(/^\w+/, 'X').replace(/the \w+/, 'the T'), [a, b]])).values()) console.log('  ', a, '->', a === b ? '(left)' : b);
E.SET.fill = 'memory'; const maps = [1, 2, 3, 4, 5, 6].map(s => { const m = E.newMap(s); E.MEM.teach(E.MEM.memoryOf(m), E.PRACTICE.flatMap(E.MEM.examplesFrom)); for (let i = 0; i < 15; i++) E.runPass(m, E.PRACTICE); return m; });
for (const [n, l] of [['as written', ps.map(p => ({ ...p, id: p.id + '-now', story: p.story.map(([l]) => [l, tag(l)]) }))], ['matched', then]]) console.log(n, l.length, 'puzzles, right', mean(maps.map(m => mean(l.map(p => +E.isRight(E.solve(m, p, { learning: false })))))).toFixed(2));
