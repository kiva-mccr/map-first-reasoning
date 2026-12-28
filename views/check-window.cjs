// Checks the 3D map and the thread in one window: where they are, the twigs, the wire, zoom, Follow and the speed:
// node views/check-window.cjs dist/thought-map.html
const { launch, watch3D, standIn, url } = require('./browser.cjs');
(async () => {
  const b = await launch({ threeD: true, gpu: true });
  let ok = true;
  const say = (good, what) => {
    ok &&= !!good;
    console.log(good ? 'PASS' : 'FAIL', what);
  };
  const open = async (width, height) => {
    const p = await b.newPage({ viewport: { width, height } });
    p.on('pageerror', e => say(false, e.message));
    p.on('console', m => {
      if (/WebGL|shader/i.test(m.text()) && m.type() === 'error') say(false, m.text().slice(0, 300));
    });
    p.setDefaultTimeout(30000);
    await watch3D(p);
    await p.goto(url);
    await p.selectOption('#model', 'none');
    await p.waitForFunction(() => window.__state?.().ready);
    await p.click('#all');
    await p.waitForFunction(() => !window.__state().running && window.__state().map.puzzlesSeen > 100);
    return p;
  };
  const press = (p, name) => p.getByRole('button', { name, exact: true }).click();
  const deep = async p => {
    await press(p, '3D');
    await p.locator('#web3d canvas').first().waitFor();
    await p.evaluate(() => document.querySelector('.vwin').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(1500);
  };
  const place = p =>
    p.evaluate(() =>
      Object.fromEntries(
        ['#web3d', '#web3d canvas', '#thread', '.vwin'].map(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [s, { left: r.left, right: r.right, top: r.top, bottom: r.bottom }];
        })
      )
    );
  const rest = async p => {
    for (let i = 0; i < 25; i++) {
      const was = await p.evaluate(() => window.__frames);
      await p.waitForTimeout(400);
      if ((await p.evaluate(() => window.__frames)) === was) return true;
    }
    return false;
  };
  const view = p =>
    p.evaluate(() => {
      const { x, y, z } = window.__graph.cameraPosition();
      const t = window.__graph.controls().target;
      return { side: Math.atan2(x - t.x, z - t.z), away: Math.hypot(x - t.x, y - t.y, z - t.z) };
    });

  const desk = async () => {
    const p = await open(1366, 768);
    say(
      await p.evaluate(() => !document.querySelector('.vwin').contains(document.getElementById('thread'))),
      'in 2D, the thread has its own place'
    );
    await deep(p);
    let at = await place(p);
    say(
      at['#thread'].left > at['#web3d'].right - 2 && at['#thread'].top >= at['.vwin'].top,
      'in 3D, the thread is beside the map in one window'
    );
    say(Math.abs(at['#web3d canvas'].right - at['.vwin'].right) < 3, 'the picture runs on behind the thread');
    /* Zoom. */
    await rest(p);
    const far = (await view(p)).away;
    await press(p, 'Zoom in');
    await press(p, 'Zoom in');
    await rest(p);
    const near = (await view(p)).away;
    say(Math.abs(far / near - 1.96) < 0.05, `the buttons zoom (${(far / near).toFixed(2)} times)`);
    say((await p.getByRole('button', { name: 'Show the whole map' }).textContent()) === '196%', 'and say how far');
    await press(p, 'Show the whole map');
    await rest(p);
    say(Math.abs((await view(p)).away / far - 1) < 0.02, 'and go back to the whole map');
    /* A thought: the wire lights up, pulses run, and all comes to rest. */
    const wire = () =>
      p.evaluate(() => {
        const g = window.__graph.scene();
        const l = g.getObjectByName('pulses');
        return { on: g.getObjectByName('wire').visible, pulses: l.visible ? l.geometry.drawRange.count : 0 };
      });
    if ((await p.textContent('#step')) === 'Next puzzle') await p.click('#step');
    await p.waitForFunction(() => !window.__state().running && !window.__state().th.done);
    let most = 0;
    for (let n = 0; n < 3 && (await p.textContent('#step')) === 'Step'; n++) {
      await p.click('#step');
      for (let i = 0; i < 14; i++) {
        most = Math.max(most, (await wire()).pulses);
        await p.waitForTimeout(100);
      }
      await p.waitForFunction(() => !window.__state().running);
    }
    say(most >= 1 && most <= 12, `pulses run along the new pathway (${most} at once)`);
    say(await rest(p), 'then the map rests');
    const after = await wire();
    say(after.on && !after.pulses, 'and the wire keeps its glow');
    /* Follow stops when the hand turns the map. */
    const follow = p.getByRole('button', { name: 'Follow the last four steps' });
    const on = async () => (await follow.getAttribute('aria-pressed')) === 'true';
    say(await on(), 'Follow is on to start');
    at = await place(p);
    const x = at['#web3d'].left + 90;
    const y = at['#web3d'].top + 60;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 90, y + 10, { steps: 5 });
    await p.mouse.up();
    await p.mouse.move(5, 5);
    say(!(await on()), 'turning the map by hand ends it');
    await rest(p);
    const mine = (await view(p)).side;
    await p.click('#step');
    await p.waitForFunction(() => !window.__state().running);
    await rest(p);
    say(Math.abs((await view(p)).side - mine) < 0.02, 'and the map stays as it was turned');
    await follow.click();
    say(await on(), 'the button brings it back');
    await rest(p);
    /* Twigs, on and off, and what one leads to. */
    const twigs = p.locator('#thread .vtwig');
    const count = await twigs.count();
    say(count > 2, `lines have twigs (${count})`);
    say(
      await p.evaluate(() =>
        [...document.querySelectorAll('#thread li')].every(li => li.querySelectorAll('.vtwig').length <= 3)
      ),
      'at most three for each'
    );
    const named = () =>
      p.evaluate(() => {
        let n = 0;
        window.__graph.scene().traverse(o => {
          if (o.name === 'name') n++;
        });
        return n;
      });
    const was = await named();
    const steps = await p.evaluate(() =>
      window
        .__state()
        .th.hops.map(h => h.link.split('>'))
        .flat()
    );
    const i = await p.evaluate(
      steps =>
        [...document.querySelectorAll('#thread .vtwig')].findIndex(
          e =>
            !steps.some(id =>
              e.title.startsWith((window.__graph.graphData().nodes.find(n => n.id === id)?.name ?? '???') + ':')
            )
        ),
      steps
    );
    if (i >= 0) {
      await twigs.nth(i).hover();
      await p.waitForTimeout(400);
      say((await named()) === was + 1, 'pointing at a twig shows the step it leads to');
      await p.mouse.move(5, 5);
      await p.waitForTimeout(400);
      say((await named()) === was, 'and only then');
    }
    await p.locator('#thread .thought .say').first().click();
    say(await p.locator('#thread .open .logic').isVisible(), 'a line shows its logic when it is pressed');
    await p.locator('#thread .thought .say').first().click();
    await p.locator('#twigs').uncheck();
    say((await twigs.count()) === 0, 'the twigs can be turned off');
    /* The speed. */
    const time = async v => {
      await p.locator('#pace').fill(String(v));
      if ((await p.textContent('#step')) === 'Next puzzle') {
        await p.click('#step');
        await p.waitForFunction(() => !window.__state().running && !window.__state().th.done);
      }
      const t = Date.now();
      await p.click('#step');
      await p.waitForFunction(() => !window.__state().running);
      return Date.now() - t;
    };
    const slow = await time(1);
    const fast = await time(5);
    say(slow > 2800 && fast < 1500, `the slider sets the pace (${slow} and ${fast} ms a step)`);
    await press(p, '2D');
    at = await p.evaluate(() => ({
      home: !document.querySelector('.vwin').contains(document.getElementById('thread')),
      two: getComputedStyle(document.querySelector('.views')).gridTemplateColumns.split(' ').length
    }));
    say(at.home && at.two === 2, 'back in 2D, the thread is back beside the map');
    await p.reload();
    await p.waitForFunction(() => window.__state?.().ready);
    say(
      !(await p.locator('#twigs').isChecked()) && (await p.inputValue('#pace')) === '5',
      'both choices are remembered'
    );
  };
  const phone = async () => {
    const p = await open(390, 844);
    await deep(p);
    const at = await place(p);
    say(
      at['#thread'].top > at['#web3d'].bottom - 2 && Math.abs(at['#web3d canvas'].right - at['#web3d'].right) < 3,
      'on a phone, the thread is below the map'
    );
    say(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'and nothing is too wide');
  };
  /* A queue with a stand-in for the model, which needs the graphics chip more than the map does. */
  const queue = async () => {
    const p = await open(1366, 768);
    await p.evaluate(standIn);
    await p.evaluate(() => {
      window.__pace = 700;
    });
    await p.fill(
      '#qplan',
      JSON.stringify({
        plan: 'thought-map',
        replace: true,
        jobs: [
          {
            ask: 'Does the map stay light?',
            model: 'Qwen3-1.7B',
            puzzles: 'short',
            maps: 1,
            passes: 4,
            sides: [
              { name: 'A', set: { fills: 'every', steps: 'all' } },
              { name: 'B', set: { fills: 'every', steps: 'all', luck: '1' } }
            ]
          }
        ]
      })
    );
    await p.click('#qadd');
    await deep(p);
    await p.click('#qgo');
    await p.waitForFunction(() => window.__asked > 1);
    await p.evaluate(() => document.querySelector('.vwin').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(1000);
    const now = () => p.evaluate(() => [window.__frames, window.__asked]);
    const a = await now();
    let wired = 0;
    for (let i = 0; i < 40; i++) {
      wired += await p.evaluate(() => window.__graph.scene().getObjectByName('wire').visible);
      await p.waitForTimeout(250);
    }
    const z = await now();
    const rate = (z[0] - a[0]) / 10;
    say(
      z[1] > a[1] + 3 && rate > 0 && rate <= 8,
      `while a queue runs with a model, the map draws only a few pictures a second (${rate.toFixed(1)}, ${z[1] - a[1]} requests)`
    );
    say(!wired, 'and sends no pulses');
    await p.click('#qgo');
  };
  await Promise.all([desk(), phone(), queue()]);
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOP', e.message.slice(0, 400));
  process.exit(1);
});
