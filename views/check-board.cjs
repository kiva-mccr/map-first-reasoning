/* The board, in a real browser with a stand-in for the model: off to start and only in Lifeline, one line under the
   question that opens on a press, facts that lead to their lines, and nothing around it moves.
   node views/check-board.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, standIn, url } = require('./browser.cjs');
const shots = process.argv[3];
async function look(b, name, options) {
  const c = await b.newContext(options);
  const p = await c.newPage();
  const bad = [];
  p.setDefaultTimeout(40000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  await p.evaluate(standIn);
  await p.selectOption('#model', 'none');
  await p.locator('#pace').fill(await p.getAttribute('#pace', 'max'));
  const idle = () => p.waitForFunction(() => !window.__state().running);
  const facts = () => p.locator('#boardfacts button').allTextContents();
  const size = () =>
    p.evaluate(() =>
      ['#boardtop', '.views', '.views > section:has(#board)'].map(s =>
        Math.round(document.querySelector(s).getBoundingClientRect().height)
      )
    );
  assert.ok(await p.isDisabled('#useboard'), 'only for Lifeline');
  await p.click('input[value="Lifeline"]');
  assert.equal(await p.inputValue('#useboard'), 'off', 'off to start');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  assert.ok(await p.isHidden('#board'), 'nothing is shown while it is off');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#useboard', 'on');
  assert.ok(await p.isVisible('#board'));
  assert.equal(await p.textContent('#boardnew'), 'The board is empty so far');
  assert.ok(await p.isHidden('#boardfacts'), 'closed to start');
  const closed = await size();

  /* It fills as the map thinks, and keeps its size whatever it says. */
  await p.evaluate(() => {
    const said = (window.__said = { ways: new Set(), heights: new Set() });
    new MutationObserver(() => {
      said.ways.add(document.getElementById('boardsays').className);
      said.heights.add(Math.round(document.getElementById('boardtop').getBoundingClientRect().height));
    }).observe(document.getElementById('boardsays'), { childList: true });
  });
  const full = () => / and [2-9] more$/.test(document.getElementById('boardnew').textContent);
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 30);
  await p.click('#keep');
  await idle();
  /* Keep running is drawn only now and then, so which wordings of the board it shows is luck. A puzzle run by itself
     shows every step. */
  const ways = () => p.evaluate(() => window.__said.ways.size);
  for (let i = 0; i < 40 && (await ways()) < 3; i++) {
    await p.click('#one');
    await idle();
  }
  assert.equal(await ways(), 3, 'each kind of wording was shown');
  assert.deepEqual(await p.evaluate(() => [...window.__said.heights]), [closed[0]], 'it keeps its size');
  assert.ok(
    await p.evaluate(() => Object.keys(window.__state().map.signs).length > 10),
    'the map learns from the signs'
  );
  for (let i = 0; i < 40 && !(await p.evaluate(full)); i++) {
    await p.click('#one');
    await idle();
  }
  const top = await p.textContent('#boardnew');
  if (shots) await p.locator('.views > section:has(#board)').screenshot({ path: `${shots}/${name}-closed.png` });
  await p.click('#boardtop');
  const list = await facts();
  assert.equal(list.length, 1 + Number(/(\d) more$/.exec(top)[1]));
  assert.ok(list[0].startsWith(top.split(', and ')[0]), 'the newest is first');
  assert.deepEqual(await size(), closed, 'opening it moves nothing around it');
  /* A fact leads to its line, by mouse or by keyboard. */
  const row = p.locator('#boardfacts button').last();
  const n = /line (\d+)$/.exec(await row.textContent())[1];
  await row.focus();
  await p.keyboard.press('Enter');
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const at = await p.evaluate(n => {
    const li = document.getElementById('line' + n);
    const [a, r] = [li, li.closest('.reel')].map(e => e.getBoundingClientRect());
    return { lit: li.classList.contains('source'), seen: a.bottom > r.top && a.top < r.bottom };
  }, n);
  assert.deepEqual(at, { lit: true, seen: true }, 'its line is marked and in view');
  assert.equal(await row.getAttribute('aria-pressed'), 'true');
  assert.ok(await row.evaluate(e => e === document.activeElement), 'and the fact keeps the focus');
  if (shots) await p.locator('.views > section:has(#board)').screenshot({ path: `${shots}/${name}-open.png` });
  await row.click();
  assert.equal(await p.locator('#thread .source').count(), 0);
  await p.click('#boardtop');
  assert.ok(await p.isHidden('#boardfacts'));

  assert.ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'no sideways scroll');
  assert.equal(await p.evaluate(() => window.__state().settings.useboard), 'on', 'saved data says it was on');
  await p.selectOption('#useboard', 'off');
  await p.locator('#nodes [data-id="answer"]').click({ force: true });
  assert.ok(!(await p.textContent('#picked')).includes('board'), 'switched off, nothing speaks of it');
  await p.selectOption('#useboard', 'on');
  await p.click('input[value="Duo"]');
  assert.ok(await p.isHidden('#board'), 'Duo has none');
  assert.deepEqual(bad, []);
  await c.close();
}
(async () => {
  const b = await launch({ gpu: true });
  await Promise.all([
    look(b, 'wide', { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 }),
    look(b, 'phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' })
  ]);
  await b.close();
  console.log('PASS the board: one line that opens on a press, leads to its lines, and moves nothing');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
