/* The table of setups, in a real browser: picking a row sets the model and the switches, the page says when they no
   longer match, the map is kept, and the saved data names the setup. node views/check-setups.cjs dist/thought-map.html
   [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const browser = await launch();
  const p = await (await browser.newContext({ viewport: { width: 1240, height: 900 } })).newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  // until the queue is read, the page is taller
  await p.waitForFunction(
    () => window.__state && document.querySelector('#setups input:checked') && document.querySelector('#qlist li')
  );
  const now = () =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        setup: s.settings.setup,
        hormone: s.settings.hormone,
        model: s.settings.model,
        steps: s.settings.steps,
        seen: s.map.puzzlesSeen,
        last: s.map.settings.at(-1)?.setup,
        on: document.querySelector('#setups input:checked')?.value ?? null,
        note: document.getElementById('setupnote').textContent
      };
    });
  const row = name =>
    p
      .locator('#setups tbody tr')
      .filter({ has: p.locator(`input[value="${name}"]`) })
      .locator('td')
      .first();
  const idle = () => p.waitForFunction(() => !window.__state().running);
  const height = () => p.evaluate(() => document.getElementById('hmodel').getBoundingClientRect().top + scrollY);
  let s = await now();
  assert.deepEqual([s.on, s.setup, s.model, s.hormone], ['Solo', 'Solo', 'none', 'off'], 'the page starts as Solo');
  const top = await height();
  await p.click('#one');
  await idle();
  s = await now();
  assert.equal(s.last, 'Solo', 'the map notes the setup');
  const seen = s.seen;
  assert.ok(seen > 0);
  await row('Solo +Hormones').click();
  s = await now();
  assert.deepEqual(
    [s.on, s.setup, s.hormone, s.seen],
    ['Solo +Hormones', 'Solo +Hormones', 'all', seen],
    'a row sets the switch and keeps the map'
  );
  assert.match(s.note, /last practised as Solo,/);
  if (shots) await p.locator('section', { has: p.locator('#setups') }).screenshot({ path: `${shots}/setups.png` });
  await p.click('#one');
  await idle();
  s = await now();
  assert.equal(s.last, 'Solo +Hormones');
  assert.doesNotMatch(s.note, /last practised/);
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#luck', '1');
  s = await now();
  assert.deepEqual([s.on, s.setup], [null, 'own mix']);
  assert.match(s.note, /Solo \+Hormones, but with “Luck counts for” changed/);
  await p.selectOption('#slips', 'none');
  await p.selectOption('#set', 'easy');
  await row('Duo').click();
  s = await now();
  assert.deepEqual([s.on, s.setup, s.steps, s.hormone, s.seen], ['Duo', 'Duo', 'first', 'off', seen * 2]);
  assert.notEqual(s.model, 'none');
  await row('Duo +Hormones').click();
  assert.equal((await now()).setup, 'Duo +Hormones');
  assert.ok(await p.isDisabled('#setup-Coach'), 'the coach does not go with Duo');
  await row('Lifeline').click();
  s = await now();
  assert.deepEqual([s.on, s.setup, s.steps, s.hormone], ['Lifeline', 'Lifeline', 'all', 'off']);
  await row('Duo').click();
  assert.equal((await now()).steps, 'first', 'Duo keeps its own steps');
  await p.selectOption('#set', 'easy');
  await row('Solo').click();
  s = await now();
  assert.deepEqual([s.on, s.model, s.steps], ['Solo', 'none', 'all']);
  assert.deepEqual(
    await p.evaluate(() => [document.getElementById('slips').value, document.getElementById('set').value]),
    ['none', 'easy'],
    'what is practised and the added mistakes are left alone'
  );
  assert.equal(await height(), top, 'the page does not jump');
  /* The coach goes on top of a setup. It weighs a fix every 50 puzzles, and the page stays usable meanwhile. */
  await p.check('#setup-Coach');
  s = await now();
  assert.deepEqual([s.on, s.setup], ['Solo', 'Solo +Coach']);
  assert.ok(await p.isVisible('#coachbox'));
  const tall = await p.evaluate(() => document.getElementById('coachbox').offsetHeight);
  await p.evaluate(() => {
    window.__gap = 0;
    let was = performance.now();
    const look = () => {
      const t = performance.now();
      window.__gap = Math.max(window.__gap, t - was);
      was = t;
      if (window.__state().running) requestAnimationFrame(look);
    };
    setTimeout(look, 50);
  });
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.coach?.log.length >= 3, null, { timeout: 60000 });
  await p.click('#keep');
  await idle();
  assert.match(await p.textContent('#coachsum'), /Lately it kept \d+ and refused \d+/);
  assert.ok((await p.locator('#coachlist li').count()) >= 3);
  assert.equal(
    await p.evaluate(() => document.getElementById('coachbox').offsetHeight),
    tall,
    'the coach keeps its place'
  );
  console.log('longest pause', Math.round(await p.evaluate(() => window.__gap)), 'ms');
  if (shots) await p.locator('#coachbox').screenshot({ path: `${shots}/coach.png` });
  await p.uncheck('#setup-Coach');
  assert.equal((await now()).setup, 'Solo');
  await p.click('#keep');
  assert.ok(await p.isDisabled('input[value="Duo"]'), 'no switching in the middle of a run');
  await p.click('#keep');
  await idle();
  await row('Solo +Hormones').click();
  await p.waitForTimeout(300);
  await p.reload();
  await p.waitForFunction(() => window.__state?.().map?.puzzlesSeen > 0);
  assert.equal((await now()).on, 'Solo +Hormones', 'the setup is back after a reload');
  assert.deepEqual(bad, []);
  await browser.close();
  console.log('PASS setups');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
