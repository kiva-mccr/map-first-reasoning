/* Hormones on the 3D map: lines of equal strength around the steps that hold the most, one colour for each hormone, as
   isolines() draws them in 2D. Each step adds one soft blob to a small hidden picture, one channel for each hormone.
   One sheet over the whole view then draws the lines, measured against the strongest spot, so only that gets them. */
const HormoneRings = (() => {
  const KINDS = ['blame', 'comfort', 'alarm'];
  const WIDE = 52;
  const EASE = 400;
  const LEAST = 0.02;
  /* Above 1, the innermost line stays clear of the very middle, where it would be a dot. */
  const HEAD = 1.1;
  /* How strongly a step shows, on a logarithmic scale. held: 1 is one thought's full share. */
  const pull = held => (held > LEAST ? Math.log2(1 + 3 * held) : 0);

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
    const high = { value: 1 };
    const part = { value: 0.5 };
    const tops = { value: new Vector3() };
    const tints = KINDS.map(kind => ({ value: colour(kind) }));
    const hidden = new Scene();
    const field = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
    /* What each step shows now and what it is on its way to, one number for each hormone. */
    const steps = new Map();
    let last = 0;

    const flat = new BufferGeometry();
    flat.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const pane = new Mesh(
      flat,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: field.texture }, a: tints[0], b: tints[1], c: tints[2], tops },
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

    const shape = new BufferGeometry();
    let room = 0;
    function fit(count) {
      if (count <= room) return;
      room = Math.max(64, count * 2);
      shape.dispose();
      for (const name of ['position', 'much'])
        shape.setAttribute(name, new BufferAttribute(new Float32Array(room * 3), 3));
    }
    const blobs = new Points(
      shape,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        uniforms: { high, part },
        vertexShader: `attribute vec3 much; uniform float high, part; varying vec3 more;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; more = much; gl_PointSize = ${2 * WIDE}. * high * part / -p.z; }`,
        fragmentShader: `varying vec3 more;
        void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(more * exp(-r * 3.5) * (1. - r), 1.); }`
      })
    );
    blobs.frustumCulled = false;
    hidden.add(blobs);

    pane.onBeforeRender = (renderer, _, cam) => {
      const tall = renderer.domElement.height;
      const slope = Math.tan((cam.fov * Math.PI) / 360);
      high.value = tall / 2 / slope;
      strongest(cam, slope);
      part.value = Math.min(260 / tall, 60 / ((2 * WIDE * high.value) / cam.position.length()));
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
    /* How strong each hormone is at its strongest step, as seen from here, where blobs behind each other add up. */
    function strongest(cam, slope) {
      const v = new Vector3();
      const all = [];
      for (const [id, { now }] of steps) {
        v.set(...place(id)).applyMatrix4(cam.matrixWorldInverse);
        const deep = -v.z * slope;
        if (deep > 0) all.push([v.x / deep, v.y / deep, WIDE / deep, now]);
      }
      const top = [0, 0, 0];
      for (const [cx, cy] of all) {
        const sum = [0, 0, 0];
        for (const [x, y, r, now] of all) {
          const q = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
          if (q < 1) now.forEach((much, k) => (sum[k] += much * Math.exp(-q * 3.5) * (1 - q)));
        }
        sum.forEach((much, k) => (top[k] = Math.max(top[k], much)));
      }
      tops.value.set(...top.map(much => much * HEAD));
    }

    return {
      /* Tells the rings what the steps hold now: { blame: { step: amount } }. */
      set(levels) {
        for (const s of steps.values()) s.goal = [0, 0, 0];
        KINDS.forEach((kind, k) => {
          for (const id in levels[kind]) {
            const much = pull(levels[kind][id]);
            if (!much) continue;
            if (!steps.has(id)) steps.set(id, { now: [0, 0, 0], goal: [0, 0, 0] });
            steps.get(id).goal[k] = much;
          }
        });
      },
      /* Eases every step towards what it holds and follows it to where it is, and says whether any is still changing. */
      step() {
        const time = performance.now();
        const by = calm() ? 1 : 1 - Math.exp(-Math.min(200, time - last) / EASE);
        last = time;
        let moving = false;
        for (const [id, s] of steps) {
          s.now = s.now.map((v, k) => (Math.abs(s.goal[k] - v) < 0.01 ? s.goal[k] : v + (s.goal[k] - v) * by));
          moving ||= s.now.some((v, k) => v !== s.goal[k]);
          if (![...s.now, ...s.goal].some(Boolean)) steps.delete(id);
        }
        fit(steps.size);
        let i = 0;
        for (const [id, s] of steps) {
          shape.attributes.position.setXYZ(i, ...place(id));
          shape.attributes.much.setXYZ(i++, ...s.now);
        }
        if (i) shape.attributes.position.needsUpdate = shape.attributes.much.needsUpdate = true;
        shape.setDrawRange(0, i);
        pane.visible = i > 0;
        return moving;
      },
      recolour() {
        tints.forEach((t, k) => t.value.copy(colour(KINDS[k])));
      }
    };
  }
  return { on };
})();
