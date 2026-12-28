/* The newest pathway of a thought lights up like a wire, from the old step to the new one, and round pulses run along
   it. They carry the decision over: the more of the pull that step won from the other ways the thought could have gone,
   the more pulses. Afterwards the wire keeps a soft glow and nothing moves. */
const ThoughtWire = (() => {
  const MOST = 12;
  const TRIP = 0.45; // TRIP: the part of the time one pulse needs for the whole way
  const pulses = share => Math.max(1, Math.min(MOST, Math.round(share * MOST)));
  /* A way with rounded corners: evenly spaced points, each drawn towards its neighbours a few times. The ends stay
     put. */
  function round(L, way) {
    let p = new L.CatmullRomCurve3(
      way.map(q => new L.Vector3(...q)),
      false,
      'centripetal'
    )
      .getSpacedPoints(80)
      .map(q => q.toArray());
    for (let k = 0; k < 8; k++)
      p = p.map((q, i) => (i && i < p.length - 1 ? q.map((v, j) => v / 2 + (p[i - 1][j] + p[i + 1][j]) / 4) : q));
    return p;
  }
  function on(L, scene, { calm }) {
    const { Mesh, Points, BufferGeometry, BufferAttribute, ShaderMaterial, DoubleSide } = L;
    const tint = { value: null };
    const high = { value: 1 };
    const span = { value: 1 };
    const lit = { value: 1 };
    const left = { value: 0 };
    const size = { value: 22 };
    let way = [];
    let count = 0;
    let from = -1e5;
    let ms = 1;
    const line = new Mesh(
      new BufferGeometry(),
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        uniforms: { high, tint, span, lit, left },
        vertexShader: `attribute vec3 along; attribute vec2 edge; uniform float high; varying float x, u, px;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vec3 d = (modelViewMatrix * vec4(along, 0.)).xyz, n = cross(d, p.xyz); n /= max(length(n), 1e-5); px = high / -p.z; p.xyz += n * edge.x * 7. / px; x = edge.x * 7.; u = edge.y; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform vec3 tint; uniform float span, lit, left; varying float x, u, px;
        void main() {
          float on = smoothstep(0., 14., (lit * span - u) * px + 14. * step(1., lit)), core = 1. - smoothstep(.8, 1.9, abs(x)), halo = exp(-x * x / 9.) * (.18 + .3 * left), a = on * max(core, halo); if (a < .01) discard; gl_FragColor = vec4(tint, a);
          #include <colorspace_fragment>
        }`
      })
    );
    /* Each pulse is a round light of its own, so that a bend can't squash it. */
    const dots = new BufferGeometry();
    dots.setAttribute('position', new BufferAttribute(new Float32Array(MOST * 3), 3));
    dots.setDrawRange(0, 0);
    const lights = new Points(
      dots,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { tint, size },
        vertexShader:
          'uniform float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size; }',
        fragmentShader: `uniform vec3 tint;
        void main() {
          float r = length(gl_PointCoord - .5) * 22., a = max(1. - smoothstep(3.6, 5.2, r), .55 * exp(-r * r / 26.) * (1. - smoothstep(8., 11., r))); if (a < .01) discard; gl_FragColor = vec4(mix(tint, vec3(1.), 1. - smoothstep(1.7, 2.9, r)), a);
          #include <colorspace_fragment>
        }`
      })
    );
    line.name = 'wire';
    lights.name = 'pulses';
    line.renderOrder = 5;
    lights.renderOrder = 6;
    line.frustumCulled = lights.frustumCulled = line.visible = lights.visible = false;
    scene.add(line, lights);
    /* Lays the wire where its pathway runs now. A layout that moves lays it again, and the pulses run on. */
    function lay(points, colour) {
      way = points;
      tint.value = colour;
      const at = [];
      const along = [];
      const edge = [];
      const index = [];
      let run = 0;
      way.forEach((p, i) => {
        const a = way[Math.max(0, i - 1)];
        const b = way[Math.min(way.length - 1, i + 1)];
        if (i) run += Math.hypot(...p.map((v, j) => v - a[j]));
        for (const s of [-1, 1]) {
          at.push(...p);
          along.push(...b.map((v, j) => v - a[j]));
          edge.push(s, run);
        }
        if (i) {
          const n = i * 2;
          index.push(n - 2, n - 1, n, n, n - 1, n + 1);
        }
      });
      line.geometry.dispose();
      line.geometry = new BufferGeometry();
      for (const [k, list, n] of [
        ['position', at, 3],
        ['along', along, 3],
        ['edge', edge, 2]
      ])
        line.geometry.setAttribute(k, new BufferAttribute(new Float32Array(list), n));
      line.geometry.setIndex(index);
      span.value = run;
      line.visible = true;
    }
    /* Sends the pulses off: how much of the pull this step won, from 0 to 1, and how long it may take. */
    function send(share, time) {
      count = calm() ? 0 : pulses(share);
      ms = time;
      from = calm() ? -1e5 : performance.now();
    }
    /* Puts the pulses where they are now, and says whether any is still on its way. They leave one after the other, and
       the wire is lit behind the first one. */
    function flow(now, tall, ratio) {
      if (!line.visible) return false;
      high.value = tall;
      size.value = 22 * ratio;
      const k = Math.min(1, (now - from) / ms);
      const gap = count > 1 ? Math.min(0.16, (1 - TRIP) / (count - 1)) : 0;
      const put = dots.attributes.position;
      let shown = 0;
      for (let i = 0; i < count && k < 1; i++) {
        const t = (k - gap * i) / TRIP;
        if (t <= 0 || t >= 1) continue;
        const f = t * (way.length - 1);
        const j = Math.floor(f);
        const a = way[j];
        const b = way[j + 1] ?? a;
        put.setXYZ(shown++, ...a.map((v, n) => v + (b[n] - v) * (f - j)));
      }
      put.needsUpdate = true;
      dots.setDrawRange(0, shown);
      lights.visible = shown > 0;
      lit.value = Math.min(1, k / TRIP);
      left.value = 1 - limit((k - 0.8) / 0.2);
      return k < 1;
    }
    const limit = x => Math.max(0, Math.min(1, x));
    return {
      lay,
      send,
      flow,
      hide() {
        line.visible = lights.visible = false;
      },
      get count() {
        return count;
      }
    };
  }
  return { on, round, pulses };
})();
