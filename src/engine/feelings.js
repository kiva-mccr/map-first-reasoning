/* ===== The hormone rule =====
   SET.hormone 'new' or 'all' puts the blame where the hope was lost. The map remembers how often thoughts that passed a
   point ended right, from any thought ending in this step up to this very route for this question. After a wrong answer
   each step is blamed by how far that hope fell there, and the answer step by whatever hope was left. The blame also
   lingers in the step itself and makes it less tempting everywhere, halving every SET.reachHalf thoughts. With 'new'
   that counts mostly for questions the map hardly knows: after SET.reachNew tries of a question it is felt half as
   much. With 'all' it counts in full for every question. The two parts always go together, because the lingering alone
   made maps worse. 'off' leaves map.hormones out altogether, so nothing differs from a map without the rule. */
const hormones = map => (map.hormones ??= { thoughts: 0, hope: {}, felt: {} });
const hopeKeys = (ask, steps) => {
  const last = steps.at(-1) ?? 'start';
  const pair = (steps.at(-2) ?? 'start') + '>' + last;
  return new Set(['step|' + last, 'pair|' + pair, 'ask|' + ask + '|' + pair, 'route|' + ask + '|' + steps.join('>')]);
};
function hopeAt(map, ask, steps) {
  let v = 0.5;
  for (const k of hopeKeys(ask, steps)) {
    const r = map.hormones?.hope[k];
    if (r) v = (r[0] + 2 * v) / (r[1] + 2);
  }
  return v;
}
const lingering = (map, id) => {
  const f = map.hormones?.felt[id];
  return f ? f[0] * 0.5 ** ((map.hormones.thoughts - f[1]) / SET.reachHalf) : 0;
};
const triesOf = (map, p) => map.hormones?.hope['route|' + hopeAsk(p) + '|']?.[1] ?? 0;
const unfamiliar = (map, p) => 1 / (1 + triesOf(map, p) / SET.reachNew);
/* 'apart' keeps the map's ordinary lessons exactly as with 'off'. Feelings are a record beside them: a step the right
   answer rested on feels good, a step where hope was lost feels bad, both linger and halve every SET.reachHalf
   thoughts, and they steer only while a question has been tried fewer than SET.feelTries times. */
const gladness = (map, id) => {
  const f = map.hormones?.glad?.[id];
  return f ? f[0] * 0.5 ** ((map.hormones.thoughts - f[1]) / SET.reachHalf) : 0;
};
const feeling = (map, id) => (1 + SET.feelGood * gladness(map, id)) / (1 + SET.feelBad * lingering(map, id));
const stepsOf = th => th.hops.map(h => h.link.split('>')[1]);
const hopeAsk = p => mistakeKey(p, '').slice(0, -1);
/* A share from 0 to 1 for each hop of a wrong thought. The steepest fall gets 1. */
function blameShares(map, th) {
  const ask = hopeAsk(th.puzzle);
  const steps = stepsOf(th);
  const hope = steps.map((_, i) => hopeAt(map, ask, steps.slice(0, i))).concat(0);
  const falls = steps.map((_, i) => Math.max(0, hope[i] - hope[i + 1]));
  const most = Math.max(...falls);
  return falls.map((x, i) => (most ? x / most : i === steps.length - 1 ? 1 : 0));
}
function feel(map, th, right, blame, apart) {
  const h = hormones(map);
  const ask = hopeAsk(th.puzzle);
  const steps = stepsOf(th);
  const hurt = {};
  const glad = new Set();
  const hurts = (id, x) => {
    hurt[id] = Math.max(hurt[id] ?? 0, x);
  };
  if (!apart) for (const link in blame) hurts(link.split('>')[1], blame[link]);
  else if (right) {
    const rested = restedOn(th);
    steps.forEach((id, i) => {
      if (rested.has(th.hops[i].line)) glad.add(id);
    });
  } else blameShares(map, th).forEach((x, i) => hurts(steps[i], x));
  for (let i = 0; i <= steps.length; i++)
    for (const k of hopeKeys(ask, steps.slice(0, i))) {
      const r = (h.hope[k] ??= [0, 0]);
      r[0] = r[0] * SET.hopeKeep + (right ? 1 : 0);
      r[1] = r[1] * SET.hopeKeep + 1;
    }
  for (const id in hurt)
    if (hurt[id] > 0) h.felt[id] = [Math.min(SET.reachMost, lingering(map, id) + hurt[id]), h.thoughts];
  for (const id of glad) (h.glad ??= {})[id] = [Math.min(SET.reachMost, gladness(map, id) + 1), h.thoughts];
  h.thoughts++;
}
