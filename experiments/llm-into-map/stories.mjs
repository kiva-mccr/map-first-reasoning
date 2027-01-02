// The stories of the trials: the escape rooms in their looser wording, and the older puzzles.
import { readFileSync } from 'node:fs';
const puzzles = f => JSON.parse(readFileSync(new URL(`../../packs/${f}.json`, import.meta.url), 'utf8')).puzzles;
const slim = (group, told) => p => ({ id: p.id, group, family: p.family, held: p.held, told: told(p), ask: p.ask, answer: p.answer, trap: p.trap });
// The older puzzles are in plain lines. Sums are left out: in this project code works them out, never an LLM.
export const rooms = [
  ...puzzles('escape-rooms-1').map(slim('rooms', p => p.told)),
  ...[...puzzles('harder-puzzles-1'), ...puzzles('thinking-puzzles-1')].filter(p => p.family !== 'count').map(slim('older', p => p.story.map(l => l[0]).join(' ')))
];
if (new Set(rooms.map(r => r.id)).size !== rooms.length) throw new Error('two stories share a name');
