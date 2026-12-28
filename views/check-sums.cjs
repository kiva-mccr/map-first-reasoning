/* Exact sums, in a real browser with a stand-in for the model: on to start, off with the switches of an older version,
   and in Duo the model writes no total and the thread says the page worked it out.
   node views/check-sums.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, standIn, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const b = await launch({ gpu: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
  const bad = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  await p.evaluate(standIn);
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  assert.equal(await p.inputValue('#sums'), 'exact', 'on to start');
  for (const old of ['1.7', '2.1']) {
    await p.selectOption('#preset', old);
    assert.equal(await p.inputValue('#sums'), 'written', `as it was in ${old}`);
  }
  await p.selectOption('#preset', 'here');
  await p.click('input[value="Duo"]');
  assert.equal(await p.inputValue('#sums'), 'exact');
  await p.selectOption('#steps', 'all');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  const count = await p.evaluate(() => [...document.querySelectorAll('#puzzle option')].map(o => o.value));
  const own = count.find(v => /^count-/.test(v));
  assert.ok(own, 'there is a puzzle with a sum');
  let line = null;
  for (let i = 0; i < 40 && !line; i++) {
    await p.selectOption('#puzzle', own);
    await p.click('#one');
    await p.waitForFunction(() => !window.__state().running);
    line = await p.evaluate(() => window.__state().th.lines.find(l => l.template === 'adds' || l.template === 'takes'));
  }
  assert.ok(line, 'a sum was thought');
  assert.equal(line.fillers.at(-1).blank, 'total');
  /* A press on the plain line opens the step with its blanks. */
  await p
    .locator('#thread li', { has: p.locator('button[title="Worked out by the page"]') })
    .first()
    .locator('.say')
    .click();
  const total = p.locator('#thread button[title="Worked out by the page"]').first();
  assert.equal(await total.textContent(), line.fillers.at(-1).words);
  await total.click();
  assert.match(await p.textContent('#verdict'), /was worked out by the page, so the sum is exact/);
  if (shots)
    await p
      .locator('.views > section')
      .nth(1)
      .screenshot({ path: `${shots}/sums.png` });
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS exact sums: on to start, off in older presets, and shown as worked out by the page');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
