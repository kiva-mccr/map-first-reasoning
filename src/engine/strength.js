/* Every word of the question has its own learned link to every step: "chasing>catches".
   Every link also keeps its whole record of wins and tries. Its pull is half strength, which follows recent
   results, and half record, which remembers all of them. A step's strength is the average of the pull of its
   habit link and the pull of its question-word links. */
const winShare = (wins, uses) => (wins + 1) / (uses + 2); // starts at one half and firms up with use
// eased: the part of its losses it was let off
const linkPull = (l, useRecord = true) =>
  useRecord ? (l.strength + winShare(l.wins, l.uses - (l.eased || 0))) / 2 : l.strength;
const wordPull = (map, key, useRecord = true) =>
  useRecord ? (wordStrength(map, key) + winShare(...(map.wordRecord[key] ?? [0, 0]))) / 2 : wordStrength(map, key);
const told = new WeakMap();
const SMALL = new Set(
  'the a an is are was were of in at to and there then back went it one which where what who did'.split(' ')
);
/* The words of the question. With SET.names 'ignore', the names that also stand in the story are left out, so that what
   is learned about one story helps with the next. 'keep' is the rule of versions 1 to 2. */
const shapes = { keep: new WeakMap(), ignore: new WeakMap() };
const wordSets = { keep: new WeakMap(), ignore: new WeakMap() };
const askShape = p =>
  keep(shapes[SET.names], p, () => {
    const all = p.ask.toLowerCase().match(/[a-z]+/g);
    if (SET.names === 'keep') return all;
    const inStory = new Set(p.story.flatMap(([sentence]) => sentence.toLowerCase().match(/[a-z]+/g)));
    return all.filter(w => SMALL.has(w) || !inStory.has(w));
  });
/* The same words as one text. Everything a map counts for each wording of a question is stored under it. */
const askTexts = { keep: new WeakMap(), ignore: new WeakMap() };
const askText = p =>
  keep(askTexts[SET.names], p, () =>
    SET.names === 'keep' ? p.ask.toLowerCase().replace(/[^a-z ]/g, '') : askShape(p).join(' ')
  );
const askWords = p => keep(wordSets[SET.names], p, () => [...new Set(askShape(p))]);
const storyWords = p =>
  keep(told, p, () => new Set((p.story.map(s => s[0]).join(' ') + ' ' + p.ask).toLowerCase().match(/[a-z]+/g)));
const wordStart = (map, key) => startAt(chance(map.seed, LUCK.word, ...[...key].map(c => c.charCodeAt(0))));
const wordStrength = (map, key) => map.words[key] ?? wordStart(map, key);
/* For each question and link, how many times in a row it has led to a wrong answer. One right answer clears it.
   Every repeat holds the link back further on that question: after 3 its pull is halved, after 6 it is a third. */
const mistakeKey = (p, link) => askText(p) + '|' + link;
const mistakesOf = (map, p, link) => map.mistakes[mistakeKey(p, link)] ?? 0;
const average = a => a.reduce((x, y) => x + y, 0) / a.length;
/* How much luck a choice gets, from the strengths of the links that are possible at that point.
   "settled" is the rule in use, chosen by Kiva on 25 December 2026: one trusted link quiets every choice there.
   Since version 1.7 it is multiplied by how.luck, a quarter unless set (1 is the rule of versions 1 to 1.6).
   "own" is the brief's first rule, kept only so the noise test can show why it was replaced. */
const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);
const NOISE = {
  settled: (own, strongest, luck) => luck * noiseFor(strongest),
  fixed: () => SET.fixedNoise,
  none: () => 0,
  own: own => noiseFor(own)
};
/* Scores a list of { id, strength, draw }, best first. draw is the 0 to 1 random number for that link. */
function rank(list, noise = 'settled', share = SET.luck) {
  const strongest = Math.max(...list.map(o => o.strength));
  return list
    .map(o => {
      const luck = o.draw * NOISE[noise](o.strength, strongest, share);
      return { ...o, luck, score: o.strength + luck };
    })
    .sort((a, b) => b.score - a.score);
}
