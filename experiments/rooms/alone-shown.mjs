// The LLM alone on the loosely told rooms, after seeing four practice rooms worked out. The map has practised too, so this is the fairer comparison.
// node alone-shown.mjs <seeds of the rooms> <out.json>, with PORT and ANSWERS as in ../reading/llm.mjs
import { writeFileSync } from 'node:fs';
import { engine } from '../relay-add-on/engine.mjs';
import { llm } from '../reading/llm.mjs';
import { nowIn, roomsOf } from './look.mjs';

const [seeds, out] = process.argv.slice(2);
const SAY = 'Work it out in a few short sentences. Then end with a line that says "Answer:" and the room.';
const cap = s => s[0].toUpperCase() + s.slice(1);
const practice = roomsOf('pack').filter(p => !p.held && p.family === 'now').slice(0, 4);
/* Where the thing is, what has that, and where they are. */
function worked(p) {
  const now = nowIn(p.story.map(l => l[0]));
  const thing = /^Which room is (.+) in now/.exec(p.ask)[1];
  const bag = now.find(n => n[0] === thing)[1].split(' is in ')[1];
  const who = now.find(n => n[0] === bag)[1].split(' has ')[0];
  const room = now.find(n => n[0] === who)[1].split(' is in ')[1];
  if (room !== p.answer) throw new Error(p.id);
  return `${cap(thing)} was put in ${bag} last. ${who} took ${bag}. The last place ${who} went to is ${room}. So ${thing} is in ${room}.\nAnswer: ${room}`;
}
const q = p => `${p.told}\n\n${p.ask}\n\n${SAY}`;
const shown = practice.flatMap(p => [{ role: 'user', content: q(p) }, { role: 'assistant', content: worked(p) }]);
const rooms = roomsOf(seeds).filter(p => p.held && p.story.some(l => l[1] === 'question'));
const { plain } = engine();
const bare = s => plain(s).replace(/^the /, '');
const { ask } = llm(4);
const res = await Promise.all(
  rooms.map(async p => {
    const text = await ask([...shown, { role: 'user', content: q(p) }], '', 200);
    return { id: p.id, family: p.family, want: p.answer, text, said: text.slice(text.toLowerCase().lastIndexOf('answer:') + 7).trim() };
  })
);
for (const f of new Set(res.map(r => r.family))) {
  const l = res.filter(r => r.family === f);
  console.log(`LLM alone with examples, ${f}: ${l.filter(r => bare(r.said) === bare(r.want)).length} of ${l.length}`);
}
writeFileSync(out, JSON.stringify(res));
