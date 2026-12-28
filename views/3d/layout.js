/* How much of the pathways to show: 1 is all of them, 0 only the thought and what is pointed at. */
let share = 1;
let lit = null;
/* The library places the steps and turns the view. It draws no links, and what is under the pointer is worked out
   here. */
g.backgroundColor('rgba(0,0,0,0)')
  .showNavInfo(false)
  .enableNodeDrag(false)
  .enablePointerInteraction(false)
  .nodeThreeObject(paint)
  .linkVisibility(false)
  .warmupTicks(300)
  .cooldownTicks(2)
  .d3AlphaDecay(0.05)
  .onEngineTick(() => {
    if (glide) dirty = true;
    slide();
  })
  .onEngineStop(() => {
    hold();
    if (loose) {
      loose = false;
      lay();
      restrand();
      ease(1);
    }
    dirty = true;
    ticking = false;
    frames = 0;
    places++;
    if (refit || (calm() && moved)) {
      framed(frame([...nodes.values()]));
      if (refit) view.jump();
      wake();
    }
    refit = moved = false;
  });
let loose = false;
/* Every pathway aims for the same length, and pulls towards it as hard as it is strong. Steps push each other apart,
       so weak pathways give way and end up longer or shorter. Only learning moves a step, never the hand. */
const LENGTH = 60;
const pull = l => l.weight ** 3;
const hold = () =>
  nodes.forEach(n => {
    n.fx = n.x;
    n.fy = n.y;
    n.fz = n.z;
  });
const free = () =>
  nodes.forEach(n => {
    delete n.fx;
    delete n.fy;
    delete n.fz;
  });
g.d3Force('charge').strength(-90);
g.d3Force('link').distance(LENGTH).strength(pull);
for (const [k, f] of [
  ['x', L.forceX],
  ['y', L.forceY],
  ['z', L.forceZ]
])
  g.d3Force(k, f(0).strength(0.06));
/* When the map has learned enough to shift, the new places are worked out in one go and the steps then glide there.
       The glide takes the same time on any computer, so a slow one draws fewer frames of it and not a longer glide. */
const GLIDE = 2200;
const SHIFT = 0.05;
const REST = 6000;
const FADE = 250;
let movedAt = -REST;
let waiting = null;
let glide = null;
const soft = t => t * t * (3 - 2 * t); // starts and ends gently
function settle() {
  const all = [...nodes.values()].map(({ id, x, y, z }) => (x === undefined ? { id } : { id, x, y, z }));
  L.forceSimulation(all, 3)
    .stop()
    .alphaDecay(0.05)
    .force(
      'link',
      L.forceLink(
        [...placed]
          .map(([id, p]) => {
            const [source, target] = id.split('>');
            return { source, target, p };
          })
          .filter(l => nodes.has(l.source) && nodes.has(l.target))
      )
        .id(n => n.id)
        .distance(LENGTH)
        .strength(l => l.p)
    )
    .force('charge', L.forceManyBody().strength(-90))
    .force('center', L.forceCenter())
    .force('x', L.forceX(0).strength(0.06))
    .force('y', L.forceY(0).strength(0.06))
    .force('z', L.forceZ(0).strength(0.06))
    .tick(120);
  glide = {
    start: performance.now(),
    ends: 2,
    way: all.map(to => {
      const n = nodes.get(to.id);
      if (n.x === undefined) Object.assign(n, { x: to.x, y: to.y, z: to.z });
      return { n, from: [n.x, n.y, n.z], to: [to.x, to.y, to.z] };
    })
  };
  hold();
  {
    const to = new Map(all.map(n => [n.id, [n.x, n.y, n.z]]));
    lay(id => to.get(id) ?? place(id));
  }
  glide.eye = [base, frame(all)];
}
function slide() {
  if (!glide) return;
  const t = Math.min(1, (performance.now() - glide.start) / GLIDE);
  const k = soft(t);
  // x too, so that a step that left halfway comes back where it should be
  for (const { n, from, to } of glide.way)
    [n.x, n.y, n.z] = [n.fx, n.fy, n.fz] = from.map((a, i) => a + (to[i] - a) * k);
  /* The view moves along with the steps. */
  framed({
    m: glide.eye[0].m.map((v, i) => v + (glide.eye[1].m[i] - v) * k),
    d: glide.eye[0].d + (glide.eye[1].d - glide.eye[0].d) * k
  });
  if (t === 1 && !glide.ends--) {
    glide = null;
    g.cooldownTicks(0);
  }
}
