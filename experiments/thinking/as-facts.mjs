// Puts the read facts in the place of the story, so the LLM can answer from exactly what the map gets. node as-facts.mjs <facts.json> <out.json>
import { load, save } from './common.mjs';
import { asSentence } from './map.mjs';
const [from, to] = process.argv.slice(2);
save(to, load(from).map(p => ({ ...p, story: p.facts.map(([who, word, whom]) => asSentence({ who, word, whom }) + '.').join('\n') })));
