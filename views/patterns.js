/* What the 3D map draws besides the steps: the main patterns in how a map thinks, and the trunks its pathways share.
   Only sums, no drawing, so test/patterns.mjs can check it without a browser. */
const ThoughtPatterns = (() => {
  const MOST = 6;
  const LOBES = 6;
  const dice = seed => () =>
    ((seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 4294967296;

  /* taken counts how often a pathway was used for a wording of the question: { 'who has the now|start>event': 12 }.
     Non-negative matrix factorisation (Lee and Seung's multiplicative rule) splits that table into a few habits: sets
     of pathways that are used together, for the same questions. was is the last answer: starting from it keeps each
     pattern, and so its colour, in its place. */
  function find(taken, was = null) {
    const asks = new Map();
    const links = new Map();
    const cells = [];
    for (const key in taken) {
      const [ask, link] = key.split('|');
      if (!asks.has(ask)) asks.set(ask, asks.size);
      if (!links.has(link)) links.set(link, links.size);
      cells.push([asks.get(ask), links.get(link), taken[key]]);
    }
    const R = asks.size;
    const C = links.size;
    if (R < 3) return [];
    const K = Math.max(was?.length ?? 0, Math.min(MOST, Math.floor(R / 3)));
    const sums = new Float64Array(R);
    const X = new Float64Array(R * C);
    for (const [r, , n] of cells) sums[r] += n;
    /* Each question counts the same, however often it came up. The root keeps one very common pathway from hiding the
       rest. */
    for (const [r, c, n] of cells) X[r * C + c] = Math.sqrt(n / sums[r]);
    const round = (W, H) => {
      const G = new Float64Array(K * K);
      const top = new Float64Array(K * Math.max(R, C));
      for (let a = 0; a < K; a++)
        for (let b = 0; b < K; b++) {
          let s = 0;
          for (let r = 0; r < R; r++) s += W[r * K + a] * W[r * K + b];
          G[a * K + b] = s;
        }
      for (let r = 0; r < R; r++)
        for (let c = 0; c < C; c++) {
          const x = X[r * C + c];
          if (x) for (let k = 0; k < K; k++) top[c * K + k] += W[r * K + k] * x;
        }
      for (let c = 0; c < C; c++) {
        const h = H.slice(c * K, c * K + K);
        for (let k = 0; k < K; k++) {
          let s = 1e-9;
          for (let j = 0; j < K; j++) s += G[k * K + j] * h[j];
          H[c * K + k] = (h[k] * top[c * K + k]) / s;
        }
      }
      top.fill(0);
      for (let a = 0; a < K; a++)
        for (let b = 0; b < K; b++) {
          let s = 0;
          for (let c = 0; c < C; c++) s += H[c * K + a] * H[c * K + b];
          G[a * K + b] = s;
        }
      for (let r = 0; r < R; r++)
        for (let c = 0; c < C; c++) {
          const x = X[r * C + c];
          if (x) for (let k = 0; k < K; k++) top[r * K + k] += H[c * K + k] * x;
        }
      for (let r = 0; r < R; r++) {
        const w = W.slice(r * K, r * K + K);
        for (let k = 0; k < K; k++) {
          let s = 1e-9;
          for (let j = 0; j < K; j++) s += G[k * K + j] * w[j];
          W[r * K + k] = (w[k] * top[r * K + k]) / s;
        }
      }
    };
    const missed = (W, H) => {
      let e = 0;
      for (let r = 0; r < R; r++)
        for (let c = 0; c < C; c++) {
          let s = 0;
          for (let k = 0; k < K; k++) s += W[r * K + k] * H[c * K + k];
          e += (X[r * C + c] - s) ** 2;
        }
      return e;
    };
    const some = seed => {
      const d = dice(seed);
      return [
        Float64Array.from({ length: R * K }, () => d() + 0.1),
        Float64Array.from({ length: C * K }, () => d() + 0.1)
      ];
    };
    let W, H;
    if (was?.length) {
      [W, H] = some(1);
      H.fill(0.02);
      was.forEach((p, k) => {
        for (const l in p.links) if (links.has(l)) H[links.get(l) * K + k] += p.links[l];
      });
      for (let n = 0; n < 25; n++) round(W, H);
    } else {
      const tries = [1, 2, 3, 4]
        .map(seed => {
          const t = some(seed);
          for (let n = 0; n < 40; n++) round(...t);
          return [missed(...t), t];
        })
        .sort((a, b) => a[0] - b[0]);
      [W, H] = tries[0][1];
      for (let n = 0; n < 120; n++) round(W, H);
    }
    /* A pattern's pathways are measured against each other; its share is how much of the thinking it explains. */
    const names = [...asks.keys()];
    const ids = [...links.keys()];
    const out = Array.from({ length: K }, (_, k) => {
      let size = 0;
      for (let c = 0; c < C; c++) size += H[c * K + k] ** 2;
      size = Math.sqrt(size) || 1;
      const mine = names
        .map((ask, r) => [ask, W[r * K + k] * size])
        .filter(x => x[1] > 0)
        .sort((a, b) => b[1] - a[1]);
      return {
        links: Object.fromEntries(ids.map((l, c) => [l, H[c * K + k] / size]).filter(x => x[1] > 0.05)),
        asks: mine,
        sum: mine.reduce((n, x) => n + x[1], 0)
      };
    });
    const all = out.reduce((n, p) => n + p.sum, 0) || 1;
    for (const p of out) {
      p.share = p.sum / all;
      delete p.sum;
    }
    return was?.length ? out : out.sort((a, b) => b.share - a.share);
  }

  /* Each pattern gets the kind of puzzle it is used for most. kindOf(ask) gives { kind: weight }. No two patterns get
     the same name, and a pattern keeps the name it had unless another fits clearly better. */
  function name(patterns, kindOf, was = []) {
    const bids = patterns
      .flatMap((p, i) => {
        const got = {};
        for (const [ask, w] of p.asks) {
          const k = kindOf(ask);
          for (const x in k) got[x] = (got[x] ?? 0) + w * k[x] * (was[i]?.name === x ? 1.3 : 1);
        }
        return Object.entries(got).map(([k, w]) => [w, i, k]);
      })
      .sort((a, b) => b[0] - a[0]);
    const used = new Set();
    for (const p of patterns) p.name = null;
    for (const [, i, k] of bids)
      if (!patterns[i].name && !used.has(k)) {
        patterns[i].name = k;
        used.add(k);
      }
    patterns.forEach(p => {
      p.name ??= 'Mixed';
    });
    return patterns;
  }

  /* Steps that sit together form a lobe with a hub near its middle. Trunks join the hubs, and one is laid only where
     going round over the trunks already there would be much longer. places: { step: [x, y, z] }. */
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const hubOf = (lobe, at) => [0, 1, 2].map(k => (0.82 * lobe.reduce((s, id) => s + at(id)[k], 0)) / lobe.length);
  function trunks(ids, at) {
    let lobes = ids.map(id => [id]);
    const apart = (a, b) => {
      let s = 0;
      for (const x of a) for (const y of b) s += far(at(x), at(y));
      return (s / a.length / b.length) * (1 + 0.04 * (a.length + b.length));
    };
    while (lobes.length > LOBES) {
      let best = [Infinity];
      lobes.forEach((a, i) =>
        lobes.forEach((b, j) => {
          if (j > i) {
            const d = apart(a, b);
            if (d < best[0]) best = [d, i, j];
          }
        })
      );
      lobes[best[1]] = lobes[best[1]].concat(lobes[best[2]]);
      lobes.splice(best[2], 1);
    }
    const hubs = lobes.map(l => hubOf(l, at));
    const n = hubs.length;
    const D = hubs.map((_, i) => hubs.map((_, j) => (i === j ? 0 : Infinity)));
    const next = hubs.map(() => hubs.map((_, j) => j));
    const pairs = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([far(hubs[i], hubs[j]), i, j]);
    for (const [d, i, j] of pairs.sort((a, b) => a[0] - b[0]))
      if (D[i][j] > 1.45 * d)
        for (const [x, y] of [
          [i, j],
          [j, i]
        ])
          for (let a = 0; a < n; a++)
            for (let b = 0; b < n; b++) {
              const via = D[a][x] + d + D[y][b];
              if (via < D[a][b]) {
                D[a][b] = via;
                next[a][b] = a === x ? y : next[a][x];
              }
            }
    const home = new Map();
    lobes.forEach((l, i) => l.forEach(id => home.set(id, i)));
    /* The hubs a pathway passes, from its first step to its last. */
    const way = (from, to) => {
      const out = [home.get(from)];
      for (let h = out[0]; h !== home.get(to) && out.length <= n;) out.push((h = next[h][home.get(to)]));
      return out;
    };
    return { lobes, way };
  }
  return { find, name, trunks, hubOf };
})();
