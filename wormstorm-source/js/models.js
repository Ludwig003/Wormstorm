/* =====================================================================
   models.js : procedural 3D models of the three Worm-Tank classes.
   Local frame for every part: +Z = forward (direction of travel), +Y = up.
   - buildHead()     tank hull + independently rotating turret
   - segmentGeos()   one tail segment, merged per material (for instancing)
   - buildTip()      armored tail tip (spike / spiked ram / drill)
   - buildShowcase() a posed "cobra" worm for the menu and garage
   ===================================================================== */
'use strict';

const Models = (() => {
  /* ---------- materials ---------- */
  /* Hex colours are written in sRGB; r128 expects linear values, so convert
     (otherwise every paint looks washed out). */
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  function mat(kind, color) {
    const m = matRaw(kind, color);
    m.color.convertSRGBToLinear(); m.userData.lin = true;
    return m;
  }
  function matRaw(kind, color) {
    switch (kind) {
      case 'primary': return new THREE.MeshStandardMaterial({ color, map: Tex('panel'), metalness: 0.35, roughness: 0.45 });
      case 'accent': return new THREE.MeshStandardMaterial({ color, map: Tex('panel'), metalness: 0.35, roughness: 0.4 });
      case 'glow': { const m = new THREE.MeshBasicMaterial({ color }); m.toneMapped = false; return m; }
      case 'dark': return new THREE.MeshStandardMaterial({ color: color ?? 0x2b2e33, metalness: 0.55, roughness: 0.5, envMapIntensity: 0.6 });
      case 'rubber': return new THREE.MeshStandardMaterial({ color: color ?? 0xffffff, map: Tex('tread'), metalness: 0.15, roughness: 0.85 });
      case 'stripe': return new THREE.MeshStandardMaterial({ color: color ?? 0xffffff, map: Tex('stripes'), metalness: 0.4, roughness: 0.45 });
      case 'metal': return new THREE.MeshStandardMaterial({ color: color ?? 0x7d858c, metalness: 0.85, roughness: 0.32 });
    }
  }
  /** Bakes a transform into a geometry clone: lets parts be merged later. */
  function bake(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m); return g;
  }
  const H = Math.PI / 2;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
  const zcyl = (rt, rb, h, s = 16) => bake(cyl(rt, rb, h, s), 0, 0, 0, H);           // axis along Z
  const tor = (r, t, rs = 8, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts);      // ring around Z
  const sph = (r, ws = 18, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
  const cone = (r, h, s = 10) => new THREE.ConeGeometry(r, h, s);

  /* ---------- tail segment geometry per class (merged per material key) ---------- */
  const segCache = {};
  function segmentGeos(cls) {
    if (segCache[cls]) return segCache[cls];
    const glb = bodyModel(cls, 'seg');
    if (glb) { const g = glb.g.clone(); g.scale(GS * 0.95, GS, GS); g.rotateY(Math.PI); g.computeBoundingSphere(); return (segCache[cls] = { model: g }); }   // closed face toward the camera behind
    const P = { primary: [], accent: [], glow: [], dark: [], rubber: [] };
    if (cls === 'speedy') {               // sleek armored tube, red plates, cyan bands
      P.primary.push(bake(zcyl(0.72, 0.72, 0.9, 18)));
      P.glow.push(bake(tor(0.74, 0.06, 6, 22), 0, 0, 0.4));
      P.accent.push(bake(box(0.55, 0.14, 0.72), 0, 0.68, 0));
      P.accent.push(bake(box(0.14, 0.42, 0.6), 0.7, 0, 0), bake(box(0.14, 0.42, 0.6), -0.7, 0, 0));
      P.glow.push(bake(box(0.05, 0.06, 0.55), 0.79, 0.1, 0), bake(box(0.05, 0.06, 0.55), -0.79, 0.1, 0));
    } else if (cls === 'heavy') {         // boxy armor block with tank treads and spikes
      P.primary.push(bake(box(1.4, 1.0, 0.98), 0, 0.05, 0));
      P.primary.push(bake(box(1.1, 0.25, 0.85), 0, 0.62, 0, 0.08));
      P.rubber.push(bake(box(0.36, 0.92, 1.06), 0.86, -0.02, 0), bake(box(0.36, 0.92, 1.06), -0.86, -0.02, 0));
      P.dark.push(bake(cone(0.15, 0.5, 6), 0, 0.98, 0), bake(cone(0.12, 0.4, 6), 0.55, 0.78, 0, 0, 0, -0.6), bake(cone(0.12, 0.4, 6), -0.55, 0.78, 0, 0, 0, 0.6));
      P.glow.push(bake(box(0.5, 0.05, 0.1), 0, 0.76, 0.22), bake(box(0.5, 0.05, 0.1), 0, 0.76, -0.02));
    } else {                              // plasma: dark tube with glowing energy rings
      P.primary.push(bake(zcyl(0.62, 0.62, 0.8, 18)));
      P.glow.push(bake(tor(0.66, 0.085, 8, 24), 0, 0, 0.25), bake(tor(0.66, 0.085, 8, 24), 0, 0, -0.25));
      P.accent.push(bake(box(0.46, 0.12, 0.44), 0, 0.62, 0), bake(box(0.12, 0.38, 0.4), 0.62, 0, 0), bake(box(0.12, 0.38, 0.4), -0.62, 0, 0));
    }
    const out = {};
    for (const k in P) if (P[k].length) out[k] = mergeGeos(P[k]);
    return (segCache[cls] = out);
  }
  /** Height of the segment centre above ground (per class). */
  const SEGY = { speedy: 0.74, heavy: 0.78, plasma: 0.7 };
  const segY = new Proxy(SEGY, { get: (o, k) => (bodyModel(k, 'seg') ? 0 : o[k]) });   // model segments stand on the ground

  /* ---------- head: hull + turret ---------- */
  function add(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  /* ---------- 3D model assets (GLB files made from the artist's models) ----------
     Each GLB holds one textured mesh (baked base colour / metal-rough / object-space
     normal maps). GS = how many game units one model unit becomes. */
  const GS = 5.0;
  const assets = {};
  /** Minimal GLB reader (one mesh, one PBR material) — smaller than GLTFLoader. */
  function parseGLB(buf) {
    const dv = new DataView(buf), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 20 + jl + 8;
    const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], C = CT[a.componentType], n = N[a.type], o = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
      return new THREE.BufferAttribute(new C(buf.slice(o, o + a.count * n * C.BYTES_PER_ELEMENT)), n, !!a.normalized); };
    const pr = json.meshes[0].primitives[0], g = new THREE.BufferGeometry();
    g.setAttribute('position', acc(pr.attributes.POSITION));
    if (pr.attributes.NORMAL != null) g.setAttribute('normal', acc(pr.attributes.NORMAL)); else g.computeVertexNormals();
    if (pr.attributes.TEXCOORD_0 != null) g.setAttribute('uv', acc(pr.attributes.TEXCOORD_0));
    if (pr.indices != null) g.setIndex(acc(pr.indices));
    const ma = (json.materials && json.materials[pr.material || 0]) || {}, pb = ma.pbrMetallicRoughness || {};
    const tex = (ref, srgb) => {
      if (!ref) return Promise.resolve(null);
      const im = json.images[json.textures[ref.index].source], v = json.bufferViews[im.bufferView];
      const url = URL.createObjectURL(new Blob([new Uint8Array(buf, bin + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType }));
      return new Promise((ok) => { const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.flipY = false; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; URL.revokeObjectURL(url); ok(t); }; img.onerror = () => ok(null); img.src = url; });
    };
    return Promise.all([tex(pb.baseColorTexture, true), tex(pb.metallicRoughnessTexture), tex(ma.normalTexture)]).then(([map, mr, nm]) => {
      const m = new THREE.MeshStandardMaterial({ map, metalnessMap: mr, roughnessMap: mr, metalness: 0.6, roughness: 1, normalMap: nm });
      if (nm && ma.extras && ma.extras.objectSpaceNormals) m.normalMapType = THREE.ObjectSpaceNormalMap; else if (nm) m.normalScale.set(1, -1);
      m.userData.lin = true;
      return { g, m };
    });
  }
  /** Loads every model listed in CLASSES / WEAPONS. Missing files just keep the procedural model. */
  function loadAssets(onProgress) {
    const list = [];
    for (const k of CLASS_KEYS) if (CLASSES[k].model) for (const part in CLASSES[k].model) list.push(CLASSES[k].model[part]);
    for (const k of WEAPON_KEYS) if (WEAPONS[k].model) list.push(WEAPONS[k].model);
    let done = 0;
    return Promise.all(list.map((url) => fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(parseGLB)
      .then((a) => { assets[url] = a; }).catch((e) => console.warn('model', url, e)).finally(() => onProgress && onProgress(++done / list.length))));
  }
  const asset = (url) => (url ? assets[url] : null);
  const bodyModel = (cls, part) => asset(CLASSES[cls].model && CLASSES[cls].model[part]);
  /** Model material for one worm: original look for the factory paint, a soft tint for other paints. */
  function modelMat(a, paint, idx) {
    const m = a.m.clone(); m.userData.lin = true;
    if (idx) m.color.set(0xffffff).lerp(new THREE.Color(paint.primary).convertSRGBToLinear(), 0.45);
    return m;
  }
  function modelMesh(a, mat, s, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(a.g, mat); o.scale.setScalar(s); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
  }

  /* ---------- hull (body head) ---------- returns the turret mount point */
  function buildHull(cls, g, M, paint, paintIdx) {
    const glb = bodyModel(cls, 'head');
    if (glb) {                                      // artist model: textured head with the turret ring on top
      M.primary = M.accent = modelMat(glb, paint, paintIdx);
      g.add(modelMesh(glb, M.primary, GS));
      return { y: 0.36 * GS, z: -0.01 * GS, top: 0.37 * GS, model: true };
    }
    if (cls === 'speedy') {
      add(g, box(1.7, 0.55, 2.4), M.primary, 0, 0.5, 0);
      add(g, box(1.5, 0.42, 0.9), M.primary, 0, 0.6, 1.25, -0.35);
      add(g, box(0.14, 0.42, 1.9), M.accent, 0.88, 0.52, 0); add(g, box(0.14, 0.42, 1.9), M.accent, -0.88, 0.52, 0);
      add(g, box(0.05, 0.06, 1.7), M.glow, 0.96, 0.74, 0); add(g, box(0.05, 0.06, 1.7), M.glow, -0.96, 0.74, 0);
      for (const sx of [0.62, -0.62]) {          // rear thrusters
        add(g, zcyl(0.2, 0.25, 0.55), M.dark, sx, 0.55, -1.3);
        add(g, new THREE.CircleGeometry(0.16, 14), M.glow, sx, 0.55, -1.58, 0, Math.PI);
      }
      return { y: 0.7, z: -0.1, top: 0.8 };
    }
    if (cls === 'heavy') {
      add(g, box(2.2, 0.8, 2.6), M.primary, 0, 0.62, 0);
      add(g, box(2.0, 0.5, 0.7), M.primary, 0, 0.78, 1.45, -0.5);
      add(g, box(0.5, 0.95, 2.9), M.rubber, 1.3, 0.5, 0); add(g, box(0.5, 0.95, 2.9), M.rubber, -1.3, 0.5, 0);
      add(g, box(0.62, 0.12, 2.95), M.accent, 1.3, 1.02, 0); add(g, box(0.62, 0.12, 2.95), M.accent, -1.3, 1.02, 0);
      for (let i = 0; i < 3; i++) add(g, box(0.7, 0.05, 0.12), M.glow, 0, 1.03, -0.7 - i * 0.22);
      add(g, cone(0.35, 0.9, 7), M.dark, 0, 0.62, 1.95, H);  // ram spike
      return { y: 0.87, z: -0.15, top: 1.05 };
    }
    add(g, sph(1.05), M.primary, 0, 0.88, 0).scale.set(1, 0.78, 1.18);
    add(g, tor(0.92, 0.11, 8, 28), M.glow, 0, 0.6, 0, H);
    add(g, sph(0.36, 14, 10), M.accent, 0.98, 0.84, 0.1); add(g, sph(0.36, 14, 10), M.accent, -0.98, 0.84, 0.1);
    add(g, box(0.06, 0.06, 0.5), M.glow, 1.05, 1.0, 0.45); add(g, box(0.06, 0.06, 0.5), M.glow, -1.05, 1.0, 0.45);
    return { y: 1.02, z: -0.05, top: 1.6 };
  }
  /* ---------- turret (weapon) ---------- origin = centre of its base; returns its height */
  function buildTurret(weapon, t, M, muzzle, paint, paintIdx) {
    const glb = asset(WEAPONS[weapon].model);
    const D = WEAPONS[weapon].mdl;
    if (glb && D) {                                  // artist model, pivot = centre of its base ring
      const m = modelMat(glb, paint, paintIdx);
      t.add(modelMesh(glb, m, GS, 0, 0, D.pz * GS));
      for (const [x, y, z] of D.muz) muzzle(t, x * GS, y * GS, (z + D.pz) * GS);
      M.turret = m; t.userData.model = true; return D.h * GS;
    }
    if (weapon === 'light') {
      const L = 0.225;
      add(t, cyl(0.78, 0.9, 0.45, 20), M.primary, 0, L, 0);
      add(t, cyl(0.52, 0.6, 0.14, 18), M.accent, 0, 0.28 + L, -0.05);
      add(t, box(0.95, 0.24, 0.42), M.accent, 0, 0.02 + L, 0.62);
      add(t, box(0.7, 0.05, 0.05), M.glow, 0, 0.1 + L, 0.84);
      for (const sx of [0.15, -0.15]) { add(t, zcyl(0.075, 0.09, 2.0, 10), M.stripe, sx, 0.04 + L, 1.45); add(t, zcyl(0.1, 0.1, 0.22, 10), M.dark, sx, 0.04 + L, 2.38); muzzle(t, sx, 0.04 + L, 2.55); }
      return 0.6;
    }
    if (weapon === 'cannon') {
      const L = 0.33;
      add(t, box(1.7, 0.66, 1.8), M.primary, 0, L, 0);
      add(t, box(1.4, 0.3, 1.2), M.dark, 0, 0.45 + L, -0.25);
      add(t, sph(0.42, 14, 10), M.dark, 0, 0.55 + L, -0.35);
      add(t, box(0.24, 0.12, 0.06), M.glow, 0.32, 0.12 + L, 0.92); add(t, box(0.24, 0.12, 0.06), M.glow, -0.32, 0.12 + L, 0.92);
      add(t, box(1.1, 0.3, 0.3), M.accent, 0, -0.18 + L, 0.95);
      for (const sx of [0.3, -0.3]) { add(t, zcyl(0.16, 0.19, 2.1, 12), M.dark, sx, 0.02 + L, 1.85); add(t, zcyl(0.24, 0.24, 0.38, 12), M.metal, sx, 0.02 + L, 2.85); muzzle(t, sx, 0.02 + L, 3.05); }
      return 1.1;
    }
    const L = 0.53;
    add(t, sph(0.68, 18, 12), M.accent, 0, L, 0).scale.set(1, 0.78, 1.1);
    add(t, box(0.6, 0.1, 0.1), M.glow, 0, 0.08 + L, 0.7);
    add(t, zcyl(0.21, 0.26, 1.7, 14), M.dark, 0, L, 1.15);
    add(t, zcyl(0.1, 0.1, 1.78, 10), M.glow, 0, L, 1.17);
    for (const z of [0.65, 1.05, 1.45]) add(t, tor(0.25, 0.05, 6, 18), M.glow, 0, L, z);
    add(t, zcyl(0.28, 0.22, 0.26, 14), M.metal, 0, L, 2.05);
    muzzle(t, 0, L, 2.25);
    return 1.1;
  }
  /** Builds a head = hull + turret. Returns {group, turret, muzzles[], mats, mount, height}. */
  function buildHead(cls, paint, weapon, paintIdx = 0) {
    weapon = weapon || DEFAULT_WEAPON[cls];
    const M = { primary: mat('primary', paint.primary), accent: mat('accent', paint.accent), glow: mat('glow', paint.glow),
      dark: mat('dark'), rubber: mat('rubber'), stripe: mat('stripe'), metal: mat('metal') };
    const g = new THREE.Group(), t = new THREE.Group(); g.add(t);
    const muzzles = [];
    const muzzle = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); muzzles.push(o); return o; };
    const mount = buildHull(cls, g, M, paint, paintIdx);
    let th = buildTurret(weapon, t, M, muzzle, paint, paintIdx);
    if (mount.model && !t.userData.model) { t.scale.setScalar(1.6); th *= 1.6; }    // small procedural turret on the big model hull
    t.position.set(0, mount.y, mount.z);
    return { group: g, turret: t, muzzles, mats: M, mount, height: mount.y + th };
  }

  /* ---------- tail tip (points to -Z) ---------- */
  function buildTip(cls, paint, paintIdx = 0) {
    const g = new THREE.Group(), glb = bodyModel(cls, 'tip');
    if (glb) { const m = modelMesh(glb, modelMat(glb, paint, paintIdx), GS, 0, 0, -0.14 * GS); g.add(m); return g; }
    if (cls === 'speedy') {
      add(g, bake(cone(0.42, 1.3, 12), 0, 0, -0.62, -H), mat('accent', paint.accent));
      add(g, bake(tor(0.44, 0.05, 6, 18), 0, 0, 0), mat('glow', paint.glow));
    } else if (cls === 'heavy') {
      const d = mat('dark');
      add(g, bake(cone(0.62, 1.2, 8), 0, 0, -0.55, -H), d);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(g, bake(cone(0.11, 0.45, 5), Math.cos(a) * 0.45, Math.sin(a) * 0.45, -0.3, 0, 0, a - H), d); }
      add(g, bake(tor(0.6, 0.06, 6, 18), 0, 0, 0.02), mat('glow', paint.glow));
    } else {
      const drill = new THREE.Group(); g.add(drill); g.userData.spin = drill;
      add(drill, bake(cone(0.55, 1.6, 14), 0, 0, -0.78, -H), mat('metal'));
      const gl = mat('glow', paint.glow);
      for (let i = 0; i < 3; i++) add(drill, bake(tor(0.42 - i * 0.12, 0.035, 5, 16), 0, 0, -0.35 - i * 0.42), gl);
    }
    return g;
  }

  /* ---------- menu / garage showcase worm (regular meshes) ---------- */
  /** Builds a worm in a raised "cobra" pose along a curve. Returns
      {group, head, segs[], tip, update(t)} with a small idle animation. */
  function buildShowcase(cls, paint, nSeg = 13, weapon, paintIdx = 0) {
    weapon = weapon || DEFAULT_WEAPON[cls];
    const full = bodyModel(cls, 'full');
    if (full) {                                      // artist model: the whole worm as designed, weapon on its ring
      const root = new THREE.Group(), SS = 3.7;
      const M = { primary: mat('primary', paint.primary), accent: mat('accent', paint.accent), glow: mat('glow', paint.glow), dark: mat('dark'), rubber: mat('rubber'), stripe: mat('stripe'), metal: mat('metal') };
      root.add(modelMesh(full, modelMat(full, paint, paintIdx), SS));
      const t = new THREE.Group(); root.add(t);
      const muzzles = [];
      buildTurret(weapon, t, M, (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); muzzles.push(o); return o; }, paint, paintIdx);
      const mt = CLASSES[cls].mount || [0, 0.8, 0];
      t.scale.setScalar((SS / GS) * (t.userData.model ? 1 : 1.6) * (CLASSES[cls].tscale || 1)); t.position.set(mt[0] * SS, mt[1] * SS, mt[2] * SS);
      const head = { group: root, turret: t, muzzles, mats: M };
      return { group: root, head, segs: [], tip: null, cls, update(time) { t.rotation.y = Math.sin(time * 0.6) * 0.35; root.position.y = Math.sin(time * 1.4) * 0.03; } };
    }
    const C = CLASSES[cls], root = new THREE.Group();
    const head = buildHead(cls, paint, weapon, paintIdx); root.add(head.group);
    const geos = segmentGeos(cls);
    const mats = { primary: mat('primary', paint.primary), accent: mat('accent', paint.accent), glow: mat('glow', paint.glow), dark: mat('dark'), rubber: mat('rubber') };
    // (Matrix4.lookAt(a,b) points +Z from b to a, so we pass (p+tangent, p))
    // curve from tail (on the ground, curled) up to just below the head
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.6, 0.75, -2.4), new THREE.Vector3(3.3, 0.75, 0.2), new THREE.Vector3(1.6, 0.8, 2.2),
      new THREE.Vector3(-1.0, 0.85, 1.9), new THREE.Vector3(-1.6, 1.0, -0.2), new THREE.Vector3(-0.4, 1.7, -1.2),
      new THREE.Vector3(0.2, 2.8, -0.8), new THREE.Vector3(0.05, 3.7, -0.15)
    ]);
    const segs = [];
    for (let i = 0; i < nSeg; i++) {
      const s = new THREE.Group();
      for (const k in geos) { const m = new THREE.Mesh(geos[k], mats[k]); m.castShadow = true; m.receiveShadow = true; s.add(m); }
      root.add(s); segs.push(s);
    }
    const tip = buildTip(cls, paint); root.add(tip);
    const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), tan = new THREE.Vector3(), m4 = new THREE.Matrix4();
    function place(t) {
      for (let i = 0; i < nSeg; i++) {
        const u = 0.06 + (i / (nSeg - 1)) * 0.9;
        curve.getPointAt(u, tmp); curve.getTangentAt(u, tan);
        tmp.x += Math.sin(t * 1.6 + i * 0.55) * 0.06; tmp.y += Math.sin(t * 2 + i * 0.4) * 0.03;
        segs[i].position.copy(tmp);
        m4.lookAt(tmp.clone().add(tan), tmp, up); segs[i].quaternion.setFromRotationMatrix(m4);
        const sc = (cls === 'heavy' ? 0.7 : 0.82) + (i / nSeg) * 0.28; segs[i].scale.setScalar(sc);
      }
      curve.getPointAt(0.02, tmp); curve.getTangentAt(0.02, tan);
      tip.position.copy(tmp); m4.lookAt(tmp.clone().add(tan), tmp, up); tip.quaternion.setFromRotationMatrix(m4); tip.scale.setScalar(0.8);
      curve.getPointAt(1, tmp);
      head.group.position.set(tmp.x, tmp.y + Math.sin(t * 2) * 0.05 - 0.35, tmp.z + 0.25);
      head.group.rotation.set(-0.12, 0, Math.sin(t * 0.9) * 0.04);
      head.turret.rotation.y = Math.sin(t * 0.6) * 0.35;
      if (tip.userData.spin) tip.userData.spin.rotation.z = t * 6;
    }
    place(0);
    return { group: root, head, segs, tip, update: place, cls };
  }

  /** Converts every not-yet-converted material colour in a scene to linear. */
  function linearize(root) {
    root.traverse((o) => {
      const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of list) if (m.color && !m.userData.lin && !(m instanceof THREE.ShaderMaterial)) { m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); m.userData.lin = true; }
    });
  }
  return { mat, lin, linearize, loadAssets, asset, parseGLB, bodyModel, modelMat, modelMesh, GS, buildHead, buildTip, segmentGeos, segY, buildShowcase };
})();
