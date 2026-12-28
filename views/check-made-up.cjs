/* Puzzles the map makes up, in a real browser with a stand-in for the model: off to start, for Lifeline only, one line
   says which are made up, nothing jumps, and they are in no score. node views/check-made-up.cjs dist/thought-map.html
   [folder for screenshots] */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { launch, standIn, url } = require('./browser.cjs');
const LINE = 'Made up by the map, from two puzzles it solved.';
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
  const idle = () => p.waitForFunction(() => !window.__state().running);
  const set = () => p.evaluate(() => window.__state().settings);
  const rows = async button => {
    const [f] = await Promise.all([p.waitForEvent('download'), p.click(button)]);
    return readFileSync(await f.path(), 'utf8')
      .trim()
      .split('\n')
      .map(l => JSON.parse(l));
  };
  assert.equal((await set()).dream, undefined, 'not in Solo');
  assert.equal(await p.isVisible('#madeup'), false);
  await p.click('input[value="Lifeline"]');
  assert.equal((await set()).dream, 'off');
  assert.equal(await p.isVisible('#madeup'), false, 'off, there is no line');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#dream', 'on');
  assert.deepEqual([(await set()).dream, (await set()).setup], ['on', 'own mix']);

  /* A run: the line's place is kept, so nothing moves, and it says so for made-up puzzles only. */
  await p.evaluate(line => {
    const at = () =>
      ['#hmodel', '#web', '#chart', '.reel', '#runtests']
        .map(id => Math.round(document.querySelector(id).getBoundingClientRect().top + scrollY))
        .join();
    window.__at = new Set();
    window.__told = {};
    let last = null;
    const look = () => {
      const says = document.getElementById('madeup').textContent === line;
      window.__at.add(at());
      const text = [...document.querySelectorAll('#thread .given p')].map(e => e.textContent).join(' ');
      if (text !== last?.[0]) {
        if (last) window.__told[last[0]] = last[1];
        last = [text, says];
      } else if (says !== last[1]) last[1] = 'it changed';
      requestAnimationFrame(look);
    };
    look();
  }, LINE);
  await p.click('#keep');
  await p.waitForFunction(
    () => Object.values(window.__told).filter(says => says === true).length > 1 && Object.keys(window.__told).length > 6
  );
  const told = Object.entries(await p.evaluate(() => window.__told));
  // taken before it stops, and without the puzzle in view, because one stopped halfway is not logged
  await p.click('#keep');
  await idle();
  assert.equal(
    await p.evaluate(() => window.__at.size),
    1,
    'nothing jumps: ' + (await p.evaluate(() => [...window.__at].join(' | ')))
  );

  /* One at a time, until a made-up one stays on the page for a while. */
  await p.evaluate(() => {
    document.getElementById('switches').open = false;
  });
  const file = await rows('#data');
  const made = file.filter(r => r.type === 'dream');
  const s = await p.evaluate(() => {
    const { map, scores } = window.__state();
    return { seen: map.puzzlesSeen, made: map.dreams.made, scores: scores.length };
  });
  assert.equal(made.length, s.made, 'the saved data lists them');
  assert.ok(made.every(r => r.story.length > 1 && r.from.length === 2 && r.wanted));
  const real = file.filter(r => r.type === 'puzzle').length;
  // one stopped halfway is seen but not logged
  assert.ok(s.seen - real === 0 || s.seen - real === 1, `apart from the puzzles that count: ${real} of ${s.seen}`);
  assert.ok(
    file.filter(r => r.type === 'puzzle').every(r => r.dream === 'on'),
    'which say the switch was on'
  );
  const isMade = text => made.some(r => [...r.story, r.ask].every(x => text.includes(x)));
  for (const [text, says] of told)
    assert.equal(says, isMade(text), 'the line is there for a made-up puzzle and only then: ' + text);
  if (shots) {
    await p.exposeFunction('__shoot', () => p.screenshot({ path: `${shots}/dream.png` }));
    await p.evaluate(line => {
      new MutationObserver(() => {
        if (document.getElementById('madeup').textContent === line && !window.__shot) {
          window.__shot = true;
          window.__shoot();
        }
      }).observe(document.getElementById('madeup'), { childList: true });
    }, LINE);
    for (let i = 0; i < 8 && !(await p.evaluate(() => window.__shot)); i++) {
      await p.click('#one');
      await idle();
    }
  }

  /* It is all there after a reload, and gone in another setup. */
  const before = await p.evaluate(() => JSON.stringify(window.__state().map.dreams));
  await p.reload();
  await p.waitForFunction(() => window.__state?.().map?.puzzlesSeen > 0);
  await p.evaluate(standIn);
  assert.equal(await p.evaluate(() => JSON.stringify(window.__state().map.dreams)), before);
  assert.equal((await set()).dream, 'on');

  /* A queue that compares it: only that side makes puzzles up, and both sides count the same puzzles. */
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  await p.fill(
    '#qplan',
    JSON.stringify({
      plan: 'thought-map',
      replace: true,
      jobs: [
        {
          ask: 'Do made-up puzzles help?',
          model: 'Qwen3-1.7B',
          puzzles: 'easy',
          maps: 1,
          passes: 2,
          sides: ['off', 'on'].map(dream => ({ name: dream, set: { fills: 'stuck', steps: 'all', dream } }))
        }
      ]
    })
  );
  await p.click('#qadd');
  await p.click('#qgo');
  await p.waitForFunction(() => window.__state().queue.at(-1).state === 'done');
  await idle();
  const [off, on] = await p.evaluate(() =>
    window
      .__state()
      .queue.at(-1)
      .sides.map(s => s.maps[0])
  );
  assert.equal(off.dreams, undefined);
  assert.ok(on.dreams.made > 0, 'the results count them');
  assert.equal(off.first.length, on.first.length);
  const all = await rows('#qsave');
  const count = (type, side) => all.filter(r => r.type === type && r.side === side).length;
  assert.deepEqual([count('dream', 'off'), count('dream', 'on')], [0, on.dreams.made]);
  assert.equal(count('puzzle', 'off'), count('puzzle', 'on'));
  await p.click('#ownmap');
  await p.click('input[value="Solo"]');
  assert.equal((await set()).dream, undefined);
  assert.equal(await p.isVisible('#madeup'), false);
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS made-up puzzles in the browser');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
