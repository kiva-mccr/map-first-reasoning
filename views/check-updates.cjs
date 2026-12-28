// Checks that the page stays light and usable while the map alone solves puzzles as fast as it can:
// node views/check-updates.cjs dist/thought-map.html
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
  p.setDefaultTimeout(60000);
  /* Counts the frames the 3D map draws, and how often it is handed the map again. */
  await watch3D(p);
  await p.goto(url);
  await p.selectOption('#model', 'none');
  await p.waitForFunction(() => !document.getElementById('step').disabled);
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().map.puzzlesSeen > 1500); // a map with a few hundred pathways
  const during = async seconds => {
    await p.evaluate(() => {
      const w = (window.__w = {
        gaps: [],
        thread: 0,
        paths: 0,
        frames: window.__frames,
        seen: window.__state().map.puzzlesSeen,
        from: performance.now(),
        on: true
      });
      let last = w.from;
      const step = now => {
        w.gaps.push(now - last);
        last = now;
        if (w.on) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      w.a = new MutationObserver(() => {
        w.thread++;
      });
      w.a.observe(document.getElementById('thread'), { childList: true });
      w.b = new MutationObserver(l => {
        for (const m of l) w.paths += m.addedNodes.length;
      });
      w.b.observe(document.getElementById('links'), { childList: true });
    });
    await p.waitForTimeout(seconds * 1000);
    return p.evaluate(() => {
      const w = window.__w;
      const s = (performance.now() - w.from) / 1000;
      w.on = false;
      w.a.disconnect();
      w.b.disconnect();
      w.gaps.sort((a, b) => a - b);
      return {
        gap: w.gaps[w.gaps.length >> 1],
        updates: w.thread / s,
        paths: w.paths / Math.max(1, w.thread),
        frames: (window.__frames - w.frames) / s,
        puzzles: (window.__state().map.puzzlesSeen - w.seen) / s,
        links: document.querySelectorAll('#links path.link').length
      };
    });
  };
  const flat = await during(5);
  say(
    flat.links > 100 && flat.puzzles > 20,
    `it is a real run (${flat.links} pathways, ${flat.puzzles.toFixed(0)} puzzles a second)`
  );
  say(flat.gap < 50, `the page can move between thoughts (${flat.gap.toFixed(0)} ms between frames, the middle value)`);
  say(
    flat.updates > 0.5 && flat.updates < 3,
    `it is redrawn at a pace that can be followed (${flat.updates.toFixed(1)} times a second)`
  );
  say(flat.paths < 40, `pathways that stay are not made again (${flat.paths.toFixed(0)} put in place per update)`);
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.locator('#web3d canvas').first().waitFor();
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(4000);
  /* How much of the time steps are gliding: new strengths move them, a mere change of colour does not. */
  await p.evaluate(() => {
    let was = '';
    let looks = 0;
    let moved = 0;
    window.__moving = () => moved / looks;
    window.__look = setInterval(() => {
      const now = window.__graph
        .graphData()
        .nodes.map(n => Math.round(n.x))
        .join();
      looks++;
      if (was && now !== was) moved++;
      was = now;
    }, 100);
  });
  const deep = await during(8);
  const moving = await p.evaluate(() => {
    clearInterval(window.__look);
    return window.__moving();
  });
  say(deep.frames > 0.5 && deep.puzzles > 5, `the 3D map follows along (${deep.frames.toFixed(1)} frames a second)`);
  say(moving < 0.6, `steps rest between glides (moving ${Math.round(moving * 100)}% of the time)`);
  await p.click('#keep');
  await p.waitForFunction(() => !window.__state().running);
  await p.getByRole('button', { name: '2D', exact: true }).click();
  await p.waitForTimeout(500);
  say(
    await p.evaluate(
      () =>
        document.querySelectorAll('#links path.on').length > 0 &&
        document.getElementById('puzzle').value === window.__state().th.puzzle.id
    ),
    'back in 2D, the map and the puzzle list show the last thought'
  );
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
