// Checks that the 3D map changes smoothly while the queue compares two sides, and rests afterwards:
// node views/check-smooth.cjs dist/thought-map.html
const { launch, watch3D, url } = require('./browser.cjs');
const PLAN = {
  plan: 'thought-map',
  replace: true,
  jobs: [
    {
      ask: 'Do fewer steps help?',
      maps: 12,
      passes: 9,
      puzzles: 'all',
      sides: [
        { name: '5 steps', set: { steps: 'few' } },
        { name: '9 steps', set: { steps: 'first' } }
      ]
    }
  ]
};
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
  await watch3D(p);
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.locator('#web3d canvas').first().waitFor();
  await p.locator('#linkshare').fill('100'); // the thickest lines show a jump best
  await p.fill('#qplan', JSON.stringify(PLAN));
  await p.click('#qadd');
  await p.click('#qgo');
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1500);
  /* How far steps, the view and the widths of pathways go between two looks, all per tenth of a second, so a slow
     computer is not mistaken for a jump. A pathway is 60 long, and a strand of the drawing at most 6 wide. */
  const most = await p.evaluate(
    () =>
      new Promise(done => {
        const g = window.__graph;
        const top = { step: 0, view: 0, width: 0, went: 0 };
        const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const end = performance.now() + 20000;
        let was = null;
        const look = () => {
          const { nodes } = g.graphData();
          const c = g.cameraPosition();
          const now = {
            t: performance.now(),
            view: [c.x, c.y, c.z],
            at: new Map(nodes.map(n => [n.id, [n.x, n.y, n.z]])),
            width: new Map(g.scene().getObjectByName('pathways').userData.widths)
          };
          if (was) {
            const per = Math.max(100, now.t - was.t) / 100;
            let step = 0;
            for (const [id, a] of now.at) if (was.at.has(id)) step = Math.max(step, far(a, was.at.get(id)));
            top.step = Math.max(top.step, step / per);
            top.went += step;
            top.view = Math.max(top.view, far(now.view, was.view) / per);
            for (const id of new Set([...now.width.keys(), ...was.width.keys()]))
              top.width = Math.max(top.width, Math.abs((now.width.get(id) ?? 0) - (was.width.get(id) ?? 0)) / per);
          }
          was = now;
          if (now.t < end) setTimeout(look, 50);
          else done(top);
        };
        look();
      })
  );
  say(most.went > 20, `the layout follows what the maps learn (moved ${most.went.toFixed(0)})`);
  say(most.step < 24, `steps glide (at most ${most.step.toFixed(1)} in a tenth of a second)`);
  say(most.view < 32, `the view glides along (at most ${most.view.toFixed(1)} in a tenth of a second)`);
  say(
    most.width < 1.9,
    `pathways grow and shrink bit by bit (at most ${most.width.toFixed(2)} in a tenth of a second)`
  );
  // the queue may end by itself at any moment, so looking and pressing are one step
  await p.evaluate(() => {
    if (window.__state().running) document.getElementById('qgo').click();
  });
  await p.waitForFunction(() => !window.__state().running);
  await p.mouse.move(5, 5);
  await p.waitForTimeout(5000);
  const from = await p.evaluate(() => window.__frames);
  await p.waitForTimeout(3000);
  const more = (await p.evaluate(() => window.__frames)) - from;
  say(more <= 2, `it stands still once the queue stops (${more} frames in 3 seconds)`);
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
