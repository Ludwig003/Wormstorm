/* =====================================================================
   api.js : accounts and saved progress (Supabase).
   - Sign-up / sign-in with username + password (Supabase Auth; the
     username becomes an internal e-mail, same as the old Wormstorm, so
     old accounts keep working).
   - Progress lives in table public.wt_players and is changed only through
     server functions (wt_profile, wt_set_class, wt_paint, wt_finish_match,
     wt_buy) that validate prices and cap rewards: the client can't cheat.
   - If Supabase is not reachable at all, a local (this device only) mode
     is used so the game still runs for development.
   ===================================================================== */
'use strict';

const SUPA = { url: 'https://laqeegopjsmfapmogqku.supabase.co', key: 'sb_publishable_4izRzxfbV7vkzK4hM0v-Sw_HJxd4uA-' };
let sb = null;
try { if (window.supabase && SUPA.url) sb = window.supabase.createClient(SUPA.url, SUPA.key); } catch (e) { sb = null; }

const Api = (() => {
  const ok = async (p) => { const { data, error } = await p; if (error) throw error; return data; };
  /** username → internal e-mail (identical to the old game, so old accounts sign in). */
  const nameEmail = (u) => 'u' + [...new TextEncoder().encode(u.trim().toLowerCase())].map((x) => x.toString(16).padStart(2, '0')).join('') + '@wormstorm.app';
  const ERR = { 'Invalid login credentials': 'err.login', 'User already registered': 'err.taken', username_taken: 'err.taken', bad_username: 'err.badUser',
    confirm_on: 'err.confirm', not_enough_crystals: 'err.noCry', not_enough_gold: 'err.noGold', too_fast: 'err.tooFast', too_short: 'err.tooShort', short_pw: 'err.short' };
  function errText(e) {
    const m = (e && (e.message || e)) + '';
    for (const k in ERR) if (m.includes(k)) return tr(ERR[k]);
    if (/fetch|network|Failed/i.test(m)) return tr('err.net'); if (/rate limit/i.test(m)) return tr('err.rate');
    return m;
  }
  const USERS = 'wormtank.users', SESS = 'wormtank.session';
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  async function hashPw(salt, pw) {
    try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw)); return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
    catch (e) { let h = 5381; for (const c of salt + pw) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return 'f' + h.toString(16); }
  }
  const validName = (u) => /^[A-Za-z0-9_-]{3,16}$/.test(u);

  /** Copies a server row into Profile.data (keeps local settings). */
  function apply(row) {
    const d = Profile.data;
    Object.assign(d, { id: row.id, name: row.username, level: row.level, xp: row.xp, crystals: row.crystals, gold: row.gold, cls: row.cls, weapon: WEAPONS[row.weapon] ? row.weapon : DEFAULT_WEAPON[row.cls],
      paint: Object.assign({ speedy: 0, heavy: 0, plasma: 0 }, row.paint || {}), owned: row.owned || {},
      kills: row.kills || 0, battles: row.battles || 0, bestScore: row.best_score || 0 });
    return d;
  }
  const localRow = () => { const u = lsGet(USERS, {})[api.key]; return u && u.row; };
  function saveLocal(row) { const us = lsGet(USERS, {}); if (us[api.key]) { us[api.key].row = row; lsSet(USERS, us); } apply(row); return row; }

  const api = {
    get local() { return !sb; }, user: null, key: null,
    errText,
    async restore() {
      if (!sb) { const k = lsGet(SESS, null); if (k && lsGet(USERS, {})[k]) { this.key = k; return true; } return false; }
      try { const { data } = await sb.auth.getSession(); this.user = data.session ? data.session.user : null; } catch (e) { this.user = null; }
      return !!this.user;
    },
    async signUp(u, pw) {
      u = u.trim(); if (!validName(u)) throw new Error('bad_username'); if (pw.length < 6) throw new Error('short_pw');
      if (!sb) {
        const us = lsGet(USERS, {}), k = u.toLowerCase(); if (us[k]) throw new Error('username_taken');
        const salt = Math.random().toString(36).slice(2);
        us[k] = { salt, hash: await hashPw(salt, pw), row: { id: 'l-' + k, username: u, level: 1, xp: 0, crystals: 600, gold: 10, cls: 'heavy', weapon: 'cannon', paint: { speedy: 0, heavy: 0, plasma: 0 }, owned: {}, kills: 0, battles: 0, best_score: 0 } };
        lsSet(USERS, us); lsSet(SESS, k); this.key = k; return;
      }
      const d = await ok(sb.auth.signUp({ email: nameEmail(u), password: pw, options: { data: { username: u, display_name: u } } }));
      if (!d.session) throw new Error('confirm_on');
      this.user = d.user; await this.load(u);
    },
    async signIn(u, pw) {
      u = u.trim();
      if (!sb) {
        const r = lsGet(USERS, {})[u.toLowerCase()];
        if (!r || r.hash !== (await hashPw(r.salt, pw))) throw new Error('Invalid login credentials');
        this.key = u.toLowerCase(); lsSet(SESS, this.key); return;
      }
      const d = await ok(sb.auth.signInWithPassword({ email: nameEmail(u), password: pw })); this.user = d.user;
    },
    async signOut() { if (!sb) { lsSet(SESS, null); this.key = null; return; } try { await sb.auth.signOut(); } catch (e) {} this.user = null; },
    /** Loads (creating on first visit) the Worm-Tank profile. */
    async load(nameHint) {
      if (!sb) return apply(localRow());
      const meta = this.user && this.user.user_metadata;
      return apply(await ok(sb.rpc('wt_profile', { p_username: nameHint || (meta && meta.username) || null })));
    },
    async setClass(cls) {
      if (!sb) { const r = localRow(); r.cls = cls; return saveLocal(r); }
      return apply(await ok(sb.rpc('wt_set_class', { p_cls: cls })));
    },
    async setWeapon(w) {
      if (!sb) { const r = localRow(); r.weapon = w; return saveLocal(r); }
      return apply(await ok(sb.rpc('wt_set_weapon', { p_weapon: w })));
    },
    async paint(cls, idx) {
      if (!sb) {
        const r = localRow(), cost = PAINTS[cls][idx].cost, k = cls + idx;
        if (cost && !r.owned[k]) { if (r.crystals < cost) throw new Error('not_enough_crystals'); r.crystals -= cost; r.owned[k] = true; }
        r.paint[cls] = idx; return saveLocal(r);
      }
      return apply(await ok(sb.rpc('wt_paint', { p_cls: cls, p_idx: idx })));
    },
    /** Sends match stats; the server decides the rewards. */
    async finish(s) {
      if (!sb) {
        const r = localRow(), win = s.rank === 1 && s.players > 1;
        const cry = s.collected * 2 + s.kills * 30 + (win ? 150 : s.rank <= 3 && s.players > 3 ? 60 : 0), gold = (win ? 5 : 0) + Math.floor(s.kills / 3), xp = Math.floor(s.score / 4) + 50;
        r.crystals += cry; r.gold += gold; r.xp += xp; let ups = 0; while (r.xp >= Profile.xpNeed(r.level)) { r.xp -= Profile.xpNeed(r.level); r.level++; ups++; }
        r.kills += s.kills; r.battles++; r.best_score = Math.max(r.best_score, s.score); saveLocal(r);
        return { crystals: cry, gold, xp, ups };
      }
      const res = await ok(sb.rpc('wt_finish_match', { p_score: s.score, p_kills: s.kills, p_deaths: s.deaths, p_collected: s.collected, p_rank: s.rank, p_players: s.players, p_seconds: Math.round(s.seconds) }));
      apply(res.profile); return res;
    },
    /** Shop purchase. Returns a reward string like "crystals:350", "gold:12", "paint:heavy3". */
    async buy(offer) {
      if (!sb) {
        const r = localRow(), o = SHOP.find((x) => x.id === offer); if (r[o.cur] < o.price) throw new Error(o.cur === 'gold' ? 'not_enough_gold' : 'not_enough_crystals');
        r[o.cur] -= o.price; let txt;
        if (offer === 'crate') { const n = randi(200, 900); r.crystals += n; txt = 'crystals:' + n; }
        else if (offer === 'cry') { r.crystals += 1000; txt = 'crystals:1000'; } else { r.gold += 40; txt = 'gold:40'; }
        saveLocal(r); return txt;
      }
      const res = await ok(sb.rpc('wt_buy', { p_offer: offer })); apply(res.profile); return res.reward;
    },
    async leaderboard() {
      if (!sb) { return Object.values(lsGet(USERS, {})).map((u) => u.row).filter((r) => r.best_score > 0).sort((a, b) => b.best_score - a.best_score).slice(0, 20).map((r) => ({ username: r.username, best_score: r.best_score, best_kills: 0, best_cls: r.cls, level: r.level })); }
      return ok(sb.from('wt_players').select('username,best_score,best_kills,best_cls,level').gt('best_score', 0).order('best_score', { ascending: false }).limit(20));
    }
  };
  return api;
})();
