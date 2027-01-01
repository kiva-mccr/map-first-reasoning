/* ---------- more views: the map in 3D with the thread beside it, and the ways each step could have gone (views.js)
   ---------- */
const views = ThoughtViews.join({
  plain: true,
  instead: () => (relayOn() ? relay.picture() : null),
  paced: () => relayOn() || !using(),
  redraw: () => draw(),
  find: id => find(map, id),
  awake: () => [...awake(map, filler()), ...(lastShown() ? [LAST_CHECK] : [])],
  linkIds: () => Object.keys(map.links),
  linkPull,
  noiseFor,
  restedOn,
  shown,
  nodes,
  options: (m, t) => options(m, t, seeing()),
  blame: () =>
    SET.hormone === 'off'
      ? null
      : {
          now: th.learned?.blame ?? {},
          most: SET.reachMost,
          left: {
            blame: id => lingering(map, id),
            ...(SET.hormone === 'apart' && { comfort: id => gladness(map, id) })
          }
        },
  map: () => map,
  th: () => th,
  picked: () => picked,
  onPick: id => {
    picked = picked === id ? null : id;
    draw();
  },
  fast: () => running === 'queue' || (!!running && running !== 'step' && running !== 'one' && !using()),
  sparing: () => running === 'queue' && using(),
  running: () => !!running,
  mapId: () => (guest ? shownKey : map),
  /* The count behind the patterns. A map from before it was kept starts from the count for curiosity, if it has one. */
  taken: m => (SET.patterns === 'on' ? (m.taken ?? m.tried) : null),
  /* Which kinds of puzzle ask in these words, so that a pattern can be named after them. */
  kinds: (names => ask => {
    const of = (names[SET.names] ??= PUZZLES.reduce((all, p) => {
      const k = askShape(p).join(' ');
      const o = (all[k] ??= {});
      o[FAMILIES[p.family]] = (o[FAMILIES[p.family]] ?? 0) + 1;
      return all;
    }, {}));
    const o = of[ask] ?? {};
    const sum = Object.values(o).reduce((a, b) => a + b, 0);
    return Object.fromEntries(Object.entries(o).map(([k, n]) => [k, n / sum]));
  })({}),
  would: (id, lines) => {
    const t = find(map, id);
    return (!using() && t && call(map, t, { ...th, lines }, 0, 'none')?.sentence) || undefined;
  }
});
