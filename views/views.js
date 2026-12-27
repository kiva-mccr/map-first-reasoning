/* The map in 3D with the thread beside it in one window, and the ways each step could have gone as twigs on the thread.
   A page calls ThoughtViews.attach once and views.draw() whenever it redraws. Everything here only reads.
   See README.md for what the page has to hand over. */
window.ThoughtViews = (() => {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const limit = x => Math.max(0, Math.min(1, x));

  const CSS = `
:root{--p1:light-dark(#257de0,#338ced);--p2:light-dark(#00b894,#00a888);--p3:light-dark(#f2a600,#d28e05);--p4:light-dark(#ee7fac,#e24d8b);--p5:light-dark(#008a17,#0aac23);--p6:light-dark(#6a4ce2,#9887ef)}
.vswitch{display:inline-flex;border:1px solid var(--line);border-radius:6px;overflow:hidden}
.vswitch button{border:0;border-radius:0;min-height:36px;padding:0 12px;font-size:14px;background:none;color:var(--soft)}
.vswitch button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.vswitch button:focus-visible{outline-offset:-3px}
.vhide{display:none!important}.vflat{height:0!important;min-height:0!important;overflow:hidden;visibility:hidden;margin-bottom:-12px}
#web3d{position:relative;height:min(clamp(380px,62vh,600px),100vw);border-radius:8px;overflow:hidden;cursor:grab}
#web3d:active{cursor:grabbing}#web3d canvas{display:block}
#web3d:focus-visible{outline:2px solid var(--haze);outline-offset:-2px}
.vring{position:absolute;left:0;top:0;border-radius:50%;pointer-events:none}.vring{border:solid var(--ink)}
.vhint{font-size:14px;line-height:20px;height:60px;max-width:none;overflow:hidden;color:var(--soft)}@media(max-width:560px){.vhint{height:140px}}
.vpatterns{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(200px,46%),1fr));gap:6px}.vpatterns button{display:flex;align-items:center;gap:8px;min-width:0;min-height:36px;padding:0 10px;font-size:14px;text-align:start;border:1px solid var(--line);border-radius:6px;background:none;color:var(--ink)}.vpatterns button:disabled{opacity:1;color:var(--soft);border-style:dashed}.vpatterns button[aria-pressed=true]{border-color:var(--ink);font-weight:600}.vpatterns i{flex:none;width:18px;height:5px;border-radius:3px;background:var(--tint)}.vpatterns button:disabled i{opacity:.35}.vpatterns span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vlinks{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--soft);min-height:36px}.vlinks label{color:var(--ink);margin-right:4px}.vlinks input{flex:0 1 200px;min-width:80px;accent-color:var(--ink)}
.vhormones,.vhormones span{align-items:center}.vhormones span{display:inline-flex;gap:4px}.vhormones b{font-weight:600;color:var(--ink)}.vhormones .flake{flex:none;width:14px;height:14px;border:0;margin:0;background:var(--tint);clip-path:polygon(28% 4%,78% 0,100% 44%,72% 96%,20% 90%,0 42%)}.viso{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.viso path{fill:currentColor;fill-opacity:.05;stroke:currentColor;stroke-opacity:.7}
.vtwig{display:grid;grid-template-columns:34px minmax(0,1fr);width:100%;min-height:28px;height:28px;align-items:center;padding:0;border:0;background:none;font:inherit;font-size:14px;text-align:start;color:var(--soft);cursor:pointer}.vtwig svg{width:34px;height:28px}.vtwig path{fill:none;stroke:var(--twig,var(--soft));stroke-linecap:round}.vtwig span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-inline-start:6px}.vtwig:hover,.vtwig:focus-visible{color:var(--ink)}.node.vpeek{outline:2px dashed var(--haze);outline-offset:2px}
/* 3D: map and thread in one window. The picture runs on behind the thread, which has a shade of its own so that it reads well. */
.views.vone{grid-template-columns:minmax(0,1fr)}
.vwin{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,380px);height:clamp(420px,70vh,660px);overflow:hidden;margin:0 -16px 12px;border-block:1px solid var(--line)}
.vframe{position:relative;min-width:0;min-height:0}.vwin #web3d{height:100%;overflow:visible;border-radius:0}.vwin #web3d canvas{max-width:none}
.vwin>section{--veil:light-dark(#fff,#10171f);position:relative;isolation:isolate;display:flex;flex-direction:column;gap:8px;min-height:0;padding:12px 16px 0 4px;background:none;border-radius:0;font-size:15px;line-height:1.4}
.vwin>section::before{content:'';position:absolute;z-index:-1;inset:0 0 0 -90px;pointer-events:none;background:linear-gradient(to right,transparent,color-mix(in srgb,var(--veil) 86%,transparent) 88px,color-mix(in srgb,var(--veil) 92%,transparent) 170px)}
.vwin>section>.key{display:none}.vwin #verdict{background:var(--veil)}.vwin #thread{gap:2px}
.vwin #thread li{position:relative;padding:3px 4px 5px 0;border-color:transparent;border-radius:0}.vwin #thread .thought::before{content:'';position:absolute;left:8.5px;top:12px;bottom:-14px;width:3px;border-radius:2px;background:var(--own,var(--hot))}
.vwin #thread .thought>.num{position:relative;font-size:0}.vwin #thread .thought>.num::before{content:'';position:absolute;left:5px;top:6px;width:10px;height:10px;border-radius:50%;background:var(--own,var(--hot))}.vwin #thread .thought:last-child>.num::before{left:3px;top:4px;width:14px;height:14px}
.vwin #thread .now small{color:var(--own,var(--hot))}.vwin #thread .thought:not(:last-child) .say{color:var(--soft)}.vwin #thread .vtwig{margin-inline-start:-23px;width:calc(100% + 23px)}
.vzoom{position:absolute;left:10px;bottom:10px;display:flex;border:1px solid var(--line);border-radius:6px;overflow:hidden;background:var(--card)}.vzoom button{min-width:36px;min-height:34px;padding:0;border:0;border-radius:0;font:inherit;font-size:14px;color:var(--ink);background:none}.vzoom button+button{border-inline-start:1px solid var(--line)}.vzoom .wide{min-width:58px;padding:0 10px}.vzoom button[aria-pressed=true]{background:var(--hazebg);font-weight:600}.vzoom button:focus-visible{outline-offset:-3px}
@media(max-width:820px){.vwin{grid-template-columns:minmax(0,1fr);grid-template-rows:380px 420px;height:auto}.vwin>section{padding:12px 16px 0;border-top:1px solid var(--line);background:var(--card);z-index:1}.vwin>section::before{display:none}}`;

  function switcher(names, label, now, choose) {
    const box = make('span', 'vswitch'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    const buttons = names.map(name => { const b = make('button', '', name); b.type = 'button'; b.onclick = () => { set(name); choose(name); }; box.append(b); return b; });
    const set = name => buttons.forEach(b => b.setAttribute('aria-pressed', b.textContent === name)); set(now);
    return box;
  }

  /* ---------- the map in 3D ---------- */
  /* Page colours are CSS variables, which a canvas cannot read. This turns one into "r,g,b". */
  const TINTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  function colours(el) {
    const probe = make('i'); probe.style.display = 'none'; el.append(probe);
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const out = {};
    for (const k of ['ink', 'soft', 'line', 'hot', 'haze', 'card', 'blame', 'comfort', 'alarm', ...TINTS]) { probe.style.color = `var(--${k}${{ blame: ',#7446b8', comfort: ',#2b8a3e', alarm: ',#c92a2a' }[k] ?? ''})`; ctx.fillStyle = getComputedStyle(probe).color; ctx.fillRect(0, 0, 1, 1); out[k] = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).join(','); }
    probe.remove(); return out;
  }
  function web3d(box, L, onPick, { say = () => {}, look: looked = () => {}, wide = () => box.clientWidth } = {}) {
    const { ForceGraph3D, SpriteText, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, Group, Color, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, DoubleSide, Vector3 } = L;
    let linksAs = null, c = colours(box), nodes = new Map(), links = new Map(), mapKey = null, wasLit = null, wasLook = '', refit = false, moved = false; const placed = new Map();
    const g = new ForceGraph3D(box, { controlType: 'orbit' });
    /* A dot that is sharp when the step was sure, and a soft cloud when it was not. */
    const discs = {};
    function disc(rgb, blur) {
      const b = Math.round(blur * 10) / 10, key = rgb + '/' + b; if (discs[key]) return discs[key];
      const cv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = cv.getContext('2d'), grad = x.createRadialGradient(64, 64, 0, 64, 64, 62);
      const solid = .92 - b * .8; grad.addColorStop(0, `rgba(${rgb},1)`); grad.addColorStop(solid, `rgba(${rgb},${1 - b * .3})`); if (b > .2) grad.addColorStop(solid + (1 - solid) * .5, `rgba(${rgb},.3)`); grad.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
      const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return discs[key] = t;
    }
    const text = (words, size, rgb, alpha = 1) => { const s = new SpriteText(words, size, `rgba(${rgb},${alpha})`); s.fontFace = "'IBM Plex Sans','Segoe UI',system-ui,sans-serif"; s.fontWeight = '600'; s.strokeWidth = .8; s.strokeColor = `rgba(${c.card},.85)`; s.material.depthWrite = false; return s; };
    /* Only steps that matter now have a dot and a name: those of the thought, and those someone points at. Any other step is where its lines end.
       A step no pathway has reached yet has no lines, so it keeps a small dot. */
    const shows = n => n.state === 'chosen' || n.state === 'used' || n.picked || n.near, look = n => shows(n) ? [n.own ?? c.ink, n.state === 'chosen' || n.main ? 11 : 8] : [c.soft, n.known ? 0 : 4];
    function body(n) {
      const [rgb, size] = look(n), blur = n.state ? n.blur || 0 : 0, s = new Sprite(new SpriteMaterial({ map: disc(rgb, blur), transparent: true, depthWrite: false, depthTest: false, opacity: n.dim ? .45 : 1 })), d = size * (1 + blur * 1.6);
      s.name = 'dot'; s.userData.over = d; dotted(s); s.renderOrder = 3; if (!shows(n) || n.dim) return s;
      const t = text(n.name, 6, c.ink); t.name = 'name'; t.fontSize = 48; t.userData = { tall: n.state === 'chosen' || n.main ? 17 : 15, wide: t.scale.x / t.scale.y, over: d };
      t.material.depthTest = false; t.center.set(.5, -.1); t.position.set(0, size * .55, 0); t.renderOrder = 4; s.add(t); t.position.divideScalar(d); sized(t);
      return s;
    }
    /* A name keeps the same size on the screen, in pixels, however near or far its step is. */
    const spot = new Vector3();
    const dotted = s => { const d = s.userData.over * slim.value; s.scale.set(d, d, 1); };
    function sized(t) { const { tall, wide } = t.userData, over = t.userData.over * slim.value, cam = g.camera(); t.parent.getWorldPosition(spot).applyMatrix4(cam.matrixWorldInverse); const k = tall * Math.max(1, -spot.z) * 2 * Math.tan(cam.fov * Math.PI / 360) / box.clientHeight / over; t.scale.set(k * wide, k, 1); }
    /* Each step keeps its place on the map and is painted again only when it looks different.
       Shared pictures (dots and clouds) stay; a label has a picture of its own, which goes with it. */
    let coat = 0, changed = false; const holders = new Map();
    const strip = o => { for (const x of [...o.children]) { o.remove(x); x.traverse(y => { if (y.text !== undefined) y.material.map?.dispose(); y.material?.dispose(); }); } };
    function paint(n) {
      let h = holders.get(n.id); if (!h) { holders.set(n.id, h = new Group()); }
      const as = [coat, n.name, n.state, n.picked, n.known, n.near, n.main, n.own, n.dim, (n.blur || 0).toFixed(2)].join('|');
      if (h.as !== as) { h.as = as; strip(h); if (look(n)[1]) h.add(body(n)); changed = true; }
      return h;
    }
    /* ----- pathways ----- */
    /* Steps that sit close share a hub, and pathways run together through the hubs (patterns.js). What is drawn is not one line for each pathway but
       strands: every corner of the shared way once for the trunk, and once more for each pattern that uses it, in that pattern's colour.
       A strand is named by what it joins, so it stays the same strand while the map learns. seen is its width now, goal where that is heading. */
    const strands = new Map(), paths = new Group(); paths.name = 'pathways'; g.scene().add(paths);
    let patterns = [], only = null, laid = null, dirty = false, hover = null, held = null, centres = new Map(), tones = {};
    const SIDE = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => v.map(x => x * 2.4)), SEGMENTS = 10;
    const place = id => { const n = nodes.get(id) ?? away.get(id); return n?.x === undefined ? [0, 0, 0] : [n.x, n.y, n.z]; };
    const hubAt = hub => { let p = centres.get(hub); if (!p) centres.set(hub, p = ThoughtPatterns.hubOf(hub.split(','), place)); return p; };
    const endAt = (end, hub) => { if (end[0] === '@') return place(end.slice(1)); const a = hubAt(hub), b = hubAt(end); return a.map((v, i) => (v + b[i]) / 2); };
    function bend(from, hub, to) { const a = endAt(from, hub), h = hubAt(hub), b = endAt(to, hub), out = []; for (let i = 0; i <= SEGMENTS; i++) { const t = i / SEGMENTS, u = 1 - t; out.push(a.map((v, k) => u * u * v + 2 * u * t * h[k] + t * t * b[k])); } return out; }
    function lay(at = place) {
      const ids = [...nodes.values(), ...away.values()].filter(n => n.x !== undefined).map(n => n.id), { lobes, way } = ThoughtPatterns.trunks(ids, at), names = lobes.map(l => [...l].sort().join());
      laid = { ids: new Set(ids), way: (a, b) => ['@' + a, ...way(a, b).map(i => names[i]), '@' + b] };
    }
    const corners = l => {
      if (l.laid !== laid) { l.laid = laid; l.corners = []; if (laid && l.from !== l.to && laid.ids.has(l.from) && laid.ids.has(l.to)) { const w = laid.way(l.from, l.to); for (let i = 1; i < w.length - 1; i++) l.corners.push([w[i - 1], w[i], w[i + 1]]); } }
      return l.corners;
    };
    const course = l => { const out = corners(l).flatMap(x => bend(...x)); return out.length ? out : [place(l.from), place(l.to)]; };
    function restrand() {
      const want = new Map(), load = (kind, l, much) => { for (const [a, hub, b] of corners(l)) { const [x, y] = a < b ? [a, b] : [b, a], key = kind + '|' + x + '|' + hub + '|' + y; let w = want.get(key); if (!w) want.set(key, w = { kind, ends: [x, hub, y], sum: 0, via: [] }); w.sum += much; w.via.push(l); } };
      for (const l of links.values()) load(-1, l, l.weight ** 2);
      patterns.forEach((p, k) => { for (const id in p.links) if (links.has(id)) load(k, links.get(id), p.links[id]); });
      for (const st of strands.values()) st.goal = 0;
      for (const [key, w] of want) { let st = strands.get(key); if (!st) strands.set(key, st = { kind: w.kind, ends: w.ends, seen: 0 }); st.via = w.via; st.goal = w.kind < 0 ? Math.min(8, .5 + .6 * w.sum) : w.sum > .1 ? Math.min(5.5, .2 + 2.6 * w.sum) : 0; }
    }
    /* The map itself is muted. What belongs to the thought, or is pointed at, wears the full colour of the pattern it belongs to most. */
    function tone(k, by) { const key = k + '/' + by; if (tones[key]) return tones[key]; const t = new Color(`rgb(${c[TINTS[k]] ?? c.ink})`), h = {}; t.getHSL(h, SRGBColorSpace); t.setHSL(h.h, Math.min(1, h.s * by), h.l, SRGBColorSpace); return tones[key] = { ink: t, rgb: t.getStyle(SRGBColorSpace).replace(/[^\d,]/g, '') }; }
    const plain = k => tones[k] ??= { ink: new Color(`rgb(${c[k]})`), rgb: c[k] };
    function owner(id) { let best = .02, own = null; patterns.forEach((p, k) => { if ((p.links[id] ?? 0) > best) { best = p.links[id]; own = k; } }); return own; }
    const bright = id => { const k = owner(id); return k === null ? plain('ink') : tone(k, 1.35); };
    /* A line is a flat ribbon that always faces the view, two triangles for each stretch, and all lines of a layer share one draw call.
       The graphics chip works out the width, never below one real pixel: a thinner line gets paler instead, so it never breaks up into dots. The edge fades over the last pixel, so it shows no steps. Paler otherwise means mixed towards the page's colour, not see-through, so crossing lines stay calm. */
    const RIBBON = {
      vertexShader: `attribute vec3 along; attribute vec3 tint; attribute vec3 edge; uniform float pixels, fine, slim; varying vec3 shade; varying float cover, across, middle, deep;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.); deep = -p.z; vec3 d = normalize((modelViewMatrix * vec4(along, 0.)).xyz), n = cross(d, p.xyz); n /= max(length(n), 1e-5);
          float w = edge.y * slim, least = -p.z / pixels * fine; cover = min(1., w / least); w = max(w, least); float wide = w * .5 + least; across = edge.x * wide / least; middle = w * .5 / least; p.xyz += n * edge.x * wide + d * edge.z * w * .5; gl_Position = projectionMatrix * p; shade = tint;
        }`,
      fragmentShader: `uniform float reach, thins; varying vec3 shade; varying float cover, across, middle, deep; void main() { gl_FragColor = vec4(shade, cover * clamp(middle + .5 - abs(across), 0., 1.) * mix(1., mix(.05, 1., smoothstep(.5, .88, deep / reach)), thins));
        #include <colorspace_fragment>
        }`
    }, pixels = { value: 1 }, fine = { value: 1 }, reach = { value: 300 }, slim = { value: 1 };      // slim: lines and dots keep their size on the screen when the view zooms in. pixels: how large one unit is, one unit away. fine: the size of one real pixel. reach: how far the middle of the view is. What is much closer than that goes nearly see-through, except the thought itself
    function lines(items, order, top) {
      const at = [], along = [], tint = [], edge = [], index = [], page = plain('card').ink; let n = 0;
      for (const x of items) {
        const t = page.clone().lerp(x.tone.ink, x.alpha), P = x.pts, last = P.length - 1, w = Math.max(.02, x.width), way = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(last, i + 1)]; return a.map((v, k) => b[k] - v); };
        /* Each cut across the ribbon is two corners; the first and last two make a soft tip. */
        const cuts = [[0, 0, -1], [0, .75, -.66], ...P.map((_, i) => [i, 1, 0]), [last, .75, .66], [last, 0, 1]];
        cuts.forEach(([i, side, push], k) => { const d = way(i); for (const s of [-side, side]) { at.push(...P[i]); along.push(...d); tint.push(t.r, t.g, t.b); edge.push(s, w, push); } if (k) index.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2; });
      }
      if (!n) return; const shape = new BufferGeometry(); for (const [name, list] of [['position', at], ['along', along], ['tint', tint], ['edge', edge]]) shape.setAttribute(name, new BufferAttribute(new Float32Array(list), 3)); shape.setIndex(index);
      const o = new Mesh(shape, new ShaderMaterial({ ...RIBBON, uniforms: { pixels, fine, slim, reach, thins: { value: top ? 0 : 1 } }, side: DoubleSide, depthWrite: false, depthTest: !top, transparent: true })); o.renderOrder = order; o.frustumCulled = false; paths.add(o);
    }
    let ways = [], peek = null, wired = false; const tag2 = w => w.from + '>' + w.to, wire = ThoughtWire.on(L, g.scene(), { calm });
    const chosen = () => { for (const n of nodes.values()) if (n.picked) return n.id; return null; }, pointed = () => { const id = chosen(); return hover ?? held ?? (id ? ofStep(id) : null); };
    function weave() {
      dirty = false; centres = new Map(); for (const o of paths.children) { o.geometry.dispose(); o.material.dispose(); } paths.clear();
      const back = [], front = [], over = [], f = pointed(), widths = paths.userData.widths = new Map();
      if (share > 0) for (const [key, st] of strands) {
        if (!st.seen) continue; const pts = bend(...st.ends), width = st.seen * share, grown = Math.min(1, st.seen / .4); widths.set(key, width);
        if (st.kind < 0) { back.push({ pts, width, tone: plain('soft'), alpha: (patterns.length ? .1 : .4) * grown }); continue; }
        /* Each pattern keeps to its own side of the trunk, and all meet again at a step. */
        pts.forEach((p, i) => { const k = Math.min(1, st.ends[0][0] === '@' ? i / 4 : 1, st.ends[2][0] === '@' ? (SEGMENTS - i) / 4 : 1); for (let j = 0; j < 3; j++) p[j] += SIDE[st.kind][j] * k * share; });
        front.push({ pts, width, tone: tone(st.kind, only === st.kind ? 1.35 : .4), alpha: grown * (only === st.kind ? 1 : only === null ? Math.min(.6, .3 + Math.max(0, st.seen - .2) / 2.6) : .12) });
      }
      front.sort((a, b) => a.alpha - b.alpha);
      for (const l of links.values()) if (l.route && l.from !== l.to) over.push({ pts: ThoughtWire.round(L, course(l)), width: f ? .9 : .2 + (l === lit ? 1.7 : 1.3) * l.weight ** 1.5, tone: bright(l.id), alpha: f || l === lit && wired ? .35 : 1, late: l === lit });
      /* The other ways the thought could have gone: short twigs that end in nothing. The one pointed at in the thread shows where it leads. */
      const twig = (w, whole) => { const all = ThoughtWire.round(L, course({ from: w.from, to: w.to })); over.push({ pts: whole ? all : all.slice(0, Math.max(3, Math.round(all.length * .35))), width: (whole ? .6 : .2) + 1.1 * limit(w.weight) ** 1.5, tone: bright(w.from + '>' + w.to), alpha: whole ? 1 : .75, late: whole }); };
      if (!f) for (const w of ways) if (nodes.has(w.to) && !(peek && tag2(w) === tag2(peek))) twig(w); if (peek && nodes.has(peek.to) && nodes.has(peek.from)) twig(peek, true);
      if (wired && lit && !f) wire.lay(ThoughtWire.round(L, course(lit)), bright(lit.id).ink); else wire.hide();
      over.sort((a, b) => a.late - b.late); lines(back, -1); lines(front, 0); lines(over, 1, true);
      if (f) lines(f.links.map(l => ({ pts: course(l), width: .2 + 1.9 * l.weight ** 1.5, tone: bright(l.id), alpha: 1 })), 2, true);
    }
    /* What a step or a stretch of line belongs to: its strongest pathways. */
    const strongest = (list, n) => list.filter(l => l.from !== l.to && l.weight > .1).sort((a, b) => b.weight - a.weight).slice(0, n), ofStep = id => ({ step: id, links: strongest([...links.values()].filter(l => l.from === id || l.to === id), 8) });
    function find(e) {
      const r = box.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y, touch = e.pointerType === 'touch'; let best = null, near = 1;
      for (const n of nodes.values()) { if (n.x === undefined) continue; const p = onScreen(n.x, n.y, n.z), far = Math.hypot(x - p.x, y - p.y) / Math.max(touch ? 26 : 16, look(n)[1] / 2 * p.px * slim.value); if (far < near) { near = far; best = n.id; } }
      if (best) return ofStep(best); if (!share) return null;
      near = touch ? 14 : 7; for (const st of strands.values()) if (st.kind < 0 && st.goal) for (const v of bend(...st.ends)) { const p = onScreen(...v), far = Math.hypot(x - p.x, y - p.y); if (far < near) { near = far; best = st; } }
      const run = best && strongest(best.via, 6); return run?.length ? { links: run } : null;
    }
    const tag = f => f ? (f.step ?? '') + '/' + f.links.map(l => l.id).join() : '';
    function aim(f, stay = false) { const was = tag(pointed()); if (stay) held = f; else hover = f; box.style.cursor = hover ? 'pointer' : ''; if (tag(pointed()) !== was) { marks(); nodes.forEach(paint); dirty = true; changed = false; wake(); } tell(); }
    /* Which steps show, and in which colour. */
    function marks() {
      const f = pointed(), near = new Map(), into = new Map(); if (f) for (const l of f.links) { near.set(l.from, near.get(l.from) ?? l.id); near.set(l.to, near.get(l.to) ?? l.id); }
      for (const l of links.values()) if (l.route && (!into.has(l.to) || l === lit)) into.set(l.to, l.id);
      nodes.forEach(n => { n.main = !!f && f.step === n.id; n.near = n.main || near.has(n.id) || peek?.to === n.id; n.dim = !!f && !n.near; const id = f ? near.get(n.id) : peek?.to === n.id ? tag2(peek) : into.get(n.id); n.own = n.main || !id ? null : bright(id).rgb; });
    }
    let told = null;
    function tell() {
      const f = pointed(), p = patterns[only], name = id => nodes.get(id)?.name ?? '';
      const words = f?.step ? `${name(f.step)}: ${nodes.get(f.step)?.tip ?? ''}${f.links.length ? ' Strongest neighbours: ' + [...new Set(f.links.flatMap(l => [l.from, l.to]).filter(id => id !== f.step).map(name))].join(', ') + '.' : ''}`
        : f ? `Running along here: ${f.links.slice(0, 4).map(l => l.tip).join('; ')}.`
        : p ? `${p.name}: about ${Math.round(p.share * 100)}% of the thinking. Used for questions like “${p.asks[0][0]}”. Main pathways: ${Object.entries(p.links).sort((a, b) => b[1] - a[1]).map(x => x[0].split('>')).filter(([a, b]) => a !== b && nodes.has(a) && nodes.has(b)).slice(0, 3).map(x => x.map(name).join(' to ')).join(', ')}.` : null;
      if (words !== told) say(told = words);
    }
    /* The hormones: soup.js. */
    const soup = HormoneSoup.on(L, g.scene(), { place, colour: name => new Color(`rgb(${c[name]})`), calm: () => calm() }); let stirred = false;
    const stir = () => { stirred = soup.step(Math.max(60, ...[...nodes.values()].map(n => Math.hypot(n.x ?? 0, n.y ?? 0, n.z ?? 0)))); };
    /* Drawing costs the graphics chip, which the language model needs too. So the map is drawn only while something on it moves:
       a new state, steps gliding to new places, or someone turning it. Otherwise it stands still. */
    let ticking = false, till = 0, frames = 0, loop = 0, shut = false, seen = true;
    function wake(ms = 0) {
      till = Math.max(till, performance.now() + ms); frames = 0; if (shut || !seen || nap && !holding) return;
      g.resumeAnimation(); loop ||= requestAnimationFrame(watch);
    }
    function sleep() { cancelAnimationFrame(loop); clearTimeout(nap); loop = nap = 0; g.pauseAnimation(); }
    /* While a queue runs with a language model, both want the graphics chip and the model comes first: the map then moves on a few times a second at most, unless a hand is on it. */
    let sparing = false, nap = 0; const NAP = 200;
    function doze() { sleep(); nap = setTimeout(() => { nap = 0; if (shut || !seen) return; g.resumeAnimation(); watch(); }, NAP); }      // one picture each time
    function watch() {
      loop = 0; if (eye()) frames = 0; if (fading && !swift) { step(); changed = false; frames = 0; } if ((stirred || dirty || ticking) && !swift) stir(); if (stirred && !swift) frames = 0; if (dirty) weave(); if (wire.flow(performance.now(), box.clientHeight / 2 / Math.tan(g.camera().fov * Math.PI / 360), g.renderer().getPixelRatio())) frames = 0; pixels.value = box.clientHeight / 2 / Math.tan(g.camera().fov * Math.PI / 360); for (const o of holders.values()) o.traverse(t => { if (t.name === 'dot') dotted(t); else if (t.name === 'name') sized(t); }); fine.value = 1 / g.renderer().getPixelRatio(); overlay(); frames++;
      if (frames > 1 && !((fading || stirred) && !swift) && !ticking && !holding && performance.now() > till) { sleep(); return; }
      if (sparing && !holding && frames) { doze(); return; }
      loop = requestAnimationFrame(watch);
    }
    let holding = false;
    box.addEventListener('pointerdown', () => { holding = true; clearTimeout(nap); nap = 0; box.focus({ preventScroll: true }); wake(); }, true);
    for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (holding) { holding = false; wake(900); } }, true);
    let asked = 0, down = null;
    box.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch' || asked) return; asked = requestAnimationFrame(() => { asked = 0; aim(find(e)); }); }); box.addEventListener('pointerleave', () => { cancelAnimationFrame(asked); asked = 0; aim(null); });
    /* A press that did not turn the map picks a step, or keeps a line lit until the next press. */
    box.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }); box.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const f = find(e); aim(f && !f.step && tag(f) !== tag(held) ? f : null, true); if (f?.step) onPick(f.step); });
    box.addEventListener('keydown', e => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], all = [...nodes.keys()], at = all.indexOf(hover?.step);
      if (by) { e.preventDefault(); aim(ofStep(all[at < 0 ? 0 : (at + by + all.length) % all.length])); } else if (e.key === 'Enter' && hover?.step) onPick(hover.step); else if ('+=-0'.includes(e.key)) zoomTo(e.key === '0' ? 1 : view.zoom * (e.key === '-' ? 1 / 1.4 : 1.4)); else if (e.key === 'Escape') { aim(null, true); aim(null); }
    });
    box.addEventListener('blur', () => aim(null));
    new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) wake(); else sleep(); }).observe(box);
    /* The ring that breathes around the step being worked on is a plain page element laid over the map. The browser moves it by itself, so the map can stand still while the model thinks. */
    let ring = null, working = null;
    const onScreen = (x, y, z) => { const p = g.graph2ScreenCoords(x, y, z), e = g.camera().matrixWorldInverse.elements, deep = -(e[2] * x + e[6] * y + e[10] * z + e[14]); return { x: p.x, y: p.y, px: box.clientHeight / 2 / Math.tan(g.camera().fov * Math.PI / 360) / Math.max(1, deep) }; };
    const at = (p, size) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) scale(${(size * slim.value * p.px / 100).toFixed(4)})`;
    function overlay() {
      const n = nodes.get(working), there = n && n.x !== undefined;
      if (!there) { ring?.el.remove(); ring = null; }
      else {
        const p = onScreen(n.x, n.y, n.z), steps = calm() ? [{ transform: at(p, 24.3), opacity: .6 }, { transform: at(p, 24.3), opacity: .6 }] : [{ transform: at(p, 12.9), opacity: 1 }, { transform: at(p, 40.6), opacity: 0 }], as = JSON.stringify(steps);
        if (!ring) { const el = make('i', 'vring'); el.style.cssText = 'width:100px;height:100px;border-width:5px'; box.append(el); ring = { el, move: el.animate(steps, { duration: 1300, iterations: Infinity }) }; }
        else if (ring.as !== as) ring.move.effect.setKeyframes(steps);
        ring.as = as;
      }
    }
    /* How much of the pathways to show: 1 is all of them, 0 only the thought and what is pointed at. */
    let share = 1, lit = null;
    /* The library places the steps and turns the view. It draws no links, and what is under the pointer is worked out here. */
    g.backgroundColor('rgba(0,0,0,0)').showNavInfo(false).enableNodeDrag(false).enablePointerInteraction(false).nodeThreeObject(paint).linkVisibility(false)
      .warmupTicks(300).cooldownTicks(2).d3AlphaDecay(.05)
      .onEngineTick(() => { if (glide) dirty = true; slide(); })
      .onEngineStop(() => { hold(); if (loose) { loose = false; lay(); restrand(); ease(1); } dirty = true; ticking = false; frames = 0; places++; if (refit || calm() && moved) { framed(frame([...nodes.values()])); if (refit) view.jump(); wake(); } refit = moved = false; });
    let loose = false;
    /* Every pathway aims for the same length, and pulls towards it as hard as it is strong. Steps push each other apart,
       so weak pathways give way and end up longer or shorter. Only learning moves a step, never the hand. */
    const LENGTH = 60, pull = l => l.weight ** 3, hold = () => nodes.forEach(n => { n.fx = n.x; n.fy = n.y; n.fz = n.z; }), free = () => nodes.forEach(n => { delete n.fx; delete n.fy; delete n.fz; });
    g.d3Force('charge').strength(-90);
    g.d3Force('link').distance(LENGTH).strength(pull);
    for (const [k, f] of [['x', L.forceX], ['y', L.forceY], ['z', L.forceZ]]) g.d3Force(k, f(0).strength(.06));
    /* When the map has learned enough to shift, the new places are worked out in one go and the steps then glide there.
       The glide takes the same time on any computer, so a slow one draws fewer frames of it and not a longer glide. */
    const GLIDE = 2200, SHIFT = .05, REST = 6000, FADE = 250; let movedAt = -REST, waiting = null; let glide = null;
    const soft = t => t * t * (3 - 2 * t);      // starts and ends gently
    function settle() {
      const all = [...nodes.values()].map(({ id, x, y, z }) => x === undefined ? { id } : { id, x, y, z }); L.forceSimulation(all, 3).stop().alphaDecay(.05)
        .force('link', L.forceLink([...placed].map(([id, p]) => { const [source, target] = id.split('>'); return { source, target, p }; }).filter(l => nodes.has(l.source) && nodes.has(l.target))).id(n => n.id).distance(LENGTH).strength(l => l.p))
        .force('charge', L.forceManyBody().strength(-90)).force('center', L.forceCenter()).force('x', L.forceX(0).strength(.06)).force('y', L.forceY(0).strength(.06)).force('z', L.forceZ(0).strength(.06)).tick(120);
      glide = { start: performance.now(), ends: 2, way: all.map(to => { const n = nodes.get(to.id); if (n.x === undefined) Object.assign(n, { x: to.x, y: to.y, z: to.z }); return { n, from: [n.x, n.y, n.z], to: [to.x, to.y, to.z] }; }) };
      hold(); { const to = new Map(all.map(n => [n.id, [n.x, n.y, n.z]])); lay(id => to.get(id) ?? place(id)); } glide.eye = [base, frame(all)];
    }
    function slide() {
      if (!glide) return;
      const t = Math.min(1, (performance.now() - glide.start) / GLIDE), k = soft(t);
      for (const { n, from, to } of glide.way) [n.x, n.y, n.z] = [n.fx, n.fy, n.fz] = from.map((a, i) => a + (to[i] - a) * k);      // x too, so that a step that left halfway comes back where it should be
      /* The view moves along with the steps. */
      framed({ m: glide.eye[0].m.map((v, i) => v + (glide.eye[1].m[i] - v) * k), d: glide.eye[0].d + (glide.eye[1].d - glide.eye[0].d) * k });
      if (t === 1 && !glide.ends--) { glide = null; g.cooldownTicks(0); }
    }
    /* Where the map is seen from: camera.js. The hand turns it, which ends Follow until its button is pressed again. */
    const controls = g.controls(); controls.enableZoom = controls.enablePan = false; let base = { m: [0, 0, 0], d: 300 }, places = 0, trail = [];
    const view = ThoughtCamera.on({ camera: g.camera(), controls, aspect: () => box.clientWidth / box.clientHeight, calm }), framed = f => { base = f; view.frame(f.m, f.d); }, tellLook = () => looked(view.zoom, view.auto);
    function zoomTo(z) { view.zoomTo(z); tellLook(); wake(); } function follow(yes) { view.follow(yes); tellLook(); wake(); }
    /* The picture may be wider than the free part of the map. Everything keeps to the free part, and only the drawing runs on behind the thread. */
    let across = 0;
    function eye() {
      const cam = g.camera(), w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; const full = wide();
      if (Math.abs(cam.aspect - w / h) > 1e-6 || across !== full) { across = full; cam.setViewOffset(w, h, 0, 0, full, h); }
      const moving = view.step(performance.now(), { key: trail.join() + places, points: trail.filter(id => nodes.has(id)).map(place) }, swift); reach.value = base.d / view.zoomed; slim.value = 1 / view.zoomed; return moving;
    }
    /* The wheel scrolls the page until the map has been clicked. Two fingers on a trackpad or a screen always zoom. */
    box.addEventListener('wheel', e => { if (!e.ctrlKey && document.activeElement !== box) return; e.preventDefault(); zoomTo(view.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015))); }, { passive: false });
    const fingers = new Map(), apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }; let spread = 1;
    box.addEventListener('pointerdown', e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) spread = apart() / view.zoom; }, true);
    box.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) zoomTo(apart() / spread); else if (view.auto && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) follow(false); }, true);
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => fingers.delete(e.pointerId), true);
    /* Turn-proof: the whole map stays in the frame from any side. */
    function frame(places) {
      const at = places.filter(n => nodes.get(n.id).known), all = at.length > 2 ? at : places, mid = k => all.reduce((a, n) => a + n[k], 0) / all.length, m = [mid('x'), mid('y'), mid('z')];
      const far = Math.max(40, ...all.map(n => Math.hypot(n.x - m[0], n.y - m[1], n.z - m[2]))) + 22, d = far / Math.sin(g.camera().fov * Math.PI / 360) / Math.min(1, box.clientWidth / box.clientHeight);
      return { m, d: d * .8 };
    }
    const size = () => { if (box.clientWidth) { g.width(wide()).height(box.clientHeight); if (laid && !glide) framed(frame([...nodes.values()])); nodes.forEach(paint); wake(200); } };
    const sizes = new ResizeObserver(size); sizes.observe(box); size();
    /* Where steps belong depends on how hard each pathway pulls. When the queue compares two sides, their maps take turns on the page,
       so the places come from both together. The steps then stay where they are while the sides alternate, and only the links change. */
    const sides = new Map(), away = new Map();
    function pulls(s) {
      const job = k => typeof k === 'string' ? k.split('|')[0] : k; for (const k of sides.keys()) if (job(k) !== job(s.key)) sides.delete(k);
      sides.set(s.key, new Map([...links].map(([id, l]) => [id, pull(l)])));
      const mean = new Map(); for (const side of sides.values()) for (const [id, p] of side) mean.set(id, (mean.get(id) ?? 0) + p / sides.size); return mean;
    }
    /* The patterns in how the map thinks, from its count of which pathways it took for which wording. In a queue, from all sides of the job.
       Looked for again at most once every few seconds, starting from the last ones, so each keeps its colour. */
    const tallies = new Map(); let foundAt = -REST, foundFor = null;
    function habits(s) {
      if (!s.taken) { if (!tallies.size || tallies.delete(s.key) && !tallies.size) { patterns = []; foundFor = null; } return; } for (const k of tallies.keys()) if (!sides.has(k)) tallies.delete(k);
      if (!tallies.size) { patterns = []; foundAt = -REST; foundFor = null; } tallies.set(s.key, s.taken);
      if (foundFor === s.count || s.running && performance.now() - foundAt < REST) return; foundFor = s.count; foundAt = performance.now();
      let all = s.taken; if (tallies.size > 1) { all = {}; for (const t of tallies.values()) for (const k in t) all[k] = (all[k] ?? 0) + t[k]; }
      patterns = ThoughtPatterns.name(ThoughtPatterns.find(all, patterns), s.kinds, patterns); if (only >= patterns.length) only = null;
    }
    /* Strands ease towards the truth: what is drawn (seen) follows what is true (goal), quickly at first and then gently.
       In a fast run each redraw takes them part of the way, because extra redraws would slow the run down. */
    let fading = false, swift = false, eased = 0;
    function begin(first, quick) {
      if (first || calm()) ease(1); else if (quick) ease(.35); else { if (!fading) eased = performance.now() - 100; fading = true; step(); }
    }
    function step() { const now = performance.now(), past = now - eased; if (past >= 100) { eased = now; ease(1 - Math.exp(-Math.min(past, 200) / FADE)); } }
    /* Something large goes no faster than MOST at a time, so a slow computer never shows a thin line turn thick at once. */
    const MOST = .9;
    function ease(part) {
      fading = false;
      const near = (o, name, to) => { const was = o[name] ?? 0; if (Math.abs(to - was) < .02 || part === 1) o[name] = to; else { o[name] = was + Math.sign(to - was) * Math.min(MOST, Math.abs(to - was) * part); fading = true; } };
      for (const [key, st] of strands) { const was = st.seen; near(st, 'seen', st.goal); if (st.seen !== was) dirty = changed = true; if (!st.goal && !st.seen) strands.delete(key); }
    }
    /* The library is told only when a step or a pathway came or went, or something has to move. */
    function hand(moving, jump) {
      const as = [...nodes.keys()].join() + '/' + [...links.keys()].join();
      if (!moving && as === linksAs) return; linksAs = as; ticking = changed = true;
      g.warmupTicks(jump ? 300 : 0).cooldownTicks(glide ? Infinity : moving ? 2 : 0).graphData({ nodes: [...nodes.values()], links: [...links.values()] });
    }
    function draw(s) {
      const first = mapKey === null; mapKey = s.key;
      const seen = new Set();
      for (const l of s.links) { seen.add(l.from); seen.add(l.to); }
      for (const t of s.nodes) { const n = nodes.get(t.id) || away.get(t.id) || { id: t.id }; Object.assign(n, { state: null, blur: 0, picked: false }, t, { known: seen.has(t.id) }); nodes.set(t.id, n); away.delete(t.id); }
      for (const [id, n] of nodes) if (!s.nodes.some(t => t.id === id)) { nodes.delete(id); away.set(id, n); }      // it finds its old place if it comes back
      const next = new Map();
      for (const l of s.links) { const id = l.from + '>' + l.to; if (l.from === l.to || !nodes.has(l.from) || !nodes.has(l.to)) continue; next.set(id, Object.assign(links.get(id) || { id, source: l.from, target: l.to }, l)); }
      const grown = [...nodes.values()].some(n => n.x === undefined);
      links = next;
      /* The layout follows the map: once pathway strengths have shifted enough to matter, steps glide to where they now belong. */
      const now = pulls(s); let off = 0, all = 0; for (const id of new Set([...now.keys(), ...placed.keys()])) { const p = now.get(id) ?? 0; all += p; off += Math.abs(p - (placed.get(id) ?? 0)); }
      const due = off > Math.max(.15, all * SHIFT), left = s.running ? movedAt + (s.sparing ? 4 : 1) * REST - performance.now() : 0, shifted = due && left <= 0;
      clearTimeout(waiting); if (due && !shifted) waiting = setTimeout(() => { if (!shut) draw(s); }, left);      // during a run at most one glide every few seconds. When the run ends, the last one comes at once, so nothing moves later
      if (shifted) movedAt = performance.now();
      const moving = first || grown || shifted, jump = moving && (first || calm());
      if (moving) { refit ||= first; moved = true; placed.clear(); now.forEach((p, id) => placed.set(id, p)); }
      lit = s.lit ? links.get(s.lit) ?? null : null; ways = s.ways; peek = null; trail = s.trail.filter((id, i, all) => all.lastIndexOf(id) === i);
      if (s.lit !== wasLit) { wired = !!lit && !s.fast; if (wired) wire.send(s.share, s.ms); } habits(s);
      /* A step that left is only emptied. It keeps its holder, because the library still hangs on to it if the step is back at once. */
      for (const [id, h] of holders) if (!nodes.has(id) && h.as) { strip(h); h.as = null; }
      if (jump) { glide = null; free(); loose = true; } else if (moving) settle(); else if (!loose && laid && [...nodes.values()].some(n => !laid.ids.has(n.id))) lay();
      restrand(); marks(); nodes.forEach(paint); { const now = [...links.values()].filter(l => l.route).map(l => l.id).join() + '/' + s.lit + '/' + tag(pointed()) + '/' + share + '/' + only + '/' + coat + '/' + ways.map(tag2) + '/' + trail; if (now !== wasLook) { wasLook = now; dirty = changed = true; } } tell();
      swift = s.fast; sparing = s.sparing; begin(first, swift); { const was = stirred; soup.set(s.hormones, s.running); stir(); if (stirred || was) changed = true; } hand(moving, jump);
      working = s.working ?? null;
      wasLit = s.lit; if (changed) { changed = false; wake(); } else overlay();   // a new word in the thread changes nothing here
    }
    return { draw, zoomTo, follow, get zoom() { return view.zoom; }, tint(id) { const k = owner(id); return k === null ? null : `var(--${TINTS[k]})`; }, peek(w) { peek = w; marks(); nodes.forEach(paint); dirty = true; changed = false; wake(); }, show(x) { share = x; }, only(k) { only = k; }, get patterns() { return patterns; }, recolour() { c = colours(box); tones = {}; soup.recolour(); coat++; }, pause() { shut = true; sleep(); }, resume() { shut = false; size(); wake(); }, graph: g };
  }

  /* ---------- joining a page ---------- */
  const HORMONES = { blame: ['Blame', 'this step helped lead to a wrong answer'], comfort: ['Comfort', 'this step helped lead to a right answer'] };
  function legend(has) {
    const flake = id => { const i = make('i', 'flake'); i.style.setProperty('--tint', `var(--${id})`); return i; }, line = (...parts) => { const s = make('span'); s.append(...parts); return s; };
    return [line(make('b', '', 'Hormones')), ...has.map(id => line(flake(id), `${HORMONES[id][0]}: ${HORMONES[id][1]}`)), line('More rings mean more of it, and it fades as the map thinks on')];
  }
  /* The hormones on the 2D map: lines of equal strength around the steps that hold the most, like the height lines of a hill. Where there is little in all, there are fewer lines. held: { blame: { step: 0 to 1 } }. */
  const RINGS = [.4, .55, .7, .85], CELL = 10;
  function isolines(box, nodes) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'viso'); svg.setAttribute('aria-hidden', 'true'); box.prepend(svg); let drawn = '';
    return held => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const as = w + 'x' + h + Object.entries(held).map(([k, all]) => k + Object.entries(all).filter(x => x[1] > .02).map(([id, v]) => id + Math.round(v * 50))).join(); if (as === drawn) return; drawn = as; svg.replaceChildren();
      const W = Math.ceil(w / CELL) + 1, H = Math.ceil(h / CELL) + 1;
      for (const kind in held) {
        const field = new Float32Array(W * H), top = Math.max(.15, ...Object.values(held[kind])); let any = false;
        for (const id in held[kind]) {
          const v = held[kind][id], n = nodes[id]; if (!(v > .02) || !n?.offsetWidth) continue; any = true; const cx = n.offsetLeft, cy = n.offsetTop;      // the page centres each button on its place
          const across = Array.from({ length: W }, (_, i) => Math.exp(-((Math.max(0, Math.abs(i * CELL - cx) - n.offsetWidth / 2 + 14) / 34) ** 2) / 2)), down = Array.from({ length: H }, (_, j) => v * Math.exp(-((Math.max(0, Math.abs(j * CELL - cy) - n.offsetHeight / 2 + 14) / 34) ** 2) / 2));
          for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) field[j * W + i] = Math.max(field[j * W + i], across[i] * down[j]);
        }
        if (!any) continue; const g = document.createElementNS(NS, 'g'); g.style.color = `var(--${kind})`; svg.append(g);
        window.isoLines().size([W, H]).smooth(true).thresholds(RINGS.map(x => x * top))(field).forEach((r, i) => {
          const d = r.coordinates.map(p => p.map(q => 'M' + q.map(([x, y]) => `${((x - .5) * CELL).toFixed(1)},${((y - .5) * CELL).toFixed(1)}`).join('L') + 'Z').join('')).join(''); if (!d) return;
          const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('stroke-width', 1.1 + i * .2); g.append(e);
        });
      }
    };
  }
  function attach({ redraw = () => draw(), map, thread, state, onPick, plain = false, paced = null, lib = 'lib3d' }) {
    document.head.append(make('style', '', CSS));
    const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('thought-views-' + k); localStorage.setItem('thought-views-' + k, v); } catch { return null; } };
    let mapMode = '2D', solid = null, broken = false;
    const flatMap = map.flat, box3 = make('div'); box3.id = 'web3d'; box3.setAttribute('role', 'application'); box3.tabIndex = 0; box3.setAttribute('aria-label', 'The map of steps in three dimensions. Arrow keys go from step to step, Enter picks one, Escape goes back. The 2D view holds the same steps as buttons.');
    const HINT = 'Each colour is a pattern in how this map thinks. The thought wears the full colours. Other steps are where the lines end: point at one, or use the arrow keys, to see it. Drag to turn the map. Click once, then scroll to zoom. Follow turns the map so that the last four steps are easy to see, until you turn it yourself.', hint = make('p', 'vhint', HINT);
    /* In 3D, the thread moves into the window of the map. In 2D it goes back to its own place. */
    const win = make('div', 'vwin vhide'), frame = make('div', 'vframe'), side = thread.lines.closest('section'), home = side.parentElement; flatMap.after(win); win.append(frame); frame.append(box3);
    const zoom = make('div', 'vzoom'), knob = (words, title, act, cls = '') => { const b = make('button', cls, words); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.onclick = act; zoom.append(b); return b; }; zoom.setAttribute('role', 'group'); zoom.setAttribute('aria-label', 'View of the map'); frame.append(zoom);
    knob('−', 'Zoom out', () => solid?.zoomTo(solid.zoom / 1.4)); const whole = knob('100%', 'Show the whole map', () => solid?.zoomTo(1), 'wide'); knob('+', 'Zoom in', () => solid?.zoomTo(solid.zoom * 1.4)); const auto = knob('Follow', 'Follow the last four steps', () => solid?.follow(auto.getAttribute('aria-pressed') !== 'true'), 'wide'); auto.setAttribute('aria-pressed', String(!calm()));
    const looked = (z, on) => { whole.textContent = Math.round(z * 100) + '%'; auto.setAttribute('aria-pressed', String(on)); };
    /* How thick the lines in 3D are, from hidden to thick. The middle is the usual thickness. The pathway in use always shows, so the thinking can be followed. */
    const USUAL = .2, thickness = v => v <= 50 ? v / 50 * USUAL : USUAL + (v - 50) / 50 * (1 - USUAL);
    const many = make('div', 'vlinks'), slide = make('input'), name = make('label', '', 'Lines'); Object.assign(slide, { type: 'range', id: 'linkshare', min: 0, max: 100, step: 5, value: keep('lines') ?? 50 }); name.htmlFor = 'linkshare';
    const thinned = () => { slide.setAttribute('aria-valuetext', +slide.value ? Math.round(thickness(+slide.value) / USUAL * 100) + '%' : 'Hidden'); solid?.show(thickness(+slide.value)); };
    slide.oninput = () => { thinned(); draw(); }; slide.onchange = () => keep('lines', slide.value); many.append(name, 'Hidden', slide, 'Thick');
    /* What the colours mean. Only for the hormones the map has now; a new one needs a line in HORMONES and its colour in the page. */
    const hormones = make('div', 'key vhormones vhide'), flatKey = map.flat.closest('section').querySelector('.key'); /* One button for each pattern, always six places, so nothing on the page moves when patterns are found or renamed. */
    const legend3 = make('div', 'vpatterns'), keys = TINTS.map((t, i) => { const b = make('button'), swatch = make('i'), words = make('span'); swatch.style.setProperty('--tint', `var(--${t})`); b.type = 'button'; b.append(swatch, words); b.onclick = () => { alone = alone === i ? null : i; solid?.only(alone); draw(); }; legend3.append(b); return { b, words }; }); let alone = null;
    legend3.setAttribute('role', 'group'); legend3.setAttribute('aria-label', 'Patterns in how the map thinks');
    const named = () => { const found = solid?.patterns ?? []; if (alone >= found.length) alone = null; keys.forEach(({ b, words }, i) => { const name = found[i]?.name ?? 'Not found yet'; if (words.textContent !== name) words.textContent = b.title = name; b.disabled = !found[i]; b.setAttribute('aria-pressed', String(alone === i)); }); };
    win.after(legend3, many, hint); flatKey.before(hormones); thread.lines.classList.toggle('plain', plain);
    /* The ways each step could have gone, as twigs on its line. */
    let twigs = keep('twigs') !== 'off'; { const tick = make('label', 'tick'), b = make('input'); b.type = 'checkbox'; b.id = 'twigs'; b.checked = twigs; b.onchange = () => { twigs = b.checked; keep('twigs', twigs ? 'on' : 'off'); again(true); }; tick.append(b, 'Branches'); thread.head.append(tick); }
    /* How long one step takes when nothing but the page itself sets the pace. */
    const EVERY = [6000, 3500, 2200, 1100, 500, 200], pace = make('input'); Object.assign(pace, { type: 'range', id: 'pace', min: 0, max: EVERY.length - 1, step: 1, value: keep('pace') ?? 2 });
    { const row = make('div', 'vlinks'), name = make('label', '', 'Speed'); name.htmlFor = 'pace'; const told = () => pace.setAttribute('aria-valuetext', `${EVERY[pace.value] / 1000} seconds a step`); told(); pace.oninput = told; pace.onchange = () => keep('pace', pace.value); row.append(name, 'Slow', pace, 'Fast'); if (paced) thread.head.after(row); }
    function feed(s) {
      const writing = thread.lines.querySelector('.now'), tone = solid && mapMode === '3D' && s.web.lit ? solid.tint(s.web.lit) ?? 'var(--ink)' : null; if (writing && tone) writing.style.setProperty('--own', tone);
      for (const { n, link, ways } of s.lines) {
        const li = thread.lines.querySelector('#line' + n), body = li?.lastElementChild; if (!body) continue; const own = solid && mapMode === '3D' ? solid.tint(link) ?? 'var(--ink)' : null; if (own) li.style.setProperty('--own', own); if (!twigs) continue;
        for (const w of ways(li.classList.contains('open') ? Infinity : 3)) {
          const b = make('button', 'vtwig'), tint = solid && mapMode === '3D' ? solid.tint(w.from + '>' + w.to) : null, words = w.would ? `${w.name}: ${w.would}` : w.name; b.type = 'button'; b.title = words; b.setAttribute('aria-label', 'Could have been ' + words); if (tint) b.style.setProperty('--twig', tint);
          b.innerHTML = `<svg viewBox="0 0 34 28" aria-hidden="true"><path d="M10 28C10 15 16 14 32 14" stroke-width="${(1 + limit(w.weight) * 2.5).toFixed(1)}"/></svg>`; b.append(make('span', '', words));
          const show = on => { if (mapMode === '3D') solid?.peek(on ? w : null); else s.spot(w.to)?.classList.toggle('vpeek', on); }; b.onpointerenter = b.onfocus = () => show(true); b.onpointerleave = b.onblur = () => show(false); body.append(b);
        }
      }
    }
    const show = () => {
      const deep = mapMode === '3D', one = deep && !broken; flatMap.classList.toggle('vflat', deep)   /* hidden but still measured, because the page keeps drawing it */; win.classList.toggle('vhide', !one); hint.classList.toggle('vhide', !deep); for (const e of [many, legend3]) e.classList.toggle('vhide', !one); flatKey.classList.toggle('vhide', deep);
      home.classList.toggle('vone', one); const to = one ? win : home; if (side.parentElement !== to) to.append(side);
    };
    function open3d() {
      if (solid) { solid.resume(); return; }
      if (!window.Lib3D) { const s = make('script'); s.textContent = document.getElementById(lib).textContent; document.head.append(s); }   // read only when first wanted, so the page opens as fast as before
      try { solid = web3d(box3, window.Lib3D, onPick, { say: words => { hint.textContent = words ?? HINT; }, look: looked, wide: () => side.getBoundingClientRect().left > box3.getBoundingClientRect().left + 10 ? win.clientWidth : box3.clientWidth }); thinned(); } catch (e) { solid = null; hint.textContent = 'This browser could not start 3D drawing, so only the 2D map is available here.'; broken = true; show(); console.warn(e); }
    }
    map.head.append(switcher(['2D', '3D'], 'How to view the map', mapMode, m => { mapMode = m; show(); if (m === '3D') open3d(); else solid?.pause(); draw(); }));
    /* One plain description of the current moment, from which both views draw. */
    function draw() {
      const s = state(); if (!s) return;
      const has = (s.hormones ?? []).join(); if (has !== hormones.dataset.has) { hormones.dataset.has = has; hormones.classList.toggle('vhide', !has); hormones.replaceChildren(...(has ? legend(s.hormones) : [])); }
      if (mapMode === '3D' && solid) { solid.draw({ ...s.web, ways: twigs ? s.web.ways : [], ms: Math.min(1800, paced?.() ? EVERY[pace.value] * .85 : 1800) }); named(); }
      if (paced) pace.disabled = !paced(); pace.parentElement.title = pace.disabled ? 'The language model sets the pace' : ''; feed(s);
    }
    const again = page => { if (page === true) { redraw(); return; } solid?.recolour(); draw(); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
    const themes = new MutationObserver(again); themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    show();
    return { draw, get pace() { return EVERY[pace.value]; }, get solid() { return solid; } };
  }

  /* ---------- the page itself ---------- */
  /* Reads the page's own functions and hands both views what they draw. Its element ids are web, mapname, thread and hthread. */
  function join({ plain, paced, redraw, blame = () => null, find, awake, linkIds, linkPull, noiseFor, map, th, shown, options, restedOn, picked, onPick, nodes = {}, taken = m => m.taken, fast = () => false, sparing = () => false, running = fast, mapId = map, would = () => undefined, kinds = () => ({}) }) {
    const nameOf = id => id === 'start' ? 'The question' : find(id)?.name ?? 'A pattern since dropped', short = s => s.length > 23 ? s.slice(0, 22).trimEnd() + '…' : s, $ = id => document.getElementById(id);
    /* How unsure a choice was: the luck it was allowed, which is 1 minus the strongest link possible there.
       Where a step ran several times, how much the runs disagreed (hop.blur) is used instead. */
    const unsure = h => (h.runs ?? 2) > 1 && h.blur !== undefined ? h.blur : (h.options.length < 2 ? 0 : noiseFor(Math.max(...h.options.map(o => o.strength))));
    /* The other ways a step could have gone, strongest first, and the share of the pull that the chosen one won against the three shown. */
    const others = (opts, chosen, from) => opts.filter(o => o.id !== chosen && o.id !== from).map(o => ({ from, to: o.id, name: nameOf(o.id), weight: o.strength, said: o.sentence })), won = (opts, chosen, from) => { const own = opts.find(o => o.id === chosen)?.strength ?? 0, all = own + others(opts, chosen, from).slice(0, 3).reduce((a, w) => a + w.weight, 0); return all ? own / all : 1; };
    let rings = null; const head = make('div', 'head'); $('hthread').replaceWith(head); head.append(make('h2', '', 'Thread')); head.firstChild.id = 'hthread';
    return attach({
      onPick, plain, paced, redraw, map: { head: $('mapname').parentElement, flat: $('web') }, thread: { head, lines: $('thread') },
      state() {
        const m = map(), t = th(), now = shown(), route = new Set(), blurs = {};
        t.hops.slice(0, now.upto + (now.chosen ? 1 : 0)).forEach(h => { route.add(h.link); blurs[h.link.split('>')[1]] = unsure(h); });
        if (now.link) route.add(now.link);
        const used = new Set([...route].flatMap(l => l.split('>'))), last = now.chosen ?? t.last, hurt = blame(), held = {}, parts = {};
        for (const l in hurt?.now) { const id = l.split('>')[1]; parts[id] = Math.max(parts[id] ?? 0, hurt.now[l]); }
        /* What each step holds of each hormone now, where 1 is one thought's full share. In 2D it shows as rings around the step (most is as much as a step can hold), in 3D as the soup. */
        for (const kind in hurt?.left ?? {}) { held[kind] = {}; for (const { id } of awake()) held[kind][id] = hurt.left[kind](id); }
        const left = id => (held.blame?.[id] ?? 0) / (hurt?.most ?? 1); rings ??= isolines($('web'), nodes); rings(Object.fromEntries(Object.entries(held).map(([k, all]) => [k, Object.fromEntries(Object.entries(all).map(([id, v]) => [id, v / hurt.most]))])));
        /* In 2D, an orange glow behind the button says that the choice was unsure. */
        for (const id in nodes) { const glow = blurs[id] ? `0 0 ${Math.round(blurs[id] * 22)}px ${Math.round(blurs[id] * 5)}px color-mix(in srgb,var(--hot) 55%,transparent)` : ''; if (nodes[id].glow !== glow) nodes[id].style.boxShadow = nodes[id].glow = glow; }
        /* The newest pathway stays lit while the next step is being chosen, and while a step follows itself, which goes nowhere on the map. */
        const way = t.hops.slice(0, now.upto + (now.chosen && !now.link ? 1 : 0)).map(h => h.link).concat(now.link ?? []), hop = now.link ? null : t.hops[now.chosen ? now.upto : t.hops.length - 1], lit = way.findLast(l => l.split('>')[0] !== l.split('>')[1]) ?? null, trail = way.flatMap((l, i) => i ? l.split('>')[1] : l.split('>'));
        return {
          hormones: Object.keys(held), spot: id => nodes[id],
          lines: t.hops.map(h => { const [from, to] = h.link.split('>'); return { n: h.line, link: h.link, ways: most => others(h.options, to, from).slice(0, most).map(w => ({ ...w, would: w.said ?? would(w.to, t.lines.slice(0, h.line - 1)) })) }; }),
          web: {
            key: mapId(), taken: taken(m), hormones: held, count: m.puzzlesSeen, kinds, fast: fast(), sparing: sparing(), running: running(), lit, trail, share: hop ? won(hop.options, ...hop.link.split('>').reverse()) : now.chosen ? won(now.opts, now.chosen, now.from) : 1, ways: now.link || !now.chosen ? others(now.opts, now.chosen, now.from).slice(0, 3) : others(hop.options, ...hop.link.split('>').reverse()).slice(0, 3), working: now.link ? now.chosen : null,
            nodes: ['start', ...awake().map(x => x.id)].map(id => ({
              id, name: short(nameOf(id)), blur: blurs[id] ?? 0, picked: picked() === id,
              tip: id === 'start' ? 'Every thought starts from the question.' : (find(id).kind === 'grown' ? 'Grown by this map. ' : '') + find(id).text + (blurs[id] ? ` Blur ${blurs[id].toFixed(2)}.` : '') + (parts[id] > .02 ? ` Blamed for the last answer: ${Math.round(parts[id] * 100)}% of the most.` : '') + (left(id) > .02 ? ` Blame still lingering: ${Math.round(left(id) * 100)}% of the most it can hold.` : ''),
              state: id === last && id !== 'start' ? 'chosen' : used.has(id) ? 'used' : now.opts.some(o => o.id === id) ? 'possible' : null })),
            links: linkIds().map(i => m.links[i]).filter(l => l && !l.cut && (l.uses || route.has(l.from + '>' + l.to))).map(l => ({
              from: l.from, to: l.to, weight: linkPull(l), route: route.has(l.from + '>' + l.to), mine: picked() === l.from,
              tip: `${nameOf(l.from)} to ${nameOf(l.to)}: ${linkPull(l).toFixed(2)}, ${l.wins} right of ${l.uses}` }))
          }
        };
      }
    });
  }
  return { attach, join, web3d };
})();
