/* The thread in plain words, in a real browser: plain first, and the logic of a line once it is selected.
   node views/check-plain.cjs dist/thought-map.html */
const { launch, url } = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const bad = [];
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state?.().ready);
  const seen = sel => p.locator(sel).evaluateAll(l => l.filter(e => e.offsetHeight).map(e => e.innerText.trim()));
  await p.selectOption('#puzzle', 'm-swap-2a');
  await p.click('#one');
  await p.waitForFunction(() =>
    [...document.querySelectorAll('#thread p.say.livetext')].some(e => e.offsetHeight && e.innerText)
  );
  assert.deepEqual(await seen('#thread .logic'), [], 'a line being written is plain too');
  await p.waitForFunction(
    () => window.__state().th.done && !window.__state().running && !document.querySelector('#thread .livetext')
  );
  const said = await seen('#thread .thought .say');
  const logic = await p.locator('#thread .thought .logic').evaluateAll(l => l.map(e => e.textContent));
  assert.equal(said.length, logic.length);
  assert.ok(
    said.some(s => /^It notices that the fox chased the rabbit\.$/.test(s)),
    said.join(' | ')
  );
  assert.deepEqual(await seen('#thread .logic, #thread .tag'), [], 'the logic is put away');

  await p.locator('#thread .thought .say').first().click();
  assert.deepEqual(await seen('#thread .logic'), [logic[0]], 'selecting a line shows its logic');
  await p.locator('#thread .open .tag').click();
  assert.deepEqual(await seen('#thread .logic'), [logic[0]], 'it stays open when the page redraws');
  await p.locator('#thread .open .tag').click();
  await p.locator('#thread .thought .say').first().click();
  assert.deepEqual(await seen('#thread .logic'), [], 'and closes again');

  assert.deepEqual(bad, []);
  console.log('PASS the thread in plain words');
  await b.close();
})().catch(e => {
  console.log('FAIL', e.message.slice(0, 600));
  process.exit(1);
});
