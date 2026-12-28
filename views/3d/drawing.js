/* The hormones: soup.js. */
const soup = HormoneSoup.on(L, g.scene(), { place, colour: name => new Color(`rgb(${c[name]})`), calm: () => calm() });
let stirred = false;
const stir = () => {
  stirred = soup.step(Math.max(60, ...[...nodes.values()].map(n => Math.hypot(n.x ?? 0, n.y ?? 0, n.z ?? 0))));
};
/* Drawing costs the graphics chip, which the language model needs too. So the map is drawn only while something on it
   moves: a new state, steps gliding to new places, or someone turning it. Otherwise it stands still. */
let ticking = false;
let till = 0;
let frames = 0;
let loop = 0;
let shut = false;
let seen = true;
function wake(ms = 0) {
  till = Math.max(till, performance.now() + ms);
  frames = 0;
  if (shut || !seen || (nap && !holding)) return;
  g.resumeAnimation();
  loop ||= requestAnimationFrame(watch);
}
function sleep() {
  cancelAnimationFrame(loop);
  clearTimeout(nap);
  loop = nap = 0;
  g.pauseAnimation();
}
/* While a queue runs with a language model, both want the graphics chip and the model comes first: the map then moves
   on a few times a second at most, unless a hand is on it. */
let sparing = false;
let nap = 0;
const NAP = 200;
function doze() {
  sleep();
  nap = setTimeout(() => {
    nap = 0;
    if (shut || !seen) return;
    g.resumeAnimation();
    watch();
  }, NAP);
} // one picture each time
function watch() {
  loop = 0;
  if (eye()) frames = 0;
  if (fading && !swift) {
    step();
    changed = false;
    frames = 0;
  }
  if ((stirred || dirty || ticking) && !swift) stir();
  if (stirred && !swift) frames = 0;
  if (dirty) weave();
  if (
    wire.flow(
      performance.now(),
      box.clientHeight / 2 / Math.tan((g.camera().fov * Math.PI) / 360),
      g.renderer().getPixelRatio()
    )
  )
    frames = 0;
  pixels.value = box.clientHeight / 2 / Math.tan((g.camera().fov * Math.PI) / 360);
  for (const o of holders.values())
    o.traverse(t => {
      if (t.name === 'dot') dotted(t);
      else if (t.name === 'name') sized(t);
    });
  fine.value = 1 / g.renderer().getPixelRatio();
  overlay();
  frames++;
  if (frames > 1 && !((fading || stirred) && !swift) && !ticking && !holding && performance.now() > till) {
    sleep();
    return;
  }
  if (sparing && !holding && frames) {
    doze();
    return;
  }
  loop = requestAnimationFrame(watch);
}
let holding = false;
box.addEventListener(
  'pointerdown',
  () => {
    holding = true;
    clearTimeout(nap);
    nap = 0;
    box.focus({ preventScroll: true });
    wake();
  },
  true
);
for (const e of ['pointerup', 'pointercancel'])
  addEventListener(
    e,
    () => {
      if (holding) {
        holding = false;
        wake(900);
      }
    },
    true
  );
let asked = 0;
let down = null;
box.addEventListener('pointermove', e => {
  if (e.buttons || e.pointerType === 'touch' || asked) return;
  asked = requestAnimationFrame(() => {
    asked = 0;
    aim(find(e));
  });
});
box.addEventListener('pointerleave', () => {
  cancelAnimationFrame(asked);
  asked = 0;
  aim(null);
});
/* A press that did not turn the map picks a step, or keeps a line lit until the next press. */
box.addEventListener('pointerdown', e => {
  down = [e.clientX, e.clientY];
});
box.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const f = find(e);
  aim(f && !f.step && tag(f) !== tag(held) ? f : null, true);
  if (f?.step) onPick(f.step);
});
box.addEventListener('keydown', e => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const all = [...nodes.keys()];
  const at = all.indexOf(hover?.step);
  if (by) {
    e.preventDefault();
    aim(ofStep(all[at < 0 ? 0 : (at + by + all.length) % all.length]));
  } else if (e.key === 'Enter' && hover?.step) onPick(hover.step);
  else if ('+=-0'.includes(e.key)) zoomTo(e.key === '0' ? 1 : view.zoom * (e.key === '-' ? 1 / 1.4 : 1.4));
  else if (e.key === 'Escape') {
    aim(null, true);
    aim(null);
  }
});
box.addEventListener('blur', () => aim(null));
new IntersectionObserver(e => {
  seen = e.at(-1).isIntersecting;
  if (seen) wake();
  else sleep();
}).observe(box);
