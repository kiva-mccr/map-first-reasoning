// Runs the queue in a real browser with a stand-in for the model: node views/check-queue.cjs dist/thought-map.html
// [folder for screenshots]
// Pausing, closing the page and a model that breaks must not change a result, and the person's own map and switches
// must come back untouched.
const { launch, standIn, url } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const shots = process.argv[3];
const PLAN = {
  plan: 'thought-map',
  replace: true,
  jobs: [
    {
      ask: 'Does fading help with no model?',
      puzzles: 'easy',
      maps: 3,
      passes: 2,
      sides: [
        { name: 'Never', set: { fade: 'none' } },
        { name: 'Always', set: { fade: 'all' } },
        { name: 'Similar', set: { fade: 'similar' } }
      ]
    },
    {
      ask: 'Do fewer steps help?',
      model: 'Qwen3-0.6B',
      maps: 1,
      passes: 1,
      sides: [
        { name: '5 steps', set: { steps: 'few' } },
        { name: '9 steps', set: { steps: 'first' } }
      ]
    }
  ]
};
(async () => {
  const b = await launch({ gpu: true });
  const open = async (size = { width: 1366, height: 900 }) => {
    const c = await b.newContext({ viewport: size });
    const p = await c.newPage();
    p.setDefaultTimeout(60000);
    p.bad = [];
    p.on('pageerror', e => p.bad.push(e.message));
    return p;
  };
  const load = async p => {
    await p.goto(url);
    await p.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
    await p.evaluate(standIn);
  };
  const state = p =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        queue: s.queue,
        guest: s.guest,
        seed: s.map.seed,
        seen: s.map.puzzlesSeen,
        map: JSON.stringify(s.map),
        settings: s.settings,
        running: s.running
      };
    });
  const idle = p => p.waitForFunction(() => !window.__state().running);
  const add = async (p, plan) => {
    await p.fill('#qplan', typeof plan === 'string' ? plan : JSON.stringify(plan));
    await p.evaluate(() => {
      document.getElementById('qnote').textContent = '';
    });
    await p.click('#qadd');
    await p.waitForFunction(() => document.getElementById('qnote').textContent);
    return p.textContent('#qnote');
  };
  const bits = s => s.queue.map(j => j.sides.map(x => x.maps.map(m => [m.seed, m.first, m.end, m.test, m.fresh])));
  const finish = p =>
    p.waitForFunction(() => window.__state().queue.every(j => j.state === 'done') && !window.__state().running, null, {
      timeout: 240000
    });

  /* once without a break */
  const p = await open();
  await load(p);
  assert.equal((await state(p)).queue.length, 1, 'the first queue is there');
  assert.match(await add(p, 'nonsense'), /Nothing was added/);
  assert.equal((await state(p)).queue.length, 1);
  assert.match(await add(p, PLAN), /2 jobs added. 1 that had not started made way/);
  await p.evaluate(() => {
    const at = () =>
      [...document.querySelectorAll('main>*,#queue *:not(#qlist *,#qnums *,#qstages *,#qchart *,#qask,#qfill)')]
        .filter(e => e.offsetHeight || e.tagName === 'svg')
        .map(e => {
          const r = e.getBoundingClientRect();
          return [e, Math.round(r.top + scrollY), Math.round(r.height)];
        });
    const was = new Map(at().map(([e, ...x]) => [e, x]));
    window.__moved = new Set();
    const look = () => {
      for (const [e, t, h] of at()) {
        const w = was.get(e);
        if (w && Math.max(Math.abs(w[0] - t), Math.abs(w[1] - h)) > 1)
          window.__moved.add(`${e.id || e.className || e.tagName} ${w} to ${t},${h}`);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await p.click('#qgo');
  await finish(p);
  const plain = await state(p);
  const moved = await p.evaluate(() => [...window.__moved]);
  below = await p.evaluate(() =>
    ['#graph', '[aria-labelledby=htests]', '#limits', '#fresh'].map(q => {
      const e = document.querySelector(q);
      return e.id || e.className || e.tagName;
    })
  );
  /* The graph swaps to the kinds of puzzle in the queue once, when Start is pressed, so it and what is below it move
     once. Nothing else may move. */
  assert.deepEqual(
    moved.map(x => x.split(' ')[0]),
    moved.length ? below : [],
    'nothing jumps while the queue runs'
  );
  assert.deepEqual(
    plain.queue[0].sides.map(s => s.maps.map(m => [m.first.length, m.test.length, m.fresh.length])),
    Array(3).fill(
      Array(3).fill([plain.queue[0].sides[0].maps[0].test.length * 2, plain.queue[0].sides[0].maps[0].test.length, 128])
    )
  );
  assert.deepEqual(
    plain.queue[1].sides.map(s => s.maps.map(m => [m.first.length, m.test.length, m.fresh.length])),
    [[[48, 48, 24]], [[48, 48, 24]]]
  );
  assert.match(await p.textContent('#qleft'), /All done/);
  assert.deepEqual(p.bad, []);
  assert.deepEqual(
    plain.queue.map(j => j.form),
    [undefined, 'f32'],
    'the results say which form of the model ran'
  );
  assert.ok(
    plain.queue[1].sides[0].settings.steps === 'few' && plain.queue[1].sides[0].settings.luck === '0.25',
    'the switches are in the results'
  );
  if (shots) await p.screenshot({ path: `${shots}/done.png`, fullPage: true });
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#qsave')]);
  const rows = fs
    .readFileSync(await d.path(), 'utf8')
    .trim()
    .split('\n')
    .map(l => JSON.parse(l));
  assert.equal(rows.filter(r => r.type === 'puzzle').length, 240, 'one line for each puzzle of the model job');
  assert.equal(rows.filter(r => r.type === 'map').length, 5);
  assert.ok(rows.find(r => r.type === 'puzzle').path.length);
  assert.ok(
    rows.filter(r => r.type === 'puzzle').every(r => r.form === 'f32'),
    'and so does each puzzle'
  );
  console.log('PASS a whole queue, results and saved file');

  /* the learning graph shows the queue's maps while they are on show, with calls and only the kinds they practise, and
     then my own again */
  const g = await open();
  await load(g);
  const own = await g.textContent('#scorenote');
  const hiddenKinds = () => g.evaluate(() => document.querySelectorAll('.mini[hidden]').length);
  const away = await hiddenKinds();
  const room = () => g.evaluate(() => Math.round(document.getElementById('chart').closest('section').offsetHeight));
  const seen = () =>
    g.evaluate(() => {
      const lines = q => document.querySelectorAll(q + ' path.trace').length;
      return {
        note: document.getElementById('scorenote').textContent,
        sides: document.getElementById('cost').textContent,
        right: lines('#chart'),
        calls: document.getElementById('callsbox').hidden ? null : lines('#calls'),
        kinds: [...document.querySelectorAll('.mini')].filter(e => e.offsetHeight).length,
        faint: document.querySelectorAll('#qchart path[style*=opacity]').length,
        nums: document.getElementById('qnums').textContent
      };
    });
  const fits = () =>
    g.evaluate(() => {
      const box = document.getElementById('qnums');
      return box.scrollHeight <= box.clientHeight + 1;
    });
  await add(g, {
    ...PLAN,
    jobs: [
      {
        ask: 'Does it ask less?',
        model: 'Qwen3-0.6B',
        puzzles: 'short',
        maps: 3,
        passes: 2,
        shared: { fills: 'stuck', steps: 'all' },
        sides: [
          { name: 'Notes', set: { notes: 'on' } },
          { name: 'No notes', set: { notes: 'off' } }
        ]
      }
    ]
  });
  await g.evaluate(() => {
    window.__pace = 5;
  });
  await g.click('#qgo');
  await g.waitForFunction(() =>
    /map 1 of 3: right answers after [1-9]/.test(document.getElementById('scorenote').textContent)
  );
  const early = await room();
  const one = await seen();
  assert.deepEqual([one.right, one.calls, one.faint], [2, 2, 0]);
  /* While the first map is tested, the page says that practice is over, how far the test is, and how much the map has
     really practised. */
  await g.evaluate(() => {
    window.__notes = new Set();
    window.__names = new Set();
    new MutationObserver(() => {
      window.__notes.add(
        ['scorenote', 'qnums', 'qchart', 'qwhere'].map(id => document.getElementById(id).textContent).join(' | ')
      );
      window.__names.add(document.getElementById('mapname').textContent);
    }).observe(document.getElementById('scorenote'), { childList: true, characterData: true, subtree: true });
  });
  if (shots) {
    await g.waitForFunction(() => /[1-9]\d of 48 test/.test(document.getElementById('scorenote').textContent));
    await g.locator('#queue').screenshot({ path: `${shots}/test.png` });
    await g.setViewportSize({ width: 390, height: 844 });
    await g.locator('#queue').screenshot({ path: `${shots}/test-phone.png` });
    await g.setViewportSize({ width: 1366, height: 900 });
  }
  await g.waitForFunction(() => /map 2 of 3/.test(document.getElementById('scorenote').textContent));
  const notes = await g.evaluate(() => [...window.__notes]);
  const titles = await g.evaluate(() => [...window.__names]);
  const said = x =>
    assert.ok(
      notes.some(n => x.test(n)),
      `nothing said ${x}`
    );
  said(
    /practice is finished, [1-9]\d* of 48 test puzzles done \| .*right in the test, \d+ of 48.*Practice is finished, so the lines stand still/
  );
  said(/practice is finished, [1-9]\d* of \d+ new puzzles done \| .*New puzzles: \d+% so far, \d+ of/);
  said(/Map 1 of 3PracticeDoneTest on practised puzzles[1-9]\d* of 48, .*Puzzles it never practisedabout/);
  assert.ok(
    titles.some(n => /map 1, 96 puzzles seen\. Now test puzzle \d+ of 48/.test(n)) &&
      !titles.some(n => /5,0\d\d puzzles/.test(n)),
    titles.at(-1)
  );
  await g.waitForFunction(
    () =>
      /map 2 of 3: right answers after [1-9]\d/.test(document.getElementById('scorenote').textContent) &&
      document.querySelectorAll('#qchart path[style*=opacity]').length
  );
  const two = await seen();
  assert.deepEqual([two.right, two.calls, two.faint], [2, 2, 2]);
  assert.match(two.nums, /Map 2: \d+% on its latest tries/);
  assert.match(two.sides, /^Notes \d+%No notes \d+%$/);
  assert.ok(two.kinds > 0 && two.kinds < 10, `only the kinds of the job: ${two.kinds}`);
  assert.equal(await room(), early, 'the graph keeps its size');
  assert.ok(await fits(), 'the numbers fit');
  if (shots) await g.screenshot({ path: `${shots}/graph.png`, fullPage: true });
  const scores = await g.evaluate(() =>
    [...document.querySelectorAll('.mini:not([hidden]) .val')].map(v =>
      [...v.children].map(e => [parseFloat(e.textContent), e.classList.contains('won')])
    )
  );
  for (const r of scores) {
    const won = r.filter(x => x[1]).map(x => x[0]);
    const rest = r.filter(x => !x[1]).map(x => x[0]);
    assert.ok(
      !won.length || Math.min(...won) > Math.max(...rest),
      `the best of a kind is highlighted: ${JSON.stringify(r)}`
    );
    if (Math.max(...rest) - Math.min(...rest) > 50)
      assert.ok(won.length, `a clear lead is highlighted: ${JSON.stringify(r)}`);
  }
  if (shots) await g.locator('#minis').screenshot({ path: `${shots}/won.png` });
  await g.click('#qgo');
  await idle(g);
  await g.setViewportSize({ width: 390, height: 844 });
  await g.waitForTimeout(300);
  assert.ok(await fits(), 'the numbers fit on a phone');
  assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide for a phone');
  if (shots) await g.screenshot({ path: `${shots}/graph-phone.png`, fullPage: true });
  await g.click('#ownmap');
  assert.equal(await g.textContent('#scorenote'), own);
  assert.equal(await hiddenKinds(), away, 'my own kinds are back');
  assert.deepEqual(g.bad, []);
  console.log('PASS the learning graph of the queue');

  /* Chrome with no graphics chip to give: the page is already the saved file, so it suggests a restart of Chrome, by
     hand and in the queue. */
  /* Each card gets the form of the model it can run, and the answers of one form are never used for the other. A card
     that is too small is told what to do. */
  const f = await open();
  await f.addInitScript(() => {
    window.__half = true;
    Object.defineProperty(navigator, 'gpu', {
      value: { requestAdapter: async () => ({ features: new Set(window.__half ? ['shader-f16'] : []) }) }
    });
  });
  await load(f);
  await add(f, { ...PLAN, jobs: [PLAN.jobs[1]] });
  await f.click('#qgo');
  await finish(f);
  const asked = await f.evaluate(() => window.__asked);
  assert.equal((await state(f)).queue.at(-1).form, 'f16');
  await f.reload();
  await f.evaluate(standIn);
  await f.evaluate(() => {
    window.__half = false;
    const make = window.makeEngine;
    window.__built = [];
    window.makeEngine = async (id, ...x) => {
      window.__built.push(id);
      return make(id, ...x);
    };
  });
  await f.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
  await add(f, { ...PLAN, jobs: [PLAN.jobs[1]] });
  await f.click('#qgo');
  await finish(f);
  assert.equal((await state(f)).queue.at(-1).form, 'f32');
  assert.deepEqual(await f.evaluate(() => window.__built), ['Qwen3-0.6B-q4f32_1-MLC']);
  assert.equal(await f.evaluate(() => window.__asked), asked, 'the other form asks everything again');
  await f.evaluate(() => {
    window.makeEngine = async () => {
      throw new Error('Device was lost: out of memory.');
    };
  });
  await f.focus('#model');
  await f.selectOption('#model', 'Qwen3-1.7B');
  await f.click('#loadmodel');
  await f.waitForFunction(() =>
    /out of memory\. The graphics card may be out of memory: this model needs about 2\.6 GB.*choose Qwen3 0\.6B, which needs about 1\.9 GB/.test(
      document.getElementById('trouble').textContent
    )
  );
  assert.deepEqual(f.bad, []);
  console.log('PASS the form of the model that fits the card');

  const n = await open();
  await n.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } });
  });
  await load(n);
  await n.selectOption('#model', 'Qwen3-0.6B');
  await n.waitForFunction(() =>
    /no graphics chip.*Restart Chrome.*never worked on this computer, update Chrome and the graphics driver, and turn on/.test(
      document.body.textContent
    )
  );
  await n.selectOption('#model', 'none');
  await add(n, { ...PLAN, jobs: [PLAN.jobs[1]] });
  await n.click('#qgo');
  await n.waitForFunction(() =>
    /^The queue stopped: this browser offers no graphics chip for the model\. Restart Chrome: .*Press Start to go on\.$/.test(
      document.getElementById('qnote').textContent
    )
  );
  assert.ok(!/saved file/.test(await n.textContent('#qnote')));
  assert.deepEqual(
    await n.evaluate(() =>
      ['qnote', 'qstages'].filter(id => {
        const e = document.getElementById(id);
        return e.scrollHeight > e.clientHeight + 1;
      })
    ),
    [],
    'the advice and the stages fit'
  );
  if (shots) await n.locator('#queue').screenshot({ path: `${shots}/chip.png` });
  assert.deepEqual(n.bad, []);
  console.log('PASS advice when Chrome has no graphics chip');

  /* the same with everything that can get in the way */
  const q = await open();
  await load(q);
  await q.selectOption('#set', 'easy');
  await q.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await q.selectOption('#fade', 'similar');
  await q.click('#all');
  await idle(q);
  const mine = await state(q);
  await add(q, PLAN);
  await q.click('#qgo');
  await q.waitForFunction(() => window.__state().queue[0].minutes > 0 || window.__state().queue[0].state !== 'waiting');
  await q.click('#qgo');
  await idle(q);
  let s = await state(q);
  assert.ok(s.guest, 'the queue’s map stays on show after a pause');
  await q.click('#ownmap');
  s = await state(q);
  assert.equal(s.map, mine.map, 'my map is back untouched');
  assert.deepEqual(s.settings, mine.settings);
  await q.click('#qgo');
  await q.waitForFunction(() => window.__state().queue[1].state === 'part done');
  await q.evaluate(() => {
    window.__pace = 40;
  });
  await q.waitForFunction(() => window.__state().queue[1].sides[0].maps[0]?.first.length > 9);
  if (shots) await q.screenshot({ path: `${shots}/running.png`, fullPage: true });
  await q.click('#qgo');
  await idle(q);
  await q.click('#one');
  await idle(q);
  s = await state(q);
  assert.equal(s.guest, false);
  assert.equal(s.seen, mine.seen + 1, 'a run by hand goes on with my own map');
  const after = s;
  await load(q);
  s = await state(q);
  assert.equal(s.map, after.map, 'my map is back after a reload');
  assert.deepEqual(s.settings, mine.settings, 'and so are my switches');
  assert.equal(s.queue[1].state, 'part done');
  await q.click('#qgo');
  await q.waitForFunction(() => window.__state().running === 'queue');
  await q.evaluate(() => {
    window.__breakAt = 5;
  });
  await q.waitForTimeout(700);
  await load(q);
  await q.evaluate(() => {
    window.__breakAt = 5;
  });
  await q.click('#qgo');
  await finish(q);
  s = await state(q);
  assert.deepEqual(bits(s), bits(plain), 'pausing, reloading and a broken model change no result');
  assert.ok(s.queue[1].troubles?.length, 'the break is written down');
  assert.deepEqual(q.bad, []);
  console.log('PASS pausing, reloading, a broken model, and my own map');

  /* No room is kept for numbers and curves until a comparison is in the queue, and it goes again when that is
     removed. */
  {
    const e = await open();
    await load(e);
    const tall = () => e.evaluate(() => Math.round(document.getElementById('queue').offsetHeight));
    const before = await tall();
    const gap = () =>
      e.evaluate(
        () =>
          document.getElementById('qplan').getBoundingClientRect().top -
          document.querySelector('#qlist li:last-child').getBoundingClientRect().bottom
      );
    assert.ok(before < 450 && (await gap()) < 20, `a queue without a comparison is short: ${before}`);
    await add(e, PLAN);
    assert.ok((await tall()) > before + 150, 'a comparison gets its room');
    while (await e.locator('#qlist button.small:visible').count())
      await e.locator('#qlist button.small:visible').first().click();
    assert.ok((await tall()) <= before, 'and gives it back');
    assert.deepEqual(e.bad, []);
  }
  const m = await open({ width: 390, height: 844 });
  await load(m);
  assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide for a phone');
  if (shots) await m.locator('#queue').screenshot({ path: `${shots}/phone.png` });
  /* the speed check: the stand-in has no pipeline, so the faster way fails and stays off */
  await m.click('#qgo');
  await m.waitForFunction(() => window.__state().queue[0].state === 'done');
  s = await state(m);
  assert.equal(s.queue[0].result.use, false);
  assert.match(s.queue[0].says, /does not work here/);
  await idle(m);
  assert.deepEqual(m.bad, []);
  await add(m, PLAN);
  await m.click('#qgo');
  await m.waitForFunction(
    () => window.__state().queue[1].state === 'part done' || window.__state().queue[1].state === 'done'
  );
  await m.click('#qgo');
  await idle(m);
  /* with a pipeline the faster way can be tried: it is used when remembering changes nothing, and not when it does,
     however fast it is */
  for (const [slip, use] of [
    [false, true],
    [true, false]
  ]) {
    const f = await open();
    await load(f);
    await f.evaluate(slip => {
      const make = window.makeEngine;
      const no = () => {};
      let n = 1000;
      window.__again = () => {
        n = 0;
      };
      window.makeEngine = async () => {
        const e = await make();
        const say = e.chat.completions.create;
        const pipeline = {
          tvm: {
            scalar: v => v,
            beginScope: no,
            endScope: no,
            detachFromCurrentScope: x => x,
            getGlobalFunc: () => no
          },
          getActiveKVStates: () => [],
          getInputData: no
        };
        e.loadedModelIdToPipeline = new Map([['m', pipeline]]);
        e.chat.completions.create = async q => {
          n++;
          await new Promise(ok => setTimeout(ok, n > 90 ? 5 : 40));
          const a = await say(q);
          if (n < 121 && (n === 7 || n > 60)) a.choices[0].message.content += n === 7 || n % 30 === 5 ? '!' : '';
          if (slip && n === 100) a.choices[0].message.content += '?';
          return a;
        };
        return e;
      };
    }, slip);
    /* a comparison that has begun waits for the check, and starts over the faster way only if the check passes */
    await f.fill('#qplan', '');
    await add(f, { ...PLAN, jobs: [{ ...PLAN.jobs[1], sides: PLAN.jobs[1].sides }] });
    await f.click('#qgo');
    await f.waitForFunction(() => window.__state().queue[0].state === 'part done');
    await f.click('#qgo');
    await idle(f);
    await f.evaluate(() => window.__again());
    assert.match(
      await add(f, { plan: 'thought-map', jobs: [{ ask: 'Faster?', kind: 'speed', model: 'Qwen3-0.6B' }] }),
      /1 job added/
    );
    assert.deepEqual(
      (await state(f)).queue.map(j => j.ask),
      ['Faster?', 'Do fewer steps help?']
    );
    await f.click('#qgo');
    await finish(f);
    const j = (await state(f)).queue[0];
    const c = (await state(f)).queue[1];
    assert.equal(c.rememberedExamples, use);
    assert.deepEqual(bits({ queue: [c] }), bits({ queue: [plain.queue[1]] }), 'and its results are the same');
    assert.deepEqual(
      [j.result.use, j.result.differ, j.result.other, j.result.repeats],
      [use, slip ? 1 : 0, 2, 1],
      j.says
    );
    assert.match(
      j.says,
      use ? /the page uses it. It words 2 of 30 answers differently/ : /changed 1 of 30 answers, so it stays off/
    );
    assert.deepEqual(f.bad, []);
  }
  /* the switch for runs by hand: on to start, off in the older rules, and saved data says what was really done */
  for (const works of [true, false]) {
    const h = await open();
    await load(h);
    if (works)
      await h.evaluate(() => {
        const make = window.makeEngine;
        const no = () => {};
        window.makeEngine = async () =>
          Object.assign(await make(), {
            loadedModelIdToPipeline: new Map([
              [
                'm',
                {
                  tvm: {
                    scalar: v => v,
                    beginScope: no,
                    endScope: no,
                    detachFromCurrentScope: x => x,
                    getGlobalFunc: () => no
                  },
                  getActiveKVStates: () => [],
                  getInputData: no
                }
              ]
            ])
          });
      });
    const reads = () =>
      h.evaluate(() => [
        window.__state().settings.reading,
        window.__state().map.settings.at(-1)?.reading,
        document.getElementById('reading').value,
        document.getElementById('preset').value
      ]);
    await h.evaluate(() => {
      document.getElementById('switches').open = true;
    });
    assert.ok(await h.isDisabled('#reading'), 'it does nothing without a model');
    assert.deepEqual(await reads(), [undefined, undefined, 'once', 'here']);
    await h.selectOption('#model', 'Qwen3-0.6B');
    await h.click('#loadmodel');
    await h.waitForFunction(() => window.__state().ready);
    await h.click('#one');
    await idle(h);
    assert.deepEqual(await reads(), works ? ['once', 'once', 'once', 'here'] : ['again', 'again', 'once', 'here']);
    assert.equal(/does not work here/.test(await h.textContent('#modelnote')), !works);
    for (const old of ['2.1', '1.7']) {
      await h.selectOption('#preset', old);
      await h.click('#one');
      await idle(h);
      assert.deepEqual(await reads(), ['again', 'again', 'again', old]);
    }
    if (shots && works) {
      await h.selectOption('#preset', 'here');
      await h.locator('#switches').screenshot({ path: `${shots}/switch.png` });
    }
    assert.deepEqual(h.bad, []);
  }
  console.log('PASS the switch for reading the examples');
  console.log('PASS the speed check, when it works and when it does not, and a phone');

  /* start completely fresh: asks first, stops what runs, and leaves the downloaded model and other pages' data alone */
  await m.evaluate(async () => {
    for (const n of ['thought-map-2.1', 'another-page'])
      await new Promise(ok => {
        const r = indexedDB.open(n, 1);
        r.onsuccess = () => {
          r.result.close();
          ok();
        };
      });
    localStorage.setItem('thought-views-map', '3d');
    localStorage.setItem('other', 'x');
    if (window.caches)
      await (await caches.open('webllm/model')).put('https://example.com/model', new Response('model'));
  });
  const names = () => m.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort());
  await m.click('#one');
  await idle(m);
  await m.click('#wipe');
  await m.click('#wipeno');
  s = await state(m);
  assert.ok(s.seen === 1 && s.queue[0].state === 'done', 'Cancel changes nothing');
  await m.evaluate(() => {
    window.__pace = 40;
  });
  await m.click('#qgo');
  await m.waitForFunction(() => window.__state().running === 'queue');
  await m.click('#wipe');
  const [all] = await Promise.all([m.waitForEvent('download'), m.click('#wipesave')]);
  const kept = fs
    .readFileSync(await all.path(), 'utf8')
    .trim()
    .split('\n')
    .map(l => JSON.parse(l));
  assert.ok(
    kept.some(r => r.type === 'map' && !r.job && r.map.puzzlesSeen === 1) && kept.some(r => r.type === 'speed'),
    'one file holds my map, my log and the queue'
  );
  await Promise.all([m.waitForNavigation(), m.click('#wipeyes')]);
  await m.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
  s = await state(m);
  assert.ok(
    s.seen === 0 && s.queue.length === 1 && s.queue.every(j => j.state === 'waiting') && !s.guest,
    'everything starts again'
  );
  assert.deepEqual(await names(), ['another-page', 'llm-folder', 'thought-map-queue', 'thought-map-shared']);
  assert.deepEqual(
    await m.evaluate(async () => [
      localStorage.getItem('thought-views-map'),
      localStorage.getItem('other'),
      window.caches ? !!(await caches.match('https://example.com/model')) : true
    ]),
    [null, 'x', true]
  );
  assert.deepEqual(m.bad, []);
  console.log('PASS Reset everything');
  await b.close();
})().catch(e => {
  console.log('FAIL', String(e.message).slice(0, 1500));
  process.exit(1);
});
