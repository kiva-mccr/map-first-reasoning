// Answers the questions from nothing, from the story, or from a file of facts. node answer.mjs <data> <part> <stories> <out.json> nothing story <facts.json ...>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { llm } from './llm.mjs';
import { stories } from './stories.mjs';
import { answer } from './prompts.mjs';
const [, , data, part, many, out, ...from] = process.argv, { ask } = llm(8), list = stories(data, part).slice(0, +many);
const all = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}, pc = a => (100 * a.filter(Boolean).length / a.length).toFixed(1);
for (const f of from) {
  const facts = /json$/.test(f) ? new Map(JSON.parse(readFileSync(f, 'utf8')).map(d => [d.id, d.facts.join('\n')])) : null, t0 = Date.now();
  const kind = facts ? 'facts' : f, got = [];
  const left = list.map((s, i) => [s, i]);      // eight stories at a time, each in its own slot, so a story is read once for its four questions
  await Promise.all(Array.from({ length: 8 }, async (_, slot) => {
    while (left.length) { const [s, i] = left.shift(); for (const [q, x] of s.questions.entries()) got[i * 4 + q] = (await ask(answer(kind, facts ? facts.get(s.id) : s.text, x), 'root ::= [A-D]', 2, false, slot)).trim(); }
  }));
  const qs = list.flatMap(s => s.questions), ok = qs.map((x, i) => got[i] === x.right), name = f.split('/').pop().replace('.json', '');
  all[name] = got; writeFileSync(out, JSON.stringify(all));
  console.log(name.padEnd(24), 'all', pc(ok), 'one sentence', pc(ok.filter((_, i) => !qs[i].several)), 'several', pc(ok.filter((_, i) => qs[i].several)), 'n', ok.length, 'seconds', Math.round((Date.now() - t0) / 1000));
}
process.exit(0);
