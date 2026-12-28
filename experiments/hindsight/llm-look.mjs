// An LLM looks back: it sees the story, the wrong thought and the right answer, says which line went wrong, and what should have stood there.
import { about, backTo } from './look-back.mjs';

const SYSTEM =
  'You read a story, a question, and the numbered steps somebody took to answer it. The answer they gave is wrong. The right answer is given too. You find the step where the thinking left the right path.';
/* Finished examples. Their stories are in no puzzle. */
const SHOWN = [
  {
    story: 'The pen is in the cup. The cup is in the tower.',
    ask: 'Which room holds the pen?',
    steps: ['So the answer is the cup.'],
    right: 'the tower',
    wrong: 1,
    list: [
      'Check: if not the pen is in the cup, then the pen is somewhere else.',
      'From the pen is in the cup and the cup is in the tower, it follows that the pen is in the tower.'
    ],
    better: 1
  },
  {
    story: 'Greta picked up the rope. Greta went to the mill. Otto went to the lake.',
    ask: 'Where is the rope?',
    steps: [
      'The event is: greta picked up the rope.',
      'The event is: greta went to the mill.',
      'The event is: otto went to the lake.',
      'So the answer is the lake.'
    ],
    right: 'the mill',
    wrong: 3,
    list: ['So the answer is the rope.', 'Greta has the rope and went to the mill, so the rope is in the mill.'],
    better: 1
  }
];
const where = x =>
  `Story: ${x.story}\nQuestion: ${x.ask}\nSteps:\n${x.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\nThe right answer is: ${x.right}.\nWhich step went wrong first?`;
const instead = x => `Which of these should step ${x.wrong} have been, to reach the right answer?\n${x.list.map((s, i) => `${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i]}. ${s}`).join('\n')}`;
const said = x => [
  { role: 'user', content: where(x) },
  { role: 'assistant', content: 'Step ' + x.wrong }
];
const seen = th => ({
  story: th.puzzle.story.map(([s]) => s).join(' '),
  ask: th.puzzle.ask,
  steps: th.hops.map(h => th.lines[h.line - 1].sentence),
  right: th.puzzle.answer
});
/* The number of the step it blames, from 0. A thought that ran out of steps has no last wrong line, but any step may
   still be the one. */
export async function blame(th, ask) {
  const x = seen(th);
  const r = await ask(
    [{ role: 'system', content: SYSTEM }, ...SHOWN.flatMap(said), { role: 'user', content: where(x) }],
    `root ::= "Step " (${x.steps.map((_, i) => `"${i + 1}"`).join(' | ')})`,
    8
  );
  return Number(r.match(/\d+/)?.[0] ?? x.steps.length) - 1;
}
/* Which of the sentences should have stood there. */
export async function better(th, i, list, ask) {
  if (list.length < 2) return list.length - 1;
  const x = { ...seen(th), wrong: i + 1, list: list.slice(0, 26) };
  const r = await ask(
    [
      { role: 'system', content: SYSTEM },
      ...SHOWN.flatMap(s => [
        ...said(s),
        { role: 'user', content: instead(s) },
        { role: 'assistant', content: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[s.better] }
      ]),
      ...said(x),
      { role: 'user', content: instead(x) }
    ],
    `root ::= ${x.list.map((_, k) => `"${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[k]}"`).join(' | ')}`,
    4
  );
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(r.trim()[0]);
}

/* ---- When the map lacks a step ----
   The steps its memory can't fill there, and the LLM writing one of them. It is told the right answer. */
export function unknown(E, map, th, i) {
  const s = backTo(E, th, i);
  const has = new Set(E.options(map, s).filter(o => o.filled).map(o => o.id));
  return E.options(map, s, { help: true })
    .filter(o => !o.filled && !has.has(o.id))
    .map(o => ({ id: o.id, sentence: E.T[o.id].text.replace(/\[([^\]]+)\]/g, '...') }));
}
export async function write(E, map, th, i, id, ask, teacher) {
  const s = backTo(E, th, i);
  const t = E.find(map, id);
  const steps = E.MEM.askModel(E.MEM.memoryOf(map), t, s, teacher ? { teacher } : {});
  let r = steps.next();
  while (!r.done) {
    const [messages, grammar] = r.value;
    const last = messages.at(-1);
    const told = { ...last, content: `${last.content}\n(The right answer to the question is: ${th.puzzle.answer}.)` };
    r = steps.next(await ask([...messages.slice(0, -1), told], grammar));
  }
  const calls = s.asks?.[0]?.requests ?? 0;
  if (!r.value || s.lines.some(l => E.lower(l.sentence) === E.lower(r.value.sentence))) return { calls, end: null };
  E.place(s, t, r.value, about());
  while (!s.done) {
    const h = E.hopSteps(map, s, {}).next();
    if (!h.done) throw new Error('No LLM here');
  }
  return { calls, end: s };
}
