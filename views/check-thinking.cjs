/* The two thinking switches in a real browser: they start off, are greyed out where they do nothing, the extra step
   shows on both maps and in the thread, nothing jumps, the saved data records them, and the thinking puzzles can be
   practised. node views/check-thinking.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const fs = require('fs');
const { launch, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const browser = await launch();
  const p = await (
    await browser.newContext({ viewport: { width: 1240, height: 900 }, acceptDownloads: true })
  ).newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  const settings = () => p.evaluate(() => window.__state().settings);
  const idle = () => p.waitForFunction(() => !window.__state().running, null, { timeout: 60000 });
  const node = p.locator('.node[data-id="settled"]');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  assert.deepEqual(await p.evaluate(() => ['thinking', 'settled'].map(id => document.getElementById(id).value)), [
    'off',
    'off'
  ]);
  assert.equal(await node.count(), 0);
  assert.equal((await settings()).settled, 'off');
  assert.equal((await settings()).thinking, undefined, 'Solo does not use the lessons');

  /* Solo with the step, on everything and the thinking puzzles. */
  await p.selectOption('#settled', 'on');
  assert.equal((await settings()).setup, 'own mix');
  assert.equal(await node.count(), 1, 'the step is on the map');
  await p.selectOption('#set', 'both');
  const size = +/, (\d+) puzzles$/.exec(await p.textContent('#set option:checked'))[1];
  await p.selectOption('#slips', 'none');
  const tops = () =>
    p.evaluate(() =>
      ['web', 'chart', 'minis'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY))
    );
  const was = await tops();
  await p.click('#keep');
  // three full rounds, which the saved data must list
  await p.waitForFunction(n => window.__state().map.puzzlesSeen > n, 3 * size, { timeout: 90000 });
  await p.click('#keep');
  await idle();
  assert.deepEqual(await tops(), was, 'nothing moves while it practises');
  assert.ok(
    await p.evaluate(() => Object.values(window.__state().map.links).some(l => l.to === 'settled' && l.uses > 5)),
    'the map uses the step'
  );
  assert.ok(
    await p.evaluate(() =>
      [...document.querySelectorAll('#minis .mini:not([hidden])')].some(x =>
        x.textContent.includes('Put it to the test')
      )
    ),
    'the thinking kinds have their own small graphs'
  );
  if (shots) await p.locator('section', { has: p.locator('#web') }).screenshot({ path: `${shots}/thinking.png` });
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#data')]);
  const rows = fs
    .readFileSync(await file.path(), 'utf8')
    .trim()
    .split('\n')
    .map(l => JSON.parse(l))
    .filter(r => r.type === 'round');
  assert.ok(
    rows.length > 2 &&
      rows.every(r => r.settled === 'on' && r.set === 'both' && r.thinking === undefined && 'test' in r.right),
    'the saved rounds record it'
  );

  /* Off again: the map keeps what it learned, and the step is gone from view. In Duo it counts for nothing, in Lifeline
     both do. */
  await p.selectOption('#settled', 'off');
  assert.equal(await node.count(), 0);
  await p.click('#one');
  await idle();
  await p.selectOption('#settled', 'on');
  await p.click('input[value="Duo"]');
  assert.equal((await settings()).settled, undefined);
  assert.equal((await settings()).setup, 'Duo');
  assert.equal(await node.count(), 0);
  await p.click('input[value="Lifeline"]');
  assert.deepEqual([(await settings()).thinking, (await settings()).settled], ['off', 'off']);
  await p.selectOption('#thinking', 'on');
  await p.selectOption('#settled', 'on');
  const s = await settings();
  assert.deepEqual([s.thinking, s.settled, s.setup], ['on', 'on', 'own mix']);
  assert.equal(await node.count(), 1);
  await p.reload();
  await p.waitForFunction(() => window.__state?.().settings.thinking === 'on');
  assert.equal((await settings()).settled, 'on', 'both are remembered');

  /* A queue that compares the step with going without: the sides take turns on the map, and the map keeps its size. */
  await p.click('input[value="Solo"]');
  await p.evaluate(
    plan => {
      document.getElementById('queue').open = true;
      document.getElementById('qplan').value = plan;
    },
    JSON.stringify({
      plan: 'thought-map',
      replace: true,
      jobs: [
        {
          ask: 'Does the step help?',
          model: 'none',
          puzzles: 'thinking',
          maps: 1,
          passes: 1,
          sides: [
            { name: 'With', set: { settled: 'on' } },
            { name: 'Without', set: { settled: 'off' } }
          ]
        }
      ]
    })
  );
  await p.click('#qadd');
  await p.click('#qgo');
  await p.waitForFunction(
    () => window.__state().running === 'queue' && document.querySelector('.node[data-id="settled"]')
  );
  await p.evaluate(() => {
    window.__tall = new Set();
    const web = document.getElementById('web');
    new ResizeObserver(() => window.__tall.add(web.offsetHeight)).observe(web);
  });
  await p.waitForFunction(() => window.__state().queue.every(j => j.state === 'done'), null, { timeout: 90000 });
  await idle();
  assert.equal(await p.evaluate(() => window.__tall.size), 1, 'the map keeps its size');
  if (shots) await p.locator('#queue').screenshot({ path: `${shots}/thinking-queue.png` });
  assert.deepEqual(bad, []);
  await browser.close();
  console.log('PASS the thinking switches');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
