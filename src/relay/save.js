/* ---------- files: a map, and a set of stories ----------
   What a file holds is checked on the way in, never trusted. The steps are worked out again from the solved questions, so
   the list of steps in a saved map is only there to be read. */
const text = (x, most = 200) => typeof x === 'string' && x.length > 0 && x.length <= most;
const aFact = f => Array.isArray(f) && f.length === 3 && f.every(x => text(x)) && f[0] !== f[2];
const aSolved = p =>
  text(p?.id) &&
  text(p.answer) &&
  Array.isArray(p.ask) &&
  p.ask.length === 2 &&
  p.ask.every(x => text(x)) &&
  Array.isArray(p.facts) &&
  p.facts.length <= 100 &&
  p.facts.every(aFact);
const solvedOnly = ({ id, hops, ask, answer, facts }) => ({ id, hops, ask, answer, facts });
const whole = n => Number.isInteger(n) && n >= 0;

const saveKinMap = map =>
  JSON.stringify({
    format: 'relay-map',
    version: VERSION,
    seed: map.seed,
    seen: map.seen,
    at: map.at,
    settings: map.settings,
    tried: map.tried,
    taken: map.taken,
    learned: WORDS.flat().flatMap(word =>
      rulesFor(map, word, Infinity).map(
        r => `When ${r.says}, then A is the ${word} of C. Trust ${r.trust.toFixed(2)}, seen ${r.n.toFixed(1)} times.`
      )
    ),
    solved: map.solved
  });
function loadKinMap(file) {
  let d;
  try {
    d = typeof file === 'string' ? JSON.parse(file) : file;
  } catch {
    throw new Error('This file is not a Relay map.');
  }
  if (d?.format !== 'relay-map') throw new Error('This file is not a Relay map. Maps of the other setups open there.');
  if (!whole(d.seed) || !whole(d.seen) || !Array.isArray(d.solved) || !d.solved.every(aSolved))
    throw new Error('This Relay map is damaged, so it was not loaded.');
  const map = newKinMap(d.seed);
  map.seen = d.seen;
  for (const k in map.at) if (whole(d.at?.[k])) map.at[k] = d.at[k];
  map.solved = d.solved.slice(-HOW.keeps).map(solvedOnly);
  map.tried = Array.isArray(d.tried) ? d.tried.map(x => (x ? 1 : 0)) : [];
  map.settings = Array.isArray(d.settings) ? d.settings.filter(s => s && typeof s === 'object') : [];
  for (const [k, n] of Object.entries(d.taken ?? {})) if (/^[^|>]+\|[^|>]+>[^|>]+$/.test(k) && n > 0) map.taken[k] = n;
  return map;
}
/* A set of stories: { format: 'relay-stories', name, practice, test }. Stories may come with facts an LLM read before. */
function readStories(file) {
  const d = typeof file === 'string' ? JSON.parse(file) : file;
  const fine = p =>
    aSolved({ ...p, facts: p?.facts ?? [] }) && text(p.story, 5000) && text(p.question, 500) && whole(p.hops);
  if (
    d?.format !== 'relay-stories' ||
    !text(d.name) ||
    !['practice', 'test'].every(k => Array.isArray(d[k]) && d[k].length && d[k].every(fine))
  )
    throw new Error('This file holds no stories for Relay.');
  const take = held => p => ({
    ...solvedOnly(p),
    facts: p.facts ?? null,
    story: p.story,
    question: p.question,
    ...(held && { held: true })
  });
  const practice = d.practice.map(take(false));
  const ids = new Set(practice.map(p => p.id));
  if (d.test.some(p => ids.has(p.id))) throw new Error('A test question of this file is also in its practice.');
  return { name: d.name, practice, test: d.test.map(take(true)) };
}
