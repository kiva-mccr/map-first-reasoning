// Draws one thought: the question, the steps on the one path, and the lines of thought that split and meet again.
const NS = 'http://www.w3.org/2000/svg';
const COLORS = 6;
const LEFT = 12;
export function splitView({ $, el }) {
  const box = $('think');
  const net = el('div', undefined, 'net');
  let now = null;
  let timer = 0;
  box.append(net);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = i => `var(--c${i % COLORS})`;
  const across = n => (n > 1 ? Math.min(16, 96 / (n - 1)) : 0);

  function draw() {
    if (!now) return;
    net.querySelector('svg')?.remove();
    const top = net.getBoundingClientRect().top;
    const mid = e => e.getBoundingClientRect().top - top + 13;
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('aria-hidden', 'true');
    const put = (tag, at) => {
      const e = document.createElementNS(NS, tag);
      for (const k in at) e.setAttribute(k, at[k]);
      s.append(e);
    };
    const { steps, lines, ask, end } = now;
    const gap = across(lines.length);
    const cx = LEFT + ((lines.length - 1) * gap) / 2;
    const [a, z] = [mid(ask), mid(end)];
    const split = steps.length && lines.length ? mid(steps.at(-1)) : a;
    if (!lines.length) put('path', { stroke: color(0), d: `M${LEFT} ${a}V${z}` });
    else if (split > a) put('path', { stroke: 'var(--soft)', d: `M${cx} ${a}V${split}` });
    for (const e of steps) put('circle', { cx: lines.length ? cx : LEFT, cy: mid(e), r: 5, fill: lines.length ? 'var(--soft)' : color(0) });
    lines.forEach((e, i) => {
      const x = LEFT + i * gap;
      put('path', { stroke: color(i), d: `M${cx} ${split}C${cx} ${split + 18} ${x} ${split + 12} ${x} ${split + 30}V${z - 30}C${x} ${z - 12} ${cx} ${z - 18} ${cx} ${z}` });
      put('circle', { cx: x, cy: mid(e), r: 5, fill: color(i) });
    });
    const c = lines.length ? cx : LEFT;
    put('circle', { cx: c, cy: a, r: 7, fill: 'var(--card)', stroke: 'var(--ink)', 'stroke-width': 3 });
    put('rect', { x: c - 7, y: z - 7, width: 14, height: 14, rx: 2, transform: `rotate(45 ${c} ${z})`, fill: 'var(--ink)' });
    net.prepend(s);
  }
  new ResizeObserver(draw).observe(net);

  /* steps: [{ text, small }], split: { lines, meet } or null, end: { text, cls }, story: the list items of the story, play: line by line */
  return function show({ ask, steps, split, end, story, play }) {
    clearTimeout(timer);
    const lines = split?.lines ?? [];
    const beats = [];
    const later = (e, k) => (beats[k] ??= []).push(e);
    net.style.paddingLeft = `${LEFT + Math.max(0, lines.length - 1) * across(lines.length) + 22}px`;
    const q = el('div', ask, 'ask');
    const rows = steps.map((s, i) => {
      const d = el('div');
      const t = el('div');
      t.append(document.createTextNode(s.text), ...s.small.map(x => el('small', x)));
      d.append(t);
      later({ e: t, at: s.from, c: 'var(--haze)' }, i);
      return d;
    });
    const parts = lines.map((l, i) => {
      const d = el('div');
      d.append(el('b', l.name));
      l.says.forEach((t, j) => {
        const e = el('span', t);
        d.append(e);
        later({ e, at: l.at[j] === undefined ? [] : [l.at[j]], c: color(i) }, steps.length + j);
      });
      return d;
    });
    const last = el('div', undefined, 'end');
    if (split) last.append(el('div', split.meet));
    last.append(el('div', end.text, end.cls));
    later({ e: last, at: [] }, beats.length);
    net.replaceChildren(q, ...rows, ...parts, last);
    box.scrollTop = 0;
    now = { ask: q, steps: rows, lines: parts, end: last };
    draw();
    const reveal = l => {
      /* The story follows, without moving the page. */
      const first = story[Math.min(...l.flatMap(x => x.at))];
      if (first) first.parentNode.scrollTop = first.offsetTop - first.parentNode.offsetTop - 60;
      for (const { e, at, c } of l) {
        e.classList.remove('wait');
        for (const i of at) {
          if (!story[i]) continue;
          story[i].classList.add('used');
          story[i].style.setProperty('--c', c);
        }
      }
    };
    if (!play || still) return beats.forEach(reveal);
    for (const { e } of beats.flat()) e.classList.add('wait');
    let k = 0;
    const next = () => {
      reveal(beats[k++]);
      if (k < beats.length) timer = setTimeout(next, 800);
    };
    timer = setTimeout(next, 400);
  };
}
