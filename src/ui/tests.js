/* ---------- tests ---------- */
const rows = {};
TESTS.forEach(t => {
  const li = make('li');
  const head = make('div', 'thead');
  const res = make('p', 'says');
  const bars = make('div', 'bars');
  const mark = make('strong', 'mark', 'Not run');
  head.append(make('h3', '', t.name), mark);
  li.append(head, make('p', 'how', t.how + ' ' + t.mark), res, bars);
  $('testlist').append(li);
  rows[t.id] = { li, mark, res, bars };
});
const results = {};
const spell = s =>
  s < 50
    ? 'under a minute'
    : s < 5400
      ? `${Math.max(1, Math.round(s / 60))} ${Math.round(s / 60) <= 1 ? 'minute' : 'minutes'}`
      : `${+(s / 3600).toFixed(1)} hours`;
/* Time left with a model. The number of puzzles is known up front, and the pace comes from the puzzles this computer
   has just done. Remembered puzzles come back at once, so they do not count towards the pace. How far these tests got
   before is kept, because that part goes quickly too. */
async function modelClock(ask, list, who) {
  const key = 'tests|' + JSON.stringify(settingsNow());
  const total = Math.max(1, workIn(list, who));
  const before = Math.min(raised.size ? 0 : ((await store.get('state', key)) ?? 0), total);
  const took = [];
  let done = 0;
  let asked = ask.asked;
  let seconds = ask.seconds;
  return {
    begin() {},
    end() {},
    tick() {
      done++;
      if (ask.asked > asked) {
        took.push(ask.seconds - seconds);
        asked = ask.asked;
        seconds = ask.seconds;
      }
      if ((!raised.size && done > before) || (done % 10 === 0 && done > before)) store.put('state', done, key);
    },
    now() {
      const recent = took.slice(-60);
      const left = Math.max(0, total - Math.max(done, before));
      return {
        share: Math.min(1, done / total),
        left: took.length < 3 ? null : left * average(recent),
        rough: took.length < 20
      };
    }
  };
}
/* Time left without a model. SECONDS is how long each test took once in Chrome, corrected by how fast this computer has
   been so far. */
const SECONDS = {
  learning: 1.9,
  fresh: 0.2,
  swap: 0,
  filler: 0,
  reworded: 0,
  edit: 0,
  mapswap: 0.1,
  asked: 3.4,
  long: 28.3,
  repeat: 9.8,
  change: 8,
  noise: 28.1,
  trace: 0.8,
  fair: 24.5,
  harder: 17.3,
  unseen: 0,
  repeats: 12.5,
  back: 12.5,
  grown: 50.9,
  leftout: 63.5,
  runout: 40,
  hormone: 15,
  feelings: 10
};
function tableClock(list) {
  const cost = t => SECONDS[t.id] ?? 5;
  const all = list.reduce((n, t) => n + cost(t), 0);
  let planned = 0;
  let spent = 0;
  let now = null;
  let from = 0;
  return {
    tick() {},
    begin(t) {
      now = t;
      from = performance.now();
    },
    end(t) {
      planned += cost(t);
      spent += (performance.now() - from) / 1000;
      now = null;
    },
    now() {
      const speed = planned > 3 ? spent / planned : 1;
      const inside = now ? Math.min(cost(now) * 0.95, (performance.now() - from) / 1000 / speed) : 0;
      const did = planned + inside;
      return { share: did / all, left: (all - did) * speed, rough: planned < 15 };
    }
  };
}
async function runTests(ask) {
  const who = { id: using(), ask };
  const list = TESTS.filter(t => t.needs !== (ask ? 'table' : 'model'));
  const start = performance.now();
  const took = () => spell((performance.now() - start) / 1000);
  const clock = ask ? await modelClock(ask, list, who) : tableClock(list);
  const show = () => {
    const c = clock.now();
    $('testfill').style.width = c.share * 100 + '%';
    return c.left === null
      ? 'Working out how long is left.'
      : c.left < 50
        ? 'Less than a minute left.'
        : `${c.rough ? 'Very roughly' : 'About'} ${spell(c.left)} left.`;
  };
  $('testbar').style.visibility = 'visible';
  show();
  for (const t of TESTS)
    if (!list.includes(t)) rows[t.id].mark.textContent = t.needs === 'model' ? 'Needs a model' : 'Needs “No model”';
  for (const t of list) {
    const r = rows[t.id];
    r.li.className = '';
    r.mark.textContent = 'Waiting';
    r.res.textContent = '';
    r.bars.textContent = '';
    delete results[t.id];
  }
  try {
    for (const t of list) {
      await pause();
      const r = rows[t.id];
      r.mark.textContent = 'Running';
      let last = 0;
      const from = performance.now();
      clock.begin(t);
      $('testsum').textContent = `${show()} Running ${t.name}.`;
      const note = text => {
        clock.tick();
        if (performance.now() - last > 400) {
          last = performance.now();
          $('testsum').textContent =
            `${show()} ${t.name}: ${text}.${ask ? ' You can stop and start again, because finished steps are remembered.' : ''}`;
        }
        if (!ask && !alive()) throw new Stopped();
      };
      let out;
      try {
        out = await t.run(who, note);
      } catch (e) {
        if (e instanceof Stopped || !(e instanceof TypeError || e instanceof ReferenceError)) throw e;
        out = { pass: false, says: 'The test itself broke: ' + e.message };
      }
      results[t.id] = { ...out, model: who.id };
      await store.put('log', {
        type: 'test',
        at: new Date().toISOString(),
        model: who.id ?? 'none',
        settings: settingsNow(),
        test: t.id,
        seconds: +((performance.now() - from) / 1000).toFixed(1),
        ...out
      });
      clock.end(t);
      r.li.className = out.pass === null ? '' : out.pass ? 'pass' : 'fail';
      r.mark.textContent = out.pass === null ? 'Recorded' : out.pass ? 'Pass' : 'Fail';
      r.res.textContent = out.says;
      (out.bars || []).forEach(([name, v]) => {
        const d = make('div', 'hbar');
        const b = make('span', 'bar');
        const i = make('i');
        i.style.width = v * 100 + '%';
        b.append(i);
        d.append(make('span', '', name), b, make('span', 'val', pct(v)));
        r.bars.append(d);
      });
    }
    $('testbar').style.visibility = 'hidden';
    const marked = list.filter(t => results[t.id].pass !== null);
    const failed = marked.filter(t => !results[t.id].pass);
    $('testsum').textContent =
      (failed.length
        ? `${marked.length - failed.length} of ${marked.length} pass. Failed: ${failed.map(t => t.name).join(', ')}.`
        : `All ${marked.length} pass.`) + ` Run with ${nameOf(who.id)} in ${took()}.`;
  } catch (e) {
    for (const t of list) if (!results[t.id]) rows[t.id].mark.textContent = 'Not run';
    $('testbar').style.visibility = 'hidden';
    $('testsum').textContent = ask ? 'Stopped. Start again and it picks up from what is remembered.' : 'Stopped.';
    throw e;
  }
}
$('runtests').onclick = () => during('runtests', runTests);

/* ---------- results as text, to paste to Claude ---------- */
function report() {
  const out = [
    `Map-First Reasoning version ${VERSION} results, ${new Date().toLocaleString('en')}`,
    `Browser: ${navigator.userAgent}`,
    `Model: ${nameOf(using())}${using() && engine ? `, ${engine.form}` : ''}`,
    'Switches: ' + JSON.stringify(settingsNow()),
    '',
    'Tests'
  ];
  TESTS.forEach(t => {
    const r = results[t.id];
    out.push(
      r
        ? `${r.pass === null ? 'RECORDED' : r.pass ? 'PASS' : 'FAIL'} ${t.name}: ${r.says}${(r.bars || []).map(([n, v]) => ` ${n} ${pct(v)}.`).join('')}`
        : `NOT RUN ${t.name}`
    );
  });
  out.push(
    '',
    `My map: map ${map.seed}, ${map.puzzlesSeen} puzzles seen, raised with ${JSON.stringify(map.raisedWith)}`
  );
  if (scores.length) {
    const every = Math.max(1, Math.ceil(scores.length / 24));
    const rows = scores.filter((x, k) => k % every === 0 || k === scores.length - 1);
    const keys = KEYS.filter(k => scores.some(x => k in x));
    out.push(
      'Right on the latest first try, after so many puzzles (different puzzles tried): ' +
        keys.map(k => (k === 'all' ? 'all puzzles' : FAMILIES[k])).join(' / ')
    );
    if (spans.length)
      out.push(
        'Puzzles practised: ' +
          spans.map(s => `${SETS[s.set][0]} after ${s.at}`).join(', ') +
          '. Scores on different puzzles can’t be compared.'
      );
    for (const p of rows) out.push(`${p.n} (${p.tried}): ${keys.map(k => (k in p ? pct(p[k]) : '-')).join(' / ')}`);
  }
  if (map.log.length) out.push('Grown: ' + map.log.map(x => `${x.at} ${x.move} ${x.name}`).join(' | '));
  const cuts = Object.keys(map.links).filter(i => map.links[i].cut);
  if (cuts.length) out.push('Links cut: ' + cuts.join(', '));
  return out.join('\n');
}
$('copy').onclick = async () => {
  const text = report();
  const box = $('copytext');
  try {
    await navigator.clipboard.writeText(text);
    box.hidden = true;
    $('copynote').textContent = 'Copied. Paste it into your chat with Claude.';
  } catch {
    box.hidden = false;
    box.value = text;
    box.focus();
    box.select();
    $('copynote').textContent = 'The browser blocked copying. Select the text below and copy it yourself.';
  }
};
