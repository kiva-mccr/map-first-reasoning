/* ===== How sure an answer is =====
   With SET.howSure 'on' an answer gets a chance of being right, worked out from three signs before the map hears whether
   it was: how often thinking in these steps ended right, whether a question put like this was practised, and how much
   of the story the answer rests on. Nothing is learned from it and no step is chosen by it.
   The weights were fitted in experiments/made-up/sure.mjs on 20 maps with the thinking lessons, on puzzles they never
   practised. On others it was off by about 6 points, and by 10 for a kind of puzzle the weights never saw. */
const WEIGHTS = { start: -4.1, ended: 4.9, newWay: 1.9, practised: 0.7, story: 2.2 };
const UNSURE = 0.5; // below this it says that it is not sure
const shapes = new Map(); // how the question of each puzzle is put, by the puzzle's id
const others = []; // practice puzzles the engine doesn't have itself, such as the public ones
const alsoKnown = puzzles => {
  others.push(...puzzles);
  shapes.clear();
};
const practisedLike = (map, ask) => {
  if (!shapes.size) for (const p of [...PUZZLES, ...THINKING.puzzles, ...others]) shapes.set(p.id, shapeOf(p));
  return Object.keys(map.practice).some(id => shapes.get(id) === ask);
};
function oddsOf(map, th) {
  const ended = map.routes[wayOf(th)] ?? null;
  const practised = practisedLike(map, shapeOf(th.puzzle));
  const rested = restedOn(th);
  const of = th.puzzle.story.length;
  const used = th.lines.slice(0, of).filter(l => rested.has(l.n)).length;
  const w = WEIGHTS;
  const sum =
    w.start + (ended === null ? w.newWay : w.ended * ended) + (practised ? w.practised : 0) + (w.story * used) / of;
  const chance = 1 / (1 + Math.exp(-sum));
  return { chance: +chance.toFixed(3), ended, practised, used, of };
}
/* The line under an answer, and its reasons. */
const tens = x => Math.min(95, Math.max(5, Math.round(x * 10) * 10)); // it is not exact enough for more
const saySure = o =>
  o.chance < UNSURE
    ? `I’m not sure. This is only my best guess, about ${tens(o.chance)}%.`
    : `About ${tens(o.chance)}% sure.`;
const whySure = o =>
  [
    o.ended === null
      ? 'I never thought in just these steps before.'
      : `Thinking in these steps ${o.ended >= 0.7 ? 'has mostly ended right' : o.ended >= 0.4 ? 'has ended right about half the time' : 'has mostly ended wrong'}.`,
    o.practised ? 'I practised questions put like this.' : 'I never practised a question put like this.',
    o.used === o.of
      ? 'The answer rests on the whole story.'
      : `The answer rests on ${o.used} of the ${o.of} lines of the story.`
  ].join(' ');
