/* ===== Slips: standing in for a small model's mistakes =====
   The hop table never misreads anything, so there would be nothing for repeated runs to catch. With slips on, a step
   sometimes puts the wrong words in a blank. Each step of each puzzle is easy, shaky or a blind spot. A blind spot
   slips most of the time and always the same way, so running it again does not help. The rates are a guess at about 1
   step in 10, which is what Llama 1B did on a laptop. How the slips divide into the three sorts has not been
   measured. */
const SLIPS = {
  none: null,
  mixed: { easy: [0.75, 0.02], shaky: [0.2, 0.25], blind: [0.05, 0.75] },
  loose: { easy: [0, 0], shaky: [1, 0.1], blind: [0, 0] },
  stuck: { easy: [0.87, 0.02], shaky: [0, 0], blind: [0.13, 0.65] }
};
function slipRate(kind, key) {
  const s = SLIPS[kind ?? 'none'];
  if (!s) return [0, false];
  const r = chance(hash(key), 17);
  if (r < s.easy[0]) return [s.easy[1], false];
  return r < s.easy[0] + s.shaky[0] ? [s.shaky[1], false] : [s.blind[1], true];
}
/* The wrong words this step could take: what the same step says elsewhere in this puzzle, or two of its own blanks the
   wrong way round. */
const mixups = new Map();
function mixupsOf(p, id, label) {
  const key = p.id + '|' + id + '|' + label;
  if (mixups.has(key)) return mixups.get(key);
  const mine = p.table.find(r => r[0] === id && r[1] === label);
  const out = [];
  const add = (a, b) => {
    let x = a.split(' ');
    let y = b.split(' ');
    while (x.length > 1 && y.length > 1 && x[0] === y[0] && x[0] !== 'the') {
      x.shift();
      y.shift();
    }
    while (x.length > 1 && y.length > 1 && x[x.length - 1] === y[y.length - 1]) {
      x.pop();
      y.pop();
    }
    x = x.join(' ');
    y = y.join(' ');
    if (
      x !== y &&
      x.split(' ').length < 4 &&
      y.split(' ').length < 4 &&
      !x.includes(y) &&
      !y.includes(x) &&
      !out.some(o => o[0] === x && o[1] === y)
    )
      out.push([x, y]);
  };
  for (const r of p.table)
    if (r[0] === id && r[1] !== label) for (const b in r[2]) if (mine[2][b]) add(mine[2][b][0], r[2][b][0]);
  if (mine[2].X && mine[2].Y) add(mine[2].X[0], mine[2].Y[0]);
  mixups.set(key, out);
  return out;
}
