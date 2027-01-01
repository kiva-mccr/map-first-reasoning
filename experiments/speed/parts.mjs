// What both speed tests ask: 24 parts of Relay's own stories, in its own words. The same list for both, so they can be compared.
import { read } from '../../parts.mjs';
const R = new Function(read('src/engine.js') + read('src/relay.js') + '\nreturn RELAY;')();
const all = R.testStories(15).flatMap(p => R.pieces(p.story).map(([now, before]) => ({ facts: p.facts, say: R.readRequest(now, before) })));
const last = q => q.say.at(-1).content;
export const PARTS = {
  head: all[0].say.slice(0, -1),
  warm: last(all[5]),
  list: Array.from({ length: 24 }, (_, i) => all[Math.floor((i * all.length) / 24)]).map(q => ({ last: last(q), facts: q.facts.map(f => f.join('|')) })),
};
