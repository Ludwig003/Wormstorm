/* =====================================================================
   arena.js : the industrial battle arena (ground, concrete walls,
   jersey barriers, containers, scaffolds, hangars) and the collision
   queries everything else uses. Obstacles are axis-aligned boxes
   (AABB) which keeps collisions cheap and deterministic.
   ===================================================================== */
'use strict';

const Arena = (() => {
  const OBST = [];          // {x, z, hx, hz, h, kind}
  let group = null, sun = null, scene = null;
  const half = ARENA.half;

  /* ---------- collision queries ---------- */
  /** Returns the obstacle a circle (x,z,r) overlaps, 'wall' for the boundary, or null. */
  function hit(x, z, r) {
    if (x < -half + r || x > half - r || z < -half + r || z > half - r) return 'wall';
    for (let i = 0; i < OBST.length; i++) {
      const o = OBST[i];
      const dx = Math.max(Math.abs(x - o.x) - o.hx, 0), dz = Math.max(Math.abs(z - o.z) - o.hz, 0);
      if (dx * dx + dz * dz < r * r) return o;
    }
    return null;
  }
  /** Moves a circle (pos.x, pos.z, r) out of walls and boxes, so they just stop it. */
  function pushOut(p, r) {
    p.x = clamp(p.x, -half + r, half - r); p.z = clamp(p.z, -half + r, half - r);
    for (let i = 0; i < OBST.length; i++) {
      const o = OBST[i], cx = clamp(p.x, o.x - o.hx, o.x + o.hx), cz = clamp(p.z, o.z - o.hz, o.z + o.hz);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else {                                             // centre inside the box: leave by the nearest side
        const ex = o.hx - Math.abs(p.x - o.x), ez = o.hz - Math.abs(p.z - o.z);
        if (ex < ez) p.x = o.x + Math.sign(p.x - o.x || 1) * (o.hx + r); else p.z = o.z + Math.sign(p.z - o.z || 1) * (o.hz + r);
      }
    }
  }
  /** Is a point inside any obstacle (used by bullets; ignores height). */
  function solidAt(x, z) {
    if (Math.abs(x) > half || Math.abs(z) > half) return true;
    for (let i = 0; i < OBST.length; i++) { const o = OBST[i]; if (Math.abs(x - o.x) < o.hx && Math.abs(z - o.z) < o.hz) return true; }
    return false;
  }
  /** Line of sight test between two points (2D slab test against every box). */
  function los(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    for (let i = 0; i < OBST.length; i++) {
      const o = OBST[i]; let t0 = 0, t1 = 1;
      for (const [p, d, lo, hi] of [[ax, dx, o.x - o.hx, o.x + o.hx], [az, dz, o.z - o.hz, o.z + o.hz]]) {
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) { t0 = 2; break; } continue; }
        let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 <= 1) return false;
    }
    return true;
  }

  /* ---------- building helpers ---------- */
  const concreteMat = () => new THREE.MeshStandardMaterial({ map: Tex('concrete'), roughness: 0.92, metalness: 0.02 });
  function mesh(geo, m, x, y, z, ry = 0) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry;
    o.castShadow = true; o.receiveShadow = true; group.add(o); return o;
  }
  /** Registers a collision box. rot90 swaps the half extents. */
  function solid(x, z, w, d, h, kind, rot90) { const o = rot90 ? { x, z, hx: d / 2, hz: w / 2 } : { x, z, hx: w / 2, hz: d / 2 }; o.h = h; o.kind = kind; OBST.push(o); return o; }

  /* jersey barrier: trapezoid profile extruded along its length */
  let jerseyGeo = null;
  function jersey(x, z, len, rot90) {
    if (!jerseyGeo) {
      const s = new THREE.Shape();
      s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0.5, 0.32); s.lineTo(0.24, 0.55); s.lineTo(0.2, 1.4); s.lineTo(-0.2, 1.4); s.lineTo(-0.24, 0.55); s.lineTo(-0.5, 0.32); s.lineTo(-0.62, 0);
      jerseyGeo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      jerseyGeo.translate(0, 0, -0.5);
      const uv = jerseyGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
    }
    const m = mesh(jerseyGeo, concreteMat(), x, 0, z, rot90 ? Math.PI / 2 : 0); m.scale.z = len;
    solid(x, z, 1.25, len, 1.4, 'barrier', rot90);
  }
  function block(x, z, s, stack) {
    const m = concreteMat();
    for (let i = 0; i < stack; i++) mesh(new THREE.BoxGeometry(s, s, s), m, x + (i ? rand(-0.15, 0.15) : 0), s / 2 + i * s, z, i ? rand(-0.2, 0.2) : 0);
    solid(x, z, s, s, s * stack, 'block');
  }
  function container(x, z, color, rot90) {
    const tex = Tex('corrugated');
    const m = new THREE.MeshStandardMaterial({ color, map: tex, metalness: 0.45, roughness: 0.6 });
    const c = mesh(new THREE.BoxGeometry(2.6, 2.7, 6.4), m, x, 1.35, z, rot90 ? Math.PI / 2 : 0);
    const door = mesh(new THREE.BoxGeometry(2.4, 2.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.6 }), 0, 0, 3.21); c.add(door); door.position.set(0, 0, 3.21);
    solid(x, z, 2.6, 6.4, 2.7, 'container', rot90);
  }
  function scaffold(x, z) {
    const rust = new THREE.MeshStandardMaterial({ color: 0x7a3f22, metalness: 0.6, roughness: 0.55 });
    const s = 3.2, h = 7;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.BoxGeometry(0.25, h, 0.25), rust, x + px * s / 2, h / 2, z + pz * s / 2);
    for (const y of [2.4, 4.8, 6.9]) {
      mesh(new THREE.BoxGeometry(s, 0.18, 0.18), rust, x, y, z - s / 2); mesh(new THREE.BoxGeometry(s, 0.18, 0.18), rust, x, y, z + s / 2);
      mesh(new THREE.BoxGeometry(0.18, 0.18, s), rust, x - s / 2, y, z); mesh(new THREE.BoxGeometry(0.18, 0.18, s), rust, x + s / 2, y, z);
    }
    mesh(new THREE.BoxGeometry(s + 0.2, 0.1, s + 0.2), new THREE.MeshStandardMaterial({ color: 0x55504a, metalness: 0.5, roughness: 0.7 }), x, 4.85, z);
    solid(x, z, s + 0.3, s + 0.3, h, 'scaffold');
  }
  function hangar(x, z, w, len) {
    const metal = new THREE.MeshStandardMaterial({ map: Tex('corrugated'), metalness: 0.55, roughness: 0.55, side: THREE.DoubleSide });
    const roof = mesh(new THREE.CylinderGeometry(w / 2, w / 2, len, 28, 1, true, -Math.PI / 2, Math.PI), metal, x, 0, z);
    roof.rotation.set(-Math.PI / 2, 0, 0); roof.scale.set(1, 1, 0.8); roof.position.y = 0.5;
    const front = new THREE.Shape(); front.absarc(0, 0, w / 2, 0, Math.PI, false); front.lineTo(-w / 2, 0);
    const fg = new THREE.ShapeGeometry(front, 24);
    const wallM = new THREE.MeshStandardMaterial({ color: 0x5d666c, map: Tex('corrugated'), metalness: 0.4, roughness: 0.7, side: THREE.DoubleSide });
    for (const sz of [-1, 1]) { const f = mesh(fg, wallM, x, 0.5, z + sz * len / 2); f.scale.set(1, 0.8, 1); }
    const door = mesh(new THREE.PlaneGeometry(w * 0.55, w * 0.32), new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.9 }), x, w * 0.16 + 0.5, z - len / 2 - 0.05, Math.PI);
    for (let i = -2; i <= 2; i++) mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ color: 0x9fb4c2, emissive: 0x223038, metalness: 0.3, roughness: 0.2 }), x + i * 2.2, w * 0.38, z - len / 2 - 0.06, Math.PI);
    door.receiveShadow = true;
  }
  function floodlight(x, z) {
    const pole = new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.7, roughness: 0.5 });
    mesh(new THREE.CylinderGeometry(0.15, 0.2, 12, 8), pole, x, 6, z);
    const lamp = mesh(new THREE.BoxGeometry(1.6, 0.5, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff6da }), x, 12, z);
    lamp.lookAt(0, 0, 0);
  }

  /* ---------- build ---------- */
  function buildIndustrial() {
    const rng = mulberry32(20261207); const R = (a, b) => a + rng() * (b - a);

    // ground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ map: Tex('dirt'), roughness: 0.97, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);
    // darker play-area tint so the arena edge reads clearly
    const tint = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.08, depthWrite: false }));
    tint.rotation.x = -Math.PI / 2; tint.position.y = 0.02; group.add(tint);

    // boundary walls (concrete panels with posts)
    const wm = concreteMat(), postM = new THREE.MeshStandardMaterial({ color: 0x6f6e69, roughness: 0.9 });
    const panel = new THREE.BoxGeometry(8, ARENA.wallH, 0.7), post = new THREE.BoxGeometry(0.9, ARENA.wallH + 0.5, 0.9);
    for (let i = -half + 4; i < half; i += 8) {
      for (const [x, z, ry] of [[i, half + 0.35, 0], [i, -half - 0.35, 0], [half + 0.35, i, Math.PI / 2], [-half - 0.35, i, Math.PI / 2]]) {
        const p = mesh(panel, wm, x, ARENA.wallH / 2, z, ry); p.rotation.z = R(-0.015, 0.015);
      }
    }
    for (let i = -half; i <= half; i += 8) for (const [x, z] of [[i, half + 0.35], [i, -half - 0.35], [half + 0.35, i], [-half - 0.35, i]]) mesh(post, postM, x, (ARENA.wallH + 0.5) / 2, z);
    // hazard strip on the inside foot of the walls
    const hz = new THREE.MeshStandardMaterial({ map: Tex('hazard'), roughness: 0.8 });
    for (const [x, z, ry] of [[0, half - 0.02, Math.PI], [0, -half + 0.02, 0], [half - 0.02, 0, -Math.PI / 2], [-half + 0.02, 0, Math.PI / 2]]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 0.5), hz); s.position.set(x, 0.3, z); s.rotation.y = ry; group.add(s);
    }

    // central plaza: broken ring of jersey barriers
    jersey(0, 18, 7, true); jersey(0, -18, 7, true); jersey(18, 0, 7, false); jersey(-18, 0, 7, false);
    block(11, 11, 1.8, 1); block(-11, -11, 1.8, 1); block(11, -11, 1.8, 2); block(-11, 11, 1.8, 2);
    // containers in the quadrants
    const ccol = [0x8a3324, 0x2f5f8a, 0x3f6b3a, 0x9a6a22];
    container(-42, 34, ccol[0], false); container(-35, 34, ccol[1], false);
    container(42, -34, ccol[2], false); container(35, -34, ccol[3], false);
    container(38, 42, ccol[1], true); container(-38, -42, ccol[0], true);
    container(56, 12, ccol[3], false); container(-56, -12, ccol[2], false);
    // concrete block clusters
    for (const [x, z] of [[0, 52], [0, -52], [52, -55], [-52, 55], [27, 62], [-27, -62]]) { block(x, z, 2.4, 2); block(x + 2.6, z + R(-0.4, 0.4), 2.4, 1); }
    // jersey barrier lines (cover)
    for (const [x, z, l, r] of [[-30, 10, 9, false], [30, -10, 9, false], [-12, 40, 8, true], [12, -40, 8, true], [-60, -32, 8, false], [60, 32, 8, false], [45, 10, 6, true], [-45, -10, 6, true], [-18, -32, 6, true], [18, 32, 6, true], [-66, 50, 7, true], [66, -50, 7, true]]) jersey(x, z, l, r);
    // scaffolds
    scaffold(62, 62); scaffold(-62, -62); scaffold(-64, 22); scaffold(64, -22);
    // random small cover, kept away from the central plaza and existing boxes
    for (let n = 0; n < 14; n++) {
      const x = R(-70, 70), z = R(-70, 70);
      if (Math.hypot(x, z) < 26 || hit(x, z, 5)) continue;
      if (rng() < 0.5) block(x, z, 2, rng() < 0.4 ? 2 : 1); else jersey(x, z, R(4, 7), rng() < 0.5);
    }

    // scenery outside the walls: hangars, floodlights, cliffs
    hangar(-28, half + 22, 22, 30); hangar(4, half + 24, 24, 34); hangar(40, half + 20, 20, 26);
    hangar(half + 26, -30, 22, 28); hangar(-half - 24, 30, 22, 28);
    floodlight(half - 1, half - 1); floodlight(-half + 1, half - 1); floodlight(half - 1, -half + 1); floodlight(-half + 1, -half + 1);
    const rockM = new THREE.MeshStandardMaterial({ color: 0x6d6a55, roughness: 1, flatShading: true });
    const grassM = new THREE.MeshStandardMaterial({ color: 0x5c6e3c, roughness: 1, flatShading: true });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + R(-0.1, 0.1), d = R(150, 185);
      const r = mesh(new THREE.DodecahedronGeometry(R(18, 34), 1), i % 3 ? rockM : grassM, Math.cos(a) * d, R(-6, 2), Math.sin(a) * d);
      r.scale.set(R(1, 1.8), R(0.45, 0.8), R(1, 1.5)); r.castShadow = false;
    }

    // lighting: sky/ground fill + sun with a shadow box that follows the player
    group.add(new THREE.HemisphereLight(0xd6e4ee, 0x5d4c38, 0.75));
    sun = new THREE.DirectionalLight(0xfff0d8, 1.7);
    sun.position.set(40, 60, 25); sun.castShadow = true;
    const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 10; sc.far = 160;
    sun.shadow.mapSize.set(Profile.data.quality === 'high' ? 2048 : 1024, Profile.data.quality === 'high' ? 2048 : 1024);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    group.add(sun); group.add(sun.target);
    Models.linearize(group);
  }
  /** Builds the industrial arena into the scene (once). */
  function build(sc) {
    if (group) return;
    scene = sc; OBST.length = 0;
    group = new THREE.Group(); scene.add(group);
    buildIndustrial();
  }
  /** Keeps the shadow camera centred on the action. */
  function follow(x, z) { if (sun) { sun.position.set(x + 40, 60, z + 25); sun.target.position.set(x, 0, z); } }
  /** A free point to spawn at, as far as possible from the given worms. */
  function spawnPoint(worms) {
    let best = null, bestD = -1;
    for (let i = 0; i < 40; i++) {
      const x = rand(-half + 12, half - 12), z = rand(-half + 12, half - 12);
      if (hit(x, z, 6)) continue;
      let d = 1e9;
      for (const w of worms) if (w.alive) d = Math.min(d, Math.hypot(w.pos.x - x, w.pos.z - z));
      if (d > bestD) { bestD = d; best = { x, z }; }
    }
    return best || { x: 0, z: 0 };
  }
  return { build, hit, pushOut, solidAt, los, follow, spawnPoint, OBST, get group() { return group; } };
})();
