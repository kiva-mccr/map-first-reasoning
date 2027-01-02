/* ----- the test: longer questions, which no map learns from ----- */
async function test(ask) {
  const list = tests();
  const factsOf = ask && readInTurn(ask, i => list[i]);
  const got = [];
  $('testbar').style.visibility = 'visible';
  try {
    for (const [i, p] of list.entries()) {
      $('testfill').style.width = (100 * i) / list.length + '%';
      $('testsum').textContent = `Question ${i + 1} of ${list.length}, with ${p.hops} steps.`;
      const facts = await (ask ? factsOf(i) : readFacts(null, p));
      const r = RELAY.think(map, facts, p.ask);
      got.push({ id: p.id, hops: p.hops, sure: r.sure, said: !!r.answer, right: r.answer === p.answer });
      await nextTurn();
      if (!alive()) throw new Stopped();
    }
  } catch (e) {
    if (e instanceof Stopped)
      $('testsum').textContent = ask
        ? 'Stopped. Start again and it picks up from what the LLM has already read.'
        : 'Stopped.';
    throw e;
  } finally {
    $('testbar').style.visibility = 'hidden';
  }
  level.long = got;
  tested = { seen: map.seen, set: set().name, reader: using() ?? 'none', rows: byLength(got) };
  await store.put('log', { type: 'relay test', at: new Date().toISOString(), map: map.seed, ...settings(), ...tested });
  if (view?.p.held && view.r) view.share = shareFor(view.p);
}
const byLength = got =>
  [...new Set(got.map(g => g.hops))]
    .sort((a, b) => a - b)
    .map(hops => {
      const mine = got.filter(g => g.hops === hops);
      return { hops, n: mine.length, right: mine.filter(g => g.right).length };
    });
