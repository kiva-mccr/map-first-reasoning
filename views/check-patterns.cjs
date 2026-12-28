// Checks the patterns on the 3D map: their buttons, which steps show, pointing, the arrow keys, and steps that leave
// and come back:
// node views/check-patterns.cjs dist/thought-map.html
const { launch, watch3D, url } = require('./browser.cjs');
(async () => {
  const b = await launch({ threeD: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  let ok = true;
  const say = (good, what) => {
    ok &&= good;
    console.log(good ? 'PASS' : 'FAIL', what);
  };
  p.on('pageerror', e => say(false, e.message));
  p.setDefaultTimeout(30000);
  await watch3D(p);
  await p.goto(url);
  await p.selectOption('#model', 'none');
  await p.waitForFunction(() => !document.getElementById('step').disabled);
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.locator('#web3d canvas').first().waitFor();
  const buttons = () => p.$$eval('.vpatterns button', l => l.map(b => ({ name: b.textContent, off: b.disabled })));
  const high = () => p.locator('.vpatterns').evaluate(e => e.offsetHeight);
  const before = await high();
  say(
    (await buttons()).every(x => x.off),
    'a new map has no patterns yet'
  );
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 600);
  await p.click('#keep');
  await p.waitForFunction(() => !window.__state().running);
  await p.waitForTimeout(3500);
  const found = await buttons();
  say(
    found.length === 6 && found.every(x => !x.off) && new Set(found.map(x => x.name)).size === 6,
    `six patterns, each with its own name (${found.map(x => x.name).join(', ')})`
  );
  say((await high()) === before, 'finding them moves nothing on the page');
  /* What hangs on the map: which steps have a dot, and whether each step still holds its picture. */
  const dots = () =>
    p.evaluate(() =>
      window.__graph
        .graphData()
        .nodes.map(n => ({
          id: n.id,
          name: n.name,
          shows: n.state === 'used' || n.state === 'chosen' || n.near || n.picked,
          named: !!n.__threeObj?.children.some(c => c.children.length),
          held: !!n.__threeObj?.parent
        }))
    );
  const rest = await dots();
  say(
    rest.every(n => n.held && n.named === !!n.shows) && rest.some(n => n.shows) && rest.some(n => !n.shows),
    `only the steps of the thought show (${rest.filter(n => n.shows).length} of ${rest.length})`
  );
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  const quiet = rest.find(n => !n.shows).id;
  const at = await p.evaluate(id => {
    const g = window.__graph;
    const r = document.getElementById('web3d').getBoundingClientRect();
    const n = g.graphData().nodes.find(n => n.id === id);
    const s = g.graph2ScreenCoords(n.x, n.y, n.z);
    return [r.x + s.x, r.y + s.y];
  }, quiet);
  await p.mouse.move(at[0] - 2, at[1]);
  await p.mouse.move(...at);
  await p.waitForTimeout(500);
  const over = await dots();
  say(
    over.filter(n => n.named).length > 1 && over.filter(n => n.named).length < over.length,
    'pointing at a line end brings out that step and its neighbours'
  );
  await p.mouse.move(3, 3);
  await p.waitForTimeout(500);
  say(JSON.stringify(await dots()) === JSON.stringify(rest), 'moving away puts them back');
  const hint = () => p.textContent('.vhint');
  const idle = await hint();
  await p.focus('#web3d');
  await p.keyboard.press('ArrowRight');
  const one = await hint();
  await p.keyboard.press('ArrowRight');
  const two = await hint();
  await p.keyboard.press('Escape');
  say(
    new Set([idle, one, two]).size === 3 && (await hint()) === idle,
    'the arrow keys go from step to step, and Escape goes back'
  );
  await p.locator('.vpatterns button').first().click();
  say((await hint()).startsWith(found[0].name + ': about'), 'a pattern says what it is for');
  await p.locator('.vpatterns button').first().click();
  say((await hint()) === idle, 'and a second press shows them all again');
  /* Two changes before the next frame: the steps that left are back before the library has noticed. */
  const swap = v => {
    const e = document.getElementById('steps');
    e.value = v;
    e.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const sets = await p.$$eval('#steps option', l => l.map(o => o.value));
  const now = await p.inputValue('#steps');
  const few = sets.find(v => v === 'few') ?? sets[0];
  await p.evaluate(
    ([f, few, now]) => {
      const swap = new Function('return ' + f)();
      swap(few);
      swap(now);
    },
    [swap.toString(), few, now]
  );
  await p.waitForTimeout(1500);
  const back = await dots();
  say(
    back.length === rest.length && back.every(n => n.held && n.named === !!n.shows),
    'steps that leave and come back at once keep their dots'
  );
  const kept = await buttons();
  await p.click('#all');
  await p.waitForFunction(() => !window.__state().running);
  await p.waitForTimeout(1500);
  const later = await buttons();
  say(
    later.filter((x, i) => x.name === kept[i].name).length >= 4,
    'patterns keep their colour and name as the map learns on'
  );
  /* A map from before the count was kept starts from its count for curiosity. With the switch off there are no
     patterns, and nothing is counted. */
  await p.evaluate(() => {
    const m = window.__state().map;
    m.tried = m.taken;
    delete m.taken;
    document.getElementById('patterns').onchange({ target: { value: 'on' } });
  });
  await p.waitForTimeout(600);
  say(
    (await buttons()).every(x => !x.off),
    'an older map shows patterns from its count for curiosity'
  );
  const all = await p.evaluate(() => {
    const s = document.getElementById('patterns');
    s.value = 'off';
    s.onchange({ target: s });
    return window.__state().map.puzzlesSeen;
  });
  await p.click('#keep');
  await p.waitForFunction(n => window.__state().map.puzzlesSeen > n + 50, all);
  await p.click('#keep');
  await p.waitForFunction(() => !window.__state().running);
  await p.waitForTimeout(600);
  say(
    (await buttons()).every(x => x.off) && (await p.evaluate(() => !window.__state().map.taken)),
    'switched off, there are no patterns and nothing is counted'
  );
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
