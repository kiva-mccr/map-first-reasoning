/* ---------- joining a page ---------- */
const HORMONES = {
  blame: ['Blame', 'this step helped lead to a wrong answer'],
  comfort: ['Comfort', 'this step helped lead to a right answer']
};
function legend(has) {
  const ring = id => {
    const i = make('i', 'ring');
    i.style.setProperty('--tint', `var(--${id})`);
    return i;
  };
  const line = (...parts) => {
    const s = make('span');
    s.append(...parts);
    return s;
  };
  return [
    line(make('b', '', 'Hormones')),
    ...has.map(id => line(ring(id), `${HORMONES[id][0]}: ${HORMONES[id][1]}`)),
    line('More rings mean more of it, and it fades as the map thinks on')
  ];
}
/* The hormones on the 2D map (3D: rings.js): lines of equal strength around the steps that hold the most, like the height lines of a
   hill. Where there is little in all, there are fewer lines. held: { blame: { step: 0 to 1 } }. */
const RINGS = [0.4, 0.55, 0.7, 0.85];
const CELL = 10;
function isolines(box, nodes) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'viso');
  svg.setAttribute('aria-hidden', 'true');
  box.prepend(svg);
  let drawn = '';
  return held => {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    const as =
      w +
      'x' +
      h +
      Object.entries(held)
        .map(
          ([k, all]) =>
            k +
            Object.entries(all)
              .filter(x => x[1] > 0.02)
              .map(([id, v]) => id + Math.round(v * 50))
        )
        .join();
    if (as === drawn) return;
    drawn = as;
    svg.replaceChildren();
    const W = Math.ceil(w / CELL) + 1;
    const H = Math.ceil(h / CELL) + 1;
    for (const kind in held) {
      const field = new Float32Array(W * H);
      const top = Math.max(0.15, ...Object.values(held[kind]));
      let any = false;
      for (const id in held[kind]) {
        const v = held[kind][id];
        const n = nodes[id];
        if (!(v > 0.02) || !n?.offsetWidth) continue;
        any = true;
        const cx = n.offsetLeft;
        const cy = n.offsetTop; // the page centres each button on its place
        const across = Array.from({ length: W }, (_, i) =>
          Math.exp(-((Math.max(0, Math.abs(i * CELL - cx) - n.offsetWidth / 2 + 14) / 34) ** 2) / 2)
        );
        const down = Array.from(
          { length: H },
          (_, j) => v * Math.exp(-((Math.max(0, Math.abs(j * CELL - cy) - n.offsetHeight / 2 + 14) / 34) ** 2) / 2)
        );
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) field[j * W + i] = Math.max(field[j * W + i], across[i] * down[j]);
      }
      if (!any) continue;
      const g = document.createElementNS(NS, 'g');
      g.style.color = `var(--${kind})`;
      svg.append(g);
      window
        .isoLines()
        .size([W, H])
        .smooth(true)
        .thresholds(RINGS.map(x => x * top))(field)
        .forEach((r, i) => {
          const d = r.coordinates
            .map(p =>
              p
                .map(
                  q =>
                    'M' +
                    q.map(([x, y]) => `${((x - 0.5) * CELL).toFixed(1)},${((y - 0.5) * CELL).toFixed(1)}`).join('L') +
                    'Z'
                )
                .join('')
            )
            .join('');
          if (!d) return;
          const e = document.createElementNS(NS, 'path');
          e.setAttribute('d', d);
          e.setAttribute('stroke-width', 1.1 + i * 0.2);
          g.append(e);
        });
    }
  };
}
