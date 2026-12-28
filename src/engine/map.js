/* ===== The engine ===== */
/* Repeatable chance: the same seed, puzzle count, hop and link always draw the same number,
   so two runs that differ in one link can be compared fairly. */
function chance(...nums) {
  let h = 2166136261;
  for (const n of nums) {
    h = Math.imul(h ^ (n | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 1540483477);
    h ^= h >>> 15;
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function shuffled(list, seed, pass) {
  return list
    .map((p, i) => [chance(seed, 7919, pass, i), p])
    .sort((a, b) => a[0] - b[0])
    .map(x => x[1]);
}
/* A map's own patterns sit beside the taught ones. A split pattern rests while its two halves stand in for it. */
const find = (map, id) => T[id] ?? map.grown.find(t => t.id === id);
/* SET.steps: 'all'; 'first', the nine from before the harder puzzles; 'few', those nine without the four that crowded a
   real model. */
const FIRST = new Set(TO.filter(id => !ADDED.has(id)));
const CROWD = new Set(['goal', 'split', 'need', 'check']);
const stepIn = id => SET.steps === 'all' || (FIRST.has(id) && !(SET.steps === 'few' && CROWD.has(id)));
const awake = (map, model) =>
  model
    ? TO.filter(stepIn).map(id => T[id]) // patterns a map grew sit out while a model or the memory fills the blanks
    : TO.filter(id => stepIn(id) && !map.resting.includes(id))
        .map(id => T[id])
        .concat(
          map.grown.filter(t => !map.resting.includes(t.id) && (t.steps ?? [t]).every(x => stepIn(x.base ?? x.id)))
        );
const hash = s => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i);
  return h | 0;
};
const linkNo = Object.fromEntries(LINK_IDS.map((id, i) => [id, i]));
const drawKey = id => linkNo[id] ?? hash(id);
const linkOf = (map, a, b) =>
  (map.links[a + '>' + b] ??= {
    from: a,
    to: b,
    strength: SET.startLow + (SET.startHigh - SET.startLow) * chance(map.seed, 101, drawKey(a + '>' + b)),
    uses: 0,
    wins: 0
  });
function newMap(seed) {
  const links = {};
  LINK_IDS.forEach((id, i) => {
    const [from, to] = id.split('>');
    links[id] = {
      from,
      to,
      strength: SET.startLow + (SET.startHigh - SET.startLow) * chance(seed, 101, i),
      uses: 0,
      wins: 0
    };
  });
  return {
    format: 'thought-map',
    version: VERSION,
    seed,
    puzzlesSeen: 0,
    templates: TEMPLATES,
    links,
    words: {},
    wordRecord: {},
    mistakes: {},
    routes: {},
    grown: [],
    resting: [],
    cases: [],
    log: [],
    refused: [],
    born: 0,
    settings: [],
    practice: {},
    raisedWith: {}
  };
}
