/* Where steps belong depends on how hard each pathway pulls. When the queue compares two sides, their maps take turns
   on the page, so the places come from both together. The steps then stay where they are while the sides alternate, and
   only the links change. */
const sides = new Map();
const away = new Map();
function pulls(s) {
  const job = k => (typeof k === 'string' ? k.split('|')[0] : k);
  for (const k of sides.keys()) if (job(k) !== job(s.key)) sides.delete(k);
  sides.set(s.key, new Map([...links].map(([id, l]) => [id, pull(l)])));
  const mean = new Map();
  for (const side of sides.values()) for (const [id, p] of side) mean.set(id, (mean.get(id) ?? 0) + p / sides.size);
  return mean;
}
/* The patterns in how the map thinks, from its count of which pathways it took for which wording. In a queue, from all
   sides of the job. Looked for again at most once every few seconds, starting from the last ones, so each keeps its
   colour. */
const tallies = new Map();
let foundAt = -REST;
let foundFor = null;
function habits(s) {
  if (!s.taken) {
    if (!tallies.size || (tallies.delete(s.key) && !tallies.size)) {
      patterns = [];
      foundFor = null;
    }
    return;
  }
  for (const k of tallies.keys()) if (!sides.has(k)) tallies.delete(k);
  if (!tallies.size) {
    patterns = [];
    foundAt = -REST;
    foundFor = null;
  }
  tallies.set(s.key, s.taken);
  if (foundFor === s.count || (s.running && performance.now() - foundAt < REST)) return;
  foundFor = s.count;
  foundAt = performance.now();
  let all = s.taken;
  if (tallies.size > 1) {
    all = {};
    for (const t of tallies.values()) for (const k in t) all[k] = (all[k] ?? 0) + t[k];
  }
  patterns = ThoughtPatterns.name(ThoughtPatterns.find(all, patterns), s.kinds, patterns);
  if (only >= patterns.length) only = null;
}
/* Strands ease towards the truth: what is drawn (seen) follows what is true (goal), quickly at first and then gently.
       In a fast run each redraw takes them part of the way, because extra redraws would slow the run down. */
let fading = false;
let swift = false;
let eased = 0;
function begin(first, quick) {
  if (first || calm()) ease(1);
  else if (quick) ease(0.35);
  else {
    if (!fading) eased = performance.now() - 100;
    fading = true;
    step();
  }
}
function step() {
  const now = performance.now();
  const past = now - eased;
  if (past >= 100) {
    eased = now;
    ease(1 - Math.exp(-Math.min(past, 200) / FADE));
  }
}
/* Something large goes no faster than MOST at a time, so a slow computer never shows a thin line turn thick at once. */
const MOST = 0.9;
function ease(part) {
  fading = false;
  const near = (o, name, to) => {
    const was = o[name] ?? 0;
    if (Math.abs(to - was) < 0.02 || part === 1) o[name] = to;
    else {
      o[name] = was + Math.sign(to - was) * Math.min(MOST, Math.abs(to - was) * part);
      fading = true;
    }
  };
  for (const [key, st] of strands) {
    const was = st.seen;
    near(st, 'seen', st.goal);
    if (st.seen !== was) dirty = changed = true;
    if (!st.goal && !st.seen) strands.delete(key);
  }
}
/* The library is told only when a step or a pathway came or went, or something has to move. */
function hand(moving, jump) {
  const as = [...nodes.keys()].join() + '/' + [...links.keys()].join();
  if (!moving && as === linksAs) return;
  linksAs = as;
  ticking = changed = true;
  g.warmupTicks(jump ? 300 : 0)
    .cooldownTicks(glide ? Infinity : moving ? 2 : 0)
    .graphData({ nodes: [...nodes.values()], links: [...links.values()] });
}
function draw(s) {
  const first = mapKey === null;
  mapKey = s.key;
  const seen = new Set();
  for (const l of s.links) {
    seen.add(l.from);
    seen.add(l.to);
  }
  for (const t of s.nodes) {
    const n = nodes.get(t.id) || away.get(t.id) || { id: t.id };
    Object.assign(n, { state: null, blur: 0, picked: false }, t, { known: seen.has(t.id) });
    nodes.set(t.id, n);
    away.delete(t.id);
  }
  for (const [id, n] of nodes)
    if (!s.nodes.some(t => t.id === id)) {
      nodes.delete(id);
      away.set(id, n);
    } // it finds its old place if it comes back
  const next = new Map();
  for (const l of s.links) {
    const id = l.from + '>' + l.to;
    if (l.from === l.to || !nodes.has(l.from) || !nodes.has(l.to)) continue;
    next.set(id, Object.assign(links.get(id) || { id, source: l.from, target: l.to }, l));
  }
  const grown = [...nodes.values()].some(n => n.x === undefined);
  links = next;
  /* The layout follows the map: once pathway strengths have shifted enough to matter, steps glide to where they now
     belong. */
  const now = pulls(s);
  let off = 0;
  let all = 0;
  for (const id of new Set([...now.keys(), ...placed.keys()])) {
    const p = now.get(id) ?? 0;
    all += p;
    off += Math.abs(p - (placed.get(id) ?? 0));
  }
  const due = off > Math.max(0.15, all * SHIFT);
  const left = s.running ? movedAt + (s.sparing ? 4 : 1) * REST - performance.now() : 0;
  const shifted = due && left <= 0;
  clearTimeout(waiting);
  // during a run at most one glide every few seconds. When the run ends, the last one comes at once, so nothing moves
  // later
  if (due && !shifted)
    waiting = setTimeout(() => {
      if (!shut) draw(s);
    }, left);
  if (shifted) movedAt = performance.now();
  const moving = first || grown || shifted;
  const jump = moving && (first || calm());
  if (moving) {
    refit ||= first;
    moved = true;
    placed.clear();
    now.forEach((p, id) => placed.set(id, p));
  }
  lit = s.lit ? (links.get(s.lit) ?? null) : null;
  ways = s.ways;
  peek = null;
  trail = s.trail.filter((id, i, all) => all.lastIndexOf(id) === i);
  if (s.lit !== wasLit) {
    wired = !!lit && !s.fast;
    if (wired) wire.send(s.share, s.ms);
  }
  habits(s);
  /* A step that left is only emptied. It keeps its holder, because the library still hangs on to it if the step is back
     at once. */
  for (const [id, h] of holders)
    if (!nodes.has(id) && h.as) {
      strip(h);
      h.as = null;
    }
  if (jump) {
    glide = null;
    free();
    loose = true;
  } else if (moving) settle();
  else if (!loose && laid && [...nodes.values()].some(n => !laid.ids.has(n.id))) lay();
  restrand();
  marks();
  nodes.forEach(paint);
  {
    const now =
      [...links.values()]
        .filter(l => l.route)
        .map(l => l.id)
        .join() +
      '/' +
      s.lit +
      '/' +
      tag(pointed()) +
      '/' +
      share +
      '/' +
      only +
      '/' +
      coat +
      '/' +
      ways.map(tag2) +
      '/' +
      trail;
    if (now !== wasLook) {
      wasLook = now;
      dirty = changed = true;
    }
  }
  tell();
  swift = s.fast;
  sparing = s.sparing;
  begin(first, swift);
  {
    const was = stirred;
    soup.set(s.hormones, s.running);
    stir();
    if (stirred || was) changed = true;
  }
  hand(moving, jump);
  working = s.working ?? null;
  wasLit = s.lit;
  if (changed) {
    changed = false;
    wake();
  } else overlay(); // a new word in the thread changes nothing here
}
