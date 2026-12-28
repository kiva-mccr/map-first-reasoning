/* ---------- what an answer costs ----------
   Smaller maps, fewer steps and fewer calls only count between maps that are equally right, so these stand beside the
   right answers and are never folded into one score. */
/* Links the map has used and still may use. Most links of a map are never used, so counting them all would say
   little. */
const linksInUse = map => Object.values(map.links).filter(l => l.uses && !l.cut).length;
/* Steps of the try that counts and of the first try. Going back keeps the steps before the shaky one, and those are
   counted once. */
const stepsIn = t => new Set([...(t.alone ?? t.first ?? t).hops, ...t.hops]).size;
const costSays = p =>
  p && 'steps' in p ? `${p.steps.toFixed(1)} steps a puzzle, ${p.links.toLocaleString('en')} links in use.` : '';
