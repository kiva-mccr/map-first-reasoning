// Where wrong answers come from, before anything is changed. node diagnose.mjs <maps> <first seed> [pack seed]
import { isMainThread } from 'node:worker_threads';
import { engine } from '../made-up/engine.mjs';
import { never } from '../made-up/held.mjs';
import { world, judge, FALSE } from '../made-up/truth.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { pool } from '../self-improving/pool.mjs';
export default function run({ seed, pack }) {
  const E = engine(', startThread, options');
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: 'on', unused: 'on' });
  const now = g => { const r = g.next(); if (!r.done) throw new Error('asked'); return r.value; };
  const map = E.newMap(seed);
  const how = { help: true, back: true, teacher: standIn(E, 0.3) };
  const list = [...E.PRACTICE, ...E.THINKING.puzzles];
  for (let i = 0; i < 3; i++) for (const p of E.shuffled(list, seed, i)) now(E.solveSteps(map, p, how));
  return never(pack).map((p, i) => {
    map.puzzlesSeen = 1e6 + i;
    const t = now(E.solveSteps(map, p, { ...how, learning: false }));
    const th = t.first ?? t;
    const W = world(p);
    const rest = E.restedOn(th);
    const bad = th.lines.some(l => l.template && rest.has(l.n) && l.kind !== 'answer' && l.template !== 'event' && FALSE.has(judge(W, p, l.template, Object.fromEntries(l.fillers.map(f => [f.blank, f.words])))));
    // Could it have gone on? Oracle: from this thread without its answer, is there a true continuation to the right answer?
    const A = E.lower(p.answer);
    const held = th.lines.some(l => l.template && l.kind !== 'answer' && E.lower(l.sentence).includes(A));
    const why = E.isRight(th) ? 'right' : th.answer === null ? 'no answer' : bad ? 'false thought' : held ? 'right answer was in the thread' : 'stopped early';
    return { f: p.family, why, text: why === 'right' ? '' : th.lines.map(l => l.sentence).join(' / ') + ' => ' + p.answer };
  });
}
if (isMainThread) {
  const [, , n = 8, first = 1, pack = 70001] = process.argv;
  never(+pack);
  const res = (await pool(import.meta.url, Array.from({ length: +n }, (_, i) => ({ seed: +first + i, pack: +pack })))).flat();
  const whys = ['right', 'stopped early', 'right answer was in the thread', 'false thought', 'no answer'];
  const show = (name, l) => console.log(name.padEnd(12), whys.map(w => (100 * l.filter(x => x.why === w).length / l.length).toFixed(0).padStart(5)).join(''), l.length);
  console.log(whys.join(' | '));
  show('all', res);
  for (const f of new Set(res.map(x => x.f))) show(f, res.filter(x => x.f === f));
  for (const w of whys.slice(1)) { console.log('\n' + w); const l = res.filter(x => x.why === w); for (let i = 0; i < 9; i++) if (l.length) console.log(' -', l[Math.floor(i * l.length / 9)]?.f, l[Math.floor(i * l.length / 9)]?.text); }
}
