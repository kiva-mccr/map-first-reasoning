// An LLM puts the loosely told rooms into the plain lines the map knows, and also answers them alone, step by step.
// node read-told.mjs <seeds of the rooms, like pack,1> <short|held> <out.json> [most rooms of a kind], with PORT and ANSWERS as in ../reading/llm.mjs
// Only rooms in which things are moved.
import { writeFileSync } from 'node:fs';
import { engine } from '../relay-add-on/engine.mjs';
import { llm } from '../reading/llm.mjs';
import { roomsOf } from './look.mjs';

const TELL = `You put a story into short, plain sentences, one on each line, in the order of the story.
- Use only these forms: "The red key opens the box." "The coin is in the box." "Mary put down the red key in the bag." "Mary picked up the bag." "Mary went to the garden."
- If a sentence tells two things, write two lines. Carrying something to a place is picking it up, then going there.
- Always write names, never he, she, they or it.
- Leave out where the whole story is set.
- Use the plain words of the forms. Add nothing and leave nothing out.`;
const SHOWN = [
  [
    'You want to get out of a cold tower, and the only way is the gate. The red key is made for the gate. The box holds the red key. Only the blue key will open the box. Omar dropped the blue key into the bag. Lena took the bag along to the yard. Later Lena walked over to the barn. Ivo carried the tin to the shed.',
    'The red key opens the gate.\nThe red key is in the box.\nThe blue key opens the box.\nOmar put down the blue key in the bag.\nLena picked up the bag.\nLena went to the yard.\nLena went to the barn.\nIvo picked up the tin.\nIvo went to the shed.'
  ],
  [
    'This happened in an old mill. Pia tucked the red key into the box. Then Pia moved the red key into the bag. Omar came for the box and carried it to the yard. Without a word, Lena took hold of the bag. She was off to the barn.',
    'Pia put down the red key in the box.\nPia put down the red key in the bag.\nOmar picked up the box.\nOmar went to the yard.\nLena picked up the bag.\nLena went to the barn.'
  ]
];
const SAY = 'Work it out step by step in a few short sentences. Then end with a line that says "Answer:" and the answer in as few words as possible.';
const [seeds, size, out, most = 1e9] = process.argv.slice(2);
const { plain } = engine();
const { ask, stats } = llm(4);
const count = {};
const rooms = roomsOf(seeds).filter(p => (size === 'held' ? p.held : !p.held) && p.story.some(l => l[1] === 'question') && (count[p.family] = (count[p.family] ?? 0) + 1) <= +most);
const last = s => {
  const at = s.toLowerCase().lastIndexOf('answer:');
  return (at < 0 ? s.trim().split('\n').pop() : s.slice(at + 7)).replace(/\*/g, '').trim().split('\n')[0];
};
const shown = SHOWN.flatMap(([a, b]) => [{ role: 'user', content: a }, { role: 'assistant', content: b }]);
const told = Object.fromEntries(
  await Promise.all(
    rooms.map(async p => [p.id, (await ask([{ role: 'system', content: TELL }, ...shown, { role: 'user', content: p.told }], '', 300)).split('\n').map(s => s.trim()).filter(Boolean)])
  )
);
const sorted = l => [...l].sort().join('\n');
const same = rooms.filter(p => sorted(told[p.id]) === sorted(p.story.map(l => l[0])));
console.log(`${rooms.length} rooms, ${same.length} read without any slip, ${stats.words} words`);
writeFileSync(out, JSON.stringify(told));
if (process.env.SHOW) for (const p of rooms.filter(p => !same.includes(p)).slice(0, 5)) console.log('\n' + p.told + '\n--\n' + told[p.id].join('\n') + '\n--\n' + p.story.map(l => l[0]).join('\n'));
if (process.env.ALONE) {
  const bare = s => plain(s).replace(/^the /, '');
  const res = await Promise.all(rooms.map(async p => ({ id: p.id, family: p.family, want: p.answer, said: last(await ask([{ role: 'user', content: `${p.told}\n\n${p.ask}\n\n${SAY}` }], '', 500)) })));
  for (const f of new Set(res.map(r => r.family))) {
    const l = res.filter(r => r.family === f);
    console.log(`LLM alone, ${f}: ${l.filter(r => bare(r.said) === bare(r.want)).length} of ${l.length}`);
  }
  writeFileSync(out.replace('.json', '-alone.json'), JSON.stringify(res));
}
