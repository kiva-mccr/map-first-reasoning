/* ===== Relay: an LLM reads a story into facts, and a map thinks with them =====
   This map is not the one of the other setups. It starts with no steps at all and learns from solved questions which two
   facts make a third. The trial behind it is experiments/thinking/. Nothing in here knows the page. */
const RELAY = (() => {
  /*{{src/relay/map.js}}*/
  /*{{src/relay/sure.js}}*/
  /*{{src/relay/read.js}}*/
  /*{{src/relay/careful.js}}*/
  /*{{src/relay/lanes.js}}*/
  /*{{src/relay/stories.js}}*/
  /*{{src/relay/save.js}}*/
  return {
    HOW,
    READ_MOST,
    WORDS,
    newKinMap,
    think,
    usedIn,
    practise,
    practiseSteps,
    drawLinks,
    rulesFor,
    asSentence,
    heldOutSteps,
    levels,
    GROUP,
    readRequest,
    factsOf,
    known,
    pieces,
    mend,
    suspects,
    toldBy,
    readCarefully,
    newLanes,
    readAhead,
    practiceStory,
    testStories,
    readStories,
    saveKinMap,
    loadKinMap
  };
})();
