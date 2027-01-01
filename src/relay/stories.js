/* ---------- new family stories ----------
   Each is drawn by luck: a family, a chain of people in it, and a sentence for every link of the chain. The question is how
   the two ends of the chain are related, so the number of sentences with a fact is the number of steps. The same number
   always gives the same story. */
const MEN =
  'Adam Albert Andre Arthur Ben Bruno Carl Cesar Daniel David Diego Edgar Eli Emil Felix Frank Gabriel George Hassan Henry Hugo Isaac Ivan Jack Jamal James Joel Jorge Karim Kevin Leo Louis Lucas Malik Marco Martin Milo Nathan Nico Noah Omar Oscar Otto Paul Peter Ralph Ravi Rico Robert Samir Simon Stefan Theo Thomas Tim Victor Walter William Xavier Yusuf'.split(
    ' '
  );
const WOMEN =
  'Ada Agnes Alice Amina Anna Bella Bianca Carmen Clara Dalia Daria Diana Edith Elena Emma Eva Fatima Flora Frida Gloria Grace Greta Hanna Helen Ines Iris Ivy Jane Julia Karin Kate Laila Lena Lily Lucia Maria Martha Maya Mina Nadia Nina Nora Paula Petra Rita Rosa Ruth Salma Sara Selma Sofia Stella Tara Teresa Tessa Uma Viola Wanda Yara Zoe'.split(
    ' '
  );
/* A is the one the sentence is about, B is A's {w}. {he} and {his} go with A. */
const LINES = {
  any: [
    '{A} spent the whole afternoon with {his} {w} {B}.',
    '{A} went to the market with {his} {w}, {B}.',
    "{B}, who is {A}'s {w}, lost an umbrella on the train.",
    "{A}'s {w} {B} told a long joke at dinner.",
    '{A} wrote a postcard. It was for {his} {w}, and {B} kept it for years.',
    '{A} was late again. {He} had promised to help {his} {w} {B} move house.',
    '{A} asked {his} {w}, {B}, for some advice about the garden.',
    "Nobody laughed as loudly as {B}, {A}'s {w}.",
    '{A} had baked far too much. {He} gave half of the bread to {his} {w}, {B}.',
    '{A} called {his} {w} from the station, and {B} came to fetch {him}.',
    '{A} waved when {he} saw {his} {w} {B} on the other side of the street.',
    '{A} borrowed a ladder from {B}. {B} is {his} {w}.'
  ],
  older: [
    '{A} was raised near the sea, and {his} {w} {B} taught {him} how to swim.',
    '{A} still has the watch that {his} {w}, {B}, gave {him}.'
  ],
  younger: [
    '{A} read a story to {his} {w} {B} before bed.',
    '{A} is proud of {his} {w}. {B} has won the spelling contest twice.'
  ],
  same: ['{A} and {his} {w} {B} shared a room when they were small.', '{A} always lost at chess to {his} {w}, {B}.'],
  pair: [
    '{A} and {his} {w} {B} have been married for eleven years.',
    '{A} danced with {his} {w}, {B}, until the lights went out.'
  ]
};
const KIND = {
  father: 'older',
  mother: 'older',
  grandfather: 'older',
  grandmother: 'older',
  uncle: 'older',
  aunt: 'older',
  son: 'younger',
  daughter: 'younger',
  nephew: 'younger',
  niece: 'younger',
  grandson: 'younger',
  granddaughter: 'younger',
  brother: 'same',
  sister: 'same',
  husband: 'pair',
  wife: 'pair'
};
const CASUAL = { mother: 'mom', father: 'dad', grandmother: 'grandma', grandfather: 'grandpa' };
const FAR_LINKS = new Set([
  'grandfather',
  'grandmother',
  'uncle',
  'aunt',
  'nephew',
  'niece',
  'grandson',
  'granddaughter'
]);

/* A family of three generations. Everyone is { name, man, mother, father, spouse }. */
function family(luck) {
  const all = [];
  const names = [MEN, WOMEN].map(l => l.map(n => [luck(), n]).sort((a, b) => a[0] - b[0]));
  const born = (man, father = null, mother = null) => {
    const p = { name: names[man ? 0 : 1].pop()[1], man, father, mother, spouse: null };
    all.push(p);
    return p;
  };
  const marry = (a, b) => {
    a.spouse = b;
    b.spouse = a;
  };
  const couple = () => {
    const pair = [born(true), born(false)];
    marry(...pair);
    return pair;
  };
  const old = couple();
  for (let i = 0; i < 3 + Math.floor(luck() * 2); i++) {
    const child = born(luck() < 0.5, ...old);
    if (luck() < 0.2) continue;
    const other = born(!child.man, ...(luck() < 0.4 ? couple() : []));
    marry(child, other);
    const [father, mother] = child.man ? [child, other] : [other, child];
    for (let k = 0; k < 1 + Math.floor(luck() * 3); k++) born(luck() < 0.5, father, mother);
  }
  return all;
}
/* What a is to b, in one word, or null if there is no word for it here. */
function kinWord(a, b) {
  const parents = p => [p.father, p.mother].filter(Boolean);
  const siblings = (p, q) => p !== q && !!p.father && p.father === q.father;
  const say = (man, woman) => (a.man ? man : woman);
  if (a === b) return null;
  if (a.spouse === b) return say('husband', 'wife');
  if (parents(b).includes(a)) return say('father', 'mother');
  if (parents(a).includes(b)) return say('son', 'daughter');
  if (siblings(a, b)) return say('brother', 'sister');
  if (parents(b).some(p => parents(p).includes(a))) return say('grandfather', 'grandmother');
  if (parents(a).some(p => parents(p).includes(b))) return say('grandson', 'granddaughter');
  if (parents(b).some(p => siblings(a, p))) return say('uncle', 'aunt');
  if (parents(a).some(p => siblings(b, p))) return say('nephew', 'niece');
  if (b.spouse && parents(b.spouse).includes(a)) return say('father-in-law', 'mother-in-law');
  if (a.spouse && parents(a.spouse).includes(b)) return say('son-in-law', 'daughter-in-law');
  return null;
}
/* A chain of that many links, or null if this walk got stuck. */
function chain(all, links, luck) {
  const way = [all[Math.floor(luck() * all.length)]];
  while (way.length <= links) {
    const far = luck() < 0.15;
    const next = all.filter(p => {
      const word = way.includes(p) ? null : kinWord(p, way.at(-1));
      return word && KIND[word] && FAR_LINKS.has(word) === far;
    });
    if (!next.length) return null;
    way.push(next[Math.floor(luck() * next.length)]);
  }
  return way;
}
/* Whether the ends can be worked out two facts at a time, with a word for every thought on the way. */
function solvable(way) {
  const can = new Map();
  const whole = (i, j) => {
    const key = i * 100 + j;
    if (!can.has(key)) {
      let ok = !!kinWord(way[i], way[j]);
      if (ok && j - i > 1) {
        ok = false;
        for (let k = i + 1; k < j && !ok; k++) ok = whole(i, k) && whole(k, j);
      }
      can.set(key, ok);
    }
    return can.get(key);
  };
  return whole(0, way.length - 1);
}
/* A sentence that says what b is to a, in a wording this story has not used yet. */
function line(a, b, luck, used) {
  const word = kinWord(b, a);
  const list = [...LINES.any, ...LINES[KIND[word]], ...LINES[KIND[word]]].filter(l => !used.has(l));
  const he = a.man ? ['he', 'him', 'his'] : ['she', 'her', 'her'];
  const fill = {
    A: a.name,
    B: b.name,
    w: luck() < 0.25 ? (CASUAL[word] ?? word) : word,
    he: he[0],
    him: he[1],
    his: he[2],
    He: he[0][0].toUpperCase() + he[0].slice(1)
  };
  const says = list[Math.floor(luck() * list.length)];
  used.add(says);
  return says.replace(/\{(\w+)\}/g, (_, k) => fill[k]);
}
function makeStory(use, n, links) {
  for (let go = 0; ; go++) {
    let i = 0;
    const luck = () => chance(use, n, go, i++);
    const way = chain(family(luck), links, luck);
    if (!way || !solvable(way)) continue;
    const facts = [];
    const used = new Set();
    const told = way.slice(1).map((p, k) => {
      const pair = luck() < 0.5 ? [way[k], p] : [p, way[k]];
      facts.push([p.name, kinWord(p, way[k]), way[k].name], [way[k].name, kinWord(way[k], p), p.name]);
      return [luck(), line(...pair, luck, used)];
    });
    // half of the stories tell the chain in order, the others mix it up
    if (luck() < 0.5) told.sort((a, b) => a[0] - b[0]);
    const [who, whom] = [way[0], way.at(-1)];
    return {
      id: `kin-${use}-${n}`,
      hops: links,
      story: told.map(t => t[1]).join(' '),
      ask: [who.name, whom.name],
      question: `How is ${who.name} related to ${whom.name}?`,
      answer: kinWord(who, whom),
      facts
    };
  }
}
/* Practice never ends: two and three steps in turn. Each map meets the stories in an order of its own, a hundred at a
   time, so that what the LLM once read is used again. */
const BLOCK = 100;
function practiceStory(seed, n) {
  const block = Math.floor(n / BLOCK);
  const at = shuffled([...Array(BLOCK).keys()], seed, block)[n % BLOCK] + block * BLOCK;
  return makeStory(LUCK.story, at, 2 + (at % 2));
}
/* Longer ones, which no map ever learns from. */
const LONG = [4, 5, 6, 7, 8, 9, 10];
const testStories = (each = 15) =>
  LONG.flatMap((links, k) =>
    Array.from({ length: each }, (_, i) => ({ ...makeStory(LUCK.storyTest, k * 1000 + i, links), held: true }))
  );
