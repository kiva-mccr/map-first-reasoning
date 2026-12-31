// The same LLM without a map. node alone.mjs <puzzles.json> <practice.json> <word|steps|careful|thinking> <examples> <out.json> [most words]
import { llm } from '../reading/llm.mjs';
import { alone } from './ask.mjs';
import { even, load, save, table } from './common.mjs';
const [from, practice, how, shown, to, most] = process.argv.slice(2), { ask, stats } = llm(+(process.env.SLOTS ?? 4)), began = Date.now();
const known = load(practice), words = [...new Set(known.map(p => p.answer))].sort(), examples = even(known, p => p.hops, Math.ceil(shown / 2), 3).slice(0, +shown);
export const wordIn = (text, words) => {
  const end = text.split('</think>').at(-1), m = [...end.matchAll(/answer:?\**:?\s*\**\s*([a-z-]+)/gi)].map(x => x[1].toLowerCase()).filter(w => words.includes(w));
  return m.at(-1) ?? (end.toLowerCase().match(/[a-z]+(-in-law)?/g) ?? []).filter(w => words.includes(w)).at(-1) ?? null;
};
const limit = +(most ?? { word: 8, steps: 400, careful: 900, thinking: 3000 }[how]);
const out = await Promise.all(load(from).map(async p => { const said = await ask(alone(p, words, examples, how !== 'word' && how), '', limit, how === 'thinking'); return { id: p.id, hops: p.hops, answer: p.answer, said, got: wordIn(said, words) }; }));
save(to, out);
console.log(how, shown, table(out, p => p.hops, p => p.got === p.answer), 'words', stats.words, 'cut', stats.cut, 'seconds', Math.round((Date.now() - began) / 1000));
