/* ---------- live thinking: what is on screen while a step is still being worked on ----------
   Only reads and draws. Nothing here is waited for, so a run takes the same time with it. */
const live = (() => {
  const look = () => Math.min(350, views.pace * 0.16);
  const KEEP = 1500;
  // ms: possible steps shown before the choice, a finished thought kept in view, least time between redraws
  const GAP = 60;
  let on = false;
  let now = null;
  let again = null;
  let stuck = null;
  let timer = null;
  let heldTill = 0;
  let drawnAt = 0;
  const redraw = () => {
    if (timer || !on) return;
    const due = Math.max(heldTill, drawnAt + GAP) - performance.now();
    const go = () => {
      timer = null;
      drawnAt = performance.now();
      draw();
    };
    if (due <= 0) go();
    else timer = setTimeout(go, due);
  };
  /* The sentence so far. Only the blanks are written, each in square brackets; the rest of the sentence is known. */
  function pieces(plain) {
    const t = find(map, now.id);
    if (t.steps) return [{ say: now.text }]; // a joined step arrives as one long sentence
    const names = asked(t)
      .filter(p => p.blank && p.fixed === undefined)
      .map(p => p.blank);
    const got = {};
    [...now.text.matchAll(/\[([^\]]*)(\]?)/g)].forEach((m, i) => {
      if (names[i] && !(names[i] in got)) got[names[i]] = { words: m[1], whole: !!m[2] };
    });
    return (plain ? plainWords(t) : t.text)
      .split(/(\[[^\]]+\])/)
      .filter(Boolean)
      .map(x => {
        const m = /^\[(.+)\]$/.exec(x);
        return m ? { blank: m[1], open: t.blanks[m[1]][0] === 'open', ...got[m[1]] } : { say: x };
      });
  }
  function fill(p) {
    p.textContent = '';
    let last = null;
    for (const x of pieces(p.classList.contains('say'))) {
      if (x.say) {
        p.append(x.say);
        continue;
      }
      const s = make('span', x.words ? (x.open ? 'fill open' : 'fill') : 'gap', x.words || x.blank);
      p.append(s);
      if (x.words && !x.whole) last = s;
    }
    if (last) last.after(make('i', 'caret'));
    const copying = pieces()
      .filter(x => x.words && x.whole && !x.open)
      .pop();
    const from =
      copying && !now.text.trimEnd().endsWith('.')
        ? th.lines.filter(l => lower(l.sentence).includes(lower(copying.words))).pop()
        : null;
    document.querySelectorAll('#thread li').forEach(li => {
      if (!lit) li.classList.toggle('source', !!from && li.id === 'line' + from.n);
    });
  }
  const paint = () => {
    if (now?.picked && !timer) document.querySelectorAll('.livetext').forEach(fill);
  };
  const pick = () => {
    if (now && !now.picked) {
      now.picked = true;
      redraw();
    }
  };
  /* The puzzle table answers at once, so its words are played back at a pace that can be followed. */
  const rest = ms => new Promise(r => setTimeout(r, ms));
  async function play(r, alive) {
    const t = find(map, now?.id);
    const said = t?.steps
      ? r.sentence
      : asked(t)
          .map(p => p.fixed ?? `[${r.fillers.find(f => f.blank === p.blank).words}]`)
          .join('');
    const all = views.pace;
    const bits = said.match(/\s*\S+/g);
    await rest(look() + all * 0.04);
    let so = '';
    for (const bit of bits) {
      if (!alive()) throw new Stopped();
      so += bit;
      this_.text(so);
      await rest(Math.min(150, (all * 0.4) / bits.length));
    }
    await rest(all * 0.4);
    if (!alive()) throw new Stopped();
  }
  const this_ = {
    play,
    start() {
      on = true;
      heldTill = 0;
    },
    stop() {
      on = false;
      now = null;
      again = stuck = null;
      clearTimeout(timer);
      timer = null;
    },
    /* Told by hop(): which step it chose, and whether the sentence was kept or dropped. */
    step(e) {
      if (e.thread) {
        th = e.thread;
        now = null;
        again = e.is === 'again' ? e.why : e.is === 'start' ? null : again;
        stuck = null;
      }
      if (!on || e.is === 'back') return;
      if (e.is === 'asking') {
        stuck = e.why;
        if (now) {
          now.asking = true;
          now.text = '';
        }
        redraw();
        return;
      }
      if (e.is === 'noted') {
        if (now) {
          now.noted = true;
          now.text = e.wrote;
        }
        redraw();
        return;
      }
      if (e.is === 'learned' || e.is === 'coach') return;
      if (e.is === 'coach asks') {
        coachBusy('asks');
        return;
      }
      if (e.is === 'chosen') {
        const mine = (now = { id: e.id, opts: e.opts, text: '', picked: false, dropped: now?.dropped ?? [] });
        if (mine.dropped.length) mine.picked = true;
        else
          setTimeout(() => {
            if (now === mine) pick();
          }, look());
      } else if (e.is === 'dropped')
        now = { ...now, text: '', id: null, dropped: [...now.dropped, { id: e.id, sentence: e.sentence }] };
      else now = null;
      if (!th.done) redraw(); // the last line is drawn by finished(), once the map has learned from it
    },
    /* Told by the model: the words so far. */
    text(t) {
      if (on && now?.id) {
        now.text = t;
        paint();
      }
    },
    /* How long, in ms, the thought in view is still kept there. */
    kept: () => (on ? Math.max(0, heldTill - performance.now()) : 0),
    /* A finished thought stays in view for a moment while the next one is already being worked on. */
    finished() {
      now = null;
      if (!on || performance.now() < heldTill) return;
      clearTimeout(timer);
      timer = null;
      drawnAt = performance.now();
      draw();
      heldTill = drawnAt + KEEP;
    },
    /* The choice being made now, in the shape shown() gives, or null. */
    again: () => (on ? again : null),
    choice: () =>
      on && now?.id
        ? {
            opts: now.opts,
            chosen: now.picked ? now.id : null,
            from: th.last,
            upto: th.hops.length,
            link: now.picked ? th.last + '>' + now.id : null
          }
        : null,
    note: () =>
      now.noted
        ? `It uses what the model wrote for “${find(map, now.id)?.name}” before.`
        : now.asking
          ? `It is stuck because ${stuck}. The model is filling in “${find(map, now.id)?.name}”.`
          : now.picked
            ? `${helping() ? 'The map’s memory' : using() ? 'The model' : 'The puzzle table'} is filling in “${find(map, now.id)?.name}”.`
            : `Choosing the next step. ${now.opts.length} ${now.opts.length === 1 ? 'fits' : 'fit'} here.`,
    /* The lines not yet in the thread: dropped tries, then the one being written. row(n, cls, name) makes an empty line
       and returns its paragraph. */
    lines(row) {
      if (!on || !now) return;
      const n = th.lines.length + 1;
      for (const d of now.dropped)
        row(
          n,
          'undone',
          d.sentence ? 'Already said, so it tries another step' : 'Did not fit, so it tries another step'
        ).textContent = d.sentence ?? find(map, d.id).text;
      if (now.id && now.picked) {
        const p = row(n, 'now', find(map, now.id).name + (now.asking ? ', asking the model' : ''));
        for (const x of [p, p.spoken])
          if (x) {
            x.classList.add('livetext');
            fill(x);
          }
      }
    }
  };
  return this_;
})();
