// A pretend LLM for the small world: writes a true sentence for the step the map picked, from the lines in the thread, and gets a share
// of them wrong, always the same ones. For the pack's puzzles it is the stand-in of test/lifeline.mjs, which reads their tables.
import { standIn } from '../../test/lifeline.mjs';

/* Every true sentence the step can write from these lines. */
export function truths(id, lines) {
  const out = [], hit = re => lines.flatMap(l => { const m = re.exec(l.text); return m ? [{ n: l.n, m }] : []; });
  const did = lines.flatMap(l => { const e = l.kind === 'event' && /^(\w+) (picked up|put down|went to|gave) (the \w+)(?: to (\w+))?$/.exec(l.text); return e ? [{ n: l.n, who: e[1], did: e[2], what: e[3], to: e[4] }] : []; });
  const has = [...did.filter(e => e.did === 'picked up').map(e => ({ n: e.n, at: e.n, who: e.who, what: e.what })), ...did.filter(e => e.did === 'gave').map(e => ({ n: e.n, at: e.n, who: e.to, what: e.what })), ...hit(/^(\w+) has (the \w+)$/).map(({ n, m }) => ({ n, at: did.findLast(e => e.did === 'gave' && e.to === m[1] && e.what === m[2])?.n ?? n, who: m[1], what: m[2] }))];
  const trip = (who, before = 1e9) => did.findLast(e => e.did === 'went to' && e.who === who && e.n < before);
  if (id === 'carries') for (const h of has) { const w = trip(h.who); if (w && w.n > h.at && !did.some(e => e.n > h.at && e.what === h.what && ['put down', 'gave'].includes(e.did))) out.push({ X: h.who, thing: h.what, place: w.what }); }
  if (id === 'stays') for (const e of did) if (e.did === 'put down') { const w = trip(e.who, e.n); if (w) out.push({ X: e.who, thing: e.what, place: w.what }); }
  if (id === 'gets' || id === 'hadit') for (const e of did) if (e.did === 'gave') out.push({ X: e.who, thing: e.what, Y: e.to });
  if (id === 'follows') for (const a of hit(/^(the [\w ]+?) is in (the [\w ]+)$/)) for (const b of hit(/^(the [\w ]+?) is in (the [\w ]+)$/)) if (a.m[2] === b.m[1]) out.push({ 'fact 1': a.m[0], 'fact 2': b.m[0], 'new fact': `${a.m[1]} is in ${b.m[2]}` });
  return out;
}

export function teacher(E, wrong) {
  const forPuzzles = standIn(E, wrong), { MEM } = E;
  return (t, th, avoid = []) => {
    if (th.puzzle.family !== 'world') return forPuzzles(t, th, avoid);
    const lines = MEM.seenLines(th.lines), told = new Set(th.lines.map(l => E.lower(l.sentence))), out = truths(t.id, lines);
    const fits = out.filter(by => !told.has(E.lower(MEM.put(t.text, by)))), by = fits.at(-1) && { ...fits.at(-1) }; if (!by) return null;
    const names = Object.keys(by), key = th.puzzle.id + t.id + JSON.stringify(by);
    if (E.chance(E.hash(key), 41) < wrong) { const words = th.puzzle.story.flatMap(([s]) => E.lower(s).replace(/[.,]/g, '').split(' ')); by[names[Math.floor(E.chance(E.hash(key), 43) * names.length)]] = words[Math.floor(E.chance(E.hash(key), 47) * words.length)]; }
    return { fillers: names.map(b => ({ blank: b, words: by[b], line: lines.filter(l => l.kind !== 'ask' && MEM.within(MEM.low(by[b]), l.text)).pop()?.n ?? null })), sentence: MEM.put(t.text, by).replace(/^./, c => c.toUpperCase()) };
  };
}
