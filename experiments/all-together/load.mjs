// The plain scripts of this trial as one object, for Node. The page puts the same files in place.
import { readFileSync } from 'node:fs';
import { source as first } from '../llm-into-map/load.mjs';
export const source = [first, ...['wordings.js', 'parts.js', 'all.js'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))].join('\n');
export const ALL = new Function(`${source}
return { runAll, pools, PARTS, goThrough, moments, remember, newMemory, recall, sound, plain, readThought, problem, makeBrain, isAnswer, READ, ANSWER, ENDED, sentences };`)();
