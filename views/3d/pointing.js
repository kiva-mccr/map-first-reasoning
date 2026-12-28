/* What a step or a stretch of line belongs to: its strongest pathways. */
const strongest = (list, n) =>
  list
    .filter(l => l.from !== l.to && l.weight > 0.1)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n);
const ofStep = id => ({
  step: id,
  links: strongest(
    [...links.values()].filter(l => l.from === id || l.to === id),
    8
  )
});
function find(e) {
  const r = box.getBoundingClientRect();
  const x = e.clientX - r.x;
  const y = e.clientY - r.y;
  const touch = e.pointerType === 'touch';
  let best = null;
  let near = 1;
  for (const n of nodes.values()) {
    if (n.x === undefined) continue;
    const p = onScreen(n.x, n.y, n.z);
    const far = Math.hypot(x - p.x, y - p.y) / Math.max(touch ? 26 : 16, (look(n)[1] / 2) * p.px * slim.value);
    if (far < near) {
      near = far;
      best = n.id;
    }
  }
  if (best) return ofStep(best);
  if (!share) return null;
  near = touch ? 14 : 7;
  for (const st of strands.values())
    if (st.kind < 0 && st.goal)
      for (const v of bend(...st.ends)) {
        const p = onScreen(...v);
        const far = Math.hypot(x - p.x, y - p.y);
        if (far < near) {
          near = far;
          best = st;
        }
      }
  const run = best && strongest(best.via, 6);
  return run?.length ? { links: run } : null;
}
const tag = f => (f ? (f.step ?? '') + '/' + f.links.map(l => l.id).join() : '');
function aim(f, stay = false) {
  const was = tag(pointed());
  if (stay) held = f;
  else hover = f;
  box.style.cursor = hover ? 'pointer' : '';
  if (tag(pointed()) !== was) {
    marks();
    nodes.forEach(paint);
    dirty = true;
    changed = false;
    wake();
  }
  tell();
}
/* Which steps show, and in which colour. */
function marks() {
  const f = pointed();
  const near = new Map();
  const into = new Map();
  if (f)
    for (const l of f.links) {
      near.set(l.from, near.get(l.from) ?? l.id);
      near.set(l.to, near.get(l.to) ?? l.id);
    }
  for (const l of links.values()) if (l.route && (!into.has(l.to) || l === lit)) into.set(l.to, l.id);
  nodes.forEach(n => {
    n.main = !!f && f.step === n.id;
    n.near = n.main || near.has(n.id) || peek?.to === n.id;
    n.dim = !!f && !n.near;
    const id = f ? near.get(n.id) : peek?.to === n.id ? tag2(peek) : into.get(n.id);
    n.own = n.main || !id ? null : bright(id).rgb;
  });
}
let told = null;
function tell() {
  const f = pointed();
  const p = patterns[only];
  const name = id => nodes.get(id)?.name ?? '';
  const words = f?.step
    ? `${name(f.step)}: ${nodes.get(f.step)?.tip ?? ''}${
        f.links.length
          ? ' Strongest neighbours: ' +
            [
              ...new Set(
                f.links
                  .flatMap(l => [l.from, l.to])
                  .filter(id => id !== f.step)
                  .map(name)
              )
            ].join(', ') +
            '.'
          : ''
      }`
    : f
      ? `Running along here: ${f.links
          .slice(0, 4)
          .map(l => l.tip)
          .join('; ')}.`
      : p
        ? `${p.name}: about ${Math.round(p.share * 100)}% of the thinking. Used for questions like “${p.asks[0][0]}”. Main pathways: ${Object.entries(
            p.links
          )
            .sort((a, b) => b[1] - a[1])
            .map(x => x[0].split('>'))
            .filter(([a, b]) => a !== b && nodes.has(a) && nodes.has(b))
            .slice(0, 3)
            .map(x => x.map(name).join(' to '))
            .join(', ')}.`
        : null;
  if (words !== told) say((told = words));
}
