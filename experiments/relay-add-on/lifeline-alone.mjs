// Lifeline without +Relay on the family questions: the story as it stands, and the LLM fills a blank when the map is stuck.
// node lifeline-alone.mjs <folder with what was read> <how many of each test> <part/parts> <out.json>, with PORT and ANSWERS
import { llm } from '../reading/llm.mjs';
import { load, save } from '../thinking/files.mjs';
import { engine, sentencesOf } from './engine.mjs';

const [folder, each, part, out] = process.argv.slice(2);
const [nth, of] = part.split('/').map(Number);
const E = engine();
Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: 'on', unused: 'on', board: 'on' });
const { ask, stats } = llm(1);
const map = E.newMap(201);
const own = [...E.PRACTICE, ...E.SHORT, ...E.THINKING.puzzles];
for (let i = 0; i < 2; i++) for (const p of E.shuffled(own, 201, i)) E.solve(map, p);
const res = [];
const list = [...load(`${folder}/test.json`).slice(0, +each), ...load(`${folder}/two-test.json`).slice(0, +each / 2.5)];
for (const [i, p] of list.entries()) {
  if (i % of !== nth) continue;
  map.puzzlesSeen = 1e5 + i;
  const q = { id: p.id, family: 'read', story: sentencesOf(p.text).map(s => [s, 'fact']), ask: p.question, answer: p.answer, held: 'story' };
  const th = await E.later(E.solveSteps(map, q, { help: true, learning: false }), (ms, grammar, max) => ask(ms, grammar ?? '', max ?? 80));
  res.push({ id: p.id, want: p.answer, said: th.answer, right: E.isRight(th), lines: th.lines.slice(q.story.length + 1).map(l => l.sentence) });
}
save(out, res);
console.log(part, res.filter(r => r.right).length, 'of', res.length, stats);
