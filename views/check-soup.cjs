// Checks the soup of hormones in the 3D map, the names on it, and that the map is drawn at most once for each picture
// on screen:
// node views/check-soup.cjs dist/thought-map.html
const { launch, watch3D, url } = require('./browser.cjs');
(async () => {
  const b = await launch({ threeD: true });
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  let ok = true;
  const say = (good, what) => {
    ok &&= good;
    console.log(good ? 'PASS' : 'FAIL', what);
  };
  p.on('pageerror', e => say(false, e.message));
  p.on('console', m => {
    if (/WebGL|shader/i.test(m.text()) && m.type() === 'error') say(false, m.text().slice(0, 300));
  });
  p.setDefaultTimeout(30000);
  await watch3D(p);
  await p.goto(url);
  await p.waitForFunction(() => window.__state);
  await p.selectOption('#model', 'none');
  const hormone = v =>
    p.evaluate(v => {
      const e = document.getElementById('hormone');
      e.value = v;
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, v);
  const all = async () => {
    await p.evaluate(() => document.querySelector('#all').click());
    await p.waitForFunction(() => !window.__state().running);
  };
  const flakes = () =>
    p.evaluate(() =>
      Object.fromEntries(
        window.__graph
          .scene()
          .children.filter(o => o.name.startsWith('soup '))
          .map(o => {
            const c = o.geometry.attributes.cell;
            let n = 0;
            for (let i = 0; i < c.count; i++) if (c.getZ(i) > 0) n++;
            return [o.name.slice(5), n];
          })
      )
    );
  /* Pictures on screen and drawings of the map over some time. */
  const drawn = ms =>
    p.evaluate(
      ms =>
        new Promise(done => {
          const r = window.__graph.renderer();
          const real = r.render;
          let n = 0;
          let m = 0;
          r.render = function (scene, ...a) {
            if (scene === window.__graph.scene()) m++;
            return real.call(this, scene, ...a);
          };
          const t = performance.now();
          const f = () => {
            n++;
            if (performance.now() - t < ms) requestAnimationFrame(f);
            else {
              r.render = real;
              done([n, m]);
            }
          };
          requestAnimationFrame(f);
        }),
      ms
    );

  await hormone('off');
  await all();
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.locator('#web3d canvas').first().waitFor();
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1500);
  say(
    Object.values(await flakes()).every(n => n === 0) &&
      !(await p.evaluate(() => window.__graph.scene().getObjectByName('rings').visible)),
    'without hormones there are no flakes and no rings'
  );
  await hormone('all');
  await all();
  await p.waitForTimeout(2500);
  const some = await flakes();
  say(some.blame > 20 && !some.comfort, `blame brings flakes of its own colour (${some.blame})`);
  say(
    await p.evaluate(() => window.__graph.scene().getObjectByName('rings').visible),
    'and rings around the densest spots'
  );
  await p.waitForTimeout(8500);
  const [, still] = await drawn(1500);
  say(still === 0, `once they have spread, nothing is drawn (${still} drawings in 1.5 seconds)`);

  const box = await p.locator('#web3d').boundingBox();
  await p.mouse.move(box.x + 200, box.y + 150);
  await p.mouse.down();
  const turning = drawn(2000);
  for (let i = 0; i < 20; i++) {
    await p.mouse.move(box.x + 200 + i * 6, box.y + 150 + i);
    await p.waitForTimeout(70);
  }
  const [screen, map] = await turning;
  await p.mouse.up();
  say(
    map > 5 && map <= screen + 1,
    `turning the map draws it at most once for each picture on screen (${map} drawings, ${screen} pictures)`
  );

  /* Names keep their size on the screen, however far away the reader zooms. */
  const tall = () =>
    p.evaluate(() => {
      const g = window.__graph;
      const cam = g.camera();
      const out = [];
      g.scene().updateMatrixWorld();
      g.scene().traverse(o => {
        if (o.name !== 'name') return;
        const e = o.matrixWorld.elements;
        const c = cam.matrixWorldInverse.elements;
        const deep = -(c[2] * e[12] + c[6] * e[13] + c[10] * e[14] + c[14]);
        out.push(
          (Math.hypot(e[4], e[5], e[6]) / deep / 2 / Math.tan((cam.fov * Math.PI) / 360)) *
            document.getElementById('web3d').clientHeight
        );
      });
      return out;
    });
  const near = await tall();
  await p.mouse.click(box.x + 20, box.y + 20);
  await p.mouse.wheel(0, 900);
  await p.waitForTimeout(1800);
  const far = await tall();
  say(
    near.length > 1 && [...near, ...far].every(h => h > 13.5 && h < 18.5),
    `names are 15 to 17 pixels tall near and far (${[...near, ...far].map(h => h.toFixed(0)).join(' ')})`
  );

  await hormone('apart');
  await all();
  await p.waitForTimeout(5000);
  const two = await flakes();
  say(two.comfort > 0, `comfort has flakes too when the map has it (${JSON.stringify(two)})`);

  await p.evaluate(() => document.querySelector('#keep').click());
  const [pictures, drawings] = await drawn(4000);
  await p.evaluate(() => document.querySelector('#keep').click());
  say(
    drawings <= pictures + 1,
    `a run draws the map at most once for each picture on screen (${drawings} drawings, ${pictures} pictures)`
  );
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
