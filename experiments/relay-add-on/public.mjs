// Public puzzles: the LLM first puts the story into short sentences the board can read, in order, then Lifeline thinks.
// node public.mjs <folder with babi/ and bbh/> <test|valid> <puzzles a kind> <maps> <out.json>, with PORT and ANSWERS as in
// ../reading/llm.mjs. Arms: read or plain story, happenings marked as such or all lines as facts, the LLM helping or not.
import { writeFileSync } from 'node:fs';
import { answersOf, babi, bbh, judge, sample } from '../public-puzzles/puzzles.mjs';
import { llm } from '../reading/llm.mjs';
import { engine, nowOf } from './engine.mjs';

const TELL = `You put a story into short, plain sentences, one on each line, in the order of the story.
- Use these forms wherever they fit: "Mary went to the garden." "Mary picked up the apple." "Mary put down the apple." "Mary gave the apple to Fred." "Mary is in the garden." "Mary is not in the garden."
- One person in each sentence. If two people do something together, write one sentence for each.
- Always write names, never he, she or they.
- Use the plain words of the forms: not travelled, moved, grabbed, got, took, dropped, left or discarded.
- Copy any sentence that fits none of the forms as it stands. Add nothing and leave nothing out.`;
const SHOWN = [
  ['Lena and Omar journeyed to the cellar.\nAfter that they moved to the attic.\nOmar grabbed the lamp there.\nOmar passed the lamp to Lena.', 'Lena went to the cellar.\nOmar went to the cellar.\nLena went to the attic.\nOmar went to the attic.\nOmar picked up the lamp.\nOmar gave the lamp to Lena.'],
  ['Foxes are afraid of owls.\nPia discarded the coin.\nThe shed is north of the barn.\nPia is no longer in the barn.', 'Foxes are afraid of owls.\nPia put down the coin.\nThe shed is north of the barn.\nPia is not in the barn.'],
  ['The story so far, only to know who is meant:\nIvo went to the yard.\n\nRewrite only this next part:\nThen he travelled to the barn.\nIvo got the rope there.\nNell moved to the shed.\nIvo left the rope.\nNell took the saw there.', 'Ivo went to the barn.\nIvo picked up the rope.\nNell went to the shed.\nIvo put down the rope.\nNell picked up the saw.']
];
const PART = 5; // lines read at a time
const readStory = text => [
  { role: 'system', content: TELL },
  ...SHOWN.flatMap(([a, b]) => [
    { role: 'user', content: a },
    { role: 'assistant', content: b }
  ]),
  { role: 'user', content: text }
];

const [data, split, each, maps, out] = process.argv.slice(2);
const E = engine();
Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: 'on', unused: 'on', board: 'on' });
const used = new Set([...E.SHORT, ...E.FRESH].map(p => p.story.map(s => s[0]).join('\n') + '|' + p.ask));
const all = [...babi(`${data}/babi/${split}.jsonl`, { used, mark: 'facts' }), ...(split === 'test' ? bbh(`${data}/bbh`, { mark: 'facts' }) : [])];
const list = sample(all, 10, 7, +each);
const right = judge(E.plain, answersOf(all));
const { ask, stats } = llm(4);
const grammarAsk = (ms, grammar, max) => ask(ms, grammar ?? '', max ?? 80);
/* bAbI stories from the validation part, only kinds whose answer always stands in the story. */
const pool = babi(`${data}/babi/valid.jsonl`, { used, mark: 'facts' });
const tests = new Set(list.map(p => p.text + p.ask));
const sayable = pool.filter(p => pool.every(q => q.kind !== p.kind || q.answerIn === 'in the story') && !tests.has(p.text + p.ask));
const extra = sample(sayable, +(process.env.EXTRA ?? 6), 11);
await Promise.all(
  [...list, ...extra].map(async p => {
    const all = p.story.map(s => s[0]);
    const said = (
      await Promise.all(
        Array.from({ length: Math.ceil(all.length / PART) }, (_, i) => {
          const now = all.slice(i * PART, (i + 1) * PART).join('\n');
          const before = all.slice(Math.max(0, i * PART - 2), i * PART).join('\n');
          return ask(readStory(before ? `The story so far, only to know who is meant:\n${before}\n\nRewrite only this next part:\n${now}` : now), '', 300);
        })
      )
    ).join('\n');
    p.told = said.split('\n').map(s => s.trim()).filter(Boolean);
    p.now = nowOf(p.told);
  })
);
console.log('read', list.length, 'stories,', stats.words, 'words');
const DOES = / (went to|picked up|put down|gave) /;
const marked = (lines, how) => lines.map(s => [s, how === 'facts' || !DOES.test(s) ? 'fact' : 'question']);
const school = [...E.PRACTICE, ...E.SHORT, ...E.THINKING.puzzles];
/* One lot of maps practises on the plain stories, the other on the read ones, both on the same extra stories. */
const asked = (p, from, mark) => ({
  id: `x-${p.id}-${from}-${mark}`,
  family: 'public',
  story: from === 'plain' ? p.story : marked(p.told, mark),
  ...(from === 'now' && { now: p.now }),
  ask: p.ask,
  answer: p.answer
});
const train = (from, mark) =>
  Array.from({ length: +maps }, (_, i) => {
    const map = E.newMap(101 + i);
    const all = [...school, ...extra.map(p => asked(p, from, mark))];
    for (let k = 0; k < +(process.env.PASSES ?? 5); k++) for (const p of E.shuffled(all, map.seed, k)) E.solve(map, p);
    return map;
  });
const res = {};
/* PART=1/4 does only the slow arms, for a quarter of the puzzles. */
const [nth, of] = (process.env.PART ?? '').split('/').map(Number);
const arms = [...(of ? [] : [['plain', 'facts'], ['read', 'facts'], ['read', 'doings'], ['now', 'facts'], ['now', 'doings']]), ...(process.env.HELP ? [['plain', 'facts', 'help'], ['now', process.env.HELP, 'help']] : [])];
const lots = {};
for (const [from, mark, help] of arms) {
  const name = [from, mark, help].filter(Boolean).join(' ');
  res[name] = [];
  const trained = (lots[from + mark] ??= train(from, mark));
  for (const map of help ? trained.slice(0, 1) : trained)
    for (const [i, p] of list.entries()) {
      if (of && i % of !== nth) continue;
      map.puzzlesSeen = 1e5 + i;
      const q = { ...asked(p, from, mark), held: 'story' };
      const th = help ? await E.later(E.solveSteps(map, q, { help: true, learning: false }), grammarAsk) : E.solve(map, q, { learning: false });
      res[name].push({ kind: p.kind, in: p.answerIn, want: p.answer, said: th.answer, right: right(p, th.answer), lines: th.lines.slice(q.story.length + 1).map(l => l.sentence) });
    }
  const l = res[name];
  const pc = f => ((100 * l.filter(x => f(x) && x.right).length) / l.filter(f).length).toFixed(0);
  console.log(name.padEnd(20), 'right', pc(() => true), '| answer in the story', pc(x => x.in === 'in the story'), '|', [...Map.groupBy(l, x => x.kind)].map(([k, v]) => k.split('.')[0].slice(0, 9) + ' ' + Math.round((100 * v.filter(x => x.right).length) / v.length)).join(', '));
}
/* The LLM alone, step by step, with the words of ../public-puzzles/alone.mjs. */
if (process.env.ALONE) {
  const SAY = 'Work it out step by step in a few short sentences. Then end with a line that says "Answer:" and the answer in as few words as possible.';
  const hint = p => (p.options ? ' The answer is one of the choices.' : p.kind.startsWith('10.') ? ' The answer is yes, no or maybe.' : p.answerIn === 'yes or no' ? ' The answer is yes or no.' : p.kind.startsWith('19.') ? ' The answer is two directions, such as "north, east".' : '');
  const last = s => {
    const at = s.toLowerCase().lastIndexOf('answer:');
    return (at < 0 ? s.trim().split('\n').pop() : s.slice(at + 7)).replace(/\*/g, '').trim().split('\n')[0];
  };
  res.alone = await Promise.all(
    list.map(async p => {
      const text = p.options ? `${p.text}\nChoices:\n${p.options.map((o, i) => `(${'ABC'[i]}) ${o}`).join('\n')}` : p.set === 'bAbI' ? `${p.text}\n\n${p.ask}` : p.text;
      const said = last(await ask([{ role: 'user', content: `${text}\n\n${SAY}${hint(p)}` }], '', 400));
      return { kind: p.kind, in: p.answerIn, want: p.answer, said, right: right(p, said) };
    })
  );
  const pc = l => ((100 * l.filter(x => x.right).length) / l.length).toFixed(0);
  console.log('LLM alone            right', pc(res.alone), '| answer in the story', pc(res.alone.filter(x => x.in === 'in the story')));
}
writeFileSync(out, JSON.stringify({ list: list.map(p => ({ id: p.id, told: p.told, text: p.text, ask: p.ask })), res }));
