/* The map at work while the LLM writes. It practises on the stories this LLM has read so far, then thinks about the newest one:
   while the LLM reads, the story it just finished, and later the question the LLM is answering itself. Only for watching:
   the scores come from queue.mjs. Knows nothing about the page: draw(view) gets everything to show. */
import { factsOf, known } from '../ask.mjs';
import { asSentence, practise, think } from '../map.mjs';
import { caseOf, GROUP, heldOut, levels, shareRight } from './how-sure.mjs';
import { PRACTISED } from './queue.mjs';

export const PACE = { step: 900, whole: 14000, rest: 5000 };
const AGAIN = 10; // new stories before the map practises again
const MARKS = [25, 50, 100, 150, 200, 250, 300, 400, 500]; // stories read at which its progress is measured

/* The thoughts of an answer as lines. level says how often answers as sure as a thought were right. */
export function linesOf(r, level) {
  const used = new Set(), walk = f => { if (f && !used.has(f)) { used.add(f); f.from?.forEach(walk); } };
  walk(r.last);
  const often = f => { const l = level?.(f.sure); return l ? ` (${Math.round(l.share)}%)` : ''; };
  return r.notes.map(f => ({ read: !f.from, used: used.has(f), text: f.from ? `So ${asSentence(f)}, because ${f.from.map(asSentence).join(' and ')}.${often(f)}` : `${asSentence(f)}.` }));
}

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
  const withFacts = (llm, l) => l.map(p => ({ ...p, facts: facts(llm, p) })).filter(p => p.facts);
  const tests = [...parts.keys()].filter(p => list[parts.get(p)[0]].part === 'test' && p.hops > PRACTISED), counts = new Map();
  /* How often this LLM's map is right, by how sure it is, on questions it did not practise on. Short questions are counted on practice
     stories, longer ones on the other long test questions read so far. Only for showing: no map learns from it. */
  async function measured(llm, p) {
    const m = counts.get(llm.id) ?? { marks: [], short: [], n: 0, long: new Map(), map: null };
    counts.set(llm.id, m);
    const read = withFacts(llm, practice), { map } = mapFor(llm, p), rest = () => wait(0);
    for (const n of MARKS) if (n <= read.length && !m.marks.some(x => x.n === n)) m.marks.push({ n, share: shareRight(await heldOut(read.slice(0, n), rest)) });
    if (read.length >= MARKS[0] && (read.length - m.n >= AGAIN || (read.length === practice.length && m.n < read.length))) { m.short = await heldOut(read, rest); m.n = read.length; }
    if (m.map !== map) { m.map = map; m.long.clear(); }
    const long = p.hops > PRACTISED;
    if (long) for (const t of withFacts(llm, tests)) if (!m.long.has(t.id)) m.long.set(t.id, caseOf(map, t));
    const cases = long ? [...m.long.values()].filter(c => c.p.id !== p.id) : m.short.filter(c => c.p.id !== p.id);
    return { marks: m.marks, long, level: levels(cases), n: cases.filter(c => c.said).length, enough: cases.filter(c => c.said).length >= GROUP };
  }
  async function play({ llm, p }) {
    const { n, map } = mapFor(llm, p), how = await measured(llm, p), r = think(map, facts(llm, p), p.ask);
    const head = { llm: llm.name, p, practised: n, of: practice.length, how }, lines = linesOf(r, how.level);
    const pause = Math.min(PACE.step, PACE.whole / Math.max(1, lines.length));
    for (let i = 1; i <= lines.length; i++) { draw({ ...head, lines: lines.slice(0, i), end: null }); await wait(pause); }
    draw({ ...head, lines, end: { answer: r.answer, right: r.answer === p.answer } });
    await wait(PACE.rest);
  }
  /* Shows this question next, unless it is being shown already. Only the newest one waits. */
  async function see(llm, p) {
    if (p === last?.p && llm === last.llm || !facts(llm, p)) return;
    next = last = { llm, p };
    if (busy) return;
    busy = true;
    try { while (next) { const job = next; next = null; await play(job); } }
    finally { busy = false; }
  }
  return { see, measured };
}
