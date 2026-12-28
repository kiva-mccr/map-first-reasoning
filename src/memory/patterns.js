/* One example, turned into a pattern. "fixed" lists the changing parts that must stay as they are. */
function patternOf(x, fixed, more = []) {
  const outs = Object.entries(x.by).map(([b, w]) => [b, low(w)]);
  const values = new Set(more);
  const texts = x.from.map(l => l.text);
  const all = [...texts, ...outs.map(o => o[1])];
  outs.forEach(([, w]) => {
    if (x.t === 'answer' && texts.includes(w) && w.includes(' ') && !w.split(' ').some(y => SPLITS.has(y)))
      return void values.add(w); // the answer is the whole line: "the vase falls"
    if (texts.includes(w) || !texts.some(s => within(w, s))) return;
    const held = / ((?:the|a|an) [a-z'-]+)/.exec(w);
    // "gave the coin to" holds a thing of its own
    values.add(held && !SPLITS.has(w.split(' ')[0]) && x.t !== 'answer' && !ARTICLE.has(w.split(' ')[0]) ? held[1] : w);
  });
  texts.forEach((a, i) =>
    all.forEach((b, j) => {
      if (j > i && a !== b) shared(a, b).forEach(v => values.add(v));
    })
  );
  /* "wolves are afraid of cats" and "winona is a wolf" have no word in common, but the link between them is as good as
     if they had. */
  if (SET.kin === 'on')
    texts.forEach((a, i) =>
      texts.slice(i + 1).forEach(b =>
        a.split(' ').forEach(v =>
          b.split(' ').forEach(w => {
            if (v !== w && areKin(v, w)) values.add(v).add(w);
          })
        )
      )
    );
  if (SET.kin === 'on') {
    const d = dropped(x);
    if (d && !areKin(...d)) d.forEach(w => values.delete(w));
  } // a link seen only once stays as it was said
  let vars = [...values].sort((a, b) => b.length - a.length);
  const mark = (s, list, no = (v, i) => i) =>
    list.reduce(
      (r, v, i) =>
        (' ' + r.replace(/ /g, '  ') + ' ')
          .replaceAll(' ' + v.replace(/ /g, '  ') + ' ', ` {${no(v, i)}} `)
          .replace(/ +/g, ' ')
          .trim(),
      s
    );
  vars = vars.filter((v, i) => texts.some(s => mark(s, vars).includes(`{${i}}`)));
  const place = v => {
    const i = texts.findIndex(s => within(v, s));
    return i * 1000 + (' ' + texts[i] + ' ').indexOf(' ' + v + ' ');
  };
  const loose = vars.filter(v => !fixed.has(v)).sort((a, b) => b.length - a.length);
  const order = new Map([...loose].sort((a, b) => place(a) - place(b)).map((v, i) => [v, i]));
  const src = texts.map(s => mark(s, loose, v => order.get(v)));
  const out = {};
  const used = [...order.keys()].map(gapOf);
  const sum = sumOf({ id: x.t });
  for (const [b, w] of outs) {
    if (sum && b === 'total') {
      out[b] = { sum: Number(sum[2]), of: sum.slice(0, 2) };
      continue;
    }
    out[b] = mark(w, loose, v => order.get(v));
    const n = NUMBERS.indexOf(w);
    if (n >= 0 && !texts.some(s => within(w, s))) {
      // a sum
      const at = outs
        .filter(([c]) => c !== b)
        .map(([c, v]) => [
          c,
          v
            .split(' ')
            .map(y => NUMBERS.indexOf(y))
            .find(y => y >= 0)
        ])
        .filter(y => y[1] !== undefined);
      if (at.length === 2 && (at[0][1] + at[1][1] === n || at[0][1] - at[1][1] === n))
        out[b] = { sum: at[0][1] + at[1][1] === n ? 1 : -1, of: at.map(y => y[0]) };
    }
  }
  /* A thing or a name that stands in none of the lines can't be worked out from them, so there is nothing to learn. */
  const lost = Object.values(out).some(
    o =>
      typeof o === 'string' &&
      o.split(' ').some((w, i, all) => x.names.has(w) || (ARTICLE.has(all[i - 1]) && !SMALL.has(w))) &&
      !texts.includes(o) &&
      (o.match(/(?:the|a|an) [a-z]+|[a-z]+/g) ?? []).some(
        q => (x.names.has(q) || / /.test(q)) && !texts.some(s => within(q, s))
      )
  );
  const inOrder = [...order.keys()];
  const kin =
    SET.kin === 'on'
      ? inOrder.flatMap((v, i) => inOrder.slice(i + 1).flatMap((w, j) => (areKin(v, w) ? [[i, i + 1 + j]] : [])))
      : [];
  if (SET.kin === 'on' && x.t === 'follows' && texts.length === 2 && !areKin(...texts) && !dropped(x))
    return { lost: true };
  const ask = fixed.has('?') ? x.ask : null;
  const kinds = x.from.map(l => l.kind);
  const rises = x.from.length > 1 && kinds.every(k => k === 'event') ? x.from[0].n < x.from[1].n : null;
  return {
    t: x.t,
    lost,
    src,
    out,
    gaps: used,
    vars,
    kinds,
    rises,
    ask,
    ...(kin.length && { kin }),
    key: JSON.stringify([x.t, src, out, used, kinds, rises, ask, ...(kin.length ? [kin] : [])])
  };
}
const compiled = new WeakMap();
const ready = p => keep(compiled, p, () => readers(p));
const readers = (p, big = []) =>
  p.src.map(s => {
    const names = [];
    const re = new RegExp(
      '^' +
        s
          .split(/(\{\d+\})/)
          .map(q => {
            const m = /^\{(\d+)\}$/.exec(q);
            if (!m) return escapeRe(q);
            const g = 'v' + m[1];
            if (names.includes(g)) return `\\k<${g}>`;
            names.push(g);
            const gap = p.gaps[m[1]];
            return `(?<${g}>${gap === WORD ? [...big.map(escapeRe), gap].join('|') : gap})`;
          })
          .join('') +
        '$'
    );
    return re;
  });
/* Numbers of several words, such as "two hundred", or with a comma. A gap for one word takes them whole. */
const bigIn = text =>
  SET.sums === 'exact'
    ? numbersIn(text)
        .map(x => x.words)
        .filter(w => /[ ,]/.test(w))
    : [];
const asLine = (n, kind, text) => {
  const big = bigIn(text);
  return { n, kind, text, ...(big.length && { big }) };
};
const whenOf = l => l.when || l.n; // with the board, a line happened when the story says so
/* All ways the pattern fits these lines. */
function fitsLines(p, lines, ask) {
  if (p.ask && p.ask !== ask) return [];
  const res = ready(p);
  const out = [];
  const go = (i, env, took) => {
    if (i === res.length) {
      if (p.kin?.some(([a, b]) => !areKin(env['v' + a] ?? '', env['v' + b] ?? ''))) return;
      if (p.rises === null || p.rises === whenOf(took[0]) < whenOf(took[1])) out.push({ env, took });
      return;
    }
    for (const l of lines)
      if (l.kind === p.kinds[i] && !took.includes(l)) {
        const m = (l.big ? readers(p, l.big)[i] : res[i]).exec(l.text);
        if (!m) continue;
        const g = m.groups ?? {};
        if (Object.keys(g).some(k => env[k] !== undefined && env[k] !== g[k])) continue;
        go(i + 1, { ...env, ...g }, [...took, l]);
      }
  };
  go(0, {}, []);
  const hits = out.map(({ env, took }) => {
    const by = {};
    for (const b in p.out)
      if (typeof p.out[b] === 'string') by[b] = p.out[b].replace(/\{(\d+)\}/g, (_, i) => env['v' + i]);
    for (const b in p.out)
      if (p.out[b].sum && SET.sums === 'exact') {
        const sums = exactly(p.t, by);
        if (!sums) return null;
        by[b] = sums.total;
      } else if (p.out[b].sum) {
        const [x, y] = p.out[b].of.map(c =>
          by[c]
            .split(' ')
            .map(w => NUMBERS.indexOf(w))
            .find(n => n >= 0)
        );
        by[b] = NUMBERS[x + p.out[b].sum * y] ?? 'unknown';
      }
    return { by, took };
  });
  return hits.filter(Boolean); // a sum that can't be done is no fit
}
