/* ---------- the trend on the learning graph ----------
   list: [{ n: puzzles run, all: share right }], from the first point at which every puzzle has been tried. total: how
   many puzzles there are. One point averages the latest try at every puzzle, so only points a whole round apart are
   separate measurements. The check below uses those, and takes the usual jump from one round to the next as its measure
   of luck. */
const TREND = {
  climb: 0.02,
  sure: 2.6,
  gain: 0.01,
  most: 0.02,
  luck: 2.4,
  rounds: 80,
  share: 0.5,
  slow: 2,
  latest: 3000,
  hold: 5
};
/* A straight line fitted to the points around each one, so the trend follows the bends and does not lag at the ends. */
function smooth(list, total) {
  const span = list.length ? list.at(-1).n - list[0].n : 0;
  if (span < 2 * total) return [];
  const half = Math.max(total, span / 12);
  const sums = [[0, 0, 0, 0, 0]];
  const from = list[0].n;
  for (const { n, all } of list) {
    const x = n - from;
    const s = sums.at(-1);
    sums.push([s[0] + 1, s[1] + x, s[2] + all, s[3] + x * x, s[4] + x * all]);
  }
  let a = 0;
  let b = 0;
  return list.map(({ n }) => {
    while (list[a].n < n - half) a++;
    while (b < list.length && list[b].n <= n + half) b++;
    const [k, x, y, xx, xy] = sums[b].map((v, i) => v - sums[a][i]);
    const spread = k * xx - x * x;
    const slope = spread > 0 ? (k * xy - x * y) / spread : 0;
    return { n, all: Math.min(1, Math.max(0, (y - slope * x) / k + slope * (n - from))) };
  });
}
/* One point for each whole round, always at the same places, so the answer changes at most once a round. */
function wholeRounds(list, total) {
  const rounds = [];
  if (!list.length) return rounds;
  for (let n = list[0].n, i = 0; n <= list.at(-1).n; n += total) {
    while (i < list.length - 1 && Math.abs(list[i + 1].n - n) <= Math.abs(list[i].n - n)) i++;
    if (rounds.at(-1) !== list[i]) rounds.push(list[i]);
  }
  return rounds;
}
const meanOf = l => l.reduce((s, p) => s + p.all, 0) / l.length;
const halves = l => {
  const h = l.length >> 1;
  return meanOf(l.slice(-h)) - meanOf(l.slice(-2 * h, -h));
}; // how much better the newer half is
/* Where improvement stopped, or null: the longest stretch up to now, at least TREND.rounds and half of the run, whose
   newer half is no better than its older half, with enough rounds that a real gain of TREND.most would most likely have
   shown. */
function stoppedFrom(rounds, jump) {
  for (let i = 0; rounds.length - i >= Math.max(TREND.rounds, TREND.share * rounds.length); i++) {
    const l = rounds.slice(i);
    const gain = halves(l);
    const luck = jump * Math.sqrt(2 / (l.length >> 1));
    if (gain <= TREND.gain && Math.max(0, gain) + TREND.luck * luck <= TREND.most) return rounds[i];
  }
  return null;
}
/* { state: 'climbing' | 'slow' | 'falling' | 'stopped' | null, since, score }. 'slow': the newest rounds show nothing,
   but the newer half of the run does. 'stopped' has to hold for TREND.hold rounds in a row. */
function trendOf(list, total) {
  const rounds = wholeRounds(list, total);
  const none = { state: null };
  if (rounds.length < 6) return none;
  const jump = Math.max(
    0.005,
    Math.sqrt(rounds.slice(1).reduce((s, p, i) => s + (p.all - rounds[i].all) ** 2, 0) / (rounds.length - 1) / 2)
  );
  const wide = Math.max(3, Math.min(Math.round(TREND.latest / total), Math.floor(rounds.length / 3)));
  const change = halves(rounds.slice(-2 * wide));
  if (Math.abs(change) > Math.max(TREND.climb, TREND.sure * jump * Math.sqrt(2 / wide)))
    return { state: change > 0 ? 'climbing' : 'falling' };
  const later = rounds.slice(-(rounds.length >> 1));
  const more = later.length >= 16 ? halves(later) : 0;
  if (more > TREND.gain && more > TREND.slow * jump * Math.sqrt(2 / (later.length >> 1))) return { state: 'slow' };
  const seen = Array.from({ length: TREND.hold }, (_, k) => stoppedFrom(rounds.slice(0, rounds.length - k), jump));
  if (seen.includes(null)) return none;
  return { state: 'stopped', since: seen[0].n, score: meanOf(rounds.filter(p => p.n >= seen[0].n)) };
}
const roughly = n => {
  const step = n >= 10000 ? 1000 : n >= 1000 ? 500 : 50;
  return (Math.round(n / step) * step).toLocaleString('en');
};
const trendWords = t =>
  t.state === 'climbing'
    ? 'Still climbing.'
    : t.state === 'slow'
      ? 'Still improving, but slowly.'
      : t.state === 'falling'
        ? 'Getting worse.'
        : t.state === 'stopped'
          ? `No clear gain since about puzzle ${roughly(t.since)}, at about ${Math.round(t.score * 100)}%.`
          : '';
