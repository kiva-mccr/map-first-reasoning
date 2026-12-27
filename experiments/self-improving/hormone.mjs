// "Local blame plus reach", the strongest rule from experiments/blame, moved onto this engine. Off unless SET.local is on.
// Blame goes to the steps where the map's own hope of ending right fell, and a blamed step is a little less tempting everywhere for a while.
export const hormone = (s, rep) => {
  s = rep(s, 'function options(map, th,', `
const hLvl = (map, k) => { const h = map.h?.[k]; return h ? h[0] * Math.pow(.5, ((map.t ?? 0) - h[1]) / 200) : 0; };
const cKeys = (ask, ids) => { const n = ids.length, last = ids[n - 1] ?? 'start', pair = (ids[n - 2] ?? 'start') + '>' + last; return ['g' + last, 'p' + pair, 'a' + ask + '|' + pair, 'r' + ask + '|' + ids.join('>')]; };
const hope = (map, ask, ids) => { let v = .5; for (const k of cKeys(ask, ids)) { const r = map.c?.[k]; if (r) v = (r[0] + 2 * v) / (r[1] + 2); } return v; };
function dropShares(map, th) {
  const ask = askShape(th.puzzle).join(' '), w = th.hops.map(h => h.link.split('>')[1]), v = w.map((_, k) => hope(map, ask, w.slice(0, k))); v.push(0);
  let s = w.map((_, k) => Math.max(0, v[k] - v[k + 1])); const m = Math.max(...s); s = m ? s.map(x => x / m) : w.map((_, i) => +(i === w.length - 1));
  const link = {}, to = {}; th.hops.forEach((h, i) => { link[h.link] = Math.max(link[h.link] ?? 0, s[i]); to[w[i]] = Math.max(to[w[i]] ?? 0, s[i]); }); return { link, to };
}
function options(map, th,`);
  s = rep(s, '/ (1 + missed * SET.mistakeWeight), missed', "/ (1 + missed * SET.mistakeWeight) / (SET.local ? 1 + .1 * hLvl(map, '-*|' + id) : 1), missed");
  s = rep(s, 'rested = ranOut ? new Set(th.hops.map(h => h.line)) : restedOn(th), route', 'shares = SET.local && !right && th.hops.length ? dropShares(map, th) : null, rested = ranOut || shares ? new Set(th.hops.map(h => h.line)) : restedOn(th), route');
  s = rep(s, 'const part = id => right ||', "const part = id => shares ? shares.link[id] ?? shares.to[id.split('>')[1]] ?? 0 : right ||");
  s = rep(s, '  return { right, surprise, changes };', `  if (SET.local) {
    map.t ??= 0; map.h ??= {}; map.c ??= {}; const ask = askShape(th.puzzle).join(' '), w = th.hops.map(h => h.link.split('>')[1]);
    if (shares) for (const id in shares.link) if (shares.link[id] > 0) { const k = '-*|' + id.split('>')[1]; map.h[k] = [Math.min(12, hLvl(map, k) + shares.link[id]), map.t]; }
    for (let k = 0; k <= w.length; k++) for (const key of new Set(cKeys(ask, w.slice(0, k)))) { const c = map.c[key] ??= [0, 0]; c[0] = c[0] * .98 + (right ? 1 : 0); c[1] = c[1] * .98 + 1; }
    map.t++;
  }
  return { right, surprise, changes };`);
  return s;
};
