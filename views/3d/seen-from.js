/* Where the map is seen from: camera.js. The hand turns it, which ends Follow until its button is pressed again. */
const controls = g.controls();
controls.enableZoom = controls.enablePan = false;
let base = { m: [0, 0, 0], d: 300 };
let places = 0;
let trail = [];
const view = ThoughtCamera.on({ camera: g.camera(), controls, aspect: () => box.clientWidth / box.clientHeight, calm });
const framed = f => {
  base = f;
  view.frame(f.m, f.d);
};
const tellLook = () => looked(view.zoom, view.auto);
function zoomTo(z) {
  view.zoomTo(z);
  tellLook();
  wake();
}
function follow(yes) {
  view.follow(yes);
  tellLook();
  wake();
}
/* The picture may be wider than the free part of the map. Everything keeps to the free part, and only the drawing runs
   on behind the thread. */
let across = 0;
function eye() {
  const cam = g.camera();
  const w = box.clientWidth;
  const h = box.clientHeight;
  if (!w || !h) return false;
  const full = wide();
  if (Math.abs(cam.aspect - w / h) > 1e-6 || across !== full) {
    across = full;
    cam.setViewOffset(w, h, 0, 0, full, h);
  }
  const moving = view.step(
    performance.now(),
    { key: trail.join() + places, points: trail.filter(id => nodes.has(id)).map(place) },
    swift
  );
  reach.value = base.d / view.zoomed;
  slim.value = 1 / view.zoomed;
  return moving;
}
/* The wheel scrolls the page until the map has been clicked. Two fingers on a trackpad or a screen always zoom. */
box.addEventListener(
  'wheel',
  e => {
    if (!e.ctrlKey && document.activeElement !== box) return;
    e.preventDefault();
    zoomTo(view.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  },
  { passive: false }
);
const fingers = new Map();
const apart = () => {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
};
let spread = 1;
box.addEventListener(
  'pointerdown',
  e => {
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) spread = apart() / view.zoom;
  },
  true
);
box.addEventListener(
  'pointermove',
  e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) zoomTo(apart() / spread);
    else if (view.auto && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) follow(false);
  },
  true
);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => fingers.delete(e.pointerId), true);
/* Turn-proof: the whole map stays in the frame from any side. */
function frame(places) {
  const at = places.filter(n => nodes.get(n.id).known);
  const all = at.length > 2 ? at : places;
  const mid = k => all.reduce((a, n) => a + n[k], 0) / all.length;
  const m = [mid('x'), mid('y'), mid('z')];
  const far = Math.max(40, ...all.map(n => Math.hypot(n.x - m[0], n.y - m[1], n.z - m[2]))) + 22;
  const d = far / Math.sin((g.camera().fov * Math.PI) / 360) / Math.min(1, box.clientWidth / box.clientHeight);
  return { m, d: d * 0.8 };
}
const size = () => {
  if (box.clientWidth) {
    g.width(wide()).height(box.clientHeight);
    if (laid && !glide) framed(frame([...nodes.values()]));
    nodes.forEach(paint);
    wake(200);
  }
};
const sizes = new ResizeObserver(size);
sizes.observe(box);
size();
