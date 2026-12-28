/* Hormones on the 3D map: a soup of small flat flakes, shaped like Voronoi cells, that floats through the whole map,
   one colour for each hormone. Half of the flakes float anywhere, and half gather around the steps that hold the
   hormone. Their number follows the logarithm of how much there is, so you can look through it. Where the flakes are
   densest, they draw rings of equal density around themselves. A change sends flakes out from the step it came from.
   They spread for a few seconds and then hang still, which costs the graphics chip nothing. */
const HormoneSoup = (() => {
  const POOL = 700;
  const PER = 95;
  const ANYWHERE = '';
  const TRAVEL = 6;
  const FADES = 1.5;
  const REST = 3000;
  const CHANNEL = { blame: [1, 0, 0], comfort: [0, 1, 0], alarm: [0, 0, 1] };
  const some = (i, k) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const bell = (i, k) => Math.sqrt(-2 * Math.log(1 - some(i, k) * 0.9999)) * Math.cos(6.283 * some(i, k + 1));
  const puff = (i, k, r) => [bell(i, k) * r, bell(i, k + 2) * r, bell(i, k + 4) * r];
  const wanted = much => (much < 0.04 ? 0 : Math.min(POOL, Math.round(PER * Math.log2(1 + 4 * much))));
  /* How many flakes belong to each step, and how many to none. held: { step: how much it holds, 1 for one thought's
     full share }. */
  function shares(held) {
    const all = Object.entries(held).filter(([, v]) => v > 0.02);
    const n = wanted(all.reduce((s, [, v]) => s + v, 0) / 2);
    const pull = v => Math.log2(1 + 3 * v);
    const sum = all.reduce((s, [, v]) => s + pull(v), 0);
    const out = new Map();
    if (!n) return out;
    let left = n;
    for (const [id, v] of all) {
      const k = Math.round(((n / 2) * pull(v)) / sum);
      if (k) out.set(id, k);
      left -= k;
    }
    return out.set(ANYWHERE, Math.max(0, left));
  }

  /* Sixteen real Voronoi cells, cut from one scatter of points, on one sheet. */
  function sheet(L) {
    const S = 128;
    const c = Object.assign(document.createElement('canvas'), { width: S * 4, height: S * 4 });
    const x = c.getContext('2d');
    const P = Array.from({ length: 100 }, (_, i) => [
      (i % 10) + 0.1 + 0.8 * some(i, 31),
      Math.floor(i / 10) + 0.1 + 0.8 * some(i, 32)
    ]);
    const inner = P.map((_, i) => i).filter(i => i % 10 > 1 && i % 10 < 8 && i > 19 && i < 80);
    for (let n = 0; n < 16; n++) {
      const me = P[inner[n * 2]];
      let cell = [
        [-2, -2],
        [2, -2],
        [2, 2],
        [-2, 2]
      ].map(q => [q[0] + me[0], q[1] + me[1]]);
      for (const o of P)
        if (o !== me) {
          const nx = o[0] - me[0];
          const ny = o[1] - me[1];
          const m = (o[0] ** 2 + o[1] ** 2 - me[0] ** 2 - me[1] ** 2) / 2;
          const side = q => m - q[0] * nx - q[1] * ny;
          const out = [];
          cell.forEach((a, k) => {
            const b = cell[(k + 1) % cell.length];
            const u = side(a);
            const v = side(b);
            if (u >= 0) out.push(a);
            if (u * v < 0) {
              const t = u / (u - v);
              out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
          });
          cell = out;
        }
      const mid = [0, 1].map(k => cell.reduce((s, p) => s + p[k], 0) / cell.length);
      const big = Math.max(...cell.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
      const pts = cell.map(p => [((p[0] - mid[0]) / big) * 52, ((p[1] - mid[1]) / big) * 52]);
      x.save();
      x.translate(S * ((n % 4) + 0.5), S * (Math.floor(n / 4) + 0.5));
      x.beginPath();
      x.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
      for (let k = 1; k <= pts.length; k++) x.arcTo(...pts[k % pts.length], ...pts[(k + 1) % pts.length], 9);
      x.closePath();
      const g = x.createRadialGradient(0, 0, 4, 0, 0, 54);
      g.addColorStop(0, 'rgba(255,255,255,.75)');
      g.addColorStop(0.3, 'rgba(255,255,255,.32)');
      g.addColorStop(1, 'rgba(255,255,255,.55)');
      x.fillStyle = g;
      x.fill();
      x.lineWidth = 5;
      x.strokeStyle = '#fff';
      x.stroke();
      x.restore();
    }
    const t = new L.CanvasTexture(c);
    t.generateMipmaps = true;
    return t;
  }

  /* place(id): where a step is now. colour(name): a three.js colour. calm(): whether the reader wants no motion. */
  function on(L, scene, { place, colour, calm }) {
    const {
      Vector3,
      Mesh,
      Points,
      Scene,
      ShaderMaterial,
      BufferGeometry,
      BufferAttribute,
      WebGLRenderTarget,
      HalfFloatType,
      CustomBlending,
      OneFactor
    } = L;
    const map = { value: null };
    const high = { value: 1 };
    const part = { value: 0.5 };
    const tops = { value: new Vector3() };
    const tints = {};
    const soups = {};
    const hidden = new Scene();
    const field = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
    let wide = 70;
    let turns = 0;
    let last = 0;
    const tint = kind => (tints[kind] ??= { value: colour(kind) });

    /* The rings: every flake adds a soft blob to a small hidden picture, one channel for each hormone. One sheet over
       the whole view then draws lines of equal strength, measured against the densest spot, so only that gets them. */
    const flat = new BufferGeometry();
    flat.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const pane = new Mesh(
      flat,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: field.texture }, a: tint('blame'), b: tint('comfort'), c: tint('alarm'), tops },
        vertexShader:
          'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `uniform sampler2D map; uniform vec3 a, b, c, tops; varying vec2 at;
        vec2 one(float d, float top, float e) {
          if (top < .05 || d < .5 * top) return vec2(0.);
          float t = d / top, l = (t - .6) / .13, w = e / top / .13, inside = smoothstep(-.25, .05, l), f = abs(fract(l + .5) - .5);
          float line = (1. - smoothstep(.6 * w, 1.7 * w, f)) * inside * (1. - smoothstep(.3, .7, w)), halo = exp(-f * f / .02) * inside;
          return vec2(line, .09 * halo + .07 * clamp(l + .4, 0., 4.)) * smoothstep(.05, .5, top);
        }
        /* Reads the small picture with a smooth curve through its pixels, so that no line shows the grid. */
        vec3 soft(vec2 u) {
          vec2 n = vec2(textureSize(map, 0)), p = u * n - .5, f = fract(p), q = p - f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (q - .5 + w1 / g0) / n, h1 = (q + 1.5 + w3 / g1) / n;
          return g0.y * (g0.x * texture2D(map, h0).rgb + g1.x * texture2D(map, vec2(h1.x, h0.y)).rgb) + g1.y * (g0.x * texture2D(map, vec2(h0.x, h1.y)).rgb + g1.x * texture2D(map, h1).rgb);
        }
        void main() {
          vec3 d = soft(at), e = fwidth(d); if (all(lessThan(d, tops * .5))) discard;
          vec2 x = one(d.r, tops.r, e.r), y = one(d.g, tops.g, e.g), z = one(d.b, tops.b, e.b);
          vec3 k = vec3(max(x.x * .75, x.y), max(y.x * .75, y.y), max(z.x * .75, z.y)); float s = max(max(k.r, k.g), k.b); if (s < .004) discard;
          gl_FragColor = vec4((a * k.r + b * k.g + c * k.b) / (k.r + k.g + k.b), s);
          #include <colorspace_fragment>
        }`
      })
    );
    pane.name = 'rings';
    pane.renderOrder = -2;
    pane.frustumCulled = false;
    pane.visible = false;
    scene.add(pane);
    pane.onBeforeRender = (renderer, _, cam) => {
      const tall = renderer.domElement.height;
      const slope = Math.tan((cam.fov * Math.PI) / 360);
      high.value = tall / 2 / slope;
      const now = performance.now();
      const passed = Math.min(100, now - last);
      const look = turns++ % 5 === 0;
      last = now;
      tops.value.set(
        ...Object.keys(CHANNEL).map(k => {
          const s = soups[k];
          if (!s?.count) return 0;
          if (look || s.top === undefined) densest(s, cam, slope);
          return (s.top = s.top === undefined ? s.goal : s.top + (s.goal - s.top) * (1 - Math.exp(-passed / 500)));
        })
      );
      part.value = Math.min(260 / tall, 40 / ((68 * high.value) / cam.position.length()));
      const w = Math.ceil(renderer.domElement.width * part.value);
      const h = Math.ceil(tall * part.value);
      if (field.width !== w || field.height !== h) field.setSize(w, h);
      const was = renderer.getRenderTarget();
      const auto = renderer.autoClear;
      renderer.setRenderTarget(field);
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(hidden, cam);
      renderer.autoClear = auto;
      renderer.setRenderTarget(was);
    };
    /* How dense the densest spot on screen is now, from a sample of the flakes. It is a mean that leans to the highest,
       so that no single flake can make it jump, and the rings follow it a little in every picture. */
    function densest(s, cam, slope) {
      const at = s.shape.attributes.position;
      const cell = s.shape.attributes.cell;
      const v = new Vector3();
      const all = [];
      let up = 0;
      let low = 0;
      for (let i = 0; i < POOL; i++) {
        const z = cell.getZ(i);
        if (!z) continue;
        v.fromBufferAttribute(at, i).applyMatrix4(cam.matrixWorldInverse);
        const deep = -v.z * slope;
        if (deep > 0) all.push([v.x / deep, v.y / deep, 34 / deep, Math.min(1, z / 2)]);
      }
      for (let i = 0, by = Math.max(1, Math.floor(all.length / 70)); i < all.length; i += by) {
        let d = 0;
        for (const [x, y, r, k] of all) {
          const q = ((x - all[i][0]) ** 2 + (y - all[i][1]) ** 2) / (r * r);
          if (q < 1) d += k * 0.22 * Math.exp(-q * 3.5) * (1 - q);
        }
        up += d ** 9;
        low += d ** 8;
      }
      s.goal = low ? (up / low) * 1.22 : 0;
    }

    function soup(kind) {
      map.value ??= sheet(L);
      const salt = kind.length * 1000;
      const shape = new BufferGeometry();
      shape.setAttribute('position', new BufferAttribute(new Float32Array(POOL * 3), 3));
      shape.setAttribute(
        'cell',
        new BufferAttribute(
          new Float32Array(
            Array.from({ length: POOL }, (_, i) => [
              Math.floor(some(i + salt, 1) * 16),
              6.283 * some(i + salt, 2),
              0
            ]).flat()
          ),
          3
        )
      );
      const flakes = new Points(
        shape,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { map, tint: tint(kind), high },
          vertexShader: `attribute vec3 cell; uniform float high; varying vec2 at; varying vec2 turn;
          void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = cell.z * high / -p.z; at = vec2(mod(cell.x, 4.), floor(cell.x / 4.)); turn = vec2(cos(cell.y), sin(cell.y)); }`,
          fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying vec2 at; varying vec2 turn;
          void main() {
            vec2 q = gl_PointCoord - .5; q = vec2(q.x * turn.x - q.y * turn.y, q.x * turn.y + q.y * turn.x); if (max(abs(q.x), abs(q.y)) > .5) discard;
            gl_FragColor = vec4(tint, texture2D(map, (at + q + .5) / 4.).a * .75);
            #include <colorspace_fragment>
          }`
        })
      );
      const blobs = new Points(
        shape,
        new ShaderMaterial({
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneFactor,
          uniforms: { high, part, channel: { value: new Vector3(...CHANNEL[kind]) } },
          vertexShader:
            'attribute vec3 cell; uniform float high, part; varying float much; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; much = min(1., cell.z / 2.); gl_PointSize = cell.z > 0. ? 68. * high * part / -p.z : 0.; }',
          fragmentShader:
            'uniform vec3 channel; varying float much; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(channel * much * .22 * exp(-r * 3.5) * (1. - r), 1.); }'
        })
      );
      flakes.name = 'soup ' + kind;
      flakes.frustumCulled = blobs.frustumCulled = false;
      flakes.renderOrder = 0.8;
      scene.add(flakes);
      hidden.add(blobs);
      return (soups[kind] = {
        shape,
        flakes,
        count: 0,
        held: {},
        salt,
        at: -REST,
        all: Array.from({ length: POOL }, (_, i) => ({
          i,
          home: null,
          from: null,
          born: 0,
          dies: 0,
          size: 2 + 2.6 * some(i + salt, 3) ** 3
        }))
      });
    }

    /* Tells the soup what the steps hold now: { blame: { step: amount } }. In a long run it answers at most once every
       few seconds. */
    function set(levels, running) {
      const now = performance.now();
      for (const kind of new Set([...Object.keys(soups), ...Object.keys(levels)])) {
        const held = levels[kind] ?? {};
        if (!soups[kind] && !shares(held).size) continue;
        const s = soups[kind] ?? soup(kind);
        if (running && now - s.at < REST) continue;
        const want = shares(held);
        const have = new Map();
        const quick = calm();
        for (const f of s.all)
          if (f.home !== null && !f.dies) (have.get(f.home) ?? have.set(f.home, []).get(f.home)).push(f);
        /* New flakes come from the step that gained the most. */
        let from = null;
        let most = 0;
        for (const id in held) {
          const more = held[id] - (s.held[id] ?? 0);
          if (more > most) {
            most = more;
            from = id;
          }
        }
        let changed = false;
        const free = s.all.filter(f => f.home === null);
        for (const home of new Set([...want.keys(), ...have.keys()])) {
          const list = have.get(home) ?? [];
          const more = (want.get(home) ?? 0) - list.length;
          if (want.get(home) && Math.abs(more) <= Math.max(1, list.length * 0.08)) continue;
          changed ||= more !== 0;
          for (let k = more; k < 0; k++)
            list.splice(Math.floor(some(list.length, now % 997) * list.length), 1)[0].dies = now;
          for (let k = more; k > 0 && free.length; k--)
            Object.assign(free.shift(), {
              home,
              from,
              dies: 0,
              born: quick ? now - 1e5 : now + 900 * some(k, now % 991) ** 2
            });
        }
        if (changed) {
          s.at = now;
          s.held = { ...held };
        }
      }
    }
    /* Moves the flakes to where they are now, and says whether any is still on its way. */
    function step(size = wide) {
      wide = size;
      const now = performance.now();
      let moving = false;
      let any = false;
      for (const s of Object.values(soups)) {
        const at = s.shape.attributes.position;
        const cell = s.shape.attributes.cell;
        s.count = 0;
        for (const f of s.all) {
          if (f.dies && now - f.dies > FADES * 1000) f.home = null;
          if (f.home === null) {
            f.dies = 0;
            cell.setZ(f.i, 0);
            continue;
          }
          const i = f.i;
          const k = i + s.salt;
          const a = Math.max(0, now - f.born) / 1000;
          const t = Math.min(a, TRAVEL);
          const e = 1 - Math.exp((-t * 1.2) / (1 + some(i, 51)));
          const curl = 80 * e * (1 - e);
          const slack = puff(i, 61, 5 * Math.sqrt(t));
          const o = f.home === ANYWHERE ? [0, 0, 0] : place(f.home);
          const off = f.home === ANYWHERE ? puff(k, 11, wide * 0.55) : puff(k, 21, 13);
          const src = f.from ? place(f.from) : o;
          at.setXYZ(
            i,
            ...[0, 1, 2].map(
              j =>
                src[j] +
                (o[j] + off[j] - src[j]) * e +
                slack[j] +
                curl * (j ? (j > 1 ? Math.cos(i * 1.1 + e * 5) : Math.sin(i * 2.3 + e * 3)) : Math.sin(i * 1.7 + e * 4))
            )
          );
          cell.setZ(i, f.size * Math.min(1, a * 3) * (f.dies ? Math.max(0, 1 - (now - f.dies) / FADES / 1000) : 1));
          s.count++;
          moving ||= !!f.dies || a < TRAVEL;
        }
        at.needsUpdate = cell.needsUpdate = true;
        s.flakes.visible = s.count > 0;
        any ||= s.count > 0;
      }
      pane.visible = any;
      return moving;
    }
    return {
      set,
      step,
      recolour() {
        for (const k in tints) tints[k].value.copy(colour(k));
      },
      get counts() {
        return Object.fromEntries(Object.entries(soups).map(([k, s]) => [k, s.count]));
      }
    };
  }
  return { on, shares, wanted };
})();
