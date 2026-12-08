/* =====================================================================
   utils.js : small math helpers, DOM shortcut, local save, sound
   ===================================================================== */
'use strict';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
/** Wrap an angle to [-PI, PI]. */
const wrapAng = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
/** Move angle `cur` toward `target` by at most `step` radians. */
const approachAng = (cur, target, step) => { const d = wrapAng(target - cur); return Math.abs(d) <= step ? target : cur + Math.sign(d) * step; };
const yawTo = (fx, fz, tx, tz) => Math.atan2(tx - fx, tz - fz);
/** Frame-rate independent smoothing factor. */
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

/** Seeded RNG so the arena layout is identical for everyone (needed later for multiplayer). */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Player profile ----------
   Progress (level, crystals, class, paints…) comes from the server via Api
   and is copied into Profile.data. Only device settings are kept locally. */
const Profile = {
  data: null,
  load() {
    let st = null; try { st = JSON.parse(localStorage.getItem('wormtank.settings') || 'null'); } catch (e) { st = null; }
    this.data = { name: '', level: 1, xp: 0, crystals: 0, gold: 0, cls: 'heavy', weapon: 'cannon', paint: { speedy: 0, heavy: 0, plasma: 0 }, owned: {},
      sound: true, quality: isTouch ? 'mid' : 'high', mode: 'bots' };
    if (st) Object.assign(this.data, { sound: st.sound !== false, quality: st.quality || this.data.quality, mode: st.mode === 'online' ? 'online' : 'bots' });
    return this.data;
  },
  save() { try { localStorage.setItem('wormtank.settings', JSON.stringify({ sound: this.data.sound, quality: this.data.quality, mode: this.data.mode })); } catch (e) { /* storage blocked */ } },
  xpNeed(level) { return 500 + (level - 1) * 350; }
};

/* ---------- Tiny WebAudio synth: no sound files needed ---------- */
const Sfx = {
  ctx: null, master: null, on: true,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.35; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noise.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  resume() { this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  /** Plays a tone or noise burst. vol is scaled by distance from the listener. */
  play(kind, vol = 1) {
    if (!this.on || !this.ctx || vol <= 0.02) return;
    const c = this.ctx, t = c.currentTime, g = c.createGain(); g.connect(this.master);
    const env = (a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    const osc = (type, f0, f1, dur) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.05); };
    const noise = (dur, fq, q = 1) => { const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fq; f.Q.value = q; s.connect(f); f.connect(g); s.start(t); s.stop(t + dur); };
    switch (kind) {
      case 'light': env(0.003, 0.08, 0.25); noise(0.1, 2600); osc('square', 420, 140, 0.07); break;
      case 'shell': env(0.005, 0.35, 0.6); noise(0.4, 700); osc('sawtooth', 120, 40, 0.3); break;
      case 'plasma': env(0.005, 0.22, 0.35); osc('sawtooth', 1400, 180, 0.2); osc('sine', 700, 1500, 0.12); break;
      case 'boom': env(0.01, 0.9, 0.9); noise(1.0, 420); osc('sine', 90, 30, 0.8); break;
      case 'hit': env(0.002, 0.06, 0.3); noise(0.07, 3800); break;
      case 'pick': env(0.003, 0.12, 0.18); osc('sine', 900, 1700, 0.1); break;
      case 'dash': env(0.02, 0.5, 0.35); noise(0.55, 1600); osc('sawtooth', 200, 600, 0.45); break;
      case 'mine': env(0.005, 0.18, 0.3); osc('square', 600, 600, 0.06); break;
      case 'repair': env(0.03, 0.6, 0.25); osc('triangle', 300, 900, 0.55); break;
      case 'heat': env(0.01, 0.5, 0.3); osc('square', 220, 110, 0.45); break;
      case 'ui': env(0.002, 0.07, 0.15); osc('sine', 660, 990, 0.06); break;
      case 'deny': env(0.002, 0.12, 0.2); osc('square', 180, 140, 0.1); break;
    }
  }
};

/** Merge several BufferGeometries into one (non-indexed). Lets one InstancedMesh
    draw a whole multi-part tail segment in a single draw call. */
function mergeGeos(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
