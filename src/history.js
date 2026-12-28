/* ---------- the learning graph across a change of puzzles ----------
   Scores on other puzzles can't be compared, so each choice of puzzles gets a part of its own. The earlier parts stay
   on the graph. spans: [{ at: puzzles run before it began, set: the choice of puzzles }]. A graph without a change has
   none. */
let spans = [];
let aside = null; // aside: what the last change put away, for going straight back
const spanFrom = () => spans.at(-1)?.at ?? 0;
const ranHere = () => ran - spanFrom();
/* The parts of a list of points, oldest first. The last one is for the puzzles chosen now, and may be empty. */
const spansOf = list =>
  [0, ...spans.slice(1).map(s => s.at)].map((at, i) =>
    list.filter(p => p.n > at && p.n <= (spans[i + 1]?.at ?? Infinity))
  );
const setAt = p => spans.findLast(s => p.n > s.at)?.set ?? setName;
/* Called when the choice of puzzles changes from was to setName. */
function newSpan(was) {
  if (!scores.length) {
    spans = [];
    aside = null;
    clearScores();
    return;
  }
  if (aside && !ranHere() && aside.set === setName) {
    ({ latest, callsOf, stepsOf, best, lately } = aside);
    spans = aside.spans;
    aside = null;
  } else {
    if (ranHere()) aside = { set: was, spans, latest, callsOf, stepsOf, best, lately };
    if (!spans.length) spans = [{ at: 0, set: was }];
    spans = [...spans.filter(s => s.at < ran), { at: ran, set: setName }];
    latest = {};
    callsOf = {};
    stepsOf = {};
    best = null;
    lately = [];
  }
  trendKept = { key: '', state: null };
  keepCopies();
  bestButton();
}
const openSpans = l => (Array.isArray(l) && l.every(s => s.at >= 0 && s.set in SETS) ? l : []);
/* What to say above the graph while the puzzles chosen now have had no try. */
const emptySays = total =>
  scores.length
    ? `Now practising “${SETS[setName][0]}”: ${total} to try. The earlier scores, on other puzzles, stay on the graph.`
    : map.puzzlesSeen
      ? `This map has seen ${map.puzzlesSeen.toLocaleString('en')} ${map.puzzlesSeen === 1 ? 'puzzle' : 'puzzles'}. Its scores start here, with ${total} to try.`
      : `No puzzles yet. ${total} to try.`;
