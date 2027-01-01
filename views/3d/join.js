/* ---------- the page itself ---------- */
/* Reads the page's own functions and hands both views what they draw. Its element ids are web, mapname, thread and
   hthread. */
function join({
  plain,
  instead = () => null,
  paced,
  redraw,
  blame = () => null,
  find,
  awake,
  linkIds,
  linkPull,
  noiseFor,
  map,
  th,
  shown,
  options,
  restedOn,
  picked,
  onPick,
  nodes = {},
  taken = m => m.taken,
  fast = () => false,
  sparing = () => false,
  running = fast,
  mapId = map,
  would = () => undefined,
  kinds = () => ({})
}) {
  const nameOf = id => (id === 'start' ? 'The question' : (find(id)?.name ?? 'A pattern since dropped'));
  const short = s => (s.length > 23 ? s.slice(0, 22).trimEnd() + '…' : s);
  const $ = id => document.getElementById(id);
  /* How unsure a choice was: the luck it was allowed, which is 1 minus the strongest link possible there.
       Where a step ran several times, how much the runs disagreed (hop.blur) is used instead. */
  const unsure = h =>
    (h.runs ?? 2) > 1 && h.blur !== undefined
      ? h.blur
      : h.options.length < 2
        ? 0
        : noiseFor(Math.max(...h.options.map(o => o.strength)));
  /* The other ways a step could have gone, strongest first, and the share of the pull that the chosen one won against
     the three shown. */
  const others = (opts, chosen, from) =>
    opts
      .filter(o => o.id !== chosen && o.id !== from)
      .map(o => ({ from, to: o.id, name: nameOf(o.id), weight: o.strength, said: o.sentence }));
  const won = (opts, chosen, from) => {
    const own = opts.find(o => o.id === chosen)?.strength ?? 0;
    const all =
      own +
      others(opts, chosen, from)
        .slice(0, 3)
        .reduce((a, w) => a + w.weight, 0);
    return all ? own / all : 1;
  };
  let rings = null;
  const head = make('div', 'head');
  $('hthread').replaceWith(head);
  head.append(make('h2', '', 'Thread'));
  head.firstChild.id = 'hthread';
  return attach({
    onPick,
    plain,
    paced,
    redraw,
    map: { head: $('mapname').parentElement, flat: $('web') },
    thread: { head, lines: $('thread') },
    state() {
      /* A setup with a map of another kind gives the whole picture itself. */
      const other = instead();
      if (other) return other;
      const m = map();
      const t = th();
      const now = shown();
      const route = new Set();
      const blurs = {};
      t.hops.slice(0, now.upto + (now.chosen ? 1 : 0)).forEach(h => {
        route.add(h.link);
        blurs[h.link.split('>')[1]] = unsure(h);
      });
      if (now.link) route.add(now.link);
      const used = new Set([...route].flatMap(l => l.split('>')));
      const last = now.chosen ?? t.last;
      const hurt = blame();
      const held = {};
      const parts = {};
      for (const l in hurt?.now) {
        const id = l.split('>')[1];
        parts[id] = Math.max(parts[id] ?? 0, hurt.now[l]);
      }
      /* What each step holds of each hormone now, where 1 is one thought's full share. It shows as rings around the
         step. In 2D, most is as much as a step can hold. */
      for (const kind in hurt?.left ?? {}) {
        held[kind] = {};
        for (const { id } of awake()) held[kind][id] = hurt.left[kind](id);
      }
      const left = id => (held.blame?.[id] ?? 0) / (hurt?.most ?? 1);
      rings ??= isolines($('web'), nodes);
      rings(
        Object.fromEntries(
          Object.entries(held).map(([k, all]) => [
            k,
            Object.fromEntries(Object.entries(all).map(([id, v]) => [id, v / hurt.most]))
          ])
        )
      );
      /* In 2D, an orange glow behind the button says that the choice was unsure. */
      for (const id in nodes) {
        const glow = blurs[id]
          ? `0 0 ${Math.round(blurs[id] * 22)}px ${Math.round(blurs[id] * 5)}px color-mix(in srgb,var(--hot) 55%,transparent)`
          : '';
        if (nodes[id].glow !== glow) nodes[id].style.boxShadow = nodes[id].glow = glow;
      }
      /* The newest pathway stays lit while the next step is being chosen, and while a step follows itself, which goes
         nowhere on the map. */
      const way = t.hops
        .slice(0, now.upto + (now.chosen && !now.link ? 1 : 0))
        .map(h => h.link)
        .concat(now.link ?? []);
      const hop = now.link ? null : t.hops[now.chosen ? now.upto : t.hops.length - 1];
      const lit = way.findLast(l => l.split('>')[0] !== l.split('>')[1]) ?? null;
      const trail = way.flatMap((l, i) => (i ? l.split('>')[1] : l.split('>')));
      return {
        hormones: Object.keys(held),
        spot: id => nodes[id],
        lines: t.hops.map(h => {
          const [from, to] = h.link.split('>');
          return {
            n: h.line,
            link: h.link,
            ways: most =>
              others(h.options, to, from)
                .slice(0, most)
                .map(w => ({ ...w, would: w.said ?? would(w.to, t.lines.slice(0, h.line - 1)) }))
          };
        }),
        web: {
          key: mapId(),
          taken: taken(m),
          hormones: held,
          count: m.puzzlesSeen,
          kinds,
          fast: fast(),
          sparing: sparing(),
          running: running(),
          lit,
          trail,
          share: hop
            ? won(hop.options, ...hop.link.split('>').reverse())
            : now.chosen
              ? won(now.opts, now.chosen, now.from)
              : 1,
          ways:
            now.link || !now.chosen
              ? others(now.opts, now.chosen, now.from).slice(0, 3)
              : others(hop.options, ...hop.link.split('>').reverse()).slice(0, 3),
          working: now.link ? now.chosen : null,
          nodes: ['start', ...awake().map(x => x.id)].map(id => ({
            id,
            name: short(nameOf(id)),
            blur: blurs[id] ?? 0,
            picked: picked() === id,
            tip:
              id === 'start'
                ? 'Every thought starts from the question.'
                : (find(id).kind === 'grown' ? 'Grown by this map. ' : '') +
                  find(id).text +
                  (blurs[id] ? ` Blur ${blurs[id].toFixed(2)}.` : '') +
                  (parts[id] > 0.02
                    ? ` Blamed for the last answer: ${Math.round(parts[id] * 100)}% of the most.`
                    : '') +
                  (left(id) > 0.02
                    ? ` Blame still lingering: ${Math.round(left(id) * 100)}% of the most it can hold.`
                    : ''),
            state:
              id === last && id !== 'start'
                ? 'chosen'
                : used.has(id)
                  ? 'used'
                  : now.opts.some(o => o.id === id)
                    ? 'possible'
                    : null
          })),
          links: linkIds()
            .map(i => m.links[i])
            .filter(l => l && !l.cut && (l.uses || route.has(l.from + '>' + l.to)))
            .map(l => ({
              from: l.from,
              to: l.to,
              weight: linkPull(l),
              route: route.has(l.from + '>' + l.to),
              mine: picked() === l.from,
              tip: `${nameOf(l.from)} to ${nameOf(l.to)}: ${linkPull(l).toFixed(2)}, ${l.wins} right of ${l.uses}`
            }))
        }
      };
    }
  });
}
