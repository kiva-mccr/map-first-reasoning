// One way of thinking for both maps. A map holds steps, and links that learn which step to take next.
// The first map's steps read a story, the improver's steps look at the first map. Choosing and learning are the same code for both,
// with the page's rules: half recent strength and half record, luck that shrinks as trust grows, and lighter blame for the steps before the last.
export const RULES = { rate: 0.1, most: 0.35, low: 0.02, high: 0.98, luck: 0.25, floor: 0.1, early: 0.25, pace: 0.3, doubt: 4, lift: true };
export function chance(...nums) {
  let h = 2166136261;
  for (const n of nums) { h = Math.imul(h ^ (n | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hashes = new Map();
export const hash = s => { let h = hashes.get(s); if (h === undefined) { h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) | 0; hashes.set(s, h); } return h; };
export const shuffled = (list, ...seed) => list.map((p, i) => [chance(...seed, 7919, i), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
export const average = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

/* How often the links changed. It stands beside them and is not saved. */
export const AGE = Symbol('age');
export const newMap = (seed, steps = []) => ({ seed, steps: Object.fromEntries(steps.map(s => [s.id, s])), links: {}, signs: {}, routes: {}, seen: 0 });
export const twin = m => ({ ...m, steps: { ...m.steps }, links: structuredClone(m.links), signs: structuredClone(m.signs), routes: { ...m.routes }, copy: true });
const linkOf = (m, k) => m.links[k] ?? { strength: 0.2 + 0.3 * chance(m.seed, 101, hash(k)), uses: 0, wins: 0, eased: 0 };
export const pull = (m, k) => { const l = linkOf(m, k); return (l.strength + (l.wins + 1) / (l.uses - l.eased + 2)) / 2; };
const share = ([w, u] = [0, 0]) => (w + 1) / (u + 2);
function signPull(m, signs, id) {
  if (!signs?.length) return 1;
  const usual = share(m.signs['any>' + id]);
  const r = signs.map(s => { const [w, u] = m.signs[s + '>' + id] ?? [0, 0]; return (w + RULES.doubt * usual) / (u + RULES.doubt) / usual; });
  return Math.min(1, ...r) ** 2 * (RULES.lift ? Math.max(1, ...r) : 1);
}
/* options: [{ id, signs }]. words: what the question, or the failure, is like. Returns the options, strongest first. */
export function choose(m, last, words, options, hop, random = false, wander = 0) {
  const list = options.map(o => {
    const habit = pull(m, last + '>' + o.id), said = words.length ? average(words.map(w => pull(m, w + ' : ' + o.id))) : habit;
    return { ...o, strength: ((habit + said) / 2) * signPull(m, o.signs, o.id), draw: chance(m.seed, 31, m.seen, hop, hash(last + '>' + o.id)) };
  });
  if (random) return list.sort((a, b) => b.draw - a.draw);
  /* wander: many thoughts side by side should differ, so a move is drawn with a chance that grows with its strength. The higher, the closer to always the strongest. */
  if (wander) return list.map(o => ({ ...o, score: wander * Math.log(o.strength) - Math.log(-Math.log(o.draw + 1e-12)) })).sort((a, b) => b.score - a.score);
  const luck = RULES.luck * Math.max(RULES.floor, 1 - Math.max(...list.map(o => o.strength)));
  return list.map(o => ({ ...o, score: o.strength + luck * o.draw })).sort((a, b) => b.score - a.score);
}
/* hops: [{ link, id, signs, rested, ends }]. */
export function learn(m, words, hops, right, ranOut = false) {
  const route = hops.map(h => h.id).join('>'), rate = m.routes[route] ?? 0.5, surprise = 1 + Math.abs(+right - rate), done = new Set();
  const move = (k, part) => {
    if (done.has(k)) return; done.add(k);
    const l = (m.links[k] = linkOf(m, k)), push = Math.min(RULES.most, RULES.rate * surprise * part);
    l.uses++; if (right) { l.wins += part; l.eased += 1 - part; } else l.eased += 1 - part;
    l.strength = Math.min(RULES.high, Math.max(RULES.low, l.strength + (right ? push : -push)));
  };
  for (const h of hops) {
    if (!h.rested) continue;
    const part = h.part ?? (right || (h.ends && !ranOut) ? 1 : RULES.early);
    move(h.link, part); for (const w of words) move(w + ' : ' + h.id, part);
    for (const s of ['any', ...(h.signs ?? [])]) { const k = s + '>' + h.id; if (done.has(k)) continue; done.add(k); const r = (m.signs[k] ??= [0, 0]); r[1] += part; if (right) r[0]++; }
  }
  m.links[AGE] = (m.links[AGE] ?? 0) + 1;
  m.routes[route] = rate + RULES.pace * (+right - rate); m.seen++;
}
