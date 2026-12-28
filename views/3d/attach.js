function attach({ redraw = () => draw(), map, thread, state, onPick, plain = false, paced = null, lib = 'lib3d' }) {
  document.head.append(make('style', '', CSS));
  const keep = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem('thought-views-' + k);
      localStorage.setItem('thought-views-' + k, v);
    } catch {
      return null;
    }
  };
  let mapMode = '2D';
  let solid = null;
  let broken = false;
  const flatMap = map.flat;
  const box3 = make('div');
  box3.id = 'web3d';
  box3.setAttribute('role', 'application');
  box3.tabIndex = 0;
  box3.setAttribute(
    'aria-label',
    'The map of steps in three dimensions. Arrow keys go from step to step, Enter picks one, Escape goes back. The 2D view holds the same steps as buttons.'
  );
  const HINT =
    'Each colour is a pattern in how this map thinks. The thought wears the full colours. Other steps are where the lines end: point at one, or use the arrow keys, to see it. Drag to turn the map. Click once, then scroll to zoom. Follow turns the map so that the last four steps are easy to see, until you turn it yourself.';
  const hint = make('p', 'vhint', HINT);
  /* In 3D, the thread moves into the window of the map. In 2D it goes back to its own place. */
  const win = make('div', 'vwin vhide');
  const frame = make('div', 'vframe');
  const side = thread.lines.closest('section');
  const home = side.parentElement;
  flatMap.after(win);
  win.append(frame);
  frame.append(box3);
  const zoom = make('div', 'vzoom');
  const knob = (words, title, act, cls = '') => {
    const b = make('button', cls, words);
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.onclick = act;
    zoom.append(b);
    return b;
  };
  zoom.setAttribute('role', 'group');
  zoom.setAttribute('aria-label', 'View of the map');
  frame.append(zoom);
  knob('−', 'Zoom out', () => solid?.zoomTo(solid.zoom / 1.4));
  const whole = knob('100%', 'Show the whole map', () => solid?.zoomTo(1), 'wide');
  knob('+', 'Zoom in', () => solid?.zoomTo(solid.zoom * 1.4));
  const auto = knob(
    'Follow',
    'Follow the last four steps',
    () => solid?.follow(auto.getAttribute('aria-pressed') !== 'true'),
    'wide'
  );
  auto.setAttribute('aria-pressed', String(!calm()));
  const looked = (z, on) => {
    whole.textContent = Math.round(z * 100) + '%';
    auto.setAttribute('aria-pressed', String(on));
  };
  /* How thick the lines in 3D are, from hidden to thick. The middle is the usual thickness. The pathway in use always
     shows, so the thinking can be followed. */
  const USUAL = 0.2;
  const thickness = v => (v <= 50 ? (v / 50) * USUAL : USUAL + ((v - 50) / 50) * (1 - USUAL));
  const many = make('div', 'vlinks');
  const slide = make('input');
  const name = make('label', '', 'Lines');
  Object.assign(slide, { type: 'range', id: 'linkshare', min: 0, max: 100, step: 5, value: keep('lines') ?? 50 });
  name.htmlFor = 'linkshare';
  const thinned = () => {
    slide.setAttribute(
      'aria-valuetext',
      +slide.value ? Math.round((thickness(+slide.value) / USUAL) * 100) + '%' : 'Hidden'
    );
    solid?.show(thickness(+slide.value));
  };
  slide.oninput = () => {
    thinned();
    draw();
  };
  slide.onchange = () => keep('lines', slide.value);
  many.append(name, 'Hidden', slide, 'Thick');
  /* What the colours mean. Only for the hormones the map has now; a new one needs a line in HORMONES and its colour in
     the page. */
  const hormones = make('div', 'key vhormones vhide');
  const flatKey = map.flat
    .closest('section')
    .querySelector(
      '.key'
    ); /* One button for each pattern, always six places, so nothing on the page moves when patterns are found or renamed. */
  const legend3 = make('div', 'vpatterns');
  const keys = TINTS.map((t, i) => {
    const b = make('button');
    const swatch = make('i');
    const words = make('span');
    swatch.style.setProperty('--tint', `var(--${t})`);
    b.type = 'button';
    b.append(swatch, words);
    b.onclick = () => {
      alone = alone === i ? null : i;
      solid?.only(alone);
      draw();
    };
    legend3.append(b);
    return { b, words };
  });
  let alone = null;
  legend3.setAttribute('role', 'group');
  legend3.setAttribute('aria-label', 'Patterns in how the map thinks');
  const named = () => {
    const found = solid?.patterns ?? [];
    if (alone >= found.length) alone = null;
    keys.forEach(({ b, words }, i) => {
      const name = found[i]?.name ?? 'Not found yet';
      if (words.textContent !== name) words.textContent = b.title = name;
      b.disabled = !found[i];
      b.setAttribute('aria-pressed', String(alone === i));
    });
  };
  win.after(legend3, many, hint);
  flatKey.before(hormones);
  thread.lines.classList.toggle('plain', plain);
  /* The ways each step could have gone, as twigs on its line. */
  let twigs = keep('twigs') !== 'off';
  {
    const tick = make('label', 'tick');
    const b = make('input');
    b.type = 'checkbox';
    b.id = 'twigs';
    b.checked = twigs;
    b.onchange = () => {
      twigs = b.checked;
      keep('twigs', twigs ? 'on' : 'off');
      again(true);
    };
    tick.append(b, 'Branches');
    thread.head.append(tick);
  }
  /* How long one step takes when nothing but the page itself sets the pace. */
  const EVERY = [6000, 3500, 2200, 1100, 500, 200];
  const pace = make('input');
  Object.assign(pace, { type: 'range', id: 'pace', min: 0, max: EVERY.length - 1, step: 1, value: keep('pace') ?? 2 });
  {
    const row = make('div', 'vlinks');
    const name = make('label', '', 'Speed');
    name.htmlFor = 'pace';
    const told = () => pace.setAttribute('aria-valuetext', `${EVERY[pace.value] / 1000} seconds a step`);
    told();
    pace.oninput = told;
    pace.onchange = () => keep('pace', pace.value);
    row.append(name, 'Slow', pace, 'Fast');
    if (paced) thread.head.after(row);
  }
  function feed(s) {
    const writing = thread.lines.querySelector('.now');
    const tone = solid && mapMode === '3D' && s.web.lit ? (solid.tint(s.web.lit) ?? 'var(--ink)') : null;
    if (writing && tone) writing.style.setProperty('--own', tone);
    for (const { n, link, ways } of s.lines) {
      const li = thread.lines.querySelector('#line' + n);
      const body = li?.lastElementChild;
      if (!body) continue;
      const own = solid && mapMode === '3D' ? (solid.tint(link) ?? 'var(--ink)') : null;
      if (own) li.style.setProperty('--own', own);
      if (!twigs) continue;
      for (const w of ways(li.classList.contains('open') ? Infinity : 3)) {
        const b = make('button', 'vtwig');
        const tint = solid && mapMode === '3D' ? solid.tint(w.from + '>' + w.to) : null;
        const words = w.would ? `${w.name}: ${w.would}` : w.name;
        b.type = 'button';
        b.title = words;
        b.setAttribute('aria-label', 'Could have been ' + words);
        if (tint) b.style.setProperty('--twig', tint);
        b.innerHTML = `<svg viewBox="0 0 34 28" aria-hidden="true"><path d="M10 28C10 15 16 14 32 14" stroke-width="${(1 + limit(w.weight) * 2.5).toFixed(1)}"/></svg>`;
        b.append(make('span', '', words));
        const show = on => {
          if (mapMode === '3D') solid?.peek(on ? w : null);
          else s.spot(w.to)?.classList.toggle('vpeek', on);
        };
        b.onpointerenter = b.onfocus = () => show(true);
        b.onpointerleave = b.onblur = () => show(false);
        body.append(b);
      }
    }
  }
  const show = () => {
    const deep = mapMode === '3D';
    const one = deep && !broken;
    flatMap.classList.toggle('vflat', deep); /* hidden but still measured, because the page keeps drawing it */
    win.classList.toggle('vhide', !one);
    hint.classList.toggle('vhide', !deep);
    for (const e of [many, legend3]) e.classList.toggle('vhide', !one);
    flatKey.classList.toggle('vhide', deep);
    home.classList.toggle('vone', one);
    const to = one ? win : home;
    if (side.parentElement !== to) to.append(side);
  };
  function open3d() {
    if (solid) {
      solid.resume();
      return;
    }
    if (!window.Lib3D) {
      const s = make('script');
      s.textContent = document.getElementById(lib).textContent;
      document.head.append(s);
    } // read only when first wanted, so the page opens as fast as before
    try {
      solid = web3d(box3, window.Lib3D, onPick, {
        say: words => {
          hint.textContent = words ?? HINT;
        },
        look: looked,
        wide: () =>
          side.getBoundingClientRect().left > box3.getBoundingClientRect().left + 10
            ? win.clientWidth
            : box3.clientWidth
      });
      thinned();
    } catch (e) {
      solid = null;
      hint.textContent = 'This browser could not start 3D drawing, so only the 2D map is available here.';
      broken = true;
      show();
      console.warn(e);
    }
  }
  map.head.append(
    switcher(['2D', '3D'], 'How to view the map', mapMode, m => {
      mapMode = m;
      show();
      if (m === '3D') open3d();
      else solid?.pause();
      draw();
    })
  );
  /* One plain description of the current moment, from which both views draw. */
  function draw() {
    const s = state();
    if (!s) return;
    const has = (s.hormones ?? []).join();
    if (has !== hormones.dataset.has) {
      hormones.dataset.has = has;
      hormones.classList.toggle('vhide', !has);
      hormones.replaceChildren(...(has ? legend(s.hormones) : []));
    }
    if (mapMode === '3D' && solid) {
      solid.draw({
        ...s.web,
        ways: twigs ? s.web.ways : [],
        ms: Math.min(1800, paced?.() ? EVERY[pace.value] * 0.85 : 1800)
      });
      named();
    }
    if (paced) pace.disabled = !paced();
    pace.parentElement.title = pace.disabled ? 'The language model sets the pace' : '';
    feed(s);
  }
  const again = page => {
    if (page === true) {
      redraw();
      return;
    }
    solid?.recolour();
    draw();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
  const themes = new MutationObserver(again);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  show();
  return {
    draw,
    get pace() {
      return EVERY[pace.value];
    },
    get solid() {
      return solid;
    }
  };
}
