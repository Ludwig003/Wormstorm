/* =====================================================================
   ai.js : bot brain for the standing robots.
   Each think-tick a bot picks a goal (enemy to fight / a spot to roam),
   drives toward it tank style (turn, then go), probes ahead so it steers
   around boxes, backs out when it gets stuck, aims its gun with lead and
   a human-like error, and uses supplies when it makes sense.
   Bots fill the same ctl object as the player.
   ===================================================================== */
'use strict';

const AI = (() => {
  function attach(w, skill) {
    w.brain = { t: 0, goal: { x: 0, z: 0 }, mode: 'roam', skill: skill ?? rand(0.45, 0.9), err: 0, errT: 0, unstuck: 0, dir: 1, orbit: Math.random() < 0.5 ? 1 : -1, avoid: 0, avoidT: 0 };
  }
  /** Free distance along a heading (walls and boxes), up to max. */
  function clearance(w, yaw, max) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    for (let d = 2; d <= max; d += 2) if (Arena.hit(w.pos.x + sx * d, w.pos.z + sz * d, w.R * 0.9)) return d - 2;
    return max;
  }

  function think(w, dt, robots) {
    const b = w.brain, ctl = w.ctl, c = w.c;
    b.t -= dt; b.errT -= dt; b.avoidT -= dt;

    /* --- nearest enemy in sight --- */
    let enemy = null, ed = 1e9;
    for (const o of robots) {
      if (o === w || !o.alive || o.spawnT > 0) continue;
      const d = Math.hypot(o.pos.x - w.pos.x, o.pos.z - w.pos.z);
      if (d < c.range * 1.1 && d < ed && Arena.los(w.pos.x, w.pos.z, o.pos.x, o.pos.z)) { ed = d; enemy = o; }
    }

    /* --- gun: lead the target, add aim error; the gun turns on its ring --- */
    let wantAim = 0;
    if (enemy) {
      const t = ed / c.bulletSpeed;
      const ax = enemy.pos.x + Math.sin(enemy.yaw) * enemy.speed * t, az = enemy.pos.z + Math.cos(enemy.yaw) * enemy.speed * t;
      if (b.errT <= 0) { b.err = rand(-1, 1) * (1 - b.skill) * 0.22; b.errT = rand(0.4, 1); }
      wantAim = wrapAng(yawTo(w.pos.x, w.pos.z, ax, az) + b.err - w.yaw);
    }
    w.aim = approachAng(w.aim, wantAim, c.turretTurn * 0.6 * dt);
    ctl.fire = !!enemy && Math.abs(wrapAng(w.aim - wantAim)) < 0.12 && ed < c.range;

    /* --- goal --- */
    if (b.t <= 0) {
      b.t = rand(0.8, 1.8);
      if (enemy && (w.hp > w.maxHp * 0.3 || Math.random() < 0.4)) {
        // keep a fighting distance and circle around the enemy
        if (Math.random() < 0.15) b.orbit = -b.orbit;
        const keep = clamp(c.range * 0.55, 18, 30);
        const a = yawTo(enemy.pos.x, enemy.pos.z, w.pos.x, w.pos.z) + b.orbit * 0.7;
        b.goal.x = enemy.pos.x + Math.sin(a) * keep; b.goal.z = enemy.pos.z + Math.cos(a) * keep; b.mode = 'fight';
      } else if (b.mode !== 'roam' || Math.hypot(b.goal.x - w.pos.x, b.goal.z - w.pos.z) < 8) {
        // roam toward the busiest part of the field
        let tx = rand(-ARENA.half + 12, ARENA.half - 12), tz = rand(-ARENA.half + 12, ARENA.half - 12);
        const o = robots[randi(0, robots.length - 1)];
        if (o && o !== w && o.alive && Math.random() < 0.6) { tx = o.pos.x + rand(-15, 15); tz = o.pos.z + rand(-15, 15); }
        b.goal.x = clamp(tx, -ARENA.half + 8, ARENA.half - 8); b.goal.z = clamp(tz, -ARENA.half + 8, ARENA.half - 8); b.mode = 'roam';
      }
    }

    /* --- driving: probe a fan of headings, take the free one closest to the goal --- */
    if (b.unstuck > 0) { b.unstuck -= dt; ctl.turn = b.dir; ctl.fwd = -0.8; return supplies(w, enemy); }
    if (w.blockedT > 0.5) { b.unstuck = 0.8; b.dir = Math.random() < 0.5 ? -1 : 1; w.blockedT = 0; }
    const want = yawTo(w.pos.x, w.pos.z, b.goal.x, b.goal.z);
    if (b.avoidT <= 0) {
      b.avoidT = 0.2; b.avoid = 0;
      if (clearance(w, want, 10) < 10) {
        let best = null, bc = 1e9;
        for (const off of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3]) {
          const y = want + off, cl = clearance(w, y, 10);
          if (cl >= 8 && Math.abs(off) < bc) { bc = Math.abs(off); best = off; }
        }
        b.avoid = best == null ? (Math.random() < 0.5 ? 2 : -2) : best;
      }
    }
    const head = want + b.avoid, da = wrapAng(head - w.yaw);
    ctl.turn = clamp(-da * 2.5, -1, 1);
    const dist = Math.hypot(b.goal.x - w.pos.x, b.goal.z - w.pos.z);
    ctl.fwd = dist < 4 ? 0 : Math.abs(da) < 1.1 ? 1 : 0.25;
    if (b.mode === 'fight' && enemy && ed < 12) ctl.fwd = -0.6;           // too close: back off while shooting
    supplies(w, enemy);
  }
  /** Bots use supplies too: repair when low, armor/power when fighting. */
  function supplies(w, enemy) {
    if (Math.random() > 0.05) return;
    if (w.hp < w.maxHp * 0.4) w.useSupply('heal');
    if (enemy) { if (w.hp < w.maxHp * 0.7 && Math.random() < 0.5) w.useSupply('armor'); if (Math.random() < 0.3) w.useSupply('power'); }
    else if (Math.random() < 0.1) w.useSupply('speed');
  }
  return { attach, think };
})();
