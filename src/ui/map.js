/* ---------- web view ---------- */
const nodes = {};
const FIXED = Object.keys(SPOT);
function addNode(id) {
  const t = find(map ?? { grown: [] }, id);
  const b = make('button', 'node');
  b.style.left = SPOT[id][0] + '%';
  b.dataset.id = id;
  if (id === 'start') b.append('The question');
  else {
    b.append(t.name);
    b.title = t.text;
  }
  if (t?.kind === 'knowledge') b.classList.add('known');
  if (t?.kind === 'grown') b.classList.add('grown');
  if (ASLEEP.includes(id)) {
    b.classList.add('asleep');
    b.title = 'Asleep until version 4, when there are past cases to compare';
  }
  b.append(make('span', 'score'));
  b.onclick = () => {
    picked = picked === id ? null : id;
    draw();
  };
  $('nodes').append(b);
  nodes[id] = b;
}
FIXED.forEach(addNode);
/* The extra step shows only while its switch is on. In a queue it stays for both sides of a job, so the map keeps its
   size. */
const lastShown = () =>
  !filler() && (SET.unused === 'on' || (!!guest && !!shownJob?.sides?.some(s => s.settings.settled === 'on')));
/* The map's own patterns go in rows of two below the taught ones, after the extra step. */
function drawGrown() {
  // they sit out while a model fills the blanks
  const mine = filler()
    ? []
    : [...(lastShown() ? [LAST_CHECK] : []), ...map.grown.filter(t => !map.resting.includes(t.id))];
  for (const id in nodes)
    if (!FIXED.includes(id)) {
      nodes[id].remove();
      delete nodes[id];
      delete SPOT[id];
    }
  mine.forEach((t, i) => {
    SPOT[t.id] = [i % 2 ? 75 : 25, 9 + (i >> 1)];
    addNode(t.id);
    nodes[t.id].style.width = '44%';
  });
  for (const id of FIXED) nodes[id].classList.toggle('gone', TO.includes(id) && !stepIn(id));
  if (picked && (!nodes[picked] || nodes[picked].classList.contains('gone'))) picked = null;
  /* Only shown when this map has grown something or still can. While the queue runs it does not go away again, so the
     page keeps still. */
  const can =
    map.log.length > 0 ||
    (!!HOW.grow && !using()) ||
    (!!guest && (!$('grownbox').hidden || jobs.some(j => !j.over && j.sides?.some(s => s.settings.growth))));
  $('grownbox').hidden = !can;
  $('grownlist').textContent = '';
  const word = { merge: 'Joined', split: 'Split', specialise: 'Special version', fade: 'Dropped' };
  map.log
    .slice(-6)
    .reverse()
    .forEach(x =>
      $('grownlist').append(
        make(
          'li',
          '',
          `After ${x.at.toLocaleString('en')} puzzles. ${word[x.move] ?? x.move}: ${x.name}.` +
            (x.was && x.now
              ? ` On saved puzzles, right answers went from ${pct(x.was.right)} to ${pct(x.now.right)}, steps from ${x.was.steps.toFixed(1)} to ${x.now.steps.toFixed(1)}.`
              : '')
        )
      )
    );
}
function shown() {
  // the choice being looked at: a past hop, or the one about to be made
  const being = seenHop === null && live.choice();
  if (being) return being;
  const h = seenHop ?? (th.done ? th.hops.length - 1 : null);
  if (h !== null && th.hops[h])
    return { opts: th.hops[h].options, chosen: th.hops[h].options[0].id, from: th.hops[h].link.split('>')[0], upto: h };
  return { opts: options(map, th, seeing()), chosen: null, from: th.last, upto: th.hops.length };
}
const swayText = s =>
  s.length
    ? ` Question ${s.length > 1 ? 'words' : 'word'} that favoured it: ${s
        .slice(0, 2)
        .map(x => `“${x.word}”`)
        .join(' and ')}.`
    : '';
const heldText = o => {
  const h = o
    .map(x => ({ ...x, missed: Math.floor(x.missed) }))
    .filter(x => x.missed > 0)
    .sort((a, b) => b.missed - a.missed)[0];
  return h
    ? ` Held back on this question: “${find(map, h.id)?.name}”, wrong ${h.missed === 1 ? 'last time' : h.missed + ' times in a row'}.`
    : '';
};
const drawnLinks = new Map();
function drawLinks(now, path) {
  const box = $('web');
  const svg = $('links');
  const W = box.classList.contains('vflat') ? 0 : box.clientWidth;
  if (!W) return; // hidden while the 3D map shows; coming back changes its size, which draws it
  const rows = [...new Set(Object.values(SPOT).map(s => s[1]))].map(r =>
    Math.max(
      ...Object.keys(SPOT)
        .filter(i => SPOT[i][1] === r)
        .map(i => nodes[i].offsetHeight)
    )
  );
  let y = 12;
  const mid = rows.map(h => {
    const m = y + h / 2;
    if (h) y += h + 34;
    return m;
  });
  box.style.height = y - 34 + 'px';
  const at = {};
  for (const id in SPOT) nodes[id].style.top = mid[SPOT[id][1]] + 'px';
  for (const id in SPOT) {
    at[id] = {
      x: (SPOT[id][0] / 100) * W,
      y: mid[SPOT[id][1]],
      w: nodes[id].offsetWidth / 2 + 3,
      h: nodes[id].offsetHeight / 2 + 3,
      shown: nodes[id].offsetHeight > 0
    };
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${y - 34}`);
  const edge = (n, cx, cy) => {
    const dx = cx - n.x;
    const dy = cy - n.y;
    const k = Math.min(n.w / (Math.abs(dx) || 1e-6), n.h / (Math.abs(dy) || 1e-6), 1);
    return [n.x + dx * k, n.y + dy * k];
  };
  const unused = new Set(drawnLinks.keys());
  const list = Object.values(map.links)
    .filter(
      l =>
        at[l.from]?.shown && at[l.to]?.shown && !l.cut && (l.uses || path.has(l.from + '>' + l.to) || picked === l.from)
    )
    .sort((a, b) => path.has(a.from + '>' + a.to) - path.has(b.from + '>' + b.to));
  for (const l of list) {
    const id = l.from + '>' + l.to;
    const a = at[l.from];
    const b = at[l.to];
    const on = path.has(id);
    const mine = picked === l.from;
    let d;
    if (l.from === l.to) {
      if (!(on || mine)) continue;
      d = `M${a.x + a.w - 14} ${a.y - a.h} c 0 -22 34 -22 22 ${a.h * 0.8}`;
    } else {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const bend = Math.min(46, len * 0.16);
      const cx = (a.x + b.x) / 2 - (dy / len) * bend;
      const cy = (a.y + b.y) / 2 + (dx / len) * bend;
      const [x1, y1] = edge(a, cx, cy);
      const [x2, y2] = edge(b, cx, cy);
      d = `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`;
    }
    let kept = drawnLinks.get(id);
    if (!kept) {
      drawnLinks.set(id, (kept = { p: document.createElementNS(SVG, 'path') }));
      svg.append(kept.p);
    }
    unused.delete(id);
    const p = kept.p;
    const pull = linkPull(l);
    const set = (k, v, put) => {
      if (kept[k] !== v) {
        kept[k] = v;
        put(v);
      }
    }; // only what looks different is touched
    set('d', d, v => p.setAttribute('d', v));
    set('class', 'link' + (on ? ' on' : mine ? ' mine' : ''), v => p.setAttribute('class', v));
    set('width', (0.5 + pull * 6).toFixed(1), v => {
      p.style.strokeWidth = v;
    });
    set('opacity', (on || mine ? 1 : picked ? 0.05 : Math.max(0.05, pull * 0.85 - 0.1)).toFixed(2), v => {
      p.style.opacity = v;
    });
    set('tip', on ? 'tipOn' : mine ? 'tipMine' : pull > 0.45 ? 'tip' : '', v =>
      v ? p.setAttribute('marker-end', `url(#${v})`) : p.removeAttribute('marker-end')
    );
    if (on) svg.append(p); // the path taken lies on top
  }
  for (const id of unused) {
    drawnLinks.get(id).p.remove();
    drawnLinks.delete(id);
  }
}
function drawMap() {
  drawGrown();
  const now = shown();
  const used = new Set(['start']);
  const path = new Set();
  th.hops.slice(0, now.upto + (now.chosen ? 1 : 0)).forEach(h => {
    path.add(h.link);
    used.add(h.link.split('>')[1]);
  });
  if (now.link) path.add(now.link);
  for (const id in nodes) {
    const n = nodes[id];
    const o = now.opts.find(x => x.id === id);
    n.classList.toggle('used', used.has(id));
    n.classList.toggle('working', !!now.link && now.chosen === id);
    n.classList.toggle('chosen', (now.chosen ?? th.last) === id && id !== 'start');
    n.classList.toggle('eligible', !!o && now.chosen !== id);
    n.setAttribute('aria-pressed', picked === id);
    n.lastChild.textContent = o ? o.score.toFixed(2) : '';
  }
  drawLinks(now, path);
  if ('link' in now) {
    $('mapnote').textContent = live.note();
    return;
  }
  $('mapnote').textContent = now.chosen
    ? `Hop ${now.upto + 1}: “${find(map, now.chosen)?.name}” ${now.opts.length > 1 ? `scored highest of ${now.opts.length}` : 'was the only step possible'}.` +
      swayText(th.hops[now.upto].sway)
    : now.opts.length
      ? `Next: ${now.opts.length} ${now.opts.length === 1 ? 'step is' : 'steps are'} possible from here. The highest score goes next.`
      : 'No step is possible from here.';
  const again = now.chosen ? (th.hops[now.upto].repeats ?? []) : [];
  $('mapnote').textContent +=
    heldText(now.opts) +
    heldByBoard(now.opts, now.chosen ? th.hops[now.upto].signs : th.signs) +
    (again.length
      ? ` Dropped because it did not fit or said nothing new: ${again.map(i => `“${T[i].name}”`).join(', ')}.`
      : '');
}
function drawPicked() {
  const box = $('picked');
  box.textContent = '';
  box.hidden = !picked;
  if (!picked) return;
  const t = find(map, picked);
  box.append(make('h3', '', t ? t.name : 'The question'));
  if (t) {
    const p = make('p');
    t.text.split(/(\[[^\]]+\])/).forEach(x => {
      const m = /^\[(.+)\]$/.exec(x);
      p.append(m ? make('i', 'blank', m[1]) : x);
    });
    box.append(p);
  }
  if (t) {
    const a = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
    const need = t.needs.map(n => a(Array.isArray(n) ? n.join(' or ') : n));
    const list = need[0] === need[1] ? 'two facts' : need.join(' and ');
    box.append(
      make(
        'p',
        '',
        `${t.kind === 'grown' ? `This map's own pattern, right ${t.wins} of ${t.uses} times` : cap(t.kind) + ' template'}. Needs ${list}${t.triggers.length ? `, with the word ${t.triggers.map(x => `“${x}”`).join(' or ')}` : ''}. Makes ${a(t.makes)}.`
      )
    );
  }
  const calls =
    picked === 'start' || ASLEEP.includes(picked)
      ? []
      : Object.entries(map.words)
          .filter(([k]) => k.endsWith('>' + picked))
          .map(([k]) => [k.split('>')[0], wordPull(map, k)])
          .sort((x, y) => y[1] - x[1])
          .slice(0, 5);
  if (calls.length) {
    const ul = make('ul', 'calls');
    calls.forEach(([w, v]) => {
      const li = make('li');
      const bar = make('span', 'bar');
      const i = make('i');
      i.style.width = v * 100 + '%';
      bar.append(i);
      li.append(make('span', 'to', w), bar, make('span', 'val', v.toFixed(2)));
      ul.append(li);
    });
    box.append(make('p', '', 'Question words that call for it most:'), ul);
  }
  const worse = t ? worseUnder(picked) : [];
  if (worse.length) {
    const ul = make('ul', 'signs');
    worse.forEach(x => ul.append(make('li', '', `When ${x.sign}`)));
    box.append(make('p', '', 'The board holds it back, because it did worse:'), ul);
  }
  if (ASLEEP.includes(picked)) {
    box.append(make('p', '', 'Asleep until version 4, when there are past cases to compare.'));
    return;
  }
  const out = Object.values(map.links)
    .filter(l => l.from === picked && nodes[l.to] && (l.uses || l.cut))
    .sort((a, b) => linkPull(b) - linkPull(a));
  if (!out.length) {
    box.append(
      make(
        'p',
        '',
        picked === 'answer'
          ? 'The thought ends here, so nothing follows it.'
          : 'Nothing has followed it yet. Links appear once they have been used.'
      )
    );
    return;
  }
  const ul = make('ul');
  out.forEach(l => {
    const li = make('li', l.cut ? 'cut' : '');
    const bar = make('span', 'bar');
    const i = make('i');
    i.style.width = linkPull(l) * 100 + '%';
    bar.append(i);
    const b = make('button', 'small', l.cut ? 'Restore' : 'Cut');
    b.setAttribute('aria-label', `${l.cut ? 'Restore' : 'Cut'} the link to ${find(map, l.to).name}`);
    b.disabled = !!guest;
    b.onclick = () => {
      if (l.cut) delete l.cut;
      else l.cut = true;
      draw();
    };
    li.append(
      make('span', 'to', find(map, l.to).name),
      bar,
      make('span', 'val', linkPull(l).toFixed(2)),
      make('span', 'wins', `${l.wins} right of ${l.uses}`),
      b
    );
    ul.append(li);
  });
  box.append(make('p', '', 'What tends to follow it, strongest first:'), ul);
}
