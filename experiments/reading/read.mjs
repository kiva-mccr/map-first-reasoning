// Turns every story into facts. node read.mjs <data> <part> <stories> <plain|set|steps|free> <whole|pieces|chain> <out.json>
// PORT and ANSWERS as in llm.mjs.
import { writeFileSync } from 'node:fs';
import { llm } from './llm.mjs';
import { stories } from './stories.mjs';
import { FORM, FREE, fix, fixFree, read } from './prompts.mjs';
const [, , data, part, many, form, cut, out] = process.argv, { ask, stats } = llm(8), t0 = Date.now();
const PIECE = 4;      // sentences read at a time
function pieces(text) {
  const s = text.match(/[^.!?\n]+[.!?]*["')]*\s*/g) ?? [text], list = [];
  for (let i = 0; i < s.length; i += PIECE) list.push([s.slice(0, i).join('').trim(), s.slice(i, i + PIECE).join('').trim()]);
  return list;
}
const tidy = said => [...new Set(said.split('\n').map(l => l.replace(/^[-*\d.) ]+(?=[A-Za-z])/, '').trim()).filter(Boolean))];
async function facts(text) {
  if (form === 'steps' || form === 'free') { const lines = await plain(text); return tidy((await Promise.all(lines.map(l => form === 'free' ? ask(fixFree(l), FREE, 60) : ask(fix(l), FORM, 60)))).join('\n')); }
  return plain(text, form, form === 'set' ? FORM : '');
}
async function plain(text, way = 'plain', grammar = '') {
  const ms = read[way]();
  if (cut === 'whole') return tidy(await ask([...ms, { role: 'user', content: text }], grammar, 700));
  if (cut === 'chain') {      // piece by piece in one talk, so the LLM sees the facts it already wrote
    const said = [], talk = [...ms];
    for (const [, now] of pieces(text)) { talk.push({ role: 'user', content: now }); const reply = (await ask(talk, grammar, 220)).trim(); said.push(reply); talk.push({ role: 'assistant', content: reply }); }
    return tidy(said.join('\n'));
  }
  const parts = await Promise.all(pieces(text).map(([before, now]) => ask([...ms, { role: 'user', content: before ? `The story so far, only to know who is meant:\n${before}\n\nWrite the facts of this next part only:\n${now}` : now }], grammar, 220)));
  return tidy(parts.join('\n'));
}
const list = stories(data, part).slice(0, +many), done = await Promise.all(list.map(async s => ({ id: s.id, facts: await facts(s.text) })));
writeFileSync(out, JSON.stringify(done, null, 1));
console.log(out, 'facts a story', (done.reduce((n, d) => n + d.facts.length, 0) / done.length).toFixed(1), 'words written', stats.words, 'cut off', stats.cut, 'seconds', Math.round((Date.now() - t0) / 1000)); process.exit(0);
