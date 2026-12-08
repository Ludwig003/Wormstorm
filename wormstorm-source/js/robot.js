/* =====================================================================
   robot.js : the battle robot (player, bots and other players' robots).

   Robots keep the standing pose of the garage showcase and move as one
   rigid body, tank style, with the controls of the first Wormstorm:
   W/S drive forward/back, A/D turn, the gun turns relative to the body
   (Z/X or , .  C re-centres), Space/F/mouse fires, 1-4 use supplies.
   Walls and other robots just stop you (they push you out).

   Control input is a plain object (ctl: fwd, turn, fire) filled by the
   player input or by the AI, so both drive the same code.
   ===================================================================== */
'use strict';

let ROBOT_ID = 0;
class Robot {
  constructor({ name, cls, weapon, paint = 0, isBot = false, isPlayer = false, scene, nid, remote = false }) {
    this.id = ++ROBOT_ID; this.nid = nid || 'r' + this.id; this.remote = remote; this.net = null;
    this.name = name; this.isBot = isBot; this.isPlayer = isPlayer; this.scene = scene;
    this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.aim = 0; this.move = 0;
    this.ctl = { fwd: 0, turn: 0, fire: false };
    this.alive = false; this.respawnT = 0; this.deadT = 0; this.kills = 0; this.deaths = 0; this.score = 0; this.dmgDone = 0;
    this.fx = { armor: 0, power: 0, speed: 0 }; this.supCd = { heal: 0, armor: 0, power: 0, speed: 0 };
    this.lastHitBy = null; this.lastHitT = -99; this.time = 0; this.blockedT = 0; this.brain = null;
    this.setClass(cls, paint, weapon);
  }
  /** (Re)builds the model for a body + weapon + paint. */
  setClass(cls, paintIdx, weapon) {
    if (this.root) { this.scene.remove(this.root); this.scene.remove(this.tag); }
    this.weapon = WEAPONS[weapon] ? weapon : DEFAULT_WEAPON[cls];
    this.cls = cls; this.c = statsFor(cls, this.weapon); this.paintIdx = paintIdx; this.paint = PAINTS[cls][paintIdx] || PAINTS[cls][0];
    this.maxHp = this.c.hp + this.c.shield;
    const sc = Models.buildShowcase(cls, this.paint, 13, this.weapon, paintIdx);
    this.show = sc; this.turret = sc.head.turret; this.muzzles = sc.head.muzzles && sc.head.muzzles.length ? sc.head.muzzles : [this.turret];
    // own copies of the materials so the hit flash / power glow don't leak to other robots
    this.mats = [];
    sc.group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      for (const m of [].concat(o.material)) if (m.emissive) { m.userData.em0 = m.emissive.clone(); this.mats.push(m); }
    });
    // centre the robot on its turret so it turns around its gun, and measure it
    const box = new THREE.Box3().setFromObject(sc.group), tb = new THREE.Box3().setFromObject(this.turret);
    const cx = (tb.min.x + tb.max.x) / 2, cz = (tb.min.z + tb.max.z) / 2;
    sc.group.position.set(-cx, 0, -cz * 0.5);
    this.R = clamp(0.42 * Math.max(box.max.x - box.min.x, box.max.z - box.min.z), 1.7, 2.7);
    this.height = box.max.y;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.add(sc.group);
    // armor-supply bubble
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x6ad8ff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.shell.scale.set(this.R * 1.25, this.height * 0.62, this.R * 1.25); this.shell.position.y = this.height * 0.5; this.shell.visible = false; this.root.add(this.shell);
    this.scene.add(this.root);
    this.tag = this.makeTag(); this.scene.add(this.tag);
    this.root.visible = this.tag.visible = false;
  }
  get visibleNow() { return this.spawnT <= 0 || Math.floor(this.spawnT * 10) % 2 === 0; }
  get aimYaw() { return this.yaw + this.aim; }
  fxOn(k) { return this.fx[k] > 0; }

  /* ---- floating name tag + HP bar (canvas sprite) ---- */
  makeTag() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    sp.scale.set(5, 1.25, 1); sp.userData = { c, tex, last: '' }; sp.renderOrder = 5;
    return sp;
  }
  drawTag() {
    const key = this.name + '|' + Math.ceil(this.hp);
    const u = this.tag.userData; if (u.last === key) return; u.last = key;
    const g = u.c.getContext('2d'); g.clearRect(0, 0, 256, 64);
    g.font = '800 26px "Noto Sans Armenian", Arial'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.75)';
    g.fillStyle = '#f3efe2'; g.strokeText(this.name, 128, 26); g.fillText(this.name, 128, 26);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(48, 38, 160, 12);
    const f = clamp(this.hp / this.maxHp, 0, 1);
    g.fillStyle = f > 0.5 ? '#7ad04a' : f > 0.25 ? '#e8b03a' : '#e2453c'; g.fillRect(50, 40, 156 * f, 8);
    u.tex.needsUpdate = true;
  }

  /* ---- life cycle ---- */
  spawn(x, z, yaw) {
    this.pos.set(x, 0, z); this.yaw = yaw; this.aim = 0; this.speed = 0; this.move = 0;
    this.hp = this.maxHp; this.fireCd = 0; this.barrel = 0; this.recoil = 0; this.flashT = 0; this.blockedT = 0;
    this.spawnT = MATCH.spawnShield; this.alive = true; this.deadT = 0;
    for (const k in this.fx) this.fx[k] = 0;
    this.body.rotation.set(0, 0, 0); this.body.position.y = 0;
    for (const m of this.mats) { m.emissive.copy(m.userData.em0); if (m.userData.c0) m.color.copy(m.userData.c0); }
    this.root.visible = true; this.tag.visible = !this.isPlayer; this.tag.userData.last = '';
    this.place();
  }

  update(dt, robots) {
    this.time += dt;
    for (const k in this.fx) if (this.fx[k] > 0) this.fx[k] -= dt;
    for (const k in this.supCd) if (this.supCd[k] > 0) this.supCd[k] -= dt;
    if (!this.alive) { this.respawnT -= dt; this.deathAnim(dt); return; }
    const c = this.c, ctl = this.ctl;
    this.spawnT -= dt; this.flashT -= dt;

    /* tank driving: turn on the spot, drive forward / back */
    this.yaw = wrapAng(this.yaw - clamp(ctl.turn, -1, 1) * c.turn * 0.8 * dt);
    const fwd = clamp(ctl.fwd, -1, 1);
    const want = c.speed * 0.85 * fwd * (fwd < 0 ? 0.6 : 1) * (this.fxOn('speed') ? SUPPLY.speedMul : 1);
    this.speed += (want - this.speed) * damp(6, dt);
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
    Arena.pushOut(this.pos, this.R);
    for (const o of robots) {                       // robots don't overlap: push me out of them
      if (o === this || !o.alive) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz), m = (this.R + o.R) * 0.85;
      if (d < m && d > 1e-4) { this.pos.x = o.pos.x + dx / d * m; this.pos.z = o.pos.z + dz / d * m; }
    }
    Arena.pushOut(this.pos, this.R);
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4);
    this.blockedT = Math.abs(want) > 1 && moved < Math.abs(want) * 0.3 ? this.blockedT + dt : 0;
    this.move += (Math.min(1, Math.abs(fwd) + Math.abs(ctl.turn) * 0.4) - this.move) * damp(8, dt);

    /* gun */
    this.fireCd -= dt;
    if (ctl.fire && this.fireCd <= 0) { this.shoot(); this.fireCd = c.reload; }
    this.place(dt);
  }
  /** Reload progress 0..1 (1 = ready) for the HUD. */
  get reloadFrac() { return clamp(1 - this.fireCd / this.c.reload, 0, 1); }

  /** Puts the model where the robot is and animates it (pose stays the same). */
  place(dt = 0) {
    const t = this.time;
    this.root.position.set(this.pos.x, 0, this.pos.z);
    this.root.rotation.y = this.yaw;
    this.root.visible = this.visibleNow;
    if (this.show.segs.length) this.show.update(t * 0.6);         // the procedural robots breathe a little
    this.body.position.y = Math.sin(t * 1.4) * 0.03 + this.move * Math.abs(Math.sin(t * 9)) * 0.06;
    this.body.rotation.x = -this.speed * 0.004;                     // leans a little into the drive
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.turret.rotation.y = this.aim;
    // hit flash / power glow
    const pw = this.fxOn('power'), fl = this.flashT > 0;
    if (fl || pw || this._em) {
      for (const m of this.mats) { if (fl) m.emissive.setHex(0x8a1408); else if (pw) m.emissive.setHex(Math.sin(t * 10) > 0 ? 0x3a1000 : 0x160500); else m.emissive.copy(m.userData.em0); }
      this._em = fl || pw;
    }
    this.shell.visible = this.fxOn('armor'); if (this.shell.visible) this.shell.material.opacity = 0.1 + Math.sin(t * 4) * 0.04;
    if (pw && Math.random() < 0.3) FX.sparks(this.pos.x + rand(-1, 1), this.height * 0.6, this.pos.z + rand(-1, 1), 1, new THREE.Color(0xff7a2a), 2);
    if (this.fxOn('speed') && this.move > 0.2 && Math.random() < 0.5) FX.trail(this.pos.x - Math.sin(this.yaw) * this.R, this.pos.z - Math.cos(this.yaw) * this.R, true, new THREE.Color(0xffd23a));
    else if (Math.abs(this.speed) > 2 && Math.random() < 0.15) FX.trail(this.pos.x - Math.sin(this.yaw) * this.R, this.pos.z - Math.cos(this.yaw) * this.R, false, null);
    if (this.tag.visible) { this.tag.position.set(this.pos.x, this.height + 1.2, this.pos.z); this.drawTag(); }
  }

  /* ---- weapon ---- */
  shoot() {
    const c = this.c, M = this.muzzles; this.root.updateMatrixWorld(true);
    const list = c.volley === 'both' ? M : c.volley === 'alternate' ? [M[this.barrel++ % M.length]] : [M[0]];
    const v = Robot._v || (Robot._v = new THREE.Vector3());
    for (const m of list) {
      m.getWorldPosition(v);
      const yaw = this.aimYaw + rand(-c.spread, c.spread);
      Combat.spawnBullet(this, v.x, v.y, v.z, yaw, false); Net.queueShot(this, v.x, v.y, v.z, yaw);
      FX.flash(v.x, v.y, v.z, c.bullet === 'shell' ? 3.2 : c.bullet === 'plasma' ? 2.4 : 1.6, c.bullet === 'plasma' ? this.paint.glow : 0xffc070, 0.07);
    }
    this.recoil = 1;
    if (c.bullet === 'shell') FX.addShake(this.isPlayer ? 0.12 : 0);
    Sfx.play(c.bullet, Game.earVol(this.pos));
    this.spawnT = Math.min(this.spawnT, 0);       // firing ends spawn protection
  }

  /* ---- supplies (heal / armor / power / speed) ---- */
  useSupply(k) {
    if (!this.alive || this.supCd[k] > 0) return false;
    if (k === 'heal' && this.hp >= this.maxHp) return false;
    this.supCd[k] = SUPPLY.cd;
    if (k === 'heal') this.hp = Math.min(this.maxHp, this.hp + this.maxHp * SUPPLY.heal); else this.fx[k] = SUPPLY.dur[k];
    FX.sparks(this.pos.x, this.height * 0.5, this.pos.z, 14, new THREE.Color(SUPPLY.color[k]), 5);
    Sfx.play('repair', Game.earVol(this.pos));
    return true;
  }

  /* ---- damage ---- */
  damage(amount, attacker, kind) {
    if (!this.alive || this.spawnT > 0) return 0;
    amount *= 1 - this.c.armor;
    if (this.fxOn('armor')) amount *= SUPPLY.armorMul;
    if (attacker && attacker !== this) { this.lastHitBy = attacker; this.lastHitT = this.time; }
    this.hp -= amount; this.flashT = 0.1;
    if (this.isPlayer) Hud.hurt(amount);
    if (this.hp <= 0) this.die(attacker, kind || 'shot');
    return amount;
  }
  die(killer, reason) {
    if (!this.alive) return;
    this.alive = false; this.deaths++; this.respawnT = MATCH.respawn; this.deadT = 0; this.hp = 0;
    const credit = killer && killer !== this ? killer : (this.lastHitBy && this.time - this.lastHitT < 6 ? this.lastHitBy : null);
    this.boom();
    if (credit && !credit.remote) { credit.kills++; credit.score += SCORE.kill; }   // remote killers count it on their own client
    if (Net.on) Net.send({ t: 'k', i: this.nid, by: credit ? credit.nid : null, r: reason });
    Game.onKill(credit, this, reason);
  }
  boom() {
    FX.explode(this.pos.x, this.pos.z, 1.8); FX.addShake(Game.earVol(this.pos) * 0.8);
    Sfx.play('boom', Game.earVol(this.pos));
    this.tag.visible = false; this.shell.visible = false; this.rollDir = Math.random() < 0.5 ? -1 : 1;
    for (const m of this.mats) { m.emissive.copy(m.userData.em0); if (!m.userData.c0) m.userData.c0 = m.color.clone(); }
  }
  /** The wreck tips over, darkens, smokes and sinks into the ground. */
  deathAnim(dt) {
    const t = (this.deadT += dt);
    if (t > 3) { this.root.visible = false; return; }
    const k = Math.min(1, t / 0.6), e = 1 - Math.pow(1 - k, 3);
    this.body.rotation.z = e * 0.45 * (this.rollDir || 1);
    this.body.position.y = t > 1.8 ? -(t - 1.8) * this.height * 0.5 : 0;
    const dull = Math.min(0.75, t * 1.2);
    for (const m of this.mats) if (m.userData.c0) m.color.copy(m.userData.c0).multiplyScalar(1 - dull);
    if (Math.random() < 0.3) FX.trail(this.pos.x + rand(-1, 1), this.pos.z + rand(-1, 1), false, null);
  }

  /* ---- network: robots owned by another client ---- */
  netApply(e) {
    this.lastPkt = performance.now();
    this.kills = e.k; this.deaths = e.de; this.score = e.sc;
    if (!e.a) { if (this.alive) this.remoteDie(true); return; }
    const far = !this.net || Math.hypot(e.x - this.pos.x, e.z - this.pos.z) > 10;
    if (!this.alive || far) this.spawn(e.x, e.z, e.y);
    this.net = { x: e.x, z: e.z, y: e.y, am: e.am || 0, v: e.v, t: this.lastPkt };
    this.hp = e.h; this.spawnT = e.sp ? 1 : 0; this.move = e.mv || 0;
    this.fx.armor = e.fa ? 1 : 0; this.fx.power = e.fp ? 1 : 0; this.fx.speed = e.fs ? 1 : 0;
    if (e.f) for (const f of e.f) { Combat.spawnBullet(this, f[0], f[1], f[2], f[3], true); FX.flash(f[0], f[1], f[2], this.c.bullet === 'shell' ? 3.2 : 2, this.c.bullet === 'plasma' ? this.paint.glow : 0xffc070, 0.07); Sfx.play(this.c.bullet, Game.earVol({ x: f[0], z: f[2] })); }
  }
  updateRemote(dt) {
    this.time += dt;
    if (!this.alive) { this.deathAnim(dt); return; }
    if (!this.net) return;
    const n = this.net, age = Math.min(0.3, (performance.now() - n.t) / 1000);
    const px = n.x + Math.sin(n.y) * n.v * age, pz = n.z + Math.cos(n.y) * n.v * age, k = damp(12, dt);
    this.pos.x += (px - this.pos.x) * k; this.pos.z += (pz - this.pos.z) * k;
    this.yaw = wrapAng(this.yaw + wrapAng(n.y - this.yaw) * k); this.speed = n.v;
    this.aim = wrapAng(this.aim + wrapAng(n.am - this.aim) * damp(14, dt));
    this.flashT -= dt; this.spawnT -= dt;
    this.place(dt);
  }
  remoteDie(quiet) {
    if (!this.alive) return;
    this.alive = false; this.deadT = 0; this.hp = 0;
    if (quiet) { this.root.visible = this.tag.visible = false; this.deadT = 9; } else this.boom();
  }
  dispose() { this.scene.remove(this.root); this.scene.remove(this.tag); }
}
