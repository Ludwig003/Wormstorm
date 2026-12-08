/* =====================================================================
   textures.js : every texture is drawn procedurally on a canvas,
   so the prototype needs no image files at all.
   ===================================================================== */
'use strict';

const Tex = (() => {
  const cache = {};
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function toTex(c, rep = 1, srgb = true) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    t.anisotropy = 4; if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function speckle(g, w, h, n, cols, rmin, rmax, alpha) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = alpha * Math.random(); g.fillStyle = pick(cols);
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rand(rmin, rmax), 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  /* Cracked, muddy arena ground */
  function dirt() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#6e5b45'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 260, ['#5a4936', '#7e6a51', '#655240', '#8a7559'], 10, 46, 0.5);
    speckle(g, 512, 512, 2600, ['#3e3226', '#9a8668', '#52432f'], 0.6, 2.4, 0.7);
    speckle(g, 512, 512, 40, ['#56603a', '#4b5733'], 12, 34, 0.35);
    g.strokeStyle = 'rgba(40,30,20,.55)'; g.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      let x = Math.random() * 512, y = Math.random() * 512; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rand(-22, 22); y += rand(-22, 22); g.lineTo(x, y); }
      g.stroke();
    }
    return toTex(c, 22);
  }
  /* Concrete for barriers and walls */
  function concrete() {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#8d8c86'; g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, 120, ['#7b7a74', '#9d9c95', '#86857e'], 6, 22, 0.45);
    speckle(g, 256, 256, 2200, ['#5c5b56', '#b3b2ab'], 0.4, 1.4, 0.6);
    speckle(g, 256, 256, 14, ['#596347', '#4f5a3d'], 6, 18, 0.35); // moss
    g.fillStyle = 'rgba(40,40,36,.25)';
    for (let i = 0; i < 6; i++) g.fillRect(Math.random() * 256, 0, rand(2, 8), 256);   // rain streaks
    g.strokeStyle = 'rgba(30,30,28,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
    return toTex(c, 1);
  }
  /* Corrugated metal for hangars */
  function corrugated() {
    const [c, g] = canvas(256, 256);
    for (let x = 0; x < 256; x += 8) {
      const gr = g.createLinearGradient(x, 0, x + 8, 0);
      gr.addColorStop(0, '#5b646b'); gr.addColorStop(0.5, '#8c969c'); gr.addColorStop(1, '#4a5258');
      g.fillStyle = gr; g.fillRect(x, 0, 8, 256);
    }
    speckle(g, 256, 256, 40, ['#6b4a2e', '#7a5434'], 3, 12, 0.35);
    g.fillStyle = 'rgba(30,30,30,.35)'; g.fillRect(0, 126, 256, 3);
    return toTex(c, 1);
  }
  /* Yellow/black hazard stripes */
  function hazard() {
    const [c, g] = canvas(256, 64);
    g.fillStyle = '#16181b'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#e7b21f';
    for (let x = -64; x < 320; x += 48) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 88, 0); g.lineTo(x + 64, 0); g.fill(); }
    speckle(g, 256, 64, 300, ['#000'], 0.5, 1.5, 0.4);
    const t = toTex(c, 1); t.repeat.set(8, 1); return t;
  }
  /* Sci-fi armor panels: light grey so material colour tints it */
  function panel() {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, 60, ['#c9c9c9', '#e9e9e9'], 8, 30, 0.6);
    g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 2;
    g.strokeRect(8, 8, 240, 240); g.beginPath(); g.moveTo(8, 128); g.lineTo(248, 128); g.moveTo(128, 8); g.lineTo(128, 128); g.stroke();
    g.fillStyle = 'rgba(30,30,30,.5)';
    for (const [x, y] of [[20, 20], [236, 20], [20, 236], [236, 236], [20, 116], [236, 116]]) { g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-14, 14), y + rand(-5, 5)); g.stroke(); }
    speckle(g, 256, 256, 30, ['#7a6a5a'], 1, 4, 0.5); // chipped paint
    return toTex(c, 1);
  }
  function tread() {
    const [c, g] = canvas(64, 256);
    g.fillStyle = '#1d1f22'; g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 16) { g.fillStyle = '#34383d'; g.fillRect(0, y, 64, 9); g.fillStyle = '#121315'; g.fillRect(0, y + 9, 64, 2); }
    return toTex(c, 1);
  }
  function stripes() {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c8202a';
    for (let y = 0; y < 64; y += 32) g.fillRect(0, y, 64, 16);
    return toTex(c, 1);
  }
  /* Soft radial glow for particles, halos, sprites */
  function glow() {
    const [c, g] = canvas(64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.75)');
    gr.addColorStop(0.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); return t;
  }
  function smoke() {
    const [c, g] = canvas(64, 64);
    for (let i = 0; i < 9; i++) {
      const x = 32 + rand(-10, 10), y = 32 + rand(-10, 10), r = rand(10, 20);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(c);
  }
  /* Cloudy sky used as screen background */
  function sky() {
    const [c, g] = canvas(16, 512);
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#5f7f9c'); gr.addColorStop(0.45, '#9db3c3'); gr.addColorStop(0.62, '#c9d2d4'); gr.addColorStop(1, '#a79b86');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  /* Hangar floor: polished concrete with painted guide lines */
  function floor() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#4b4e50'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 160, ['#3f4244', '#56595b', '#45484a'], 10, 40, 0.5);
    speckle(g, 512, 512, 1600, ['#2b2d2e', '#6a6d6f'], 0.5, 1.6, 0.5);
    g.strokeStyle = 'rgba(25,25,25,.6)'; g.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
    g.fillStyle = 'rgba(214,170,40,.8)'; g.fillRect(0, 250, 512, 10);
    return toTex(c, 6);
  }
  /* Ring for the garage turntable */
  function platform() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#3c4044'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 900, ['#2a2d30', '#55595d'], 0.5, 2, 0.6);
    g.translate(256, 256);
    g.strokeStyle = '#1b1d20'; g.lineWidth = 4;
    for (const r of [80, 150, 200]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    for (let a = 0; a < TAU; a += TAU / 48) { // hazard ring
      g.fillStyle = (Math.round(a / (TAU / 48)) % 2) ? '#e3b021' : '#141518';
      g.beginPath(); g.arc(0, 0, 250, a, a + TAU / 48); g.arc(0, 0, 214, a + TAU / 48, a, true); g.fill();
    }
    g.strokeStyle = 'rgba(90,200,255,.7)'; g.lineWidth = 3;
    for (let a = 0; a < TAU; a += TAU / 6) { g.beginPath(); g.arc(0, 0, 175, a, a + 0.6); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  const make = { dirt, concrete, corrugated, hazard, panel, tread, stripes, glow, smoke, sky, floor, platform };
  /** Returns a cached texture by name. */
  return (name) => cache[name] || (cache[name] = make[name]());
})();
