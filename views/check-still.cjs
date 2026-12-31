// Checks that the 3D map is drawn only while something on it moves, and still answers to the hand:
// node views/check-still.cjs dist/thought-map.html
const { launch, watch3D, url } = require('./browser.cjs');
(async () => {
  const b = await launch({ threeD: true, gpu: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  let ok = true;
  const say = (good, what) => {
    ok &&= good;
    console.log(good ? 'PASS' : 'FAIL', what);
  };
  p.on('pageerror', e => say(false, e.message));
  p.setDefaultTimeout(30000);
  /* Counts the frames the map really draws. */
  await watch3D(p);
  await p.goto(url);
  await p.selectOption('#model', 'none');
  await p.waitForFunction(() => !document.getElementById('step').disabled);
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.locator('#web3d canvas').first().waitFor();
  const frames = () => p.evaluate(() => window.__frames);
  const during = async (ms, act) => {
    const was = await frames();
    await act?.();
    await p.waitForTimeout(ms);
    return (await frames()) - was;
  };
  const still = async () => {
    for (let i = 0; i < 30; i++) if ((await during(600)) === 0) return true;
    return false;
  }; // the glide is timed, so this only waits for it to end
  const view = () =>
    p.evaluate(() => {
      const { x, y, z } = window.__graph.cameraPosition();
      return [x, y, z].map(Math.round).join();
    });
  say(await still(), 'a new map comes to rest');
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 200);
  const busy = await frames();
  await p.click('#keep');
  say(busy > 10, `it moves while it learns (${busy} frames)`);
  say(await still(), 'it comes to rest after a long run');
  say((await during(6500)) === 0, 'and it stays at rest, with no late glide');
  say(
    await p.evaluate(() => {
      const { nodes, links } = window.__graph.graphData();
      return nodes.length > 5 && links.length > 50 && nodes.every(n => Number.isFinite(n.x));
    }),
    'every step has a place'
  );
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  const box = await p.locator('#web3d').boundingBox();
  const mid = [box.x + box.width / 2, box.y + box.height / 2];
  const was = await view();
  const turned = await during(300, async () => {
    await p.mouse.move(...mid);
    await p.mouse.down();
    await p.mouse.move(mid[0] + 120, mid[1] + 20, { steps: 6 });
    await p.mouse.up();
  });
  say(turned > 3 && (await view()) !== was, 'dragging turns it');
  say(await still(), 'it comes to rest after dragging');
  const spot = await p.evaluate(() => {
    const g = window.__graph;
    const r = document.getElementById('web3d').getBoundingClientRect();
    const n = g
      .graphData()
      .nodes.reduce((a, n) => (g.graph2ScreenCoords(n.x, n.y, n.z).y < g.graph2ScreenCoords(a.x, a.y, a.z).y ? n : a));
    const s = g.graph2ScreenCoords(n.x, n.y, n.z);
    return [r.x + s.x, r.y + s.y];
  });
  await p.mouse.move(spot[0] - 3, spot[1]);
  await p.mouse.move(spot[0], spot[1], { steps: 3 });
  await p.waitForTimeout(500);
  say(
    await p.evaluate(() =>
      window.__graph.graphData().nodes.some(n => document.querySelector('.vhint').textContent.startsWith(n.name + ': '))
    ),
    'pointing at a step describes it'
  );
  /* Every step in turn, because pathways and names in front of a dot must not take its click. */
  const missed = [];
  for (const id of await p.evaluate(() => window.__graph.graphData().nodes.map(n => n.id))) {
    const at = await p.evaluate(id => {
      const g = window.__graph;
      const r = document.getElementById('web3d').getBoundingClientRect();
      const n = g.graphData().nodes.find(n => n.id === id);
      const s = g.graph2ScreenCoords(n.x, n.y, n.z);
      return [r.x + s.x, r.y + s.y];
    }, id);
    await p.mouse.move(...at);
    await p.waitForTimeout(250);
    await p.mouse.click(...at);
    const got = await p
      .waitForFunction(id => window.__graph.graphData().nodes.find(n => n.id === id).picked, id, { timeout: 3000 })
      .then(
        () => true,
        () => false
      );
    if (!got) missed.push(id);
  }
  say(!missed.length, `clicking a step picks it ${missed.join(', ')}`);
  await still();
  say((await during(1500, () => p.click('#step'))) > 0, 'a new step is drawn');
  await still();
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(300);
  const seen = await p.evaluate(() => {
    const r = document.getElementById('web3d').getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  if (!seen)
    say(
      (await during(1500, () => p.evaluate(() => document.getElementById('step').click()))) === 0,
      'it is not drawn while out of view'
    );
  else say(false, 'the page is too short to scroll the map out of view');
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(800);
  say(await still(), 'back in view, it is drawn and rests');
  /* A stand-in for the model that never finishes its sentence: the ring breathes, and the graphics chip is left to the
     model. */
  await p.evaluate(() => {
    if (window.llmFolder) window.llmFolder.ready = async () => {};
    window.makeEngine = async () => ({
      unload: async () => {},
      chat: {
        completions: {
          create: async () => {
            if (!window.__hang) return { choices: [{ message: { content: 'ok' } }] };
            window.__asked = true;
            return new Promise(() => {});
          }
        }
      }
    });
  });
  await p.evaluate(() => {
    const m = document.getElementById('model');
    m.value = [...m.options].find(o => o.value !== 'none').value;
    m.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForFunction(() => !document.getElementById('loadmodel').disabled);
  await p.click('#loadmodel');
  await p.waitForFunction(() => !document.getElementById('one').disabled);
  await p.evaluate(() => {
    window.__hang = true;
  });
  await p.click('#one');
  await p.locator('#web3d').scrollIntoViewIfNeeded();
  await p.waitForFunction(() => window.__asked && document.querySelector('#web3d .vring'));
  say(await still(), 'it rests while the model works');
  say(
    await p.evaluate(() => document.querySelector('#web3d .vring')?.getAnimations()[0]?.playState === 'running'),
    'the ring keeps breathing meanwhile'
  );
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
