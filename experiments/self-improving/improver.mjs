// The improver map. It thinks in three steps, each picked by learned links with luck, the way the thinking map picks its own:
//   which step looks bad  >  in which situation  >  what to change
// and so fills one sentence: "[step] keeps failing when [situation], so [change]." It is told which thoughts went wrong, never the right
// answer. Its own map has the same form, so the same sentence can be about itself: that is how it changes itself.
const LOOK = ['look at the worst step', 'look at the step a wrong thought ended on', 'look at the one before that', 'look at a step that is missing', 'look at any step'];
const WHEN = ['always', 'after', 'word', 'unused', 'early'], DO = ['hold it back', 'try it first'];
const LAYERS = [LOOK, WHEN, DO];
export const newImprover = E => ({ links: {}, fixes: [], versions: [], seen: 0 });
const count = (m, k, n = 1) => { m[k] = (m[k] ?? 0) + n; }, top = (m, not = () => false) => Object.entries(m).filter(([k]) => !not(k)).sort((a, b) => b[1] - a[1])[0]?.[0];
const link = (im, a, b) => im.links[a + '>' + b] ??= { strength: .5, uses: 0, wins: 0 };

/* What went wrong, as counts. seen: [{ steps, words, right }] */
function facts(seen) {
  const bad = seen.filter(s => !s.right), good = seen.filter(s => s.right), share = (l, id) => l.filter(s => s.steps.includes(id)).length / Math.max(1, l.length), ids = [...new Set(seen.flatMap(s => s.steps))], gap = Object.fromEntries(ids.map(id => [id, share(bad, id) - share(good, id)]));
  const last = {}, prior = {}, before = {}, words = {}; for (const s of bad) { if (s.steps.length) count(last, s.steps.at(-1)); if (s.steps.length > 1) count(prior, s.steps.at(-2)); s.steps.forEach((id, i) => count(before[id] ??= {}, i ? s.steps[i - 1] : 'start')); s.words.forEach(w => count(words, w)); }
  return { ids, gap, last, prior, before, words };
}
/* One proposal. rnd gives repeatable luck. known holds the sentences already tried. */
export function propose(E, im, seen, known, rnd, { learned = true } = {}) {
  const f = facts(seen);
  for (let go = 0; go < 60; go++) {
    let at = 'start', path = [];
    for (const layer of LAYERS) {
      const th = { last: at, hops: path, lines: [], puzzle: null };
      const opts = layer.map(id => { const l = link(im, at, id); let pull = learned ? E.linkPull(l) : .5; for (const x of im.fixes) if (x.step === id && (x.when === 'always' || x.when === 'after' && x.of === at)) pull *= E.CHANGE[x.change]; return { id, strength: pull, draw: rnd() }; });
      at = (learned ? E.rank(opts, 'settled', 1)[0] : opts[Math.floor(rnd() * opts.length)]).id; path.push(th.last + '>' + at);
    }
    const [look, when, change] = path.map(p => p.split('>')[1]), tries = Math.floor(go / 12), skip = k => tries && [...known].filter(x => x.startsWith(k + '|')).length > tries * 3;
    const step = look === LOOK[0] ? top(f.gap, skip) : look === LOOK[1] ? top(f.last, skip) : look === LOOK[2] ? top(f.prior, skip) : look === LOOK[3] ? top(Object.fromEntries(Object.entries(f.gap).map(([k, v]) => [k, -v])), skip) : f.ids[Math.floor(rnd() * f.ids.length)]; if (!step) continue;
    const of = when === 'after' ? top(f.before[step] ?? {}, k => known.has([step, when, k, change].join('|'))) : when === 'word' ? top(f.words, k => known.has([step, when, k, change].join('|'))) : null; if ((when === 'after' || when === 'word') && !of) continue;
    const key = [step, when, of, change].join('|'); if (known.has(key)) continue; known.add(key);
    return { fix: { step, when, of, change }, path };
  }
  return null;
}
/* Its links learn from whether the fix was kept, by the same rule of thumb as a habit in the thinking map. */
export function learnFrom(im, path, kept) { for (const p of path) { const l = im.links[p]; l.uses++; if (kept) l.wins++; l.strength = Math.min(.98, Math.max(.02, l.strength + (kept ? .3 : -.03))); } im.seen++; }
/* A change to itself: the same three steps, looking at its own refused proposals as the thoughts that went wrong. */
export function proposeSelf(E, im, past, known, rnd) {
  const seen = past.map(p => ({ steps: p.path.map(x => x.split('>')[1]), words: [], right: p.kept })), out = propose(E, { ...im, links: structuredClone(im.links) }, seen, known, rnd); return out && out.fix.when !== 'word' && out.fix.when !== 'unused' && out.fix.when !== 'early' ? out : null;
}
export const say = f => `${f.step} keeps failing ${f.when === 'always' ? '' : f.when === 'after' ? `after ${f.of} ` : f.when === 'word' ? `when the question says "${f.of}" ` : f.when === 'unused' ? 'while part of the story is unused ' : 'in the first steps '}so ${f.change}`.replace(' so', ', so').replace(' ,', ',');
