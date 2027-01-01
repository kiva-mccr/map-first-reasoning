/* The map at work while the LLM writes. It practises on the stories this LLM has read so far, then thinks about the newest one:
   while the LLM reads, the story it just finished, and later the question the LLM is answering itself. Only for watching:
   the scores come from queue.mjs. Knows nothing about the page: draw(view) gets everything to show. */
import { factsOf, known } from '../ask.mjs';
import { asSentence, practise, think } from '../map.mjs';

export const PACE = { step: 900, whole: 14000, rest: 5000 };
const AGAIN = 10; // new stories before the map practises again

export function liveMap({ list, state, draw, wait = ms => new Promise(go => setTimeout(go, ms)) }) {
  const parts = new Map(), maps = new Map();
  list.forEach((r, i) => { if (r.kind === 'read') parts.set(r.p, [...(parts.get(r.p) ?? []), i]); });
  const practice = [...parts.keys()].filter(p => list[parts.get(p)[0]].part === 'practice');
  let next = null, busy = false, last = null;

  const facts = (llm, p) => {
    const said = parts.get(p).map(i => state[llm.id].replies[i]);
    return said.includes(undefined) ? null : known(factsOf(said.join('\n')), p.story);
  };
  /* A map that never practised on the story it is about to think about. */
  function mapFor(llm, p) {
    const had = maps.get(llm.id), read = practice.filter(x => x !== p && facts(llm, x));
    if (had && (read.length - had.n < AGAIN && read.length < practice.length || read.length === had.n)) return had;
    const now = { n: read.length, map: practise(read.map(x => ({ ...x, facts: facts(llm, x) }))) };
    maps.set(llm.id, now);
    return now;
  }
  async function play({ llm, p }) {
    const { n, map } = mapFor(llm, p), r = think(map, facts(llm, p), p.ask), used = new Set();
    const walk = f => { if (f && !used.has(f)) { used.add(f); f.from?.forEach(walk); } };
    walk(r.last);
    const head = { llm: llm.name, p, practised: n, of: practice.length };
    const lines = r.notes.map(f => ({ read: !f.from, used: used.has(f), text: f.from ? `So ${asSentence(f)}, because ${f.from.map(asSentence).join(' and ')}. (${Math.round(100 * f.sure)}% sure)` : `${asSentence(f)}.` }));
    const pause = Math.min(PACE.step, PACE.whole / Math.max(1, lines.length));
    for (let i = 1; i <= lines.length; i++) { draw({ ...head, lines: lines.slice(0, i), end: null }); await wait(pause); }
    draw({ ...head, lines, end: { answer: r.answer, right: r.answer === p.answer } });
    await wait(PACE.rest);
  }
  /* Shows this question next, unless it is being shown already. Only the newest one waits. */
  return async function see(llm, p) {
    if (p === last?.p && llm === last.llm || !facts(llm, p)) return;
    next = last = { llm, p };
    if (busy) return;
    busy = true;
    try { while (next) { const job = next; next = null; await play(job); } }
    finally { busy = false; }
  };
}
