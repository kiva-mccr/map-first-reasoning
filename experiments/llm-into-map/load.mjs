// The plain scripts of this trial as one object, for Node. The page puts the same files in place.
import { readFileSync } from 'node:fs';
export const PARTS = ['think.js', 'mind.js', 'ask.js', 'trial.js'];
export const source = PARTS.map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
export const TRIAL = new Function(`${source}
return { goThrough, goWithMap, thinkRequest, readThought, isAnswer, sentences, things, signs, choose, teach, agree, newMind, moments, readKinds, readCorrection, runTrial, shares, SIDES, READ, ANSWER };`)();
