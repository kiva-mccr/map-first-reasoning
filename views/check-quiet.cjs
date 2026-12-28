/* The box "When it stops improving: turn mistakes off", in a real browser: off it changes nothing, on it turns the
   mistakes off once a long run goes flat, the run goes on, and the map's settings and the menu say so. node
   views/check-quiet.cjs dist/thought-map.html */
const assert = require('node:assert/strict');
const { launch, url } = require('./browser.cjs');
(async () => {
  const browser = await launch();
  const p = await (await browser.newContext({ viewport: { width: 1240, height: 900 } })).newPage();
  const bad = [];
  p.setDefaultTimeout(150000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && !document.getElementById('step').disabled);
  const now = () =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        running: s.running,
        slips: s.settings.slips,
        seen: s.map.puzzlesSeen,
        turns: s.map.settings.map(x => [x.from, x.slips]),
        menu: document.getElementById('slips').value,
        box: document.getElementById('quiet').checked,
        note: document.getElementById('filenote').textContent,
        trend: document.getElementById('trendnote')?.textContent
      };
    });
  const stop = async () => {
    await p.click('#keep');
    await p.waitForFunction(() => !window.__state().running);
  };
  let s = await now();
  assert.deepEqual([s.box, s.slips], [false, 'mixed'], 'the box is off to start');
  /* Only the easy puzzles, so that a flat stretch comes soon. With only the other box ticked the run pauses right where
     the trend says so, which is the same puzzle every time, and the mistakes stay on. */
  await p.selectOption('#set', 'easy');
  await p.check('#pause');
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().running);
  await p.waitForFunction(() => !window.__state().running);
  s = await now();
  assert.match(s.note, /^Paused\. No clear gain/);
  assert.equal(s.slips, 'mixed', 'without the box the mistakes stay on');
  /* Ticked on a map that is already flat, it works at once and does not pause, even with the other box ticked. */
  const flat = (await now()).seen;
  await p.check('#quiet');
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().settings.slips === 'none');
  await p.waitForFunction(n => window.__state().map.puzzlesSeen > n + 300, flat);
  s = await now();
  assert.equal(s.running, 'keep', 'the run goes on');
  assert.equal(s.menu, 'none', 'the menu shows it');
  assert.match(s.note, /mistakes were turned off after puzzle/);
  await stop();
  s = await now();
  assert.equal(s.turns.length, 2);
  assert.deepEqual(
    s.turns.map(x => x[1]),
    ['mixed', 'none']
  );
  assert.ok(s.turns[1][0] > flat && s.turns[1][0] < flat + 5, 'the settings say from which puzzle on');
  await p.reload();
  await p.waitForFunction(() => window.__state && !document.getElementById('step').disabled);
  s = await now();
  assert.deepEqual([s.box, s.slips], [true, 'none'], 'both are remembered');
  assert.deepEqual(bad, []);
  console.log(
    `PASS mistakes stay on without the box; with it they went off at puzzle ${s.turns[1][0]}, once the map was flat, and the run went on`
  );
  await browser.close();
})().catch(e => {
  console.log('STOP', e.message.slice(0, 600));
  process.exit(1);
});
