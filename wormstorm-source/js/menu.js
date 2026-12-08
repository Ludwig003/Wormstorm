/* =====================================================================
   menu.js : the hangar 3D scene behind the menus, and the Main Menu,
   Garage, Shop, Leaderboard, How-to-play and Settings screens.
   ===================================================================== */
'use strict';

const Menu = (() => {
  let scene, cam, turntable, show = null, screen = 'menu';
  let onlineN = 0, spin = 0, spinV = 0, drag = null, gTab = 'hull', thumbs = {};
  const camPose = {
    menu: { p: new THREE.Vector3(0, 5.2, 15.5), t: new THREE.Vector3(0, 2.6, 0) },
    garage: { p: new THREE.Vector3(0, 4.4, 12.6), t: new THREE.Vector3(0, 2.3, 0) },
    other: { p: new THREE.Vector3(5, 6, 17), t: new THREE.Vector3(1.5, 2.6, 0) }
  };
  const camNow = { p: camPose.menu.p.clone(), t: camPose.menu.t.clone() };

  /* ---------------- hangar scene ---------------- */
  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b141c); scene.fog = new THREE.Fog(0x0b141c, 26, 60);
    cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
    const add = (geo, m, x, y, z, ry = 0, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = shadow; o.receiveShadow = true; scene.add(o); return o; };
    // floor and walls
    const floor = add(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: Tex('floor'), roughness: 0.55, metalness: 0.25 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    const wallM = new THREE.MeshStandardMaterial({ map: Tex('corrugated').clone(), color: 0x7d8a93, metalness: 0.5, roughness: 0.6 });
    wallM.map.repeat.set(10, 2); wallM.map.needsUpdate = true;
    add(new THREE.PlaneGeometry(70, 20), wallM, 0, 10, -22, 0, false);
    add(new THREE.PlaneGeometry(50, 20), wallM, -24, 10, 2, Math.PI / 2, false);
    add(new THREE.PlaneGeometry(50, 20), wallM, 24, 10, 2, -Math.PI / 2, false);
    const winM = new THREE.MeshBasicMaterial({ color: 0xbfd6e6 });
    for (let i = -5; i <= 5; i++) add(new THREE.PlaneGeometry(4.4, 2.2), winM, i * 5.6, 14.5, -21.9, 0, false);
    for (let i = -3; i <= 3; i++) { add(new THREE.PlaneGeometry(4.4, 2.2), winM, -23.9, 14.5, i * 6, Math.PI / 2, false); add(new THREE.PlaneGeometry(4.4, 2.2), winM, 23.9, 14.5, i * 6, -Math.PI / 2, false); }
    // roof trusses, crane beam, hanging lamps
    const steel = new THREE.MeshStandardMaterial({ color: 0x2c3238, metalness: 0.7, roughness: 0.5 });
    for (let z = -20; z <= 16; z += 6) add(new THREE.BoxGeometry(48, 0.5, 0.5), steel, 0, 17.5, z, 0, false);
    const crane = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.5, roughness: 0.5 });
    add(new THREE.BoxGeometry(46, 0.9, 0.9), crane, 0, 12.5, -10, 0, false);
    const lampM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    for (const [x, z] of [[-9, -6], [0, -6], [9, -6], [-9, 6], [0, 6], [9, 6]]) { add(new THREE.CylinderGeometry(0.9, 1.2, 0.4, 16), lampM, x, 15, z, 0, false); add(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 4), steel, x, 16.3, z, 0, false); }
    // workshop props
    const red = new THREE.MeshStandardMaterial({ color: 0x8e2a22, metalness: 0.5, roughness: 0.5 });
    const olive = new THREE.MeshStandardMaterial({ color: 0x46512f, metalness: 0.3, roughness: 0.7 });
    const scr = new THREE.MeshBasicMaterial({ color: 0x3fd0ff });
    add(new THREE.BoxGeometry(3, 1.6, 1.2), red, -13, 0.8, -15); add(new THREE.BoxGeometry(3, 1.6, 1.2), red, 13, 0.8, -15, 0.2);
    add(new THREE.BoxGeometry(2.4, 2.2, 1.2), steel, -17, 1.1, -12, 0.5); add(new THREE.BoxGeometry(1.8, 1.1, 0.06), scr, -16.75, 1.9, -11.45, 0.5, false);
    add(new THREE.BoxGeometry(2.4, 2.2, 1.2), steel, 17, 1.1, -12, -0.5); add(new THREE.BoxGeometry(1.8, 1.1, 0.06), scr, 16.75, 1.9, -11.45, -0.5, false);
    for (const [x, z, r] of [[-16, 4, 0.3], [-17.5, 6.5, -0.2], [16, 6, 0.4], [-10, -18, 0], [10, -18, 0.1]]) add(new THREE.BoxGeometry(2.2, 1.4, 1.6), olive, x, 0.7, z, r);
    for (const [x, z] of [[18, 2], [18.8, 3.4], [-19, -3]]) add(new THREE.CylinderGeometry(0.6, 0.6, 1.6, 14), new THREE.MeshStandardMaterial({ color: 0x2f5f8a, metalness: 0.5, roughness: 0.5 }), x, 0.8, z);
    // turntable
    turntable = new THREE.Group(); scene.add(turntable);
    const topM = new THREE.MeshStandardMaterial({ map: Tex('platform'), metalness: 0.6, roughness: 0.4 });
    const sideM = new THREE.MeshStandardMaterial({ color: 0x24282c, metalness: 0.8, roughness: 0.35 });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7, 0.5, 64), [sideM, topM, sideM]); plat.position.y = 0.25; plat.receiveShadow = true; scene.add(plat);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(6.85, 0.08, 8, 96), Models.mat('glow', 0x3fc8ff)); ringA.rotation.x = Math.PI / 2; ringA.position.y = 0.42; scene.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(7.05, 0.07, 8, 96, Math.PI * 0.9), Models.mat('glow', 0xff7a2a)); ringB.rotation.x = Math.PI / 2; ringB.position.y = 0.3; scene.add(ringB);
    scene.userData.rings = [ringA, ringB];
    turntable.position.y = 0.5;
    // lights
    Models.linearize(scene);
    scene.add(new THREE.HemisphereLight(0xa8c4d8, 0x2a2622, 0.55));
    const key = new THREE.SpotLight(0xfff0dc, 2.2, 60, 0.55, 0.5, 1.2); key.position.set(6, 16, 10); key.target.position.set(0, 1.5, 0);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key); scene.add(key.target);
    const rim = new THREE.SpotLight(0x5fc8ff, 2.4, 50, 0.6, 0.6, 1.2); rim.position.set(-8, 9, -10); rim.target.position.set(0, 2, 0); scene.add(rim); scene.add(rim.target);
    const warm = new THREE.PointLight(0xff8a3a, 1.2, 22); warm.position.set(6, 3, 6); scene.add(warm);
    setShowcase();
  }
  /** Rebuilds the worm on the turntable from the profile. */
  function setShowcase(cls, paintIdx, weapon) {
    const d = Profile.data; cls = cls || d.cls; paintIdx = paintIdx ?? d.paint[cls]; weapon = weapon || d.weapon;
    const key = cls + '/' + paintIdx + '/' + weapon; if (show && show.key === key) return;
    if (show) { turntable.remove(show.group); }
    show = Models.buildShowcase(cls, PAINTS[cls][paintIdx], 13, weapon, paintIdx); turntable.add(show.group); show.key = key;
  }

  /** Renders small preview images of each class for the garage cards. */
  function makeThumbs(envTex) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(256, 200); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    const s = new THREE.Scene(); s.environment = envTex;
    s.add(new THREE.HemisphereLight(0xdfefff, 0x333333, 1)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(4, 8, 6); s.add(dl);
    const c = new THREE.PerspectiveCamera(36, 256 / 200, 0.1, 100); c.position.set(6, 6.5, 11); c.lookAt(0.4, 2, 0);
    for (const k of CLASS_KEYS) {
      if (CLASSES[k].img) { thumbs[k] = CLASSES[k].img; continue; }        // the artist's picture
      const w = Models.buildShowcase(k, PAINTS[k][0], 11); w.group.rotation.y = -0.5; s.add(w.group);
      r.render(s, c); thumbs[k] = r.domElement.toDataURL('image/png'); s.remove(w.group);
    }
    // weapons: the turret alone
    c.position.set(3.7, 2.5, 4.4); c.lookAt(0.1, 0.5, 0.95);
    for (const k of WEAPON_KEYS) {
      if (WEAPONS[k].img) { thumbs['w_' + k] = WEAPONS[k].img; continue; }
      const h = Models.buildHead('speedy', PAINTS[DEFAULT_BODY[k]][0], k); h.group.remove(...h.group.children.filter((o) => o !== h.turret));
      h.turret.position.set(0, 0, 0); h.turret.scale.setScalar(k === 'cannon' && !h.turret.userData.model ? 1 : 1); h.group.rotation.y = 1.05; s.add(h.group);
      r.render(s, c); thumbs['w_' + k] = r.domElement.toDataURL('image/png'); s.remove(h.group);
    }
    r.dispose(); r.forceContextLoss && r.forceContextLoss();
  }

  /* ---------------- screens ---------------- */
  function go(name) {
    Sfx.play('ui'); $('scr-login').hidden = true;
    for (const s of ['menu', 'play', 'garage', 'shop', 'leader', 'help']) $('scr-' + s).hidden = s !== name;
    screen = name;
    if (name === 'menu') refreshMenu(); if (name === 'garage') renderGarage(); if (name === 'shop') renderShop(); if (name === 'leader') renderLeader(); if (name === 'play') renderPlay();
    refreshWallet();
  }
  /** Battle cards: quick battle, online, garage, team battle (soon). */
  function renderPlay() {
    $('pcOnN').textContent = onlineN ? tr('m.online', onlineN) : tr('p.online.d');
  }
  function refreshWallet() {
    const d = Profile.data;
    $('pCry').textContent = d.crystals.toLocaleString('en'); $('pGold').textContent = d.gold.toLocaleString('en');
    for (const el of document.querySelectorAll('.wCry')) el.textContent = d.crystals.toLocaleString('en');
    for (const el of document.querySelectorAll('.wGold')) el.textContent = d.gold.toLocaleString('en');
  }
  function refreshMenu() {
    const d = Profile.data, C = statsFor(d.cls, d.weapon), P = PAINTS[d.cls][d.paint[d.cls]];
    $('pName').textContent = d.name; $('pLvl').textContent = d.level;
    const need = Profile.xpNeed(d.level); $('pXp').style.width = (d.xp / need) * 100 + '%'; $('pXpT').textContent = d.xp + '/' + need;
    setShowcase();
    $('mClass').innerHTML = `<h4>${C.name}<small>${P.name}</small></h4><p class="wsub">${C.wname}</p>${Hud.statBars(C.stats)}`;

    refreshWallet();
  }

  /* garage */
  const LOCKED = { turret: ['Railgun MK-II', 'Flak Twin'], tail: ['Reactive Plating', 'Spiked Plating'] };
  function renderGarage() {
    const d = Profile.data, cls = d.cls, C = statsFor(cls, d.weapon);
    for (const t of document.querySelectorAll('#gTabs .tab')) t.classList.toggle('on', t.dataset.tab === gTab);
    let html = '';
    if (gTab === 'hull') {
      html = CLASS_KEYS.map((k) => `<button class="gi ${k === cls ? 'sel eq' : ''}" data-cls="${k}"><img src="${thumbs[k] || ''}" alt=""><div><b>${CLASSES[k].name}</b><br><small>${tr('c.' + k + '.t')}</small></div></button>`).join('');
    } else if (gTab === 'turret') {
      html = WEAPON_KEYS.map((k) => `<button class="gi ${k === d.weapon ? 'sel eq' : ''}" data-weapon="${k}"><img src="${thumbs['w_' + k] || ''}" alt=""><div><b>${WEAPONS[k].name}</b><br><small>${tr('w.' + k + '.t')}</small></div></button>`).join('');
    } else if (gTab === 'tail') {
      const own = { speedy: 'Light Alloy Rings', heavy: 'Tracked Armor Blocks', plasma: 'Energy Coil Rings' }[cls];
      html = `<button class="gi sel eq"><img src="${thumbs[cls] || ''}" alt=""><div><b>${own}</b><br><small>${tr('g.equipped')}</small></div></button>` +
        LOCKED[gTab].map((n) => `<button class="gi locked" data-soon="1"><svg class="lk"><use href="#i-lock"/></svg><div style="display:grid;place-items:center;color:var(--mute)"><svg style="width:46px;height:46px"><use href="#i-crate"/></svg></div><div><b>${n}</b><br><small>${tr('g.soon')}</small></div></button>`).join('');
    } else {
      html = PAINTS[cls].map((p, i) => {
        const owned = p.cost === 0 || d.owned[cls + i], eq = d.paint[cls] === i;
        const hex = (n) => '#' + n.toString(16).padStart(6, '0');
        return `<button class="gi ${eq ? 'sel eq' : ''} ${owned ? '' : 'locked'}" data-paint="${i}">${owned ? '' : '<svg class="lk"><use href="#i-lock"/></svg>'}<div class="swatch" style="background:linear-gradient(135deg,${hex(p.primary)} 0 55%,${hex(p.accent)} 55% 80%,${hex(p.glow)} 80%)"></div><div><b>${p.name}</b><br>${owned ? `<small>${eq ? tr('g.equipped') : tr('g.owned')}</small>` : `<span class="price"><svg><use href="#i-gem"/></svg>${p.cost}</span>`}</div></button>`;
      }).join('');
    }
    $('gGrid').innerHTML = html;
    $('gName').textContent = gTab === 'turret' ? C.wname : C.name; $('gDesc').textContent = gTab === 'turret' ? tr('w.' + d.weapon + '.d') : tr('c.' + cls + '.d');
    $('gBars').innerHTML = Hud.statBars(C.stats);
    $('gInfo').innerHTML = [[tr('i.hp'), C.hp], [tr('i.armor'), Math.round(C.armor * 100) + '%'], [tr('i.shield'), C.shield], [tr('i.dmg'), C.dmg + (C.volley === 'both' ? ' ×2' : '')], [tr('i.reload'), C.reload + 's'], [tr('i.splash'), C.splash ? C.splash + ' m' : '—'], [tr('i.speed'), C.speed + ' m/s']]
      .map(([a, b]) => `<div class="row2"><span>${a}</span><b>${b}</b></div>`).join('');
  }
  let busy = false;
  async function garageClick(e) {
    const b = e.target.closest('.gi'); if (!b || busy) return;
    const d = Profile.data;
    try {
      busy = true;
      if (b.dataset.cls) { if (b.dataset.cls !== d.cls) { await Api.setClass(b.dataset.cls); setShowcase(); } Sfx.play('ui'); }
      else if (b.dataset.weapon) { if (b.dataset.weapon !== d.weapon) { await Api.setWeapon(b.dataset.weapon); setShowcase(); } Sfx.play('ui'); }
      else if (b.dataset.paint != null) {
        const i = +b.dataset.paint, p = PAINTS[d.cls][i], wasOwned = p.cost === 0 || d.owned[d.cls + i];
        await Api.paint(d.cls, i); if (!wasOwned) toast(tr('g.unlocked', p.name));
        setShowcase(); Sfx.play('ui');
      } else if (b.dataset.soon) toast(tr('g.soon'));
    } catch (err) { toast(Api.errText(err)); Sfx.play('deny'); }
    busy = false; renderGarage(); refreshWallet();
  }

  /* shop */
  function renderShop() {
    const d = Profile.data;
    const art = { crate: 'i-crate', pack: 'i-gem', gold: 'i-gold', soon: 'i-dash' };
    const tone = { blue: '#46b8ff', green: '#5be37d', orange: '#ff8a1e', purple: '#b77dff' };
    $('shopGrid').innerHTML = SHOP.map((o) => `<div class="offer" style="--tone:${tone[o.tone]}"><h4>${tr('s.' + o.id)}</h4><div class="art"><svg><use href="#${art[o.kind]}"/></svg></div>` +
      (o.kind === 'soon' ? `<button class="buy" disabled>${tr('s.soon')}</button>` : `<button class="buy" data-offer="${o.id}" ${d[o.cur] < o.price ? 'disabled' : ''}><svg><use href="#${o.cur === 'gold' ? 'i-gold' : 'i-gem'}"/></svg>${o.price}</button>`) + '</div>').join('');
  }
  async function buy(id) {
    if (busy) return; busy = true;
    try {
      const r = await Api.buy(id), [kind, val] = String(r).split(':');
      $('shopMsg').textContent = kind === 'paint' ? tr('g.unlocked', PAINTS[val.replace(/\d/g, '')][+val.slice(-1)].name + ' (' + CLASSES[val.replace(/\d/g, '')].name + ')') : tr(kind === 'gold' ? 'r.gold' : 'r.crystals', val);
      Sfx.play('repair');
    } catch (err) { $('shopMsg').textContent = Api.errText(err); Sfx.play('deny'); }
    busy = false; renderShop(); refreshWallet();
  }

  /* leaderboard */
  async function renderLeader() {
    $('lbRows').innerHTML = '<p class="note" style="padding:14px 6px">…</p>';
    let rows = [];
    try { rows = await Api.leaderboard(); } catch (e) { $('lbRows').innerHTML = `<p class="note" style="padding:14px 6px">${Api.errText(e)}</p>`; return; }
    $('lbRows').innerHTML = rows.length ? rows.map((r, i) => `<div class="lbr ${r.username === Profile.data.name ? 'me' : ''}"><span>${i + 1}</span><span>${Hud.esc(r.username)} <small style="color:var(--mute)">· ${r.level}</small></span><span>${CLASSES[r.best_cls] ? CLASSES[r.best_cls].name : ''}</span><span>${r.best_kills}</span><span>${r.best_score}</span></div>`).join('')
      : `<p class="note" style="padding:14px 6px">${tr('l.empty')}</p>`;
  }

  let toastT = 0;
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1800); }

  /* ---------------- wiring ---------------- */
  function init(envTex) {
    buildScene(); scene.environment = envTex; makeThumbs(envTex);
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
    $('gTabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) { gTab = t.dataset.tab; Sfx.play('ui'); renderGarage(); } });
    $('gGrid').addEventListener('click', garageClick);
    $('shopGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-offer]'); if (b) buy(b.dataset.offer); });
    $('btnPlay').onclick = () => go('play');
    $('btnEquip').onclick = () => go('play');
    $('pcGarage').onclick = () => go('garage');
    $('pcQuick').onclick = () => { Profile.data.mode = 'bots'; Profile.save(); Game.startMatch(false); };
    $('pcOnline').onclick = () => { if (Api.local) { toast(tr('err.net')); return; } Profile.data.mode = 'online'; Profile.save(); Game.startMatch(true); };
    Net.onOnline((n) => { onlineN = n; if (screen === 'play') renderPlay(); });
    $('btnFs').onclick = () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); };
    $('btnSettings').onclick = () => { $('setSound').checked = Profile.data.sound; $('setQuality').value = Profile.data.quality; $('ov-settings').hidden = false; };
    $('btnSetClose').onclick = () => { Profile.data.sound = Sfx.on = $('setSound').checked; Profile.data.quality = $('setQuality').value; Profile.save(); $('ov-settings').hidden = true; };
    // drag to rotate the turntable (mouse + touch)
    const cv = $('gl');
    cv.addEventListener('pointerdown', (e) => { if (Game.mode !== 'menu') return; drag = { x: e.clientX }; });
    addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; spinV = dx * 0.012; spin += dx * 0.012; });
    addEventListener('pointerup', () => { drag = null; });
  }
  function enter() { go(screen === 'garage' ? 'garage' : 'menu'); }
  function hideAll() { for (const s of ['menu', 'play', 'garage', 'shop', 'leader', 'help']) $('scr-' + s).hidden = true; }
  /** Per-frame: idle animation, turntable, camera glide. */
  function update(dt, time) {
    if (!drag) { spinV *= Math.pow(0.04, dt); spin += spinV + (screen === 'garage' ? 0 : dt * 0.18); }
    turntable.rotation.y = spin;
    show.update(time);
    scene.userData.rings[1].rotation.z = time * 0.4;
    const pose = screen === 'menu' ? camPose.menu : screen === 'garage' ? camPose.garage : camPose.other;
    const k = damp(3, dt); camNow.p.lerp(pose.p, k); camNow.t.lerp(pose.t, k);
    // keep the worm framed on narrow (portrait) screens
    const aspect = innerWidth / innerHeight, back = aspect < 1 ? 1.9 : aspect < 1.4 ? 1.25 : 1;
    cam.position.copy(camNow.p).multiplyScalar(1).setZ(camNow.p.z * back).setY(camNow.p.y * (aspect < 1 ? 1.25 : 1));
    cam.lookAt(camNow.t);
  }
  /** Re-renders texts after a language change. */
  function refreshAll() { applyLang(); if (!$('scr-' + screen).hidden) go(screen); }
  return { thumb: (k) => thumbs[k], init, update, go, enter, hideAll, refreshMenu, refreshWallet, refreshAll, setShowcase, toast, get scene() { return scene; }, get cam() { return cam; }, get screen() { return screen; } };
})();
