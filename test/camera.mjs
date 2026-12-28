// Where the 3D map is seen from, and how many pulses a decision sends: node test/camera.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const { best, seen, on } = new Function(read('views/camera.js') + '\nreturn ThoughtCamera;')();
const W = new Function(read('views/wire.js') + '\nreturn ThoughtWire;')();
const wide = 100;
const high = 80;
const mid = [0, 0, 0];
const room = (pts, side) => {
  const q = seen(pts, mid, side, wide, high);
  const span = k => Math.max(...q.map(u => u[k])) - Math.min(...q.map(u => u[k]));
  return span(0) * span(1);
};

/* Seen from the front, x runs to the right and y up. */
{
  const [q] = seen([[50, 40, 7]], mid, { theta: 0, phi: Math.PI / 2 }, wide, high);
  assert.ok(Math.abs(q[0] - 0.5) < 1e-9 && Math.abs(q[1] - 0.5) < 1e-9, q.join());
}
/* Steps in a plane seen from its edge: the best side shows them spread out, and stays where it is once it is there. */
const flat = [
  [0, 40, 50],
  [0, -40, 50],
  [0, 40, -50],
  [0, -40, -50]
];
const edge = { theta: 0, phi: Math.PI / 2 };
const side = best(flat, mid, edge, wide, high);
assert.ok(room(flat, edge) < 1e-6 && room(flat, side) > 0.8, JSON.stringify(side));
assert.ok(Math.abs(Math.sin(best(flat, mid, side, wide, high).theta - side.theta)) < 0.2);
assert.equal(best([[1, 2, 3]], mid, edge, wide, high), edge, 'one step needs no turn');

/* The view itself, with a stand-in for three.js: it turns without a jerk, comes to rest, zooms, and stands still after
   the hand took over. */
const vec = (x, y, z) => ({
  x,
  y,
  z,
  set(a, b, c) {
    Object.assign(this, { x: a, y: b, z: c });
  }
});
const camera = { fov: 50, position: vec(0, 0, 300), lookAt() {} };
const controls = { target: vec(0, 0, 0) };
const view = on({ camera, controls, aspect: () => 1.2, calm: () => false });
const thought = { key: 'a', points: flat };
const run = (still = false, t0 = run.t ?? 0) => {
  let n = 0;
  let most = 0;
  let was = null;
  for (let t = t0 + 16; ; t += 16) {
    const moves = view.step(t, thought, still);
    const at = Math.atan2(camera.position.x, camera.position.z);
    if (was !== null) most = Math.max(most, Math.abs(Math.atan2(Math.sin(at - was), Math.cos(at - was))));
    was = at;
    if (!moves || ++n > 600) {
      run.t = t;
      return { n, most };
    }
  }
};
view.frame([0, 0, 0], 300);
const turn = run();
assert.ok(turn.n > 30 && turn.n < 200, `it turns and then rests (${turn.n} pictures)`);
assert.ok(turn.most < 0.04, `never more than 2 degrees a picture (${turn.most})`);
assert.ok(Math.abs(camera.position.x) > 200);
view.zoomTo(2);
run();
assert.ok(
  Math.abs(
    Math.hypot(
      camera.position.x - controls.target.x,
      camera.position.y - controls.target.y,
      camera.position.z - controls.target.z
    ) - 150
  ) < 2
);
view.zoomTo(1e6);
assert.equal(view.zoom, 8);
view.zoomTo(1);
view.follow(false);
run();
const before = { ...camera.position };
thought.key = 'b';
thought.points = flat.map(([x, y, z]) => [z, y, x]);
run();
assert.ok(Math.abs(camera.position.x - before.x) < 1, 'without Follow the side stays');
view.follow(true);
const held = run(true);
assert.ok(held.n < 3, 'thoughts that go by too fast do not turn the map');

/* Pulses: one for a narrow choice, twelve for a clear one. */
assert.deepEqual([0, 0.25, 0.5, 1].map(W.pulses), [1, 3, 6, 12]);
console.log('Camera: all checks pass.');
