/* Lifeline in a real browser, with a stand-in for the model: the map thinks alone, asks when it is stuck, and the page
   shows and counts it. node views/check-lifeline.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, standIn, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const b = await launch({ gpu: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const bad = [];
  p.setDefaultTimeout(90000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  await p.evaluate(standIn);
  const state = () =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        setup: s.settings.setup,
        seen: s.map.puzzlesSeen,
        taught: s.map.memory?.examples?.size ?? 0,
        asks: s.th.asks ?? [],
        again: s.th.again ?? null,
        calls: s.scores.at(-1)?.calls,
        queue: s.queue
      };
    });
  const idle = () => p.waitForFunction(() => !window.__state().running);
  assert.equal(await p.isVisible('#callsbox'), false, 'Solo shows no calls');
  await p.click('input[value="Lifeline"]');
  assert.equal((await state()).setup, 'Lifeline');
  assert.ok(await p.isVisible('#callsbox'));
  /* Lifeline starts with every practice puzzle's examples and asks little. With the small start and more reasons to
     ask, there is something to see. */
  const menus = () =>
    p.evaluate(() => ['starter', 'askwhen', 'notes', 'askmore'].map(id => document.getElementById(id).value).join());
  assert.equal(await menus(), 'all,stuck,on,on');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#starter', 'easy');
  await p.selectOption('#askwhen', 'wrong too');
  assert.equal((await state()).setup, 'own mix');
  await p.click('#reset');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  assert.ok(await p.isDisabled('#runtests'));

  /* A run: nothing jumps, and the calls on the graph are the calls that were made. */
  await p.evaluate(() => {
    const at = () =>
      ['hmodel', 'web', 'chart', 'calls', 'minis', 'runtests']
        .map(id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY))
        .join();
    window.__at = new Set([at()]);
    const look = () => {
      window.__at.add(at());
      requestAnimationFrame(look);
    };
    look();
  });
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 60);
  await p.click('#keep');
  await idle();
  const s = await state();
  assert.ok(s.calls > 0 && (await p.evaluate(() => window.__asked)) > 0, 'it asks');
  assert.equal(
    await p.evaluate(() => window.__at.size),
    1,
    'nothing jumps: ' + (await p.evaluate(() => [...window.__at].join(' | ')))
  );

  /* One puzzle at a pace that can be watched. */
  for (let i = 0; i < 12; i++) {
    if (i) {
      await p.click('#step');
      await idle();
    }
    await p.evaluate(() => {
      window.__pace = 700;
      window.__notes = new Set();
      window.__see ??= setInterval(() => window.__notes.add(document.getElementById('mapnote').textContent), 40);
    });
    await p.click('#one');
    await idle();
    if ((await state()).asks.some(a => a.wrote) && (await p.locator('#thread .tries').count())) break;
  }
  assert.ok(
    await p.evaluate(() => [...window.__notes].some(n => n.startsWith('It is stuck because'))),
    'it says when it asks'
  );
  assert.match(await p.textContent('#thread'), /It thought alone first, but/);
  assert.match(await p.textContent('#thread'), /The model wrote this, because/);
  if (shots) await p.screenshot({ path: `${shots}/lifeline.png`, fullPage: true });

  /* The queue runs it too, and the person's own map comes back as it was. */
  const own = await state();
  await p.evaluate(() => {
    window.__pace = 0;
  });
  await p.fill(
    '#qplan',
    JSON.stringify({
      plan: 'thought-map',
      replace: true,
      jobs: [
        {
          ask: 'Does asking less often cost anything?',
          model: 'Qwen3-1.7B',
          puzzles: 'easy',
          maps: 1,
          passes: 2,
          sides: [
            {
              name: 'Lifeline',
              set: { fills: 'stuck', steps: 'all', starter: 'easy', askwhen: 'wrong too', thinking: 'on' }
            },
            { name: 'Duo', set: { fills: 'every' } }
          ]
        }
      ]
    })
  );
  await p.click('#qadd');
  await p.click('#qgo');
  await p.waitForFunction(() => window.__state().queue.every(j => j.state === 'done') && !window.__state().running);
  const q = (await state()).queue.at(-1).sides;
  assert.equal(q.length, 2);
  const says = await p.locator('#qnums small.qcalls').allTextContents();
  const did = q[0].maps[0];
  assert.equal(says.length, 1, 'only the side that asks when stuck counts calls');
  assert.match(says[0], /^Model calls a puzzle: \d+\.\d at first, now \d+\.\d$/);
  assert.equal(
    did.rounds.reduce((a, b) => a + b),
    did.calls.first
  );
  assert.ok(
    await p.evaluate(() => {
      const b = document.getElementById('qnums');
      return b.scrollHeight <= b.clientHeight;
    }),
    'the numbers fit'
  );
  if (shots) await p.screenshot({ path: `${shots}/lifeline-queue.png` });
  await p.click('#ownmap');
  const back = await state();
  assert.deepEqual([back.setup, back.seen, back.taught], ['own mix', own.seen, own.taught]);

  /* It comes back after a reload, and another setup can take over. */
  await p.reload();
  await p.waitForFunction(() => window.__state?.().map?.puzzlesSeen > 0);
  await p.evaluate(standIn);
  const later = await state();
  assert.deepEqual([later.setup, later.seen, later.taught, later.calls], ['own mix', own.seen, own.taught, own.calls]);
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  await p.click('input[value="Lifeline"]');
  assert.equal(await menus(), 'all,stuck,on,on');
  await p.check('#setup-Coach');
  assert.equal((await state()).setup, 'Lifeline +Coach');
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.coach?.log.length > 0);
  await p.click('#keep');
  await idle();
  await p.uncheck('#setup-Coach');
  own.seen = (await state()).seen;
  await p.click('input[value="Solo"]');
  await p.click('#one');
  await idle();
  assert.equal((await state()).seen, own.seen + 1);

  /* Lessons: the switch waits for the coach, a session shows while it asks, and its calls are on the graph and in the
     saved data. */
  const may = () => p.evaluate(() => !document.getElementById('lessons').disabled);
  assert.ok(!(await may()));
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.click('input[value="Lifeline"]');
  assert.ok(!(await may()), 'not without the coach');
  await p.check('#setup-Coach');
  assert.ok(await may());
  await p.selectOption('#lessons', 'on');
  await p.selectOption('#starter', 'easy');
  await p.selectOption('#set', 'harder');
  await p.click('#reset');
  await p.evaluate(() => {
    window.__busy = new Set();
    new MutationObserver(() => window.__busy.add(document.getElementById('coachnow').textContent)).observe(
      document.getElementById('coachnow'),
      { childList: true, subtree: true, characterData: true }
    );
  });
  const high = await p.evaluate(() => document.getElementById('coachbox').offsetHeight);
  const sessions = () => p.evaluate(() => (window.__state().map.coach?.log ?? []).filter(x => x.calls > 0).length);
  await p.click('#keep');
  await p.waitForFunction(() => (window.__state().map.coach?.log ?? []).filter(x => x.calls > 0).length > 1);
  await p.click('#keep');
  await idle();
  assert.ok((await sessions()) > 1);
  assert.ok(
    await p.evaluate(() => window.__busy.has('Asking the model about a puzzle that keeps failing.')),
    'it says that it asks'
  );
  assert.match(await p.textContent('#coachsum'), /^It asked for \d+ lessons: \d+ kept, \d+ on trial, \d+ refused/);
  assert.equal(
    await p.evaluate(() => document.getElementById('coachbox').offsetHeight),
    high,
    'the box keeps its size'
  );
  if (shots) await p.locator('#coachbox').screenshot({ path: `${shots}/lessons.png` });
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#data')]);
  const rows = require('fs')
    .readFileSync(await file.path(), 'utf8')
    .trim()
    .split('\n')
    .map(l => JSON.parse(l))
    .filter(r => r.type === 'puzzle' && r.lessons === 'on');
  const coached = rows.filter(r => r.coachCalls);
  assert.ok(
    coached.length > 1 && coached.every(r => r.calls === r.coachCalls + r.asks.reduce((n, a) => n + a.requests, 0)),
    'the calls of a session are saved with its puzzle'
  );
  await p.selectOption('#notes', 'off');
  assert.ok(!(await may()), 'not without notes');
  await p.selectOption('#notes', 'on');
  await p.click('input[value="Solo"]');
  await p.click('#one');
  await idle();
  assert.equal((await p.evaluate(() => window.__state().settings)).lessons, undefined, 'and not in Solo');

  /* The maps in the queue's file keep their memory, and load like any saved map. */
  const [all] = await Promise.all([p.waitForEvent('download'), p.click('#qsave')]);
  const maps = require('fs')
    .readFileSync(await all.path(), 'utf8')
    .trim()
    .split('\n')
    .map(l => JSON.parse(l))
    .filter(r => r.type === 'map' && r.side === 'Lifeline')
    .map(r => r.map);
  assert.ok(maps[0]?.memory.examples.length > 0, 'the map has its memory');
  const ran = (await p.evaluate(() => window.__state().queue)).at(-1).sides;
  assert.ok(ran[0].maps[0].taught && !ran[1].maps[0].taught, 'the results say it was given the lessons');
  await p.setInputFiles('input[type=file]', {
    name: 'map.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(maps[0]))
  });
  await p.waitForFunction(n => window.__state().map.puzzlesSeen === n, maps[0].puzzlesSeen);
  assert.equal((await state()).taught, maps[0].memory.examples.length);

  /* Concepts that unify themselves: off to start, for Lifeline only, and a line under the graph shows what the map has
     joined. */
  const line = () =>
    p.evaluate(() => {
      const e = document.getElementById('concepts');
      return e.hidden ? null : e.textContent;
    });
  const kin = () => p.evaluate(() => window.__state().settings.kin);
  assert.equal(await line(), null);
  await p.click('input[value="Lifeline"]');
  assert.deepEqual([await kin(), await line()], ['off', null]);
  await p.selectOption('#kin', 'on');
  assert.deepEqual([await kin(), (await state()).setup], ['on', 'own mix']);
  assert.equal(await line(), 'No words joined into one concept yet.');
  const found = structuredClone(maps[0]);
  found.memory.links = [
    ['wolf|wolves', ['one', 'two']],
    ['cat|cats', ['one', 'two']],
    ['dog|dogs', ['one']]
  ];
  await p.setInputFiles('input[type=file]', {
    name: 'map.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(found))
  });
  await p.waitForFunction(() => /^Joined/.test(document.getElementById('concepts').textContent));
  assert.equal(await line(), 'Joined into one concept: wolf and wolves; cat and cats.');
  await p.click('input[value="Solo"]');
  assert.deepEqual([await kin(), await line()], [undefined, null]);

  /* In a queue that compares it, the line stays put and the results list the joined words. */
  await p.fill(
    '#qplan',
    JSON.stringify({
      plan: 'thought-map',
      replace: true,
      jobs: [
        {
          ask: 'Does unifying help?',
          model: 'Qwen3-1.7B',
          puzzles: 'easy',
          maps: 1,
          passes: 1,
          sides: [
            { name: 'Off', set: { fills: 'stuck', steps: 'all', starter: 'easy', kin: 'off' } },
            { name: 'On', set: { fills: 'stuck', steps: 'all', starter: 'easy', kin: 'on' } }
          ]
        }
      ]
    })
  );
  await p.click('#qadd');
  await p.evaluate(() => {
    window.__shown = new Set();
    new MutationObserver(() => {
      if (window.__state().guest && window.__state().queue.at(-1).sides[1].maps[0]?.first.length > 1)
        window.__shown.add(document.getElementById('concepts').hidden);
    }).observe(document.getElementById('scorenote'), { childList: true, subtree: true, characterData: true });
  });
  await p.click('#qgo');
  await p.waitForFunction(() => window.__state().queue.at(-1).state === 'done');
  await idle();
  assert.deepEqual(await p.evaluate(() => [...window.__shown]), [false], 'the line does not come and go');
  const both = await p.evaluate(() =>
    window
      .__state()
      .queue.at(-1)
      .sides.map(s => s.maps[0].joined)
  );
  assert.ok(both[0] === undefined && Array.isArray(both[1]));
  if (shots) await p.locator('#graph').screenshot({ path: `${shots}/concepts.png` });

  /* Lessons that never helped: off to start, the line counts those set aside, and the thread says so when it thinks
     again with all of them. */
  const aside = () =>
    p.evaluate(() => {
      const e = document.getElementById('asideline');
      return e.hidden ? null : e.textContent;
    });
  await p.click('input[value="Lifeline"]');
  assert.deepEqual([await p.evaluate(() => window.__state().settings.idle), await aside()], ['keep', null]);
  await p.selectOption('#idle', 'aside');
  assert.equal(await aside(), 'No lessons set aside yet.');
  const rest = structuredClone(maps[0]);
  const lessons = rest.memory.patterns;
  for (const l of lessons) l.aside = true;
  await p.setInputFiles('input[type=file]', {
    name: 'map.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rest))
  });
  await p.waitForFunction(() => /^\d/.test(document.getElementById('asideline').textContent));
  const many = n => n.toLocaleString('en');
  assert.equal(await aside(), `${many(lessons.length)} of ${many(lessons.length)} lessons set aside.`);
  await p.click('#one');
  await idle();
  assert.ok(await p.evaluate(() => window.__state().th.wide), 'it thought again with all lessons');
  assert.match(
    await p.textContent('#thread'),
    /found no answer without the lessons set aside\. So it thinks again with all of them/
  );
  if (shots) await p.screenshot({ path: `${shots}/aside.png`, fullPage: true });
  await p.click('input[value="Solo"]');
  assert.equal(await aside(), null);
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS Lifeline');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
