/* =====================================================================
   input.js : the controls of the first Wormstorm.
   PC     : W/S drive forward/back, A/D (or arrows) turn,
            Space / F / left mouse fire, Z X  or  , .  turn the gun,
            C centres the gun, 1-4 supplies, Tab (hold) / T players,
            F11 fullscreen, Esc leave-battle dialog.
   Mobile : left half = joystick (up = forward, sideways = turn),
            right half / fire button = hold to shoot (with aim assist).
   ===================================================================== */
'use strict';

const Input = (() => {
  const keys = Object.create(null);
  const joy = { x: 0, y: 0, id: null };
  const fireIds = new Set();
  let mouseFire = false, enabled = false;
  const ev = { supply: null, board: null, boardHold: null, fs: false, esc: false };

  function init(canvas) {
    addEventListener('keydown', (e) => {
      if (!enabled) return;
      const k = e.code;
      if (k === 'Tab' || k === 'Space' || k === 'Comma' || k === 'Period' || k.startsWith('Arrow')) e.preventDefault();
      if (k === 'F11') { e.preventDefault(); ev.fs = true; }
      if (k === 'Escape' || k === 'KeyP') { e.preventDefault(); ev.esc = true; }
      if (k === 'Enter') ev.enter = true;
      if (e.repeat) { keys[k] = true; return; }
      keys[k] = true;
      if (k === 'Tab') ev.boardHold = true;
      if (k === 'KeyT') ev.board = 'toggle';
      if (/^Digit[1-4]$/.test(k)) ev.supply = SUPPLY_KINDS[+k[5] - 1];
    });
    addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Tab') ev.boardHold = false; });
    addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseFire = false; });
    canvas.addEventListener('mousedown', (e) => { if (enabled && e.button === 0) mouseFire = true; });
    $('battle').addEventListener('mousedown', (e) => { if (enabled && e.button === 0 && (e.target.id === 'battle' || e.target.closest('.dmgs'))) mouseFire = true; });
    addEventListener('mouseup', () => { mouseFire = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // touch: left zone joystick, right zone + fire button = hold to shoot
    const LZ = $('lz'), RZ = $('rz'), J = $('joy'), K = $('knob'), JR = 58; let jx0 = 0, jy0 = 0;
    LZ.onpointerdown = (e) => {
      if (!enabled || joy.id !== null) return; e.preventDefault(); joy.id = e.pointerId; try { LZ.setPointerCapture(e.pointerId); } catch (x) {}
      jx0 = e.clientX; jy0 = e.clientY; J.style.left = jx0 + 'px'; J.style.top = jy0 + 'px'; J.hidden = false; K.style.transform = ''; $('battle').classList.add('touched');
    };
    LZ.onpointermove = (e) => {
      if (e.pointerId !== joy.id) return;
      let dx = e.clientX - jx0, dy = e.clientY - jy0; const l = Math.hypot(dx, dy);
      if (l > JR) { dx *= JR / l; dy *= JR / l; }
      joy.x = dx / JR; joy.y = dy / JR; K.style.transform = `translate(${dx}px,${dy}px)`;
    };
    const jend = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; J.hidden = true; };
    LZ.onpointerup = LZ.onpointercancel = jend;
    const fdown = (e) => { if (!enabled) return; e.preventDefault(); fireIds.add(e.pointerId); $('battle').classList.add('touched'); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} };
    const fup = (e) => { fireIds.delete(e.pointerId); };
    for (const z of [RZ, $('sFire')]) { z.onpointerdown = fdown; z.onpointerup = z.onpointercancel = fup; }
  }
  /** One-shot events (supply key, board toggle, fullscreen, Esc). */
  function take(k) { const v = ev[k]; if (k !== 'boardHold') ev[k] = k === 'supply' || k === 'board' ? null : false; return v; }
  function setEnabled(v) {
    enabled = v;
    if (!v) { joy.id = null; joy.x = joy.y = 0; fireIds.clear(); mouseFire = false; for (const k in keys) keys[k] = false; ev.supply = ev.board = null; ev.fs = ev.esc = false; const J = $('joy'); if (J) J.hidden = true; }
  }
  /** Drive: fwd -1..1, turn -1..1 (positive = right). */
  function drive() {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
    const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    return { fwd: clamp(f, -1, 1), turn: clamp(r, -1, 1) * 0.85 };
  }
  /** Gun turn: -1 (Z / ,) .. 1 (X / .), and C = centre. */
  function gun() { return { turn: (keys.Period || keys.KeyX ? 1 : 0) - (keys.Comma || keys.KeyZ ? 1 : 0), centre: !!keys.KeyC }; }
  const firing = () => !!(keys.Space || keys.KeyF || fireIds.size || mouseFire);
  return { init, take, setEnabled, drive, gun, firing, keys, get enabled() { return enabled; }, get touchFire() { return fireIds.size > 0; } };
})();
