// Reads puzzles with the switches of better.mjs. HOW_READ=tidy=1,reread=1 node read-better.mjs <puzzles.json> <facts.json> <practice as read.json>, with PORT and ANSWERS as in read.mjs.
import { llm } from '../reading/llm.mjs';
import { pairsOf, READ, readBetter } from './better.mjs';
import { load, save } from './files.mjs';
const [from, to, practice] = process.argv.slice(2), { ask, stats } = llm(+(process.env.SLOTS ?? 4)), began = Date.now();
for (const s of (process.env.HOW_READ ?? '').split(',').filter(Boolean)) READ[s.split('=')[0]] = +s.split('=')[1];
const pairs = pairsOf(load(practice)), count = { read: 0, who: 0, reread: 0 }, puzzles = load(from);
save(to, await Promise.all(puzzles.map(async p => ({ ...p, facts: await readBetter(p.story, ask, pairs, count) }))));
const each = n => (n / puzzles.length).toFixed(2);
console.log(process.env.HOW_READ ?? 'as before', `| ${puzzles.length} stories, asked per story: ${each(count.read)} to read, ${each(count.who)} for who is meant, ${each(count.reread)} to read again | newly written words ${stats.words} in ${stats.calls} replies, cut ${stats.cut}, ${Math.round((Date.now() - began) / 1000)} s`);
