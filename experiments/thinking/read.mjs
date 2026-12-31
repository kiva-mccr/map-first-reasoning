// Lets the LLM read puzzles into facts. node read.mjs <puzzles.json> <facts.json>, with PORT and ANSWERS as in ../reading/llm.mjs.
import { llm } from '../reading/llm.mjs';
import { read, factsOf, known, pieces, readSpace, SPACE_FACTS, spaceFactsOf } from './ask.mjs';
import { load, save } from './files.mjs';
const [from, to, ways, piece = 0] = process.argv.slice(2), { ask, stats } = llm(+(process.env.SLOTS ?? 4)), both = ways === "both", began = Date.now();
const space = async story => spaceFactsOf((await Promise.all(pieces(story, +piece).map(([now]) => ask(readSpace(now), SPACE_FACTS, 60)))).join('\n'));
const facts = async story => ways === 'space' ? space(story) : known(factsOf((await Promise.all(pieces(story, +piece).map(([now, before]) => ask(read(now, both, before), '', 400)))).join('\n')), story);
const out = await Promise.all(load(from).map(async p => ({ ...p, facts: await facts(p.story) })));
save(to, out);
console.log(to, out.length, 'words', stats.words, 'cut', stats.cut, 'seconds', Math.round((Date.now() - began) / 1000));
