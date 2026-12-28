/* The ring that breathes around the step being worked on is a plain page element laid over the map. The browser moves
   it by itself, so the map can stand still while the model thinks. */
let ring = null;
let working = null;
const onScreen = (x, y, z) => {
  const p = g.graph2ScreenCoords(x, y, z);
  const e = g.camera().matrixWorldInverse.elements;
  const deep = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
  return { x: p.x, y: p.y, px: box.clientHeight / 2 / Math.tan((g.camera().fov * Math.PI) / 360) / Math.max(1, deep) };
};
const at = (p, size) =>
  `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) scale(${((size * slim.value * p.px) / 100).toFixed(4)})`;
function overlay() {
  const n = nodes.get(working);
  const there = n && n.x !== undefined;
  if (!there) {
    ring?.el.remove();
    ring = null;
  } else {
    const p = onScreen(n.x, n.y, n.z);
    const steps = calm()
      ? [
          { transform: at(p, 24.3), opacity: 0.6 },
          { transform: at(p, 24.3), opacity: 0.6 }
        ]
      : [
          { transform: at(p, 12.9), opacity: 1 },
          { transform: at(p, 40.6), opacity: 0 }
        ];
    const as = JSON.stringify(steps);
    if (!ring) {
      const el = make('i', 'vring');
      el.style.cssText = 'width:100px;height:100px;border-width:5px';
      box.append(el);
      ring = { el, move: el.animate(steps, { duration: 1300, iterations: Infinity }) };
    } else if (ring.as !== as) ring.move.effect.setKeyframes(steps);
    ring.as = as;
  }
}
