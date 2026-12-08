/* =====================================================================
   effects.js : GPU particle systems (sparks, fire, smoke, plasma),
   explosions with shockwaves, muzzle flashes and camera shake.
   One draw call per particle system, everything pooled (no garbage).
   ===================================================================== */
'use strict';

const FX = (() => {
  let scene = null;
  /* A particle system with per-particle colour, alpha and size. */
  class Particles {
    constructor(max, tex, additive) {
      this.max = max; this.n = 0;
      this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
      this.c = new Float32Array(max * 3); this.a = new Float32Array(max); this.s = new Float32Array(max);
      this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
      this.size0 = new Float32Array(max); this.size1 = new Float32Array(max);
      this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.alpha0 = new Float32Array(max);
      const g = new THREE.BufferGeometry();
      this.posA = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
      this.colA = new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage);
      this.alpA = new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage);
      this.sizA = new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.posA); g.setAttribute('pcolor', this.colA); g.setAttribute('alpha', this.alpA); g.setAttribute('size', this.sizA);
      g.setDrawRange(0, 0);
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: tex }, scale: { value: 400 } },
        vertexShader: `attribute float size; attribute float alpha; attribute vec3 pcolor; varying vec3 vC; varying float vA; uniform float scale;
          void main(){ vC = pcolor; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
          void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
      this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mat = m;
    }
    /** Spawns one particle. col is a THREE.Color or [r,g,b]. */
    emit(x, y, z, vx, vy, vz, life, col, size0, size1, grav = 0, drag = 0, alpha = 1) {
      if (this.n >= this.max) return;
      const i = this.n++, i3 = i * 3;
      this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z; this.v[i3] = vx; this.v[i3 + 1] = vy; this.v[i3 + 2] = vz;
      this.c[i3] = col.r ?? col[0]; this.c[i3 + 1] = col.g ?? col[1]; this.c[i3 + 2] = col.b ?? col[2];
      this.life[i] = this.maxLife[i] = life; this.size0[i] = size0; this.size1[i] = size1; this.grav[i] = grav; this.drag[i] = drag;
      this.a[i] = alpha; this.s[i] = size0; this.alpha0[i] = alpha;
    }
    update(dt) {
      let i = 0;
      while (i < this.n) {
        this.life[i] -= dt;
        if (this.life[i] <= 0) { this.swapOut(i); continue; }
        const i3 = i * 3, k = 1 - this.drag[i] * dt;
        this.v[i3] *= k; this.v[i3 + 1] = this.v[i3 + 1] * k - this.grav[i] * dt; this.v[i3 + 2] *= k;
        this.p[i3] += this.v[i3] * dt; this.p[i3 + 1] += this.v[i3 + 1] * dt; this.p[i3 + 2] += this.v[i3 + 2] * dt;
        if (this.p[i3 + 1] < 0.05) { this.p[i3 + 1] = 0.05; this.v[i3 + 1] *= -0.3; }
        const t = 1 - this.life[i] / this.maxLife[i];
        this.s[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
        this.a[i] = this.alpha0[i] * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
        i++;
      }
      const g = this.mesh.geometry; g.setDrawRange(0, this.n);
      this.posA.needsUpdate = this.colA.needsUpdate = this.alpA.needsUpdate = this.sizA.needsUpdate = true;
    }
    swapOut(i) {
      const j = --this.n; if (i === j) return;
      const i3 = i * 3, j3 = j * 3;
      for (let k = 0; k < 3; k++) { this.p[i3 + k] = this.p[j3 + k]; this.v[i3 + k] = this.v[j3 + k]; this.c[i3 + k] = this.c[j3 + k]; }
      for (const arr of [this.a, this.s, this.life, this.maxLife, this.size0, this.size1, this.grav, this.drag, this.alpha0]) arr[i] = arr[j];
    }
    clear() { this.n = 0; this.mesh.geometry.setDrawRange(0, 0); }
  }

  let glow = null, smoke = null;
  const flashes = [], rings = [], sprites = [];
  let shake = 0;
  const C = (hex) => new THREE.Color(hex);
  const COL = { spark: C(0xffc46a), fire: C(0xff7a22), hot: C(0xfff0c0), smoke: C(0x3b3631), dust: C(0x8a7458), plasma: C(0x6fd8ff), white: C(0xffffff) };

  function init(sc) {
    scene = sc;
    glow = new Particles(2600, Tex('glow'), true); smoke = new Particles(900, Tex('smoke'), false);
    scene.add(glow.mesh); scene.add(smoke.mesh);
    for (let i = 0; i < 10; i++) {    // explosion flash spheres + ground shockwaves
      const f = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      f.visible = false; f.userData.t = 0; scene.add(f); flashes.push(f);
      const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd090, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      r.rotation.x = -Math.PI / 2; r.visible = false; r.userData.t = 0; scene.add(r); rings.push(r);
    }
    for (let i = 0; i < 24; i++) {    // muzzle flashes / impact glows
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex('glow'), color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; s.userData.t = 0; scene.add(s); sprites.push(s);
    }
  }
  const take = (pool) => pool.find((o) => !o.visible) || pool[0];

  /** A quick glowing sprite (muzzle flash, impact). */
  function flash(x, y, z, size, color, time = 0.07) {
    const s = take(sprites); s.visible = true; s.position.set(x, y, z); s.scale.setScalar(size);
    s.material.color.set(color); s.material.opacity = 1; s.userData.t = time; s.userData.t0 = time; s.userData.size = size;
  }
  function sparks(x, y, z, n, col = COL.spark, speed = 9) {
    for (let i = 0; i < n; i++) glow.emit(x, y, z, rand(-1, 1) * speed, rand(0.2, 1.2) * speed * 0.7, rand(-1, 1) * speed, rand(0.2, 0.5), col, 0.35, 0.05, 14, 1.5);
  }
  /** Big explosion: flash ball, shockwave ring, fire, smoke, debris sparks. */
  function explode(x, z, power = 1, tint = null) {
    const f = take(flashes); f.visible = true; f.position.set(x, 1.2, z); f.userData.t = 0; f.userData.p = power;
    f.material.color.set(tint || 0xffc070);
    const r = take(rings); r.visible = true; r.position.set(x, 0.15, z); r.userData.t = 0; r.userData.p = power;
    r.material.color.set(tint || 0xffd090);
    const n = Math.round(40 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = rand(2, 9) * power;
      glow.emit(x, rand(0.5, 1.6), z, Math.cos(a) * sp, rand(1, 7) * power, Math.sin(a) * sp, rand(0.3, 0.75), Math.random() < 0.4 ? COL.hot : (tint ? C(tint) : COL.fire), rand(1.4, 2.8) * power, 0.3, 2, 3);
    }
    for (let i = 0; i < n * 0.8; i++) glow.emit(x, 1, z, rand(-1, 1) * 18 * power, rand(4, 14) * power, rand(-1, 1) * 18 * power, rand(0.4, 1.1), COL.spark, 0.3, 0.05, 20, 0.8);
    for (let i = 0; i < n * 0.5; i++) smoke.emit(x + rand(-1, 1), rand(0.6, 2), z + rand(-1, 1), rand(-2, 2), rand(1.5, 4), rand(-2, 2), rand(1.4, 2.6), COL.smoke, rand(2, 3) * power, rand(5, 8) * power, -0.4, 0.9, 0.7);
  }
  function plasmaBurst(x, y, z, col) {
    const cc = C(col || 0x6fd8ff);
    for (let i = 0; i < 22; i++) glow.emit(x, y, z, rand(-1, 1) * 10, rand(-0.5, 1) * 8, rand(-1, 1) * 10, rand(0.15, 0.4), cc, 0.7, 0.05, 0, 4);
    flash(x, y, z, 3.2, col || 0x7fdcff, 0.12);
  }
  /** Dust kicked up behind a moving worm and sparks behind a dash. */
  function trail(x, z, dash, col) {
    if (dash) glow.emit(x + rand(-0.4, 0.4), 0.6, z + rand(-0.4, 0.4), rand(-1, 1), rand(0.5, 2), rand(-1, 1), rand(0.25, 0.5), col || COL.spark, 0.9, 0.1, 2, 2);
    else smoke.emit(x + rand(-0.5, 0.5), 0.3, z + rand(-0.5, 0.5), rand(-0.6, 0.6), rand(0.3, 0.9), rand(-0.6, 0.6), rand(0.6, 1.1), COL.dust, 0.8, 2.4, -0.1, 1.2, 0.35);
  }
  function addShake(v) { shake = Math.min(1.2, shake + v); }

  function update(dt) {
    glow.update(dt); smoke.update(dt);
    for (const f of flashes) if (f.visible) {
      f.userData.t += dt; const t = f.userData.t / 0.35;
      if (t >= 1) { f.visible = false; continue; }
      f.scale.setScalar((0.8 + t * 2.2) * f.userData.p); f.material.opacity = (1 - t) * (1 - t) * 0.75;
    }
    for (const r of rings) if (r.visible) {
      r.userData.t += dt; const t = r.userData.t / 0.5;
      if (t >= 1) { r.visible = false; continue; }
      r.scale.setScalar((1 + t * 9) * r.userData.p); r.material.opacity = (1 - t) * 0.8;
    }
    for (const s of sprites) if (s.visible) {
      s.userData.t -= dt; if (s.userData.t <= 0) { s.visible = false; continue; }
      const k = s.userData.t / s.userData.t0; s.material.opacity = k; s.scale.setScalar(s.userData.size * (0.7 + 0.3 * k));
    }
    shake = Math.max(0, shake - dt * 2.2);
  }
  function clear() { glow.clear(); smoke.clear(); for (const o of [...flashes, ...rings, ...sprites]) o.visible = false; shake = 0; }
  function setScale(h) { if (glow) { glow.mat.uniforms.scale.value = h * 0.9; smoke.mat.uniforms.scale.value = h * 0.9; } }
  return { init, update, clear, flash, sparks, explode, plasmaBurst, trail, addShake, setScale, get shake() { return shake; }, COL };
})();
