/* =====================================================================
   main.js : renderer, game state machine, match flow and main loop.
   ===================================================================== */
'use strict';

const Game = (() => {
  let renderer, battleScene, cam, env;
  let worms = [], player = null, mode = 'menu', paused = false;
  let time = 0, matchT = 0, camYaw = 0, deathShown = false, ended = false;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), ndc = new THREE.Vector2(), hitP = new THREE.Vector3();
  const stats = { collected: 0, kills: 0 };

  /* ---------- boot ---------- */
  function boot() {
    Profile.load(); Sfx.on = Profile.data.sound;
    if (isTouch) document.body.classList.add('touch');
    const q = Profile.data.quality;
    renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: q !== 'low', powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'high' ? 2 : q === 'mid' ? 1.5 : 1));
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    env = makeEnv();
    applyLang();
    $('loadBar').style.width = '5%'; $('loadTxt').textContent = tr('load.models');
    Models.loadAssets((f) => { $('loadBar').style.width = 5 + f * 10 + '%'; }).then(() => step(0.15, tr('load.hangar'), () => {
      Menu.init(env);
      step(0.5, tr('load.arena'), () => {
        buildBattle();
        step(0.9, tr('load.engines'), () => {
          Input.init($('gl')); Hud.init(); wire(); onResize(); addEventListener('resize', onResize);
          $('loader').classList.add('out'); setTimeout(() => $('loader').remove(), 600);
          renderer.setAnimationLoop(loop);
          afterBoot();
        });
      });
    }));
  }
  function step(p, txt, fn) { $('loadBar').style.width = p * 100 + '%'; $('loadTxt').textContent = txt; setTimeout(fn, 30); }

  /** A soft studio environment map so metal armor has something to reflect. */
  function makeEnv() {
    const s = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 32, 16), col = [];
    const top = new THREE.Color(0xb9d3e6), mid = new THREE.Color(0x77808a), bot = new THREE.Color(0x3a3027);
    for (let i = 0; i < geo.attributes.position.count; i++) { const y = geo.attributes.position.getY(i) / 50; const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(bot, -y); col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [x, y, z] of [[20, 30, 10], [-25, 20, -15], [0, 35, -30]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 14), lamp); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.04); pm.dispose();
    return rt.texture;
  }
  function buildBattle() {
    battleScene = new THREE.Scene();
    battleScene.environment = env; battleScene.fog = new THREE.Fog(0xb8c3c6, 90, 230);
    battleScene.background = Tex('sky'); Arena.build(battleScene);
    FX.init(battleScene); Combat.init(battleScene, worms);
    cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 500);
    // compile shaders now so the first match doesn't stutter
    renderer.compile(battleScene, cam);
  }
  function wire() {
    $('exitBtn').onclick = () => setPause(true);
    $('cNo').onclick = () => setPause(false);
    $('cYes').onclick = () => { setPause(false); endMatch(time < 20); };
    $('fsBtn').onclick = toggleFs;
    $('boardBtn').onclick = () => { boardPinned = $('board').hidden; Hud.showBoard(boardPinned, player, worms, online); };
    $('board').onclick = () => { boardPinned = false; Hud.showBoard(false); };
    document.querySelector('#battle .tops').onclick = () => { if (!isTouch) return; boardPinned = $('board').hidden; Hud.showBoard(boardPinned, player, worms, online); };
    $('btnAgain').onclick = () => { $('ov-results').hidden = true; startMatch(online); };
    $('btnMenu').onclick = () => { $('ov-results').hidden = true; toMenu(); };
    addEventListener('pointerdown', () => Sfx.resume(), { once: false, passive: true });
    addEventListener('beforeunload', () => { if (online) Net.leave(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'battle' && !ended && !online) setPause(true); });
    // login screen
    let tab = 'in';
    const setTab = (t) => { tab = t; for (const b of document.querySelectorAll('#loginTabs button')) b.classList.toggle('on', b.dataset.tab === t); $('lgGo').textContent = tr(t === 'in' ? 'login.goIn' : 'login.goUp'); $('lgErr').textContent = ''; };
    $('loginTabs').onclick = (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); };
    $('loginForm').onsubmit = async (e) => {
      e.preventDefault(); Sfx.resume();
      const u = $('lgUser').value.trim(), pw = $('lgPass').value;
      $('lgErr').textContent = ''; $('lgGo').disabled = true; $('lgGo').textContent = tr('login.wait');
      try {
        if (tab === 'up') await Api.signUp(u, pw); else { await Api.signIn(u, pw); await Api.load(); }
        if (tab === 'up' && Api.local) await Api.load();
        enterMenu();
      } catch (err) { $('lgErr').textContent = Api.errText(err); }
      $('lgGo').disabled = false; $('lgGo').textContent = tr(tab === 'in' ? 'login.goIn' : 'login.goUp');
    };
    for (const sel of document.querySelectorAll('.langsel')) {
      sel.value = LANG; sel.onchange = () => { setLang(sel.value); for (const o of document.querySelectorAll('.langsel')) o.value = LANG; setTab(tab); Menu.refreshAll(); };
    }
    $('btnLogout').onclick = async () => { $('ov-settings').hidden = true; await Api.signOut(); Menu.hideAll(); $('scr-login').hidden = false; };
  }
  function enterMenu() { $('scr-login').hidden = true; Menu.setShowcase(); Menu.go('menu'); Net.initLobby(); }
  async function afterBoot() {
    applyLang();
    let okSession = false;
    try { okSession = await Api.restore(); if (okSession) await Api.load(); } catch (e) { okSession = false; }
    if (okSession) enterMenu(); else { Menu.hideAll(); $('scr-login').hidden = false; }
  }
  function onResize() {
    renderer.setSize(innerWidth, innerHeight);
    for (const c of [cam, Menu.cam]) if (c) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
    if (cam) cam.fov = innerWidth < innerHeight ? 62 : 52, cam.updateProjectionMatrix();
    FX.setScale(innerHeight * renderer.getPixelRatio());
  }

  /* ---------- match flow ---------- */
  let online = false, roundStartT = 0, nrTimer = 0;
  const byNid = (id) => worms.find((w) => w.nid === id);
  function makeBot(i, nid) {
    const used = new Set(worms.map((w) => w.name));
    const name = BOT_NAMES.find((n, k) => k >= i && !used.has(n)) || BOT_NAMES.find((n) => !used.has(n)) || 'Bot' + i;
    const cls = CLASS_KEYS[i % 3], weapon = Math.random() < 0.5 ? DEFAULT_WEAPON[cls] : pick(WEAPON_KEYS), bot = new Robot({ name, cls, weapon, paint: randi(0, PAINTS[cls].length - 1), isBot: true, scene: battleScene, nid: nid || 'bot' + i });
    AI.attach(bot, 0.4 + ((i % 7) / 7) * 0.5); worms.push(bot);
    const s = Arena.spawnPoint(worms); bot.spawn(s.x, s.z, yawTo(s.x, s.z, 0, 0));
    return bot;
  }
  async function startMatch(wantOnline) {
    Sfx.resume();
    if (wantOnline === undefined) wantOnline = Profile.data.mode === 'online';
    for (const w of worms) w.dispose(); worms.length = 0;
    FX.clear(); online = false;
    if (wantOnline) {
      Menu.toast(tr('net.connecting'));
      try { await Net.join(); online = true; } catch (e) { Menu.toast(tr('net.fail')); return; }
    }
    Combat.reset();
    const d = Profile.data;
    player = new Robot({ name: d.name, cls: d.cls, weapon: d.weapon, paint: d.paint[d.cls], isPlayer: true, scene: battleScene, nid: online ? Net.me : 'me' });
    worms.push(player);
    if (!online) for (let i = 0; i < MATCH.bots; i++) makeBot(i);
    const s = Arena.spawnPoint(worms); player.spawn(s.x, s.z, yawTo(s.x, s.z, 0, 0));
    camYaw = player.aimYaw; snapCamera();
    time = 0; matchT = MATCH.duration; roundStartT = 0; stats.kills = 0; ended = false; deathShown = false; paused = false; boardPinned = false;
    mode = 'battle'; Menu.hideAll(); Hud.show(true); Hud.setup(player, online); Input.setEnabled(true);
    document.body.classList.add('in-battle'); document.body.classList.toggle('online', online);
    $('ov-results').hidden = true;
    if (online) { ensureBots(); Hud.msg(tr('net.room', Net.room, Net.humans), 'info'); }
    Hud.msg(tr('msg.start'), 'info');
  }
  function toMenu() {
    if (online) Net.leave(); online = false; clearTimeout(nrTimer);
    for (const w of worms) w.dispose(); worms.length = 0; Combat.reset(false); FX.clear();
    mode = 'menu'; Input.setEnabled(false); Hud.show(false); document.body.classList.remove('in-battle', 'online'); renderer.toneMappingExposure = 1.05;
    $('ov-results').hidden = true;
    Menu.setShowcase(); Menu.go('menu');
  }
  /** Esc / Leave: the "leave the battle?" dialog. Battles with bots wait while it is open. */
  function setPause(v) {
    if (mode !== 'battle' || ended) return;
    $('confirm').hidden = !v;
    if (!online) paused = v;
  }
  let boardPinned = false;
  function toggleFs() {
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
  }
  async function endMatch(quit) {
    if (quit) { ended = true; Input.setEnabled(false); Hud.dead(null); toMenu(); return; }
    ended = true; Input.setEnabled(false); Hud.dead(null); $('confirm').hidden = true; $('board').hidden = true;
    const list = [...worms].sort((a, b) => b.score - a.score), rank = list.indexOf(player) + 1;
    const seconds = online ? time - roundStartT : time;
    $('resTitle').textContent = rank === 1 ? tr('res.win') : tr('res.over', rank);
    const table = `<table class="res-tbl">${list.slice(0, 8).map((w, i) => `<tr class="${w === player ? 'me' : ''}"><td>${i + 1}. ${Hud.esc(w.name)}${w.isBot ? '' : online && w !== player ? ' ●' : ''}</td><td>${w.c.name}</td><td>${w.kills} / ${w.deaths}</td><td>${w.score}</td></tr>`).join('')}</table>`;
    const grid = `<div class="res-grid"><div><small>${tr('res.rank')}</small><b>#${rank}</b></div><div><small>${tr('res.score')}</small><b>${player.score}</b></div><div><small>${tr('res.kills')}</small><b>${player.kills}</b></div><div><small>${tr('res.deaths')}</small><b>${player.deaths}</b></div></div>`;
    $('resBody').innerHTML = grid + `<div class="rewards" id="resRew">${tr('res.saving')}</div>` + table + (online ? `<p class="sub" id="resNext"></p>` : '');
    $('btnAgain').hidden = online; $('ov-results').hidden = false;
    try {
      const r = await Api.finish({ score: player.score, kills: player.kills, deaths: player.deaths, collected: 0, rank, players: worms.length, seconds });
      $('resRew').innerHTML = `<span><svg><use href="#i-gem"/></svg>+${r.crystals}</span><span><svg><use href="#i-gold"/></svg>+${r.gold}</span><span>XP +${r.xp}</span>${r.ups ? `<span style="color:var(--gr)">${tr('res.lvl', Profile.data.level)}</span>` : ''}`;
    } catch (e) { $('resRew').textContent = Api.errText(e); }
    Menu.refreshWallet();
    if (online) intermission();
  }
  /* online rounds: 12 s break, then the host starts the next round */
  function intermission() {
    let n = 12; const tick = () => { if (!ended || mode !== 'battle') return; const el = $('resNext'); if (el) el.textContent = tr('res.next', n); if (n-- <= 0) { if (Net.isHost) { Net.send({ t: 'nr' }); newRound(); } else nrTimer = setTimeout(() => { if (ended) newRound(); }, 8000); return; } nrTimer = setTimeout(tick, 1000); };
    tick();
  }
  function newRound() {
    if (mode !== 'battle' || !ended) return;
    clearTimeout(nrTimer); ended = false; matchT = MATCH.duration; roundStartT = time; stats.kills = 0;
    $('ov-results').hidden = true; Input.setEnabled(true);
    for (const w of worms) if (!w.remote) { w.kills = w.deaths = w.score = 0; const s = Arena.spawnPoint(worms); w.spawn(s.x, s.z, yawTo(s.x, s.z, 0, 0)); }
    else { w.kills = w.deaths = w.score = 0; }
    if (player === undefined) return;
    Hud.dead(null); deathShown = false; camYaw = player.yaw;
    Hud.msg(tr('msg.start'), 'info');
  }
  function onKill(killer, victim, reason) {
    if (mode !== 'battle') return;
    Hud.feed(killer, victim, reason, player);
    if (killer === player && victim !== player) stats.kills++;
    if (victim === player) { Hud.dead(MATCH.respawn); deathShown = true; }
  }

  /* ---------- network callbacks (see net.js) ---------- */
  /** Host keeps bots so the room always has ~8 worms. */
  function ensureBots() {
    if (!online || !Net.isHost) return;
    const want = Math.max(0, Math.min(MATCH.bots, 8 - Net.humans));
    const bots = worms.filter((w) => w.isBot);
    for (let i = 0; bots.length < want && i < 20; i++) { const nid = 'b' + Net.me.slice(0, 4) + i; if (!byNid(nid)) bots.push(makeBot(i, nid)); }
    while (bots.length > want) { const b = bots.pop(); Net.send({ t: 'rm', id: b.nid }); removeWorm(b); }
  }
  function removeWorm(w) { w.dispose(); const i = worms.indexOf(w); if (i >= 0) worms.splice(i, 1); }
  function netMembers(isHost, becameHost, lostHost) {
    if (!online || mode !== 'battle') return;
    if (becameHost) for (const w of worms) if (w.isBot && w.remote) { w.remote = false; if (!w.brain) AI.attach(w); if (!w.alive) w.respawnT = 1; }
    if (lostHost) for (const w of [...worms]) if (w.isBot && !w.remote) { Net.send({ t: 'rm', id: w.nid }); removeWorm(w); }   // the real host runs the bots
    ensureBots();
  }
  function netState(e, from) {
    if (!online || mode !== 'battle') return;
    let w = byNid(e.i);
    if (w && !w.remote) return;                                  // we own it (adopted bot)
    if (!w) {
      if (!e.a && e.x === undefined) return;
      w = new Robot({ name: e.n, cls: e.c, weapon: e.w, paint: e.p, isBot: !!e.b, scene: battleScene, nid: e.i, remote: true });
      w.owner = from; worms.push(w);
    } else if (w.cls !== e.c || w.paintIdx !== e.p || (e.w && w.weapon !== e.w)) { w.setClass(e.c, e.p, e.w); w.alive = false; w.net = null; }
    w.owner = from; w.name = e.n; w.netApply(e);
  }
  function netHit(h) {
    const w = byNid(h[0]); if (!w || w.remote || !w.alive) return;
    const by = h[3] ? byNid(h[3]) : null;
    w.damage(h[1], by, h[3]);
  }
  function netKill(p) {
    const v = byNid(p.i), k = p.by ? byNid(p.by) : null;
    if (v && v.remote) v.remoteDie(p.r);
    if (k && !k.remote && k !== v) { k.kills++; k.score += SCORE.kill; }
    if (v) onKill(k && k !== v ? k : null, v, p.r);
  }
  function netTime(rt) { if (online && !Net.isHost && typeof rt === 'number' && !ended) matchT = rt; }
  function netNewRound() { if (ended) newRound(); else { matchT = MATCH.duration; } }
  function netRemove(id) { const w = byNid(id); if (w && w.remote) removeWorm(w); }
  function netLeave(id, name) {
    if (!online) return;
    for (const w of [...worms]) if (w.remote && !w.isBot && w.owner === id) { if (name || w.name) Hud.msg(tr('msg.left', w.name), 'info'); removeWorm(w); }
  }

  /* ---------- player input → ctl (controls of the first Wormstorm) ---------- */
  function readPlayer(dt) {
    const p = player, ctl = p.ctl;
    if (Input.take('esc')) setPause($('confirm').hidden);
    if (Input.take('enter') && !$('confirm').hidden) $('cYes').click();
    if (Input.take('fs')) toggleFs();
    if (Input.take('board') === 'toggle') { boardPinned = $('board').hidden; Hud.showBoard(boardPinned, p, worms, online); }
    const hold = Input.take('boardHold');
    if (hold && $('board').hidden) Hud.showBoard(true, p, worms, online); else if (hold === false && !boardPinned && !$('board').hidden) Hud.showBoard(false);
    const sk = Input.take('supply'); if (sk) useSupply(sk);
    if (!p.alive) { ctl.fire = false; ctl.fwd = ctl.turn = 0; return; }
    const d = Input.drive(); ctl.fwd = d.fwd; ctl.turn = d.turn;
    const g = Input.gun();
    if (g.turn) p.aim = wrapAng(p.aim - g.turn * 2.6 * dt);
    if (g.centre) p.aim *= Math.max(0, 1 - dt * 12);
    ctl.fire = Input.firing();
    if (isTouch && ctl.fire) aimAssist(p, dt);
  }
  /** On phones the gun turns by itself toward the closest enemy in front. */
  function aimAssist(p, dt) {
    let best = null, bd = 1e9;
    for (const o of worms) {
      if (o === p || !o.alive) continue;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > p.c.range * 1.05) continue;
      const da = Math.abs(wrapAng(Math.atan2(dx, dz) - p.yaw));
      if (da < 1.1 && d + da * 20 < bd && Arena.los(p.pos.x, p.pos.z, o.pos.x, o.pos.z)) { bd = d + da * 20; best = o; }
    }
    const want = best ? wrapAng(yawTo(p.pos.x, p.pos.z, best.pos.x, best.pos.z) - p.yaw) : 0;
    p.aim = approachAng(p.aim, want, (best ? 2.4 : 1.2) * dt);
  }
  function useSupply(k) {
    if (mode !== 'battle' || !player || ended) return;
    if (!player.alive) return;
    if (player.supCd[k] > 0) { Hud.toast(tr('sup.cd', Math.ceil(player.supCd[k]))); Sfx.play('deny'); return; }
    if (player.useSupply(k)) Hud.toast(tr('sup.' + k) + ': ' + tr('sup.' + k + '.d'));
  }

  /* ---------- camera: behind the robot, looking where the gun points ---------- */
  const camOff = () => (innerHeight > innerWidth ? [21, 13] : [15, 10.5]);
  function cameraTarget(out, look) {
    const p = player, [dist, height] = camOff();
    out.set(p.pos.x - Math.sin(camYaw) * dist, height, p.pos.z - Math.cos(camYaw) * dist);
    look.set(p.pos.x + Math.sin(camYaw) * 8, 2.5, p.pos.z + Math.cos(camYaw) * 8);
  }
  function snapCamera() { cameraTarget(camPos, camLook); cam.position.copy(camPos); cam.lookAt(camLook); }
  function updateCamera(dt) {
    if (player.alive) camYaw = wrapAng(camYaw + wrapAng(player.aimYaw - camYaw) * damp(5, dt));
    const tp = new THREE.Vector3(), tl = new THREE.Vector3(); cameraTarget(tp, tl);
    const k = damp(player.alive ? 8 : 1.5, dt); camPos.lerp(tp, k); camLook.lerp(tl, k);
    cam.position.copy(camPos);
    const sh = FX.shake; if (sh > 0) cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(sh * 0.5));
    cam.lookAt(camLook);
    Arena.follow(player.pos.x, player.pos.z);
  }
  /** Sound volume by distance from the player (for 3D-ish audio). */
  function earVol(pos) { if (!player || mode !== 'battle') return 0; const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z); return clamp(1 - d / 75, 0, 1); }

  /* ---------- main loop ---------- */
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (mode === 'battle') {
      if (!paused && !ended) battleStep(dt);
      else if (ended) { FX.update(dt * 0.5); }
      renderer.render(battleScene, cam);
    } else {
      time += dt; Menu.update(dt, time);
      renderer.render(Menu.scene, Menu.cam);
    }
  }
  function battleStep(dt) {
    time += dt; matchT -= dt;
    readPlayer(dt);
    const now = performance.now();
    for (const w of [...worms]) {
      if (w.remote) {                                               // owned by another client
        w.updateRemote(dt);
        if (now - (w.lastPkt || now) > 6000) removeWorm(w);         // stopped sending: gone
        continue;
      }
      if (w.isBot && w.alive) AI.think(w, dt, worms);
      w.update(dt, worms);
      if (!w.alive && w.respawnT <= 0 && matchT > 0) {
        const s = Arena.spawnPoint(worms); w.spawn(s.x, s.z, yawTo(s.x, s.z, 0, 0));
        if (w === player) { Hud.dead(null); deathShown = false; camYaw = w.aimYaw; }
      }
    }
    Combat.update(dt, time);
    if (online) Net.update(dt, worms, matchT);
    FX.update(dt);
    updateCamera(dt);
    Hud.update(dt, player, worms, matchT, cam, time, online);
    if (deathShown) Hud.dead(player.respawnT);
    if (matchT <= 0 && !ended) endMatch(false);
  }

  /** Test helper: runs n fixed simulation steps without rendering. */
  function simulate(n, dt = 1 / 30) { for (let i = 0; i < n && !ended; i++) battleStep(dt); }

  addEventListener('DOMContentLoaded', boot);
  return { useSupply, startMatch, toMenu, simulate, onKill, earVol, stats, netMembers, netState, netHit, netKill, netTime, netNewRound, netRemove, netLeave, matchTime: () => matchT, get online() { return online; }, get time() { return time; }, get mode() { return mode; }, get worms() { return worms; }, get player() { return player; } };
})();
