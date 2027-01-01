// Lets the map practise on read facts and answer. node score.mjs <practice facts> <test facts> [practice puzzles] [nights] [true]
import { table, share } from './common.mjs';
import { load } from './files.mjs';
import { practise, think, thread, HOW } from './map.mjs';
import { dream, DREAM } from './dream.mjs';
const [practice, test, many = 1e9, nights = 0, truth] = process.argv.slice(2); DREAM.nights = +nights; DREAM.sure = 0.3;
for (const s of (process.env.SET ?? '').split(',').filter(Boolean)) { const [k, v] = s.split('='); HOW[k] = +v; }
const of = p => ({ ...p, facts: truth === 'true' ? p.true : p.facts });
const train = load(practice).slice(0, +many).map(of), list = load(test).map(of), map = dream(practise(train), train);
const done = list.map(p => ({ ...p, r: think(map, p.facts, p.ask) }));
console.log(`practised ${train.length}, nights ${nights}, steps ${map.steps.size}:`, table(done, p => p.hops, p => p.r.answer === p.answer), '| said nothing', share(done.map(p => +(p.r.answer === null))));
if (process.env.SHOW) for (const p of done.filter(p => p.r.answer !== p.answer).slice(0, +process.env.SHOW)) console.log('\n' + p.hops, p.story, '\nQ', p.question, 'right:', p.answer, 'said:', p.r.answer, '\nread:', p.facts.map(f => f.join('|')).join('; '), '\ntrue:', p.true.map(f => f.join('|')).join('; '), '\n' + thread(p.r).join('\n'));
