// Does the hole left by a hidden step sit where that step was? No language model. node holes.mjs spare|useful [model]
import { dice, USEFUL, SPARE, space, spots, corners, pickHoles, dot, mean } from './space.mjs';
export const SCORES = { 'open': h => h.open, 'close corners': h => h.close, 'used': h => h.used, 'open + used': h => h.open * Math.sqrt(h.used), 'open + work together': h => h.open * (.1 + h.tied) * Math.sqrt(h.used), 'open + close corners': h => h.open * (1 + h.close), 'open + close + together': h => h.open * (1 + h.close) * (.1 + h.tied) };
if (process.argv[1].endsWith('holes.mjs')) {
  const [, , set, model] = process.argv, N = 8, rows = {}; const rnd = dice(1);
  for (const hide of set === 'spare' ? SPARE : USEFUL) {
    const S = await space([hide], { model }), list = spots(S), v = await S.put(S.T[hide].text), near = hs => Math.max(...hs.map(h => dot(v, h.centre))), luck = Array.from({ length: 1000 }, () => near(pickHoles(list, () => rnd(), N)));
    for (const [name, score] of Object.entries(SCORES)) { const got = near(pickHoles(list, score, N)); (rows[name] ??= []).push([hide, got, luck.filter(x => x < got).length / 1000]); }
    const cs = corners(S); for (const [name, score] of [['missing corner, close pair', h => h.close], ['missing corner, open', h => h.open], ['missing corner, both', h => h.close * h.open]]) { const got = near(pickHoles(cs, score, N)); (rows[name] ??= []).push([hide, got, luck.filter(x => x < got).length / 1000]); }
    (rows['luck, middle'] ??= []).push([hide, luck.sort((a, b) => a - b)[500], .5]); (rows['best spot there is'] ??= []).push([hide, near(list), 1]);
    (rows['nearest step'] ??= []).push([hide, Math.max(...S.ids.map(i => dot(v, S.at[i]))), 1]);
  }
  console.log(`${set}, ${N} holes each. Closeness to the hidden step (1 is the same place), and the share of lucky picks it beats (.50 is luck)`);
  for (const [n, r] of Object.entries(rows)) console.log(n.padEnd(26), mean(r.map(x => [x[1]]))[0].toFixed(2), mean(r.map(x => [x[2]]))[0].toFixed(2), ' ', r.map(x => `${x[0]} ${x[2].toFixed(2)}`).join(', '));
}
