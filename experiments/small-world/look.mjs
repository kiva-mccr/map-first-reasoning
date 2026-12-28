// When a look proves the map wrong: did it have the lesson and choose badly, or is a lesson missing? If one is missing, somebody picks the
// sentence that leads to what was seen, and it becomes a lesson on trial, as in src/helper.js.
import { engineText } from '../engine-2.16.mjs';

export function load() {
  const src = engineText(), more = src.replace('within, seenLines, put };', 'within, seenLines, put, fitsLines, shapeOf, namesIn, saysNew, mark };'); if (more === src) throw new Error('the engine no longer gives out its memory this way');
  const E = new Function(more + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, solveSteps, later, isRight, startThread, needsMet, shuffled, chance, lower, hash };')(); Object.assign(E.SET, { fill: 'memory', starter: 'all' }); return E;
}

/* The story as the memory sees it, with every happening named, and what the memory can work out from it in two rounds. */
function pool(E, map, p) {
  const { MEM } = E, lines = MEM.seenLines(E.startThread(p).lines).filter(l => l.kind !== 'ask').map(l => ({ ...l, kind: l.kind === 'told' ? 'event' : l.kind })), given = [...lines], ask = MEM.shapeOf(p);
  for (let go = 0; go < 2; go++) { const now = [...lines]; for (const q of MEM.memoryOf(map).patterns.values()) if (E.T[q.t].makes === 'fact' && MEM.trusted(q)) for (const { by } of MEM.fitsLines(q, now, ask)) { const text = MEM.saysNew(q.t, by); if (!lines.some(l => l.text === text)) lines.push({ n: lines.length + 1, kind: 'fact', text }); } }
  return { given, all: lines };
}
/* Every sentence a step could write from the story that says what was seen. Whether it is true is not known here. */
export function candidates(E, p, lines, seen) {
  const { MEM } = E, words = [...new Set(lines.flatMap(l => l.text.match(/the (?:(?:red|blue|green|white) )?[a-z]+/g) ?? [])), ...MEM.namesIn(p)], out = [], about = /the (\w+)(?: in| now| first)?\?$/.exec(p.ask)[0].replace(/(?: in| now| first)?\?$/, '');
  const add = (t, by, from) => out.push({ t, by, from, sentence: MEM.put(E.T[t].text, by).replace(/^./, c => c.toUpperCase()) }), facts = lines.filter(l => l.kind === 'fact');
  if (/^the /.test(seen)) for (const a of facts) for (const b of facts) if (a !== b && MEM.within(about, a.text) && MEM.within(seen, b.text)) add('follows', { 'fact 1': a.text, 'fact 2': b.text, 'new fact': `${about} is in ${seen}` }, [a, b]);
  for (const t of Object.values(E.T)) {
    const blanks = Object.entries(t.blanks); if (t.makes !== 'fact' || blanks.length > 3 || blanks.some(([, b]) => b[0] !== 'copy') || t.triggers.length && !t.triggers.some(w => lines.some(l => MEM.within(w, l.text)))) continue;
    const go = (i, by) => {
      if (i < blanks.length) { for (const w of words) if (!Object.values(by).includes(w)) go(i + 1, { ...by, [blanks[i][0]]: w }); return; }
      const says = MEM.saysNew(t.id, by); if (!MEM.within(seen, says) || !MEM.within(about, says)) return; const from = sources(MEM, Object.values(by), lines); if (from) add(t.id, by, from);
    }; go(0, {});
  }
  return out;
}
/* One or two lines that hold every word. Of two pairs, the one whose lines share more, so that they belong together, then the newer one. */
function sources(MEM, words, lines) {
  let best = null, top = 0; const holds = l => words.filter(w => MEM.within(w, l.text)), has = new Map(lines.map(l => [l, holds(l)]));
  for (const a of lines) for (const b of lines) { if (b.n < a.n) continue; const all = new Set([...has.get(a), ...has.get(b)]); if (all.size < words.length) continue;
    const one = a === b, score = (one ? 100 : has.get(a).length + has.get(b).length) * 1e4 + a.n + b.n; if (score > top) { top = score; best = one ? [a] : [a, b]; } }
  return best;
}
/* What a look teaches. pick(list, p, lines) chooses one of the candidates or null. Returns what happened, for the count. */
export async function lookBack(E, map, th, pick) {
  const { MEM } = E, p = th.puzzle, seen = MEM.low(p.answer), { given, all } = pool(E, map, p), about = MEM.low(p.ask).match(/the (\w+)/)[0];
  if (all.some(l => l.kind === 'fact' && MEM.within(seen, l.text) && MEM.within(about, l.text))) return { is: 'chose badly' };
  const list = candidates(E, p, given, seen); if (!list.length) return { is: 'nothing fits' };
  const c = await pick(list, p, given); if (!c) return { is: 'no reply' };
  const [made] = MEM.teach(MEM.memoryOf(map), [{ t: c.t, by: c.by, from: c.from, ask: MEM.shapeOf(p), names: MEM.namesIn(p), puzzle: p.id, trial: true }]);
  return { is: made ? 'lesson' : 'known already', lesson: made && MEM.inWords(made), sentence: c.sentence };
}

/* Who picks. luck: any of them. pretend: the true one, but by luck a share of the times. */
export const luck = rnd => list => list[Math.floor(rnd() * list.length)];
export const pretend = (truths, wrong, rnd) => (list, p, lines) => { if (rnd() < wrong) return luck(rnd)(list); const key = by => JSON.stringify(Object.entries(by).sort()); return list.find(c => truths(c.t, lines).some(by => key(by) === key(c.by))) ?? luck(rnd)(list); };
/* A real LLM. It reads the story, the question and what was seen, and may only write one of the sentences. */
export const asked = ask => async (list, p) => {
  const quote = s => JSON.stringify(s), said = await ask([{ role: 'system', content: 'You read a short story and explain the answer to a question. Reply with the one sentence that is true in the story and explains the answer.' },
    { role: 'user', content: `Story: ${p.story.map(l => l[0]).join(' ')}\nQuestion: ${p.ask}\nAnswer: ${p.answer}\nWhich of these sentences is true and explains the answer?\n${list.map(c => '- ' + c.sentence).join('\n')}` }], 'root ::= ' + [...new Set(list.map(c => c.sentence))].map(quote).join(' | '));
  return list.find(c => c.sentence === said.trim()) ?? null;
};
