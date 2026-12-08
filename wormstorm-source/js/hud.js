/* =====================================================================
   hud.js : the battle HUD of the first Wormstorm — rank + name, radar,
   timer, info line, HP bar + reload bar, supplies (1-4) with cooldowns,
   active effects, kill feed, floating damage numbers, players board
   (Tab / T), death message, leave-battle dialog.
   ===================================================================== */
'use strict';

const Hud = (() => {
  let rctx = null, radarT = 0, boardT = 0, lastHurt = 0, lastFx = '', fpsN = 0, fpsT = 0;
  const nums = [], NV = new THREE.Vector3();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function init() { rctx = $('radar').getContext('2d'); }
  function show(on) {
    $('battle').hidden = !on;
    if (!on) { for (const n of nums) n.el.remove(); nums.length = 0; return; }
    $('feed').innerHTML = ''; $('board').hidden = true; $('deadmsg').hidden = true; $('confirm').hidden = true; $('fxs').innerHTML = ''; lastFx = '';
    $('battle').classList.remove('touched', 'ontarget');
  }

  /** Name, rank badge, XP, info line, weapon icon, supplies: once per match. */
  function setup(p, online) {
    const d = Profile.data, need = Profile.xpNeed(d.level);
    $('hRank').innerHTML = `<span class="rb">${d.level}</span>`; $('hName').textContent = d.name;
    $('hXpI').style.width = clamp(d.xp / need, 0, 1) * 100 + '%'; $('hXp').textContent = d.xp.toLocaleString('ru-RU') + ' / ' + need.toLocaleString('ru-RU');
    $('hinfo').innerHTML = `<b>${esc(tr('map.industrial'))}</b> · ${online ? tr('h.online') : tr('h.bots')} · <span id="hcnt"></span>`;
    const img = typeof Menu !== 'undefined' && Menu.thumb('w_' + p.weapon);
    $('sFireIcon').innerHTML = img ? `<img src="${img}" alt="" style="width:100%;height:100%;object-fit:contain">` : '';
    $('gunIco').innerHTML = img ? `<img src="${img}" alt="">` : '';
    $('hfoot').textContent = `UID: ${d.name} | MAP: ${tr('map.industrial')} | MODE: ${online ? 'ONLINE' : 'BOTS'} | VER: 2.0`;
    $('sups').innerHTML = SUPPLY_KINDS.map((k, i) => `<button class="sup" data-k="${k}" aria-label="${esc(tr('sup.' + k))}"><svg><use href="#s-${k}"/></svg><span class="cd"></span><kbd class="pc-only">${i + 1}</kbd><b></b></button>`).join('');
    for (const b of $('sups').children) b.onpointerdown = (ev) => { ev.preventDefault(); ev.stopPropagation(); Game.useSupply(b.dataset.k); };
  }

  function update(dt, p, robots, timeLeft, cam, time, online) {
    const s = Math.max(0, Math.ceil(timeLeft));
    $('timer').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); $('timer').classList.toggle('low', s <= 30);
    const hp = p.alive ? p.hp : 0;
    $('hpI').style.width = clamp(hp / p.maxHp, 0, 1) * 100 + '%'; $('hpB').textContent = Math.max(0, Math.ceil(hp)) + ' / ' + p.maxHp;
    $('rlI').style.width = p.reloadFrac * 100 + '%';
    const cd = $('sFire').querySelector('.cd'); cd.style.setProperty('--c', 1 - p.reloadFrac);
    // supplies cooldown
    for (const b of $('sups').children) { const k = b.dataset.k, c = p.supCd[k] / SUPPLY.cd; b.querySelector('.cd').style.setProperty('--c', clamp(c, 0, 1)); b.classList.toggle('off', !p.alive || c > 0); b.querySelector('b').textContent = c > 0 ? Math.ceil(p.supCd[k]) : ''; }
    // reload circle (bottom-left), team-score style bars: me vs the leader
    const rf = p.reloadFrac; $('gunFg').style.strokeDashoffset = 100 - rf * 100; $('gunP').textContent = Math.round(rf * 100) + '%';
    const lead = robots.reduce((m, o) => (o !== p && o.score > m ? o.score : m), 0), top = Math.max(1, p.score, lead);
    $('tsB').querySelector('b').textContent = p.score; $('tsB').querySelector('u').style.width = (p.score / top) * 100 + '%';
    $('tsR').querySelector('b').textContent = lead; $('tsR').querySelector('u').style.width = (lead / top) * 100 + '%';
    // active effects
    const act = SUPPLY_KINDS.filter((k) => p.fx[k] > 0).map((k) => k + Math.ceil(p.fx[k])).join(',');
    if (act !== lastFx) { lastFx = act; $('fxs').innerHTML = SUPPLY_KINDS.filter((k) => p.fx[k] > 0).map((k) => `<div class="fxc"><svg><use href="#s-${k}"/></svg><b>${Math.ceil(p.fx[k])}</b></div>`).join(''); }
    const hc = $('hcnt'); if (hc) hc.textContent = tr('h.cnt', robots.length);
    radarT -= dt; if (radarT <= 0) { radarT = 0.05; radar(p, robots); }
    boardT -= dt; if (boardT <= 0) { boardT = 0.5; renderBoard(p, robots, online); }
    if (time - lastHurt > 0.25) $('vign').style.opacity = p.alive && p.hp < p.maxHp * 0.3 ? 0.55 + Math.sin(time * 6) * 0.15 : 0;
    drawNums(cam, time);
    fpsN++; fpsT += dt;
    if (fpsT >= 1) { const c = fpsN >= 50 ? 'g' : fpsN >= 30 ? 'y' : 'r'; $('fps').innerHTML = `FPS: <span class="${c}" style="display:inline">${fpsN}</span>`; fpsN = 0; fpsT = 0;
      const pg = online ? Net.ping : null; $('ping').innerHTML = pg == null ? '' : `Ping: <span class="${pg < 80 ? 'g' : pg < 160 ? 'y' : 'r'}" style="display:inline">${pg}</span>`; }
    $('battle').classList.toggle('ontarget', !!aimTarget(p, robots));
  }
  /** Is somebody straight in front of the gun? (red crosshair) */
  function aimTarget(p, robots) {
    if (!p.alive) return null;
    const a = p.aimYaw, dx = Math.sin(a), dz = Math.cos(a);
    for (const o of robots) {
      if (o === p || !o.alive) continue;
      const rx = o.pos.x - p.pos.x, rz = o.pos.z - p.pos.z, al = rx * dx + rz * dz;
      if (al < 0 || al > p.c.range) continue;
      if (Math.abs(rx * dz - rz * dx) < o.R && Arena.los(p.pos.x, p.pos.z, o.pos.x, o.pos.z)) return o;
    }
    return null;
  }

  /* heading-up radar, like the first game */
  function radar(p, robots) {
    const g = rctx, W = 200, c = W / 2, R = 92, rng = 70, f = p.yaw, cf = Math.cos(f), sf = Math.sin(f);
    g.clearRect(0, 0, W, W); g.beginPath(); g.arc(c, c, R, 0, 7); g.fillStyle = 'rgba(30,34,38,.55)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, R * 0.55, 0, 7); g.stroke();
    const pt = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; const sx = -dx * cf + dz * sf, sy = -(dx * sf + dz * cf); const d = Math.hypot(sx, sy) / rng * R; const k = d > R - 8 ? (R - 8) / d : 1; return [c + sx / rng * R * k, c + sy / rng * R * k, d > R - 8]; };
    const dia = (x, y, col, s) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); };
    for (const o of robots) { if (o === p || !o.alive) continue; const q = pt(o.pos.x, o.pos.z); dia(q[0], q[1], o.isBot || !Game.online ? '#ff5a4a' : '#ffb84a', q[2] ? 5 : 7); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(c, c - 10); g.lineTo(c + 7, c + 7); g.lineTo(c, c + 3); g.lineTo(c - 7, c + 7); g.closePath(); g.fill();
  }

  /* players board (Tab / T) */
  const ratio = (r) => (r.deaths ? r.kills / r.deaths : r.kills).toFixed(1);
  function renderBoard(p, robots, online) {
    if ($('board').hidden) return;
    const list = [...robots].sort((a, b) => b.score - a.score || a.deaths - b.deaths);
    const row = (r, i) => `<div class="tpr${r === p ? ' me' : ''}${r.isBot ? ' bot' : ''}"><span class="nm"><small>${i + 1}.</small><i>${esc(r.name)}</i></span><span>${ratio(r)}</span><span class="sco">${r.score}</span><span class="kd">${r.kills} / ${r.deaths}</span></div>`;
    const head = `<div class="tph"><span>${tr('th.player')}</span><span>${tr('th.ratio')}</span><span>${tr('th.score')}</span><span>${tr('th.kd')}</span></div>`;
    $('board').innerHTML = `<div class="tbh"><span>${esc(tr('map.industrial'))} · ${online ? tr('h.online') : tr('h.bots')}</span><kbd class="pc-only">T</kbd></div><div class="tbw one"><div class="tp dm"><div class="tpt"><span>${tr('tb.all')}</span><small>${robots.length}</small></div>${head}${list.map(row).join('')}</div></div>`;
  }
  function showBoard(v, p, robots, online) { $('board').hidden = !v; boardT = 0; if (v) renderBoard(p, robots, online); }

  /* floating damage numbers over the robot that was hit */
  function dmgNum(o, dmg) {
    if (!o || dmg <= 0) return;
    const now = Game.time, last = nums.find((n) => n.o === o && now - n.t0 < 0.35);
    if (last) { last.v += dmg; last.t0 = now; last.el.textContent = '-' + Math.round(last.v); return; }
    const el = document.createElement('div'); el.className = 'dmg me' + (dmg >= 60 ? ' big' : ''); el.textContent = '-' + Math.round(dmg); $('dmgs').appendChild(el);
    nums.push({ o, v: dmg, t0: now, born: now, el, ox: (Math.random() - 0.5) * 1.6 });
  }
  function drawNums(cam, time) {
    const w = innerWidth, h = innerHeight;
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i], age = time - n.born;
      if (age > 1.1 || age < 0) { n.el.remove(); nums.splice(i, 1); continue; }
      NV.set(n.o.pos.x + n.ox, n.o.height + 1.2 + age * 2, n.o.pos.z).project(cam);
      if (NV.z > 1) { n.el.style.opacity = 0; continue; }
      n.el.style.transform = `translate(${((NV.x + 1) / 2) * w}px,${((1 - NV.y) / 2) * h}px) translate(-50%,-50%) scale(${age < 0.12 ? 1.4 - age * 3 : 1})`;
      n.el.style.opacity = age > 0.75 ? Math.max(0, 1 - (age - 0.75) / 0.35) : 1;
    }
  }

  /* kill feed: killer [weapon] victim */
  function feed(killer, victim, reason, player) {
    const cls = (e) => !e ? 'kw' : e === player ? 'km' : 'kw';
    const d = document.createElement('div'); d.className = 'fi' + (killer === player ? ' mine' : '') + (victim === player ? ' dead' : '');
    const k = killer && killer !== victim ? killer : null;
    const wimg = k && typeof Menu !== 'undefined' && Menu.thumb('w_' + k.weapon);
    d.innerHTML = k ? `<span class="${cls(k)}">${esc(k.name)}</span><span class="fw">${wimg ? `<img src="${wimg}" alt="" style="height:18px;vertical-align:middle">` : '✕'}</span><span class="${cls(victim)}">${esc(victim.name)}</span>`
      : `<span class="${cls(victim)}">${esc(victim.name)}</span><span class="fw">✕</span>`;
    const f = $('feed'); f.prepend(d); while (f.children.length > 5) f.lastChild.remove();
    setTimeout(() => d.remove(), 5000);
  }
  function toast(text) { const t = $('bToast'); t.textContent = text; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); }
  function msg(text) { toast(text); }
  function hurt(amount) { lastHurt = Game.time; $('vign').style.opacity = Math.min(0.9, 0.25 + amount / 60); }
  let hmTimer = 0;
  function hitMarker() { const h = $('hitmark'); h.style.opacity = 1; clearTimeout(hmTimer); hmTimer = setTimeout(() => { h.style.opacity = 0; }, 180); Sfx.play('hit', 0.5); }
  function dead(sec) { const d = $('deadmsg'); if (sec == null) { d.hidden = true; return; } d.hidden = false; d.querySelector('b').textContent = Math.max(1, Math.ceil(sec)); }
  return { init, show, setup, update, showBoard, dmgNum, feed, toast, msg, hurt, hitMarker, dead, esc, statBars };

  /** Stat bars used by the garage (menu.js). */
  function statBars(st, compact) {
    const row = (l, v, col) => `<div class="sbar" style="--c:${col}"><span>${l}</span><div class="seg">${Array.from({ length: 8 }, (_, i) => `<i class="${i < Math.round(v * 8) ? 'on' : ''}"></i>`).join('')}</div><em>${Math.round(v * 8)}/8</em></div>`;
    return row(tr('st.speed'), st.speed, '#5be37d') + row(tr('st.armor'), st.armor, '#46b8ff') + row(tr('st.damage'), st.damage, '#ff6a3a') + (compact ? '' : row(tr('st.reload'), st.reload, '#5be37d'));
  }
})();
