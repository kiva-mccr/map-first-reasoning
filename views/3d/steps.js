/* A dot that is sharp when the step was sure, and a soft cloud when it was not. */
const discs = {};
function disc(rgb, blur) {
  const b = Math.round(blur * 10) / 10;
  const key = rgb + '/' + b;
  if (discs[key]) return discs[key];
  const cv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const x = cv.getContext('2d');
  const grad = x.createRadialGradient(64, 64, 0, 64, 64, 62);
  const solid = 0.92 - b * 0.8;
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(solid, `rgba(${rgb},${1 - b * 0.3})`);
  if (b > 0.2) grad.addColorStop(solid + (1 - solid) * 0.5, `rgba(${rgb},.3)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return (discs[key] = t);
}
const text = (words, size, rgb, alpha = 1) => {
  const s = new SpriteText(words, size, `rgba(${rgb},${alpha})`);
  s.fontFace = "'IBM Plex Sans','Segoe UI',system-ui,sans-serif";
  s.fontWeight = '600';
  s.strokeWidth = 0.8;
  s.strokeColor = `rgba(${c.card},.85)`;
  s.material.depthWrite = false;
  return s;
};
/* Only steps that matter now have a dot and a name: those of the thought, and those someone points at. Any other step
   is where its lines end. A step no pathway has reached yet has no lines, so it keeps a small dot. */
const shows = n => n.state === 'chosen' || n.state === 'used' || n.picked || n.near;
const look = n => (shows(n) ? [n.own ?? c.ink, n.state === 'chosen' || n.main ? 11 : 8] : [c.soft, n.known ? 0 : 4]);
function body(n) {
  const [rgb, size] = look(n);
  const blur = n.state ? n.blur || 0 : 0;
  const s = new Sprite(
    new SpriteMaterial({
      map: disc(rgb, blur),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: n.dim ? 0.45 : 1
    })
  );
  const d = size * (1 + blur * 1.6);
  s.name = 'dot';
  s.userData.over = d;
  dotted(s);
  s.renderOrder = 3;
  if (!shows(n) || n.dim) return s;
  const t = text(n.name, 6, c.ink);
  t.name = 'name';
  t.fontSize = 48;
  t.userData = { tall: n.state === 'chosen' || n.main ? 17 : 15, wide: t.scale.x / t.scale.y, over: d };
  t.material.depthTest = false;
  t.center.set(0.5, -0.1);
  t.position.set(0, size * 0.55, 0);
  t.renderOrder = 4;
  s.add(t);
  t.position.divideScalar(d);
  sized(t);
  return s;
}
/* A name keeps the same size on the screen, in pixels, however near or far its step is. */
const spot = new Vector3();
const dotted = s => {
  const d = s.userData.over * slim.value;
  s.scale.set(d, d, 1);
};
function sized(t) {
  const { tall, wide } = t.userData;
  const over = t.userData.over * slim.value;
  const cam = g.camera();
  t.parent.getWorldPosition(spot).applyMatrix4(cam.matrixWorldInverse);
  const k = (tall * Math.max(1, -spot.z) * 2 * Math.tan((cam.fov * Math.PI) / 360)) / box.clientHeight / over;
  t.scale.set(k * wide, k, 1);
}
/* Each step keeps its place on the map and is painted again only when it looks different.
       Shared pictures (dots and clouds) stay; a label has a picture of its own, which goes with it. */
let coat = 0;
let changed = false;
const holders = new Map();
const strip = o => {
  for (const x of [...o.children]) {
    o.remove(x);
    x.traverse(y => {
      if (y.text !== undefined) y.material.map?.dispose();
      y.material?.dispose();
    });
  }
};
function paint(n) {
  let h = holders.get(n.id);
  if (!h) {
    holders.set(n.id, (h = new Group()));
  }
  const as = [coat, n.name, n.state, n.picked, n.known, n.near, n.main, n.own, n.dim, (n.blur || 0).toFixed(2)].join(
    '|'
  );
  if (h.as !== as) {
    h.as = as;
    strip(h);
    if (look(n)[1]) h.add(body(n));
    changed = true;
  }
  return h;
}
