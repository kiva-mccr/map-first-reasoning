// The four ideas, alone and together, with a stand-in for the LLM: maps practise, then think about puzzles never practised.
// node trial.mjs <maps> <first seed> "<arm/arm>" [pack seed] [start: nothing|philosophy|noend] [told: plain|loose] [passes]
// An arm is off, or switches joined by +: cards, same, board, mean, gate, hold, record2, and no-sort,
// no-further, no-left or no-about to leave out one sign, no-rest for only the sign "left". "noend" has philosophy's lessons without the step
// "Nothing left in the story changes this".
import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { standIn } from '../../test/lifeline.mjs';
import { never } from '../made-up/held.mjs';
import { FALSE, judge, world } from '../made-up/truth.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { engine } from './engine.mjs';
import { loosely } from './loose.mjs';

const now = steps => {
  const r = steps.next();
  if (!r.done) throw new Error('No LLM here');
  return r.value;
};
const asks = t => (t.asks ?? []).reduce((n, a) => n + (a.requests || 0), 0);
export const setUp = (E, arm, start) => {
  const on = arm.split('+');
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on' });
  Object.assign(E.SET, { lessons: start === 'nothing' ? 'off' : 'on', unused: start === 'philosophy' ? 'on' : 'off' });
  for (const k of ['cards', 'same', 'board']) E.SET[k] = on.includes(k) ? 'on' : 'off';
  E.SET.signs = on.find(x => /^(mean|gate|hold|record)/.test(x)) ?? 'off';
  E.SET.blind = on.find(x => x.startsWith('no-'))?.slice(3) ?? '';
};
export function why(E, th) {
  if (E.isRight(th)) return 'right';
  if (th.answer === null) return 'no answer';
  const rest = E.restedOn(th);
  const W = world(th.puzzle);
  const claims = th.lines.filter(l => l.template && rest.has(l.n) && !['answer', 'event', 'settled'].includes(l.template));
  if (claims.some(l => FALSE.has(judge(W, th.puzzle, l.template, Object.fromEntries(l.fillers.map(f => [f.blank, f.words])))))) return 'false thought';
  const held = th.lines.some(l => l.template && l.kind !== 'answer' && E.lower(l.sentence).includes(E.lower(th.puzzle.answer)));
  return held ? 'wrong fact used' : 'stopped too early';
}
export default function run({ arm, seed, pack, start, told, passes }) {
  const E = engine();
  setUp(E, arm, start);
  const map = E.newMap(seed);
  const how = { help: true, back: true, teacher: standIn(E, 0.3) };
  const list = [...E.PRACTICE, ...(start === 'nothing' ? [] : E.THINKING.puzzles)];
  let calls = 0;
  for (let i = 0; i < passes; i++) for (const p of E.shuffled(list, seed, i)) calls += asks(now(E.solveSteps(map, p, how)));
  const res = never(pack).map((p, i) => {
    const q = told === 'loose' ? loosely(p) : p;
    map.puzzlesSeen = 1e6 + i;
    const t = now(E.solveSteps(map, q, { ...how, learning: false }));
    const th = t.first ?? t;
    return { family: p.family, thinking: !!p.thinking, why: why(E, th), asks: asks(t), steps: th.hops.length };
  });
  const share = (l, f) => mean(l.map(x => +f(x)));
  const out = { right: share(res, x => x.why === 'right') };
  out['right, older kinds'] = share(res.filter(x => !x.thinking), x => x.why === 'right');
  if (res.some(x => x.thinking)) out['right, thinking kinds'] = share(res.filter(x => x.thinking), x => x.why === 'right');
  for (const w of ['stopped too early', 'wrong fact used', 'false thought', 'no answer']) out[w] = share(res, x => x.why === w);
  out['LLM calls a puzzle'] = mean(res.map(x => x.asks));
  out['LLM calls in practice, a puzzle'] = calls / passes / list.length;
  out['steps a puzzle'] = mean(res.map(x => x.steps));
  for (const f of new Set(res.map(x => x.family))) out['- ' + f] = share(res.filter(x => x.family === f), x => x.why === 'right');
  if (seed % 1000 === 1 && map.signs) out.signs = map.signs;
  return out;
}
if (isMainThread && process.argv[1]?.endsWith('trial.mjs')) {
  const [, , n, first, arms, pack = 70001, start = 'philosophy', told = 'plain', passes = 3] = process.argv;
  const names = arms.split('/');
  never(+pack);
  const jobs = names.flatMap(arm => Array.from({ length: +n }, (_, i) => ({ arm, seed: +first + i, pack: +pack, start, told, passes: +passes })));
  const res = await pool(import.meta.url, jobs);
  const of = Object.fromEntries(names.map((a, i) => [a, res.slice(i * n, (i + 1) * n)]));
  if (process.env.SAVE) {
    mkdirSync(new URL('results/', import.meta.url), { recursive: true });
    writeFileSync(new URL(`results/${process.env.SAVE}.json`, import.meta.url), JSON.stringify(of, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
  }
  console.log(''.padEnd(33) + names.map(a => a.slice(-17).padEnd(18)).join(''));
  for (const k of Object.keys(res[0]).filter(k => k !== 'signs')) {
    const x = / a puzzle/.test(k) ? 1 : 100;
    const d = x === 1 ? 2 : 1;
    const cells = names.map((a, i) => {
      const by = of[a].map((r, j) => x * (r[k] - of[names[0]][j][k]));
      return (x * mean(of[a].map(r => r[k]))).toFixed(d) + (i ? ` (${mean(by) >= 0 ? '+' : ''}${mean(by).toFixed(d)}±${margin(by).toFixed(d)})` : '');
    });
    console.log(k.padEnd(33) + cells.map(c => c.padEnd(18)).join(''));
  }
  if (process.env.SIGNS) for (const a of names) if (of[a][0].signs) console.log(a, Object.entries(of[a][0].signs).filter(([k]) => /answer$|settled$/.test(k)).map(([k, v]) => `${v[0].toFixed(2)} ${v[1]}/${v[2].toFixed(0)} ${k}`).sort().join('\n'));
}
