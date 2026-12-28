/* ----- pathways ----- */
/* Steps that sit close share a hub, and pathways run together through the hubs (patterns.js). What is drawn is not one
   line for each pathway but strands: every corner of the shared way once for the trunk, and once more for each pattern
   that uses it, in that pattern's colour. A strand is named by what it joins, so it stays the same strand while the map
   learns. seen is its width now, goal where that is heading. */
const strands = new Map();
const paths = new Group();
paths.name = 'pathways';
g.scene().add(paths);
let patterns = [];
let only = null;
let laid = null;
let dirty = false;
let hover = null;
let held = null;
let centres = new Map();
let tones = {};
const SIDE = [
  [1, 0, 0],
  [0, 1, 0],
  [-1, 0, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
].map(v => v.map(x => x * 2.4));
const SEGMENTS = 10;
const place = id => {
  const n = nodes.get(id) ?? away.get(id);
  return n?.x === undefined ? [0, 0, 0] : [n.x, n.y, n.z];
};
const hubAt = hub => {
  let p = centres.get(hub);
  if (!p) centres.set(hub, (p = ThoughtPatterns.hubOf(hub.split(','), place)));
  return p;
};
const endAt = (end, hub) => {
  if (end[0] === '@') return place(end.slice(1));
  const a = hubAt(hub);
  const b = hubAt(end);
  return a.map((v, i) => (v + b[i]) / 2);
};
function bend(from, hub, to) {
  const a = endAt(from, hub);
  const h = hubAt(hub);
  const b = endAt(to, hub);
  const out = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const u = 1 - t;
    out.push(a.map((v, k) => u * u * v + 2 * u * t * h[k] + t * t * b[k]));
  }
  return out;
}
function lay(at = place) {
  const ids = [...nodes.values(), ...away.values()].filter(n => n.x !== undefined).map(n => n.id);
  const { lobes, way } = ThoughtPatterns.trunks(ids, at);
  const names = lobes.map(l => [...l].sort().join());
  laid = { ids: new Set(ids), way: (a, b) => ['@' + a, ...way(a, b).map(i => names[i]), '@' + b] };
}
const corners = l => {
  if (l.laid !== laid) {
    l.laid = laid;
    l.corners = [];
    if (laid && l.from !== l.to && laid.ids.has(l.from) && laid.ids.has(l.to)) {
      const w = laid.way(l.from, l.to);
      for (let i = 1; i < w.length - 1; i++) l.corners.push([w[i - 1], w[i], w[i + 1]]);
    }
  }
  return l.corners;
};
const course = l => {
  const out = corners(l).flatMap(x => bend(...x));
  return out.length ? out : [place(l.from), place(l.to)];
};
function restrand() {
  const want = new Map();
  const load = (kind, l, much) => {
    for (const [a, hub, b] of corners(l)) {
      const [x, y] = a < b ? [a, b] : [b, a];
      const key = kind + '|' + x + '|' + hub + '|' + y;
      let w = want.get(key);
      if (!w) want.set(key, (w = { kind, ends: [x, hub, y], sum: 0, via: [] }));
      w.sum += much;
      w.via.push(l);
    }
  };
  for (const l of links.values()) load(-1, l, l.weight ** 2);
  patterns.forEach((p, k) => {
    for (const id in p.links) if (links.has(id)) load(k, links.get(id), p.links[id]);
  });
  for (const st of strands.values()) st.goal = 0;
  for (const [key, w] of want) {
    let st = strands.get(key);
    if (!st) strands.set(key, (st = { kind: w.kind, ends: w.ends, seen: 0 }));
    st.via = w.via;
    st.goal = w.kind < 0 ? Math.min(8, 0.5 + 0.6 * w.sum) : w.sum > 0.1 ? Math.min(5.5, 0.2 + 2.6 * w.sum) : 0;
  }
}
/* The map itself is muted. What belongs to the thought, or is pointed at, wears the full colour of the pattern it
   belongs to most. */
function tone(k, by) {
  const key = k + '/' + by;
  if (tones[key]) return tones[key];
  const t = new Color(`rgb(${c[TINTS[k]] ?? c.ink})`);
  const h = {};
  t.getHSL(h, SRGBColorSpace);
  t.setHSL(h.h, Math.min(1, h.s * by), h.l, SRGBColorSpace);
  return (tones[key] = { ink: t, rgb: t.getStyle(SRGBColorSpace).replace(/[^\d,]/g, '') });
}
const plain = k => (tones[k] ??= { ink: new Color(`rgb(${c[k]})`), rgb: c[k] });
function owner(id) {
  let best = 0.02;
  let own = null;
  patterns.forEach((p, k) => {
    if ((p.links[id] ?? 0) > best) {
      best = p.links[id];
      own = k;
    }
  });
  return own;
}
const bright = id => {
  const k = owner(id);
  return k === null ? plain('ink') : tone(k, 1.35);
};
/* A line is a flat ribbon that always faces the view, two triangles for each stretch, and all lines of a layer share
   one draw call. The graphics chip works out the width, never below one real pixel: a thinner line gets paler instead,
   so it never breaks up into dots. The edge fades over the last pixel, so it shows no steps. Paler otherwise means
   mixed towards the page's colour, not see-through, so crossing lines stay calm. */
const RIBBON = {
  vertexShader: `attribute vec3 along; attribute vec3 tint; attribute vec3 edge; uniform float pixels, fine, slim; varying vec3 shade; varying float cover, across, middle, deep;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.); deep = -p.z; vec3 d = normalize((modelViewMatrix * vec4(along, 0.)).xyz), n = cross(d, p.xyz); n /= max(length(n), 1e-5);
          float w = edge.y * slim, least = -p.z / pixels * fine; cover = min(1., w / least); w = max(w, least); float wide = w * .5 + least; across = edge.x * wide / least; middle = w * .5 / least; p.xyz += n * edge.x * wide + d * edge.z * w * .5; gl_Position = projectionMatrix * p; shade = tint;
        }`,
  fragmentShader: `uniform float reach, thins; varying vec3 shade; varying float cover, across, middle, deep; void main() { gl_FragColor = vec4(shade, cover * clamp(middle + .5 - abs(across), 0., 1.) * mix(1., mix(.05, 1., smoothstep(.5, .88, deep / reach)), thins));
        #include <colorspace_fragment>
        }`
};
const pixels = { value: 1 };
const fine = { value: 1 };
const reach = { value: 300 };
// slim: lines and dots keep their size on the screen when the view zooms in. pixels: how large one unit is, one unit
// away. fine: the size of one real pixel. reach: how far the middle of the view is. What is much closer than that
// goes nearly see-through, except the thought itself
const slim = { value: 1 };
function lines(items, order, top) {
  const at = [];
  const along = [];
  const tint = [];
  const edge = [];
  const index = [];
  const page = plain('card').ink;
  let n = 0;
  for (const x of items) {
    const t = page.clone().lerp(x.tone.ink, x.alpha);
    const P = x.pts;
    const last = P.length - 1;
    const w = Math.max(0.02, x.width);
    const way = i => {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(last, i + 1)];
      return a.map((v, k) => b[k] - v);
    };
    /* Each cut across the ribbon is two corners; the first and last two make a soft tip. */
    const cuts = [[0, 0, -1], [0, 0.75, -0.66], ...P.map((_, i) => [i, 1, 0]), [last, 0.75, 0.66], [last, 0, 1]];
    cuts.forEach(([i, side, push], k) => {
      const d = way(i);
      for (const s of [-side, side]) {
        at.push(...P[i]);
        along.push(...d);
        tint.push(t.r, t.g, t.b);
        edge.push(s, w, push);
      }
      if (k) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      n += 2;
    });
  }
  if (!n) return;
  const shape = new BufferGeometry();
  for (const [name, list] of [
    ['position', at],
    ['along', along],
    ['tint', tint],
    ['edge', edge]
  ])
    shape.setAttribute(name, new BufferAttribute(new Float32Array(list), 3));
  shape.setIndex(index);
  const o = new Mesh(
    shape,
    new ShaderMaterial({
      ...RIBBON,
      uniforms: { pixels, fine, slim, reach, thins: { value: top ? 0 : 1 } },
      side: DoubleSide,
      depthWrite: false,
      depthTest: !top,
      transparent: true
    })
  );
  o.renderOrder = order;
  o.frustumCulled = false;
  paths.add(o);
}
let ways = [];
let peek = null;
let wired = false;
const tag2 = w => w.from + '>' + w.to;
const wire = ThoughtWire.on(L, g.scene(), { calm });
const chosen = () => {
  for (const n of nodes.values()) if (n.picked) return n.id;
  return null;
};
const pointed = () => {
  const id = chosen();
  return hover ?? held ?? (id ? ofStep(id) : null);
};
function weave() {
  dirty = false;
  centres = new Map();
  for (const o of paths.children) {
    o.geometry.dispose();
    o.material.dispose();
  }
  paths.clear();
  const back = [];
  const front = [];
  const over = [];
  const f = pointed();
  const widths = (paths.userData.widths = new Map());
  if (share > 0)
    for (const [key, st] of strands) {
      if (!st.seen) continue;
      const pts = bend(...st.ends);
      const width = st.seen * share;
      const grown = Math.min(1, st.seen / 0.4);
      widths.set(key, width);
      if (st.kind < 0) {
        back.push({ pts, width, tone: plain('soft'), alpha: (patterns.length ? 0.1 : 0.4) * grown });
        continue;
      }
      /* Each pattern keeps to its own side of the trunk, and all meet again at a step. */
      pts.forEach((p, i) => {
        const k = Math.min(1, st.ends[0][0] === '@' ? i / 4 : 1, st.ends[2][0] === '@' ? (SEGMENTS - i) / 4 : 1);
        for (let j = 0; j < 3; j++) p[j] += SIDE[st.kind][j] * k * share;
      });
      front.push({
        pts,
        width,
        tone: tone(st.kind, only === st.kind ? 1.35 : 0.4),
        alpha:
          grown * (only === st.kind ? 1 : only === null ? Math.min(0.6, 0.3 + Math.max(0, st.seen - 0.2) / 2.6) : 0.12)
      });
    }
  front.sort((a, b) => a.alpha - b.alpha);
  for (const l of links.values())
    if (l.route && l.from !== l.to)
      over.push({
        pts: ThoughtWire.round(L, course(l)),
        width: f ? 0.9 : 0.2 + (l === lit ? 1.7 : 1.3) * l.weight ** 1.5,
        tone: bright(l.id),
        alpha: f || (l === lit && wired) ? 0.35 : 1,
        late: l === lit
      });
  /* The other ways the thought could have gone: short twigs that end in nothing. The one pointed at in the thread shows
     where it leads. */
  const twig = (w, whole) => {
    const all = ThoughtWire.round(L, course({ from: w.from, to: w.to }));
    over.push({
      pts: whole ? all : all.slice(0, Math.max(3, Math.round(all.length * 0.35))),
      width: (whole ? 0.6 : 0.2) + 1.1 * limit(w.weight) ** 1.5,
      tone: bright(w.from + '>' + w.to),
      alpha: whole ? 1 : 0.75,
      late: whole
    });
  };
  if (!f) for (const w of ways) if (nodes.has(w.to) && !(peek && tag2(w) === tag2(peek))) twig(w);
  if (peek && nodes.has(peek.to) && nodes.has(peek.from)) twig(peek, true);
  if (wired && lit && !f) wire.lay(ThoughtWire.round(L, course(lit)), bright(lit.id).ink);
  else wire.hide();
  over.sort((a, b) => a.late - b.late);
  lines(back, -1);
  lines(front, 0);
  lines(over, 1, true);
  if (f)
    lines(
      f.links.map(l => ({ pts: course(l), width: 0.2 + 1.9 * l.weight ** 1.5, tone: bright(l.id), alpha: 1 })),
      2,
      true
    );
}
