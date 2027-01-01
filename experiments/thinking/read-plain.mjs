// The LLM reads puzzles the short way. node read-plain.mjs <puzzles.json> <facts.json> <plain|copied> [sentences at a time], with PORT and ANSWERS as in ../reading/llm.mjs.
import { llm } from '../reading/llm.mjs';
import { known, pieces } from './ask.mjs';
import { load, save } from './files.mjs';
import { plainOf, readPlain } from './plain.mjs';
const [from, to, form, piece = 1] = process.argv.slice(2), { ask, stats } = llm(+(process.env.SLOTS ?? 4)), began = Date.now();
const facts = async story => {
  const said = await Promise.all(pieces(story, +piece).map(([now, before]) => ask(readPlain(form, now, before), '', 60)));
  const { facts, marks } = plainOf(said.join('\n'));
  return { facts: known(facts, story), marks: marks.filter(([who]) => story.includes(who)), said };
};
save(to, await Promise.all(load(from).map(async p => ({ ...p, ...(await facts(p.story)) }))));
console.log(to, 'words', stats.words, 'calls', stats.calls, 'cut', stats.cut, 'seconds', Math.round((Date.now() - began) / 1000));
