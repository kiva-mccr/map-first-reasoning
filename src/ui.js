(async () => {
  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const SVG = 'http://www.w3.org/2000/svg';

  /* Where each template sits on the map, as % across and row down. */
  const SPOT = {
    start: [50, 0],
    goal: [12.5, 1],
    event: [37.5, 1],
    split: [62.5, 1],
    need: [87.5, 1],
    runs: [12.5, 2],
    catches: [37.5, 2],
    gets: [62.5, 2],
    hadit: [87.5, 2],
    carries: [12.5, 3],
    stays: [37.5, 3],
    adds: [62.5, 3],
    takes: [87.5, 3],
    follows: [12.5, 4],
    check: [37.5, 4],
    flip: [62.5, 4],
    belongs: [87.5, 4],
    rule: [12.5, 5],
    because: [37.5, 5],
    top: [62.5, 5],
    bottom: [87.5, 5],
    liar: [25, 6],
    trust: [50, 6],
    ruleout: [75, 6],
    answer: [50, 7],
    similar: [37.5, 8],
    use: [62.5, 8]
  };

  /*{{src/ui/switches.js}}*/
  /*{{src/setups.js}}*/
  /*{{src/size.js}}*/
  /*{{src/history.js}}*/
  /*{{src/concepts.js}}*/

  const TURN = 8; // ms the map may think before the page gets a turn

  /*{{src/ui/state.js}}*/
  /*{{src/ui/live.js}}*/
  /*{{src/ui/run.js}}*/
  /*{{src/ui/thread.js}}*/
  /*{{src/ui/board.js}}*/
  /*{{src/ui/map.js}}*/
  /*{{src/ui/graph.js}}*/
  function draw() {
    relay.dress();
    if (relayOn()) {
      relay.draw();
      return;
    }
    drawBoard();
    drawThread();
    drawMade();
    drawMap();
    drawPicked();
    drawScores();
    drawConcepts();
    drawCoach();
    drawName();
    views.draw();
    $('step').textContent = th.done ? 'Next puzzle' : 'Step';
  }

  /*{{src/coach-view.js}}*/

  /*{{src/ui/controls.js}}*/
  /*{{src/ui/tests.js}}*/
  /*{{src/ui/model.js}}*/
  /*{{src/ui/llms.js}}*/
  /*{{src/ui/views.js}}*/
  /*{{src/ui/relay.js}}*/
  /*{{src/queue.js}}*/
  /*{{src/queue-graph.js}}*/
  /*{{src/backup.js}}*/
  /*{{src/reset.js}}*/
  const stateNow = () => ({
    queue: forClaude(),
    guest: !!guest,
    relay: relayIsOn ? relay.state() : null,
    map,
    th,
    scores,
    running,
    model: using(),
    ready: ready(),
    settings: settingsNow()
  });
  try {
    await store.open();
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    say('This browser will not keep data between visits. Save the map and the data before you close the page.');
  }
  turn(
    {
      ...START.table,
      patterns: PRESETS.here.patterns,
      sums: PRESETS.here.sums,
      ...Object.fromEntries(STUCK_ONLY.map(id => [id, PRESETS.here[id]]))
    },
    false
  );
  reset();
  try {
    const kept = await store.get('state', 'mine');
    if (kept) {
      $('model').value = [...$('model').options].some(o => o.value === kept.model) ? kept.model : 'none';
      for (const s in SIDES) Object.assign(SIDES[s], kept.sides?.[s]);
      // up to 2.2 worst first was only the default, and it got stuck
      if (kept.switches && !kept.switches.runout) SIDES.model.practice = 'turn';
      turn(kept.switches ?? {}, false);
      const added = ['reading', 'patterns', 'sums'].filter(id => kept.switches && !kept.switches[id]);
      if (added.length) {
        const old = ['1.7', '2.1'].find(k =>
          Object.entries(PRESETS[k]).every(([id, v]) => added.includes(id) || unused(id) || v === SWITCH[id][0]())
        );
        if (old) turn(Object.fromEntries(added.map(id => [id, PRESETS[old][id]])), false);
      } // saved before these switches
      map = loadMap(kept.map);
      scores = kept.scores ?? [];
      latest = kept.latest ?? {};
      callsOf = kept.calls ?? {};
      stepsOf = kept.stepsOf ?? {};
      ran = kept.ran ?? 0;
      stride = kept.stride ?? 1;
      spans = openSpans(kept.spans);
      $('pause').checked = !!kept.pause;
      $('quiet').checked = !!kept.quiet;
      ({ best = null, newer = null, lately = [] } = (await store.get('state', 'copies')) ?? {});
      trendNow();
      nextPuzzle();
      say('Your map from last time is back.');
    }
  } catch {
    /* an unreadable map is left alone and a fresh one is used */
  }
  copiesRead = true;
  modelNote();
  await openQueue();
  await openBacks();
  await relay.open();
  buttons();
  draw();
  window.__state = stateNow; // for the checks: it is there once everything kept is back
  look().catch(e => trouble(String(e?.message ?? e)));
  const watchSize = new ResizeObserver(() => {
    if (relayOn()) relay.draw();
    else {
      drawMap();
      drawScores();
    }
    drawQueue();
  });
  watchSize.observe($('web'));
  document.fonts?.ready.then(draw);
})();
