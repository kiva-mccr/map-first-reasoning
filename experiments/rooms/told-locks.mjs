// The loosely told rooms with locks and with an order: an LLM reads them into plain lines, and also answers them alone.
// Both times it first sees the same four practice rooms, for reading with their plain lines, for answering worked out.
// node told-locks.mjs <seeds of the rooms> <short|held> <most rooms of a kind> <out.json>, with PORT and ANSWERS as in ../reading/llm.mjs
import { writeFileSync } from 'node:fs';
import { engine } from '../relay-add-on/engine.mjs';
import { llm } from '../reading/llm.mjs';
import { roomsOf } from './look.mjs';

const KINDS = ['opens', 'first', 'opensFirst'];
const [seeds, size, most, out] = process.argv.slice(2);
const TELL = `Say what the sentence tells as one short, plain line, in one of these forms:
"The red key opens the box."
"The coin is in the box."
"The red key is on the shelf."
"To ring the bell, you need to cut the wire."
"It is too late to cut the wire after you ring the bell."`;
/* Only lines in those forms can be written. */
const FORMS = String.raw`root ::= line
line ::= thing (" opens the " word | " is in the " word | " is on the " word) "." | "To " act ", you need to " act "." | "It is too late to " act " after you " act "."
thing ::= "The " word (" " word)?
word ::= [a-z]{1,12}
act ::= word (" " word){1,5}`;
const SAY = 'Work it out in a few short sentences. Then end with a line that says "Answer:" and the answer.';
const practice = ['opens', 'first'].flatMap(f => roomsOf('pack').filter(p => !p.held && p.family === f && p.size === 2).slice(0, 2));
/* The joins behind the right answer, in words, from the worked steps of the practice room. */
function worked(p) {
  const by = new Map(p.table.map(r => [r[1], r]));
  const last = p.table.filter(r => r[0] === 'follows' && r[4].true && /opens the door$|^you need to .+ before /i.test(r[2]['new fact'][0])).find(r => r[2]['new fact'][0].includes(p.answer) && (p.family !== 'opens' || p.story.some(l => l[0].toLowerCase().startsWith(p.answer + ' is on '))));
  const said = [];
  const walk = label => {
    const r = by.get(label);
    if (!r) return;
    r[4].from.forEach(walk);
    const [a, b, c] = ['fact 1', 'fact 2', 'new fact'].map(k => r[2][k][0]);
    const s = `${a[0].toUpperCase() + a.slice(1)}, and ${b}, so ${c}.`;
    if (!said.includes(s)) said.push(s);
  };
  walk(last[1]);
  return `${said.join('\n')}\nAnswer: ${p.answer}`;
}
const q = p => `${p.told}\n\n${p.ask}\n\n${SAY}`;
const shots = (ask, reply) => practice.flatMap(p => [{ role: 'user', content: ask(p) }, { role: 'assistant', content: reply(p) }]);
const count = {};
const shown = new Set(practice.map(p => p.id));
const rooms = roomsOf(seeds).filter(p => KINDS.includes(p.family) && (size === 'held' ? p.held : !p.held && !shown.has(p.id)) && (count[p.family] = (count[p.family] ?? 0) + 1) <= +most);
const { plain } = engine();
const bare = s => plain(s).replace(/^(the|you must|you need to) /, '');
const { ask } = llm(4);
/* One sentence at a time. "The tin is locked." belongs to the next one, and the first only says where the story is set. */
const sentences = p => p.told.replace(/^.*?\. /, '').replace(/ is locked\. /g, ' is locked, ').split(/(?<=\.) /);
const reading = practice.flatMap(p => sentences(p).flatMap((s, i) => [{ role: 'user', content: s }, { role: 'assistant', content: p.story[i][0] }]));
const told = Object.fromEntries(
  await Promise.all(rooms.map(async p => [p.id, await Promise.all(sentences(p).map(s => ask([{ role: 'system', content: TELL }, ...reading, { role: 'user', content: s }], FORMS, 60)))]))
);
writeFileSync(out, JSON.stringify(told));
const thinking = shots(q, worked);
const alone = await Promise.all(
  rooms.map(async p => {
    const text = await ask([...thinking, { role: 'user', content: q(p) }], '', 500);
    return { id: p.id, family: p.family, want: p.answer, text, said: text.slice(text.toLowerCase().lastIndexOf('answer:') + 7).trim() };
  })
);
for (const f of KINDS) {
  const l = rooms.filter(p => p.family === f);
  if (!l.length) continue;
  const all = l.flatMap(p => p.story.map(s => told[p.id].includes(s[0])));
  const a = alone.filter(r => r.family === f);
  console.log(`${f}: ${l.length} rooms, ${Math.round((100 * all.filter(Boolean).length) / all.length)}% of the lines read, LLM alone right in ${a.filter(r => bare(r.said) === bare(r.want)).length}`);
}
writeFileSync(out.replace('.json', '-alone.json'), JSON.stringify(alone));
if (process.env.SHOW) {
  console.log(practice.map(worked).join('\n\n'));
  for (const p of rooms.slice(0, 6)) console.log('\n', p.id, '\nmissed', p.story.map(s => s[0]).filter(s => !told[p.id].includes(s)), 'added', told[p.id].filter(s => !p.story.some(l => l[0] === s)), '\n' + alone.find(a => a.id === p.id).text, '| want', p.answer);
}
