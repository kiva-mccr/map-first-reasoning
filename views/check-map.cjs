// Checks the key for the hormones, their rings in 2D, and the slider for the lines in 3D:
// node views/check-map.cjs dist/thought-map.html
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
  const ready = async () => {
    await p.selectOption('#model', 'none');
    await p.waitForFunction(() => !document.getElementById('step').disabled);
  };
  const hormones = v =>
    p.evaluate(v => {
      const e = document.getElementById('hormone');
      e.value = v;
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, v);
  const view = async name => {
    await p.getByRole('button', { name, exact: true }).click();
    await p.waitForTimeout(300);
  };
  const key = p.locator('.vhormones');
  const rings = () =>
    p.evaluate(() => {
      /* How many rings there are, and how many go around the middle of a step. */
      const paths = [...document.querySelectorAll('#web .viso path')];
      const steps = [...document.querySelectorAll('#web button')].map(e => [e.offsetLeft, e.offsetTop]);
      const svg = document.querySelector('#web .viso');
      return {
        all: paths.length,
        around: paths.filter(e =>
          steps.some(([x, y]) => {
            const q = svg.createSVGPoint();
            q.x = x;
            q.y = y;
            return e.isPointInFill(q);
          })
        ).length
      };
    });
  await p.goto(url);
  await ready();
  await hormones('off');
  await p.click('#all');
  await p.waitForFunction(() => !window.__state().running && window.__state().map.puzzlesSeen > 50);
  say(
    !(await key.isVisible()) && (await rings()).all === 0,
    'with hormones off, there is no key and there are no rings'
  );
  await hormones('all');
  await p.click('#all');
  await p.waitForFunction(() => !window.__state().running && window.__state().map.puzzlesSeen > 200);
  say(
    (await key.isVisible()) && /Blame/.test(await key.textContent()),
    'with hormones on, the key says what they mean'
  );
  {
    const r = await rings();
    say(r.all > 0 && r.around === r.all, `rings go around blamed steps in 2D (${r.all} rings)`);
  }
  await view('3D');
  await p.locator('#web3d canvas').first().waitFor();
  await p.evaluate(() => document.getElementById('web3d').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(3000);
  say(await key.isVisible(), 'the key shows in 3D too');
  const look = () =>
    p.evaluate(() => {
      const g = window.__graph;
      const d = g.graphData();
      const i = g.renderer().info.render;
      return {
        at: d.nodes.map(n => [n.x, n.y, n.z].map(Math.round).join()).join(' '),
        drawn: i.triangles,
        shown: g.scene().getObjectByName('pathways').userData.widths.size,
        wide: [...g.scene().getObjectByName('pathways').userData.widths.values()].reduce((a, w) => a + w, 0),
        used: d.links.filter(l => l.route).length
      };
    });
  const slide = async v => {
    await p.locator('#linkshare').fill(String(v));
    await p.waitForTimeout(1200);
    return look();
  };
  say((await p.inputValue('#linkshare')) === '50', 'the slider starts in the middle, at the usual thickness');
  const full = await slide(100);
  const half = await slide(50);
  const none = await slide(0);
  const back = await slide(100);
  say(
    full.shown > 20 && half.shown === full.shown && Math.abs(half.wide / full.wide - 0.2) < 0.01,
    `the usual thickness shows every strand, at a fifth of the thickest (${full.shown} strands)`
  );
  say(none.shown === 0 && none.used > 0 && none.drawn > 0, 'hidden leaves only the thought');
  say(none.drawn < full.drawn / 2, `hidden links cost no drawing (${full.drawn} triangles, then ${none.drawn})`);
  say(new Set([full.at, half.at, none.at, back.at]).size === 1, 'the slider never moves a step');
  say(back.drawn === full.drawn, 'full again looks as before');
  await slide(0);
  await p.locator('#linkshare').blur();
  await p.reload();
  await ready();
  await view('3D');
  await p.locator('#web3d canvas').first().waitFor();
  await p.waitForTimeout(1500);
  say(
    (await p.inputValue('#linkshare')) === '0' &&
      (await p.evaluate(() => window.__graph.scene().getObjectByName('pathways').userData.widths.size === 0)),
    'the slider is remembered'
  );
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 300));
  process.exit(1);
});
