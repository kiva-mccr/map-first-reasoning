/* The learning graph across a change of puzzles, in a real browser: the earlier scores stay, a mark shows the change,
   going straight back carries on, a reload keeps it all, also the map left for the best one, and a loaded map says why its graph is empty.
   node views/check-history.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const browser = await launch();
  const p = await (
    await browser.newContext({ viewport: { width: 1240, height: 900 }, acceptDownloads: true })
  ).newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  const up = () => p.waitForFunction(() => window.__state && document.getElementById('scorenote').textContent);
  await p.goto(url);
  await up();
  const see = () =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        note: document.getElementById('scorenote').textContent,
        marks: document.querySelectorAll('#chart .turned').length,
        points: s.scores.length,
        last: s.scores.at(-1),
        seen: s.map.puzzlesSeen,
        tall: document.getElementById('chart').offsetHeight
      };
    });
  const run = async n => {
    const to = (await see()).seen + n;
    await p.click('#keep');
    await p.waitForFunction(to => window.__state().map.puzzlesSeen >= to, to, { timeout: 90000 });
    await p.click('#keep');
    await p.waitForFunction(() => !window.__state().running);
  };
  // the page saves or reads a map first, and only then draws the graph again
  const says = start =>
    p.waitForFunction(start => document.getElementById('scorenote').textContent.startsWith(start), start);
  assert.equal((await see()).note, 'No puzzles yet. 173 to try.');
  await run(1500);
  // a run that stops right at the end of a round may have just made its best map, with no older one to go back to
  while ((await see()).seen % 173 === 0) await run(1);
  const first = await see();
  assert.equal(first.marks, 0);

  /* Going back to the best map keeps the newer one, also across a reload. */
  const text = id => p.evaluate(id => document.getElementById(id).textContent, id);
  await p.click('#best');
  await p.waitForFunction(seen => window.__state().map.puzzlesSeen < seen, first.seen);
  // the map changes first, and the button once the copies are saved
  await p.waitForFunction(() => document.getElementById('best').textContent === 'Return to newer map');
  await p.waitForTimeout(500);
  await p.reload();
  await up();
  assert.equal(await text('filenote'), 'Your map from last time is back.');
  assert.equal(await text('best'), 'Return to newer map', 'a reload keeps the newer map');
  await p.click('#best');
  await p.waitForFunction(seen => window.__state().map.puzzlesSeen === seen, first.seen);
  assert.deepEqual((await see()).last, first.last);

  /* Looking at another choice and coming back loses nothing. */
  await p.selectOption('#set', 'short');
  const away = await see();
  assert.deepEqual([away.marks, away.points], [1, first.points]);
  assert.match(
    away.note,
    /^Now practising “The short stories”: \d+ to try\. The earlier scores, on other puzzles, stay/
  );
  await p.selectOption('#set', 'easy');
  assert.equal((await see()).marks, 1);
  await p.selectOption('#set', 'all');
  assert.deepEqual(await see(), first);

  /* Practising the other choice starts a part of its own. */
  await p.selectOption('#set', 'short');
  await run(600);
  const two = await see();
  assert.equal(two.marks, 1);
  assert.ok(
    await p.evaluate(n => window.__state().scores.filter(s => s.n <= n).length > 100, first.seen),
    'the earlier scores are kept'
  );
  assert.equal(two.last.n, two.seen);
  assert.match(two.note, /of the \d+ right on the latest first try\. /);
  assert.ok(two.last.tried < 173);
  await p.locator('#chart').scrollIntoViewIfNeeded();
  const box = await p.locator('#chart').boundingBox();
  await p.mouse.move(box.x + 60 + box.width * 0.3, box.y + 60);
  assert.match((await see()).note, /of the 173 right on the latest first try, on “Everything”/);
  if (shots) await p.locator('section', { has: p.locator('#chart') }).screenshot({ path: `${shots}/history.png` });
  await p.mouse.move(5, 5);
  await p.selectOption('#set', 'all');
  await run(300);
  assert.equal((await see()).marks, 2);
  const three = await see();
  await p.reload();
  await up();
  await says(three.note);
  assert.deepEqual(await see(), three, 'a reload keeps it');

  /* A map from a file brings no scores, and the page says so. */
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  await p.setInputFiles('input[type=file]', await file.path());
  await says('This map has seen');
  const loaded = await see();
  assert.equal(loaded.marks, 0);
  assert.equal(
    loaded.note,
    `This map has seen ${three.seen.toLocaleString('en')} puzzles. Its scores start here, with 173 to try.`
  );
  await p.click('#reset');
  await says('No puzzles yet');
  assert.equal((await see()).note, 'No puzzles yet. 173 to try.');
  assert.deepEqual(bad, []);
  await browser.close();
  console.log('PASS the graph across a change of puzzles');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
