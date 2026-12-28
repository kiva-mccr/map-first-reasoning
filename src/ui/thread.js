/* ---------- thread view ---------- */
const joinedText = (s, k, last) => {
  const x = s.replace(/\.$/, '');
  return (k ? x[0].toLowerCase() + x.slice(1) : x) + (last ? '.' : '; ');
};
/* A line in plain words, part by part if its step is a joined one, or null if its step is gone. */
const plainOf = l => {
  const t = find(map, l.template);
  const story = th.puzzle.story.map(s => s[0]);
  if (!t) return null;
  return (t.steps ?? [t])
    .map((step, k) =>
      plainLine(
        step,
        Object.fromEntries(l.fillers.filter(f => (f.part ?? 0) === k).map(f => [f.blank, f.words])),
        story
      )
    )
    .join(' ');
};
function drawThread() {
  const box = $('thread');
  box.textContent = '';
  const rested = th.done ? restedOn(th) : null;
  const cut = th.dropped?.[0];
  const firstTry = () => {
    box.append(
      make(
        'li',
        'turn',
        `First try, from line ${cut.at}. It ${cut.answer === null ? 'ran out of steps' : `answered “${cut.answer}”, which was wrong`}:`
      )
    );
    cut.lines.forEach(d => {
      const li = make('li', 'dropped');
      const body = make('div');
      const said = d.template && plainOf(d);
      if (said) body.append(make('p', 'say', said));
      body.append(make('p', 'logic', d.sentence));
      li.append(make('span', 'num', d.n), body);
      box.append(li);
    });
    box.append(make('li', 'turn', `Then it went back to line ${cut.at}, the shakiest step, and took the runner-up:`));
  };
  const why = th.again ?? (th.done ? null : live.again());
  th.lines.forEach(l => {
    if (cut && l.n === cut.at) firstTry();
    if (why && l.template && l.n === th.puzzle.story.length + 2)
      box.append(make('li', 'turn', `It thought alone first, but ${why}. So it thinks again, and may ask the model.`));
    if (th.wide && l.template && l.n === th.puzzle.story.length + 2)
      box.append(
        make('li', 'turn', 'It found no answer without the lessons set aside. So it thinks again with all of them.')
      );
    const li = make('li', l.template ? 'thought' : 'given');
    li.id = 'line' + l.n;
    if (lit && lit.line === l.n) li.classList.add('source');
    if (rested && l.template && !rested.has(l.n)) li.classList.add('idle');
    li.append(make('span', 'num', l.n));
    const body = make('div');
    const p = make('p', l.template ? 'logic' : '');
    const said = l.template && plainOf(l);
    if (said) {
      const s = make('button', 'say', said);
      s.title = 'Show the logic behind this';
      if (rested && !rested.has(l.n)) s.append(make('small', '', 'Not used in the answer.'));
      li.classList.toggle('open', opened.has(l.n));
      s.setAttribute('aria-expanded', opened.has(l.n));
      s.onclick = () => {
        if (!opened.delete(l.n)) opened.add(l.n);
        draw();
      };
      body.append(s);
    }
    if (l.template) {
      const b = make('button', 'tag', find(map, l.template)?.name ?? 'A pattern since dropped');
      b.title = 'Show this choice on the map';
      const h = th.hops.findIndex(x => x.line === l.n);
      b.setAttribute('aria-pressed', seenHop === h);
      b.onclick = () => {
        seenHop = seenHop === h ? null : h;
        picked = null;
        draw();
      };
      body.append(b);
      const t = find(map, l.template);
      const parts = t?.steps ?? (t ? [t] : []);
      if (!t) p.append(l.sentence);
      parts.forEach((step, k) =>
        joinedText(step.text, k, k === parts.length - 1)
          .split(/(\[[^\]]+\])/)
          .forEach(part => {
            const m = /^\[(.+)\]$/.exec(part);
            if (!m) {
              p.append(part);
              return;
            }
            const f = l.fillers.find(x => x.blank === m[1] && (x.part ?? 0) === k);
            const key = l.n + ':' + l.fillers.indexOf(f) + ':' + p.childNodes.length;
            const w = make('button', f.line === null ? 'fill open' : 'fill', f.words);
            const worked = f.blank === 'total' && !!sumOf({ id: l.base ?? l.template });
            w.title = worked
              ? 'Worked out by the page'
              : f.line === null
                ? 'Supplied, not copied'
                : 'Copied from line ' + f.line;
            w.setAttribute('aria-pressed', !!lit && lit.key === key);
            w.onclick = () => {
              lit =
                lit && lit.key === key
                  ? null
                  : {
                      key,
                      line: f.line,
                      text: worked
                        ? `“${f.words}” was worked out by the page, so the sum is exact.`
                        : f.line === null
                          ? `“${f.words}” was supplied by the model or the puzzle table. It was not copied from the thread.`
                          : f.line === l.n
                            ? `“${f.words}” comes from earlier in the same line.`
                            : `“${f.words}” was copied from line ${f.line}.`
                    };
              draw();
            };
            p.append(w);
          })
      );
      const run = th.hops[h];
      if (run?.runs > 1 && run.blur > 0)
        body.append(
          make(
            'div',
            'tries',
            `Ran ${run.runs} times. ${run.tries[0].votes === 1 ? 'No two agreed, so it kept the first' : `${run.tries[0].votes} agreed`}. Also said: ${run.tries
              .slice(1)
              .map(x => `“${x.sentence}”`)
              .join(' ')}`
          )
        );
    } else {
      const s = l.sentence;
      const src = lit && lit.line === l.n;
      p.textContent = l.said ?? s;
      if (src) p.className = 'lit';
      if (l.said) body.append(p, make('div', 'readas', `Read as: ${s}`));
    }
    if (p.parentNode !== body) body.append(p);
    if (th.odds && l.n === th.lines.length) {
      body.append(make('div', 'sure' + (th.odds.chance < 0.5 ? ' not' : ''), MEM.saySure(th.odds)));
      if (opened.has(l.n)) body.append(make('div', 'sure why', MEM.whySure(th.odds)));
    }
    li.append(body);
    box.append(li);
    for (const a of (th.asks ?? []).filter(a => a.at === l.n && a.step === l.template))
      body.append(
        make(
          'div',
          'tries',
          `${a.requests ? 'The model wrote this' : 'The model wrote this before and the map remembered it'}, because ${a.why}.${a.learned ? ` Learned: ${a.learned}` : th.learned ? ' Nothing was kept from it.' : ''}`
        )
      );
  });
  if (cut && th.lines.length < cut.at) firstTry();
  live.lines((n, cls, name) => {
    const li = make('li', 'thought ' + cls);
    const body = make('div');
    const p = make('p');
    body.append(make('small', '', name));
    if (cls === 'now') {
      p.spoken = make('p', 'say');
      p.className = 'logic';
      body.append(p.spoken);
    }
    body.append(p);
    li.append(make('span', 'num', n), body);
    box.append(li);
    return p;
  });
  const v = $('verdict');
  v.className = '';
  if (lit) v.textContent = lit.text;
  else if (!th.done)
    v.textContent = th.hops.length || running ? '' : 'Nothing has been thought yet. Step to take the first hop.';
  else if (th.answer === null && th.learned) {
    v.className = 'wrong';
    const hit = Object.keys(th.learned.changes).length;
    v.textContent = hit
      ? `No answer. The map ran out of steps, so the ${hit} ${hit === 1 ? 'link' : 'links'} it used got a little weaker.`
      : 'No answer. The map ran out of steps, so nothing could be traced and no link was credited or blamed.';
  } else if (!th.learned) v.textContent = '';
  else {
    const n = Object.keys(th.learned.changes).length;
    const idle = th.hops.filter(h => !rested.has(h.line)).length;
    v.className = th.learned.right ? 'right' : 'wrong';
    v.textContent = th.exam
      ? (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) +
        'This is a test, so the map learned nothing from it.'
      : th.puzzle.held
        ? (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) +
          'This puzzle is held back, so the map learned nothing from it.'
        : (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) +
          (th.learned.blame
            ? `The ${n} ${n === 1 ? 'link' : 'links'} where the hope of a right answer fell got weaker.`
            : `The ${n} ${n === 1 ? 'link' : 'links'} the answer rested on got ${th.learned.right ? 'stronger' : 'weaker'}.`) +
          (idle && !th.learned.blame
            ? ` ${idle} faded ${idle === 1 ? 'hop was' : 'hops were'} not used by the answer, so ${idle === 1 ? 'it earns' : 'they earn'} nothing.`
            : '');
  }
}
