// The LLM reads stories into facts, and every sentence once more by itself, so that "read again" has a reply at hand
// in practice. In a test, trial.mjs asks for a sentence once a map wants it.
// node read.mjs <questions.json> <out.json> [how many get every sentence read alone], with PORT and ANSWERS as in ../reading/llm.mjs. A reread only counts as a
// request when the map asks for it.
import { llm } from '../reading/llm.mjs';
import { factsOf, known, pieces, read } from '../thinking/ask.mjs';
import { load, save } from '../thinking/files.mjs';
import { tidy } from '../thinking/tidy.mjs';
import { sentencesOf } from './engine.mjs';

const [from, to, alone = 1e9] = process.argv.slice(2);
const { ask, stats } = llm(+(process.env.SLOTS ?? 4));
const began = Date.now();
const factsIn = async (now, before, whole) => known(factsOf(await ask(read(now, true, before), '', 400)), whole);
const out = await Promise.all(
  load(from).map(async (p, i) => {
    const text = tidy(p.story);
    const parts = await Promise.all(pieces(text, 3).map(([now, before]) => factsIn(now, before, text)));
    const facts = [...new Map(parts.flat().map(f => [f.join('|'), f])).values()];
    const again = {};
    if (i < +alone) await Promise.all(sentencesOf(text).map(async s => (again[s] = await factsIn(s, '', s))));
    return { ...p, text, read: facts, again, requests: parts.length };
  })
);
save(to, out);
console.log(`${from}: ${out.length} stories, ${stats.calls} new replies, ${stats.words} words, ${Math.round((Date.now() - began) / 1000)} s`);
