/* The escape rooms and the switch for more than one chain of thoughts, in a real browser with a stand-in for the model:
   both off to start, greyed out where they do nothing, the rooms can be practised, a longer one is solved and can be
   read, and saved data records both. node views/check-rooms.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const fs = require('fs');
const { launch, standIn, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const b = await launch({ gpu: true });
  const p = await (
    await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true })
  ).newPage();
  const bad = [];
  p.setDefaultTimeout(60000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  await p.evaluate(standIn);
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#model', 'none');
  await p.locator('#pace').fill(await p.getAttribute('#pace', 'max'));
  const settings = () => p.evaluate(() => window.__state().settings);
  const idle = () => p.waitForFunction(() => !window.__state().running);
  const longer = p.locator('#puzzle optgroup.lifeline');

  /* Solo: neither switch does anything, and the longer rooms can't be picked. */
  assert.ok((await p.isDisabled('#chains')) && (await p.isDisabled('#rooms')));
  assert.equal(await longer.count(), 5);
  assert.ok(await longer.evaluateAll(l => l.every(g => g.disabled)));
  const solo = await settings();
  assert.ok(!('chains' in solo) && !('rooms' in solo));

  /* Lifeline: off to start, and more chains need the board. */
  await p.click('input[value="Lifeline"]');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  assert.deepEqual([await p.inputValue('#chains'), await p.inputValue('#rooms')], ['off', 'off']);
  assert.ok(await p.isDisabled('#chains'), 'needs the board');
  await p.selectOption('#useboard', 'on');
  assert.ok(!(await p.isDisabled('#chains')));
  await p.selectOption('#chains', 'on');
  await p.selectOption('#useboard', 'off');
  assert.ok(await p.isDisabled('#chains'));
  assert.ok(!('chains' in (await settings())), 'without the board it does nothing, so it is not recorded');
  await p.selectOption('#useboard', 'on');
  await p.selectOption('#rooms', 'on');
  const now = await settings();
  assert.deepEqual([now.chains, now.rooms, now.useboard, now.setup], ['on', 'on', 'on', 'own mix']);

  /* It practises on the rooms, and then solves longer ones. */
  await p.selectOption('#set', 'rooms');
  assert.match(await p.textContent('#set option:checked'), /The escape rooms, 120 puzzles/);
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 240, null, { timeout: 120000 });
  await p.click('#keep');
  await idle();
  assert.ok(await p.evaluate(() => Object.keys(window.__state().map.ends).length > 5), 'it remembers its ends');
  assert.ok(await longer.evaluateAll(l => l.every(g => !g.disabled)));
  const seen = await p.evaluate(() => window.__state().map.puzzlesSeen);
  let right = 0;
  let most = 0;
  for (const n of [1, 2, 3])
    for (const kind of ['opens', 'first']) {
      await p.selectOption('#puzzle', `room-${kind}-long-${n}`);
      await p.click('#one');
      await idle();
      const t = await p.evaluate(() => {
        const { th } = window.__state();
        return { right: th.learned.right, hops: th.hops.length };
      });
      right += t.right;
      if (t.hops > most) {
        most = t.hops;
        if (shots) await p.locator('.views').screenshot({ path: `${shots}/room.png` });
      }
    }
  console.log(`${right} of 6 longer rooms right, up to ${most} steps`);
  assert.ok(right >= 5, `${right} of 6`);
  assert.ok(most > 12, 'a thought may take more steps');
  assert.equal(await p.evaluate(() => window.__state().map.puzzlesSeen), seen, 'a longer room teaches nothing');
  assert.ok(await p.isVisible('#board'));
  if (shots) await p.locator('#switches').screenshot({ path: `${shots}/switches.png` });

  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#data')]);
  const data = fs.readFileSync(await file.path(), 'utf8');
  assert.match(data, /"chains":"on","rooms":"on"/, 'saved data records both');

  /* A reload keeps both, and the preset puts both back. */
  await p.reload();
  await p.waitForFunction(() => window.__state?.().settings.chains === 'on');
  assert.equal(await p.inputValue('#rooms'), 'on');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#preset', 'here');
  assert.deepEqual([await p.inputValue('#chains'), await p.inputValue('#rooms')], ['off', 'off']);
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS the escape rooms and more than one chain: off to start, recorded, and longer rooms solved');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
