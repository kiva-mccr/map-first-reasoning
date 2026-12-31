// The same LLM without a map. node alone.mjs <puzzles.json> <practice.json> <word|steps|careful|thinking> <examples> <out.json> [most words]
import { llm } from '../reading/llm.mjs';
import { alone, wordIn, MOST } from './ask.mjs';
import { even, table } from './common.mjs';
import { load, save } from './files.mjs';
const [from, practice, how, shown, to, most] = process.argv.slice(2), { ask, stats } = llm(+(process.env.SLOTS ?? 4)), began = Date.now();
const known = load(practice), words = [...new Set(known.map(p => p.answer))].sort(), examples = even(known, p => p.hops, Math.ceil(shown / 2), 3).slice(0, +shown);
const limit = +(most ?? MOST[how]);
const out = await Promise.all(load(from).map(async p => { const said = await ask(alone(p, words, examples, how !== 'word' && how), '', limit, how === 'thinking'); return { id: p.id, hops: p.hops, answer: p.answer, said, got: wordIn(said, words) }; }));
save(to, out);
console.log(how, shown, table(out, p => p.hops, p => p.got === p.answer), 'words', stats.words, 'cut', stats.cut, 'seconds', Math.round((Date.now() - began) / 1000));
