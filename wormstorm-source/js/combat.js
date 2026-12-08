/* =====================================================================
   combat.js : projectiles, hits and splash damage. The shooter's own
   client decides hits; damage to a robot of another client is sent to
   its owner, who applies it.
   ===================================================================== */
'use strict';

const Combat = (() => {
  let scene = null, robots = [];
  const bullets = [], pool = { light: [], shell: [], plasma: [] };
  const tmpC = new THREE.Color();

  /* ---------------- projectiles ---------------- */
  function makeBulletMesh(type, glowCol) {
    let m;
    if (type === 'light') {
      m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.1), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending }));
    } else if (type === 'shell') {
      m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
      m.scale.z = 2.4;
    } else {
      m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), new THREE.MeshBasicMaterial({ color: 0xe8fbff }));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex('glow'), color: glowCol || 0x5fd0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      halo.scale.setScalar(2.2); m.add(halo); m.userData.halo = halo;
    }
    m.material.toneMapped = false; scene.add(m); return m;
  }
  /** vis = true for bullets fired by worms of other clients: they only look
      real; the shooter's own client decides the damage. */
  function spawnBullet(owner, x, y, z, yaw, vis) {
    const c = owner.c, type = c.bullet;
    let mesh = pool[type].pop() || makeBulletMesh(type);
    if (mesh.userData.halo) mesh.userData.halo.material.color.setHex(owner.paint.glow);
    mesh.visible = true; mesh.position.set(x, y, z); mesh.rotation.set(0, yaw, 0);
    const sp = c.bulletSpeed;
    bullets.push({ owner, vis: !!vis, type, x, y, z, vx: Math.sin(yaw) * sp, vz: Math.cos(yaw) * sp, life: c.range / sp, dmg: c.dmg * (owner.fxOn('power') ? SUPPLY.powerMul : 1), splash: c.splash, mesh });
  }
  function freeBullet(i) { const b = bullets[i]; b.mesh.visible = false; pool[b.type].push(b.mesh); bullets[i] = bullets[bullets.length - 1]; bullets.pop(); }

    /** Damage goes to the robot's owner: local robots take it directly,
      robots of other clients get a network hit message. */
  function hitRobot(w, dmg, by, kind) {
    if (!w.alive || w.spawnT > 0) return;
    if (by && !by.remote) { by.dmgDone += dmg; by.score += Math.round(dmg * SCORE.perDmg); if (by.isPlayer) Hud.dmgNum(w, dmg * (1 - w.c.armor) * (w.fxOn('armor') ? SUPPLY.armorMul : 1)); }
    if (w.remote) Net.queueHit(w, dmg, by, kind); else w.damage(dmg, by, kind);
  }
  /** Explosion damage around a point; the owner is immune. */
  function splash(x, z, R, dmg, owner, direct) {
    for (const w of robots) {
      if (!w.alive || w === owner || w === direct || w.spawnT > 0) continue;
      const d = Math.hypot(w.pos.x - x, w.pos.z - z) - w.R;
      if (d < R) hitRobot(w, dmg * (1 - Math.max(0, d) / R * 0.6), owner, 'splash');
    }
  }
  function impact(b, x, z, target) {
    const y = b.y;
    if (b.type === 'light') { FX.sparks(x, y, z, 6); FX.flash(x, y, z, 1.4, 0xffc070, 0.06); }
    else if (b.type === 'plasma') FX.plasmaBurst(x, y, z, b.owner.paint.glow);
    else { FX.explode(x, z, 0.75); Sfx.play('boom', Game.earVol({ x, z }) * 0.6); FX.addShake(Game.earVol({ x, z }) * 0.25); }
    if (b.vis) return;
    if (b.splash > 0) splash(x, z, b.splash, b.dmg * (b.type === 'shell' ? 0.5 : 0.3), b.owner, target);
    if (target && b.owner.isPlayer) Hud.hitMarker();
  }
  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life -= dt;
      const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.6));
      const sdt = dt / steps; let done = false;
      for (let s = 0; s < steps && !done; s++) {
        b.x += b.vx * sdt; b.z += b.vz * sdt;
        if (Arena.solidAt(b.x, b.z, b.y)) { impact(b, b.x, b.z, null); done = true; break; }
        for (const w of robots) {
          if (!w.alive || w === b.owner) continue;
          const hr = w.R * 0.9;
          if ((w.pos.x - b.x) ** 2 + (w.pos.z - b.z) ** 2 < hr * hr) {
            if (!b.vis) hitRobot(w, b.dmg, b.owner, 'shot');
            impact(b, b.x, b.z, w); done = true; break;
          }
        }
      }
      if (done || b.life <= 0) { if (!done && b.type === 'shell') impact(b, b.x, b.z, null); freeBullet(i); continue; }
      b.mesh.position.set(b.x, b.y, b.z);
      if (b.type === 'shell' && Math.random() < 0.6) FX.trail(b.x, b.z, true, FX.COL.fire);
      if (b.type === 'plasma' && Math.random() < 0.8) FX.sparks(b.x, b.y, b.z, 1, tmpC.setHex(b.owner.paint.glow), 2);
    }
  }
  function init(sc, list) { scene = sc; robots = list; }
  function update(dt) { updateBullets(dt); }
  function reset() { for (let i = bullets.length - 1; i >= 0; i--) freeBullet(i); }
  return { init, update, reset, spawnBullet, splash };
})();
