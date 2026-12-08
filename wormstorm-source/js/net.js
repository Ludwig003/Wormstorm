/* =====================================================================
   net.js : online battles over Supabase Realtime (no game server needed,
   works on GitHub Pages).

   Model ("owner-authoritative", the same idea as the old Wormstorm):
   - Every client simulates ONLY its own robot; the room host (the player
     who joined first) also simulates the bots.
   - 10 times per second each client broadcasts one packet with the state
     of the robots it owns + events (shots, hits it caused). Other clients
     interpolate those robots.
   - The shooter detects hits and sends them to the victim's owner, who
     applies the damage. Whoever dies announces it ('k'), so kills and
     scores never get counted twice.
   - Rooms: lobby presence tells how many players are in each room; we
     join the first room with a free slot (max 8 players, bots fill up).
   ===================================================================== */
'use strict';

const Net = (() => {
  const SEND_HZ = 10, MAX_HUMANS = 8, ROOMS = 40;
  let lobby = null, room = null, roomNo = 0, me = '', joinT = 0, on = false, host = false;
  let members = [], sendT = 0, seq = 0, onlineCb = null, ping = null, pingT = 0;
  const out = { hits: [], shots: new Map() };
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;

  function subscribe(ch, onOk) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 9000);
      ch.subscribe(async (s) => {
        if (s === 'SUBSCRIBED') { clearTimeout(t); try { await onOk(); } catch (e) {} res(); }
        else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); rej(new Error(s)); }
      });
    });
  }
  const uid = () => me + '.' + (++seq).toString(36);

  /* ---------- lobby: online counter + room occupancy ---------- */
  async function initLobby() {
    if (!sb || lobby) return;
    if (!me) me = String(Profile.data.id || 'x').replace(/-/g, '').slice(0, 8) + Math.random().toString(36).slice(2, 5);
    lobby = sb.channel('wt-lobby', { config: { presence: { key: me } } });
    lobby.on('presence', { event: 'sync' }, () => { if (onlineCb) onlineCb(Object.keys(lobby.presenceState()).length); });
    try { await subscribe(lobby, () => lobby.track({ room: 0 })); } catch (e) { lobby = null; }
  }
  function roomCounts() {
    const c = {}; if (!lobby) return c;
    for (const arr of Object.values(lobby.presenceState())) { const r = arr[0] && arr[0].room; if (r) c[r] = (c[r] || 0) + 1; }
    return c;
  }

  /* ---------- room ---------- */
  async function join() {
    if (!sb) throw new Error('no_server');
    await initLobby();
    const counts = roomCounts(), map = 'r'; roomNo = 1;
    while (roomNo < ROOMS && (counts[map + roomNo] || 0) >= MAX_HUMANS) roomNo++;
    if (lobby) lobby.track({ room: map + roomNo });
    room = sb.channel('wt-room-' + map + '-' + roomNo, { config: { broadcast: { self: false }, presence: { key: me } } });
    room.on('broadcast', { event: 'm' }, ({ payload }) => { try { recv(payload); } catch (e) { console.warn(e); } });
    room.on('presence', { event: 'sync' }, syncMembers);
    joinT = Date.now();
    await subscribe(room, () => room.track({ n: Profile.data.name, jt: joinT }));
    // give presence a moment to tell us who is already here, so a newcomer
    // never thinks it is the host (that would duplicate bots and crystals)
    await new Promise((r) => setTimeout(r, 1500));
    on = true; members = []; syncMembers();
    send({ t: 'hello' });
    return roomNo;
  }
  function syncMembers() {
    if (!room) return;
    const st = room.presenceState();
    const now = Object.entries(st).map(([id, arr]) => ({ id, jt: (arr[0] && arr[0].jt) || 0, n: arr[0] && arr[0].n }));
    if (!now.find((m) => m.id === me)) now.push({ id: me, jt: joinT, n: Profile.data.name });
    now.sort((a, b) => a.jt - b.jt || (a.id < b.id ? -1 : 1));
    if (!on) { members = now; return; }
    const before = new Set(members.map((m) => m.id)), after = new Set(now.map((m) => m.id));
    for (const m of members) if (!after.has(m.id)) Game.netLeave(m.id, m.n);
    for (const m of now) if (!before.has(m.id) && m.id !== me && m.n) Hud.msg(tr('msg.joined', m.n), 'info');
    members = now;
    if (!on) return;
    const wasHost = host; host = members[0].id === me;
    Game.netMembers(host, !wasHost && host, wasHost && !host);
  }
  function leave() {
    if (room) { send({ t: 'bye' }); const c = room; room = null; setTimeout(() => { try { sb.removeChannel(c); } catch (e) {} }, 250); }
    if (lobby) lobby.track({ room: 0 });
    on = false; host = false; members = []; out.hits = []; out.shots.clear();
  }
  function send(p) { if (!room) return; p.from = me; try { room.send({ type: 'broadcast', event: 'm', payload: p }); } catch (e) {} }

  /* ---------- outgoing queues (flushed in the 10 Hz packet) ---------- */
  function queueShot(w, x, y, z, yaw) { if (!on) return; let a = out.shots.get(w.nid); if (!a) out.shots.set(w.nid, (a = [])); a.push([r2(x), r2(y), r2(z), r3(yaw)]); }
  function queueHit(target, dmg, by, kind) { if (on) out.hits.push([target.nid, r1(dmg), by ? by.nid : null, kind || 'shot']); }

  function stateOf(w) {
    const e = { i: w.nid, n: w.name, c: w.cls, w: w.weapon, p: w.paintIdx, b: w.isBot ? 1 : 0, a: w.alive ? 1 : 0, k: w.kills, de: w.deaths, sc: w.score };
    if (w.alive) Object.assign(e, { x: r2(w.pos.x), z: r2(w.pos.z), y: r3(w.yaw), am: r3(w.aim), v: r1(w.speed), mv: r1(w.move),
      h: Math.ceil(w.hp), sp: w.spawnT > 0 ? 1 : 0, fa: w.fxOn('armor') ? 1 : 0, fp: w.fxOn('power') ? 1 : 0, fs: w.fxOn('speed') ? 1 : 0 });
    const f = out.shots.get(w.nid); if (f) e.f = f;
    return e;
  }
  function update(dt, worms, matchT) {
    if (!on) return;
    pingT -= dt; if (pingT <= 0) { pingT = 2; if (host) ping = null; else if (members[0]) send({ t: 'pg', to: members[0].id, s: Date.now() }); }
    sendT -= dt; if (sendT > 0) return; sendT = 1 / SEND_HZ;
    const p = { t: 's', l: worms.filter((w) => !w.remote).map(stateOf) };
    if (host) p.rt = Math.round(matchT * 10) / 10;
    if (out.hits.length) p.hs = out.hits;
    send(p);
    out.hits = []; out.shots.clear();
  }

  /* ---------- incoming ---------- */
  function recv(p) {
    if (!p || p.from === me) return;
    switch (p.t) {
      case 's':
        if (p.rt != null && members[0] && members[0].id === p.from) Game.netTime(p.rt);
        if (p.l) for (const e of p.l) Game.netState(e, p.from);
        if (p.hs) for (const h of p.hs) Game.netHit(h);
        break;
      case 'hello': if (host) send({ t: 'sync', to: p.from, rt: Game.matchTime() }); break;
      case 'sync': if (p.to === me) Game.netTime(p.rt); break;
      case 'pg': if (p.to === me) send({ t: 'po', to: p.from, s: p.s }); break;
      case 'po': if (p.to === me) ping = Math.max(1, Math.round(Date.now() - p.s)); break;
      case 'k': Game.netKill(p); break;
      case 'nr': Game.netNewRound(); break;
      case 'rm': Game.netRemove(p.id); break;
      case 'bye': Game.netLeave(p.from); break;
    }
  }
  return {
    join, leave, send, update, queueShot, queueHit, uid, initLobby,
    onOnline(cb) { onlineCb = cb; }, get on() { return on; }, get isHost() { return !on || host; }, get me() { return me; },
    get ping() { return host ? null : ping; }, get humans() { return members.length; }, get room() { return roomNo; }, maxHumans: MAX_HUMANS
  };
})();
