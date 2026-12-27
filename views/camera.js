/* Where the 3D map is seen from. Zooming moves in on the middle of the thought. Follow turns the map slowly to the side from which the last
   four steps are easiest to see, until someone turns it by hand. Points are [x, y, z]. A thought is a list of points, the newest last. */
const ThoughtCamera = (() => {
  const LOW = .5, TURN = 2.6, FAR = .5, NEAR = 8;      // LOW: never closer than this to straight above or below, where up and down would flip
  const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], far = (a, b) => Math.hypot(...less(a, b)), limit = x => Math.max(0, Math.min(1, x)), between = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const toward = ({ theta, phi }) => [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)], angles = ([x, y, z]) => ({ theta: Math.atan2(x, z), phi: Math.acos(Math.max(-1, Math.min(1, y / (Math.hypot(x, y, z) || 1)))) });
  /* Where points land on the screen, from -1 to 1, seen from one side. */
  function seen(points, mid, side, wide, high) { const z = toward(side), n = Math.hypot(z[0], z[2]), x = [z[2] / n, 0, -z[0] / n], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]]; return points.map(p => { const d = less(p, mid); return [dot(d, x) / wide, dot(d, y) / high]; }); }
  /* The side from which the points spread widest without leaving the screen. Of two that are nearly as good it takes the closer one, so the map does not swing about. */
  function best(points, mid, from, wide, high) {
    let top = -Infinity, to = from; if (points.length < 2) return to; const size = Math.max(.05, ...points.flatMap(p => points.map(q => far(p, q))) .map(d => d / high));
    for (let a = 0; a < 48; a++) for (let b = 0; b <= 10; b++) {
      const side = { theta: a / 24 * Math.PI, phi: LOW + b / 10 * (Math.PI - 2 * LOW) }, q = seen(points, mid, side, wide, high); let near = Infinity, sum = 0, out = 0;
      q.forEach((u, i) => { out += Math.max(0, Math.abs(u[0]) - .82) + Math.max(0, Math.abs(u[1]) - .82); for (let j = 0; j < i; j++) { const d = Math.hypot(u[0] - q[j][0], u[1] - q[j][1]); near = Math.min(near, d); sum += d; } });
      const span = k => Math.max(...q.map(u => u[k])) - Math.min(...q.map(u => u[k])), turn = Math.abs(between(side.theta, from.theta)) + Math.abs(side.phi - from.phi);
      const score = (Math.sqrt(span(0) * span(1)) + .5 * Math.min(near, size) + sum / (q.length * (q.length - 1) / 2) * .5) / size - 1.5 * out - .16 * Math.max(1, .9 / size) * turn; if (score > top) { top = score; to = side; }
    }
    return to;
  }

  /* camera, controls: from three.js. aspect(): how wide the free part of the map is for its height. */
  function on({ camera, controls, aspect, calm }) {
    let base = { m: [0, 0, 0], d: 300 }, zoom = 1, zoomed = 1, auto = !calm(), pan = null, shift = [0, 0, 0], spin = [0, 0], goal = null, goalFor = '', last = 0;
    /* One picture further. thought: { key, points }. still: hold on to the side and the middle, because the thoughts go by too fast to follow. Says whether the view is moving. */
    function step(now, thought, still) {
      const passed = Math.min(100, now - last), points = thought.points, k = calm() ? 1 : 1 - Math.exp(-passed / 260); last = now; pan ??= [...base.m];
      /* The middle of the thought, where the newest steps count most. */
      if (!still && points.length) { let sum = 0; const m = [0, 0, 0]; points.forEach((p, i) => { const w = .75 ** (points.length - 1 - i); sum += w; p.forEach((v, j) => { m[j] += v * w; }); }); shift = m.map((v, j) => (v / sum - base.m[j]) * limit((zoom - 1) / .6)); }
      const to = base.m.map((v, j) => v + shift[j]), t = controls.target; let side = angles([camera.position.x - t.x, camera.position.y - t.y, camera.position.z - t.z]), moving = false;
      if (far(pan, to) > .05 || Math.abs(zoomed / zoom - 1) > .004) { moving = true; zoomed *= (zoom / zoomed) ** k; pan = pan.map((v, j) => v + (to[j] - v) * k); } else { pan = to; zoomed = zoom; }
      if (auto && !still && points.length > 1) {
        const latest = points.slice(-4), high = Math.tan(camera.fov * Math.PI / 360) * base.d / zoom, wide = high * aspect(), key = [thought.key, zoom.toFixed(2), aspect().toFixed(2), Math.round(base.d)].join();
        if (key !== goalFor) { goalFor = key; goal = best(latest, to, side, wide, high); }
        /* A soft spring for each angle: a new goal bends the course and never jerks it. It is quicker when the steps don't fit on the screen. */
        if (Math.hypot(between(goal.theta, side.theta), goal.phi - side.phi) < .01 && Math.hypot(...spin) < .01) spin = [0, 0];
        else { const hurry = seen(latest, pan, side, wide, high).some(q => Math.max(Math.abs(q[0]), Math.abs(q[1])) > .92) ? 1.3 : 1, w = TURN * hurry, most = 1.5 * hurry; moving = true;
          for (let left = passed / 1000; left > 1e-6; left -= .016) { const h = Math.min(left, .016), off = [between(goal.theta, side.theta), goal.phi - side.phi]; spin = spin.map((v, j) => v + (w * w * off[j] - 2 * w * v) * h); const fast = Math.hypot(...spin); if (fast > most) spin = spin.map(v => v * most / fast); side = { theta: side.theta + spin[0] * h, phi: Math.max(.05, Math.min(Math.PI - .05, side.phi + spin[1] * h)) }; } }
      } else spin = [0, 0];
      const d = base.d / zoomed, z = toward(side); t.set(...pan); camera.position.set(...pan.map((v, j) => v + z[j] * d)); camera.lookAt(t); return moving;
    }
    return { step, frame(m, d) { base = { m, d }; }, jump() { pan = base.m.map((v, j) => v + shift[j]); zoomed = zoom; }, zoomTo(z) { zoom = Math.max(FAR, Math.min(NEAR, z)); }, follow(yes) { auto = yes; goalFor = ''; spin = [0, 0]; }, get zoom() { return zoom; }, get zoomed() { return zoomed; }, get auto() { return auto; } };
  }
  return { on, best, seen };
})();
