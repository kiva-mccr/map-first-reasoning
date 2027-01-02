/* ----- reading: a story becomes facts ----- */
/* Where the LLM runs: in Chrome, or in the program outside it (outside.js), which reads several parts at once. Each run
   gets a desk of its own. What shows on the page is the oldest part that is being written. */
let place = 'chrome';
let desk = null;
const atOnce = () => (using() && engine?.atOnce) || 1;
const newDesk = () => {
  desk = { lane: RELAY.newLanes(atOnce()), writing: new Map() };
  said = '';
};
function readPart(ask, [part, before], start) {
  const here = desk;
  const me = {};
  const tell = () => {
    if (here !== desk) return;
    said = here.writing.values().next().value ?? '';
    hearSoon();
  };
  return here.lane(async () => {
    here.writing.set(me, '');
    start();
    try {
      return await ask(RELAY.readRequest(part, before), undefined, RELAY.READ_MOST, words => {
        here.writing.set(me, words);
        tell();
      });
    } finally {
      here.writing.delete(me);
      tell();
    }
  });
}
/* How many places of a story were read again, until it is learned from. */
const places = new Map();
/* The LLM reads the story, or the facts it was made from are taken. */
async function readFacts(ask, p, note) {
  if (!ask) {
    if (!p.facts) throw new Error('These stories have no facts of their own, so an LLM has to read them');
    return p.facts;
  }
  if (RELAY.HOW.careful) {
    // what the map has been told so far, taken before the first wait, so that the LLM's pace changes nothing
    const told = RELAY.toldBy(map.solved);
    const second = () => note(-1);
    const r = await RELAY.readCarefully(
      p.story,
      (part, before, i) => readPart(ask, [part, before], i === undefined ? second : () => note(i)),
      told
    );
    places.set(p.id, r.again);
    return r.facts;
  }
  const got = await Promise.all(RELAY.pieces(p.story).map((part, i) => readPart(ask, part, () => note(i))));
  return RELAY.known(RELAY.factsOf(got.join('\n')), p.story);
}
const readInTurn = (ask, story) => RELAY.readAhead(atOnce(), story, p => readFacts(ask, p, draw));
$('kincareful').onchange = e => {
  RELAY.HOW.careful = e.target.value === 'on';
  if (view && !view.done) again(); // what was read so far was read the other way
  keep();
  showSetup();
  draw();
};
