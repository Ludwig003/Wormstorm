/* =====================================================================
   Wormstorm.online — Worm-Tank MVP
   config.js : all tunable game data lives here (classes, paints, arena)
   ===================================================================== */
'use strict';

/* Bodies (hulls) and weapons (turrets) are chosen separately, Tanki style.
   A worm's stats = body stats + weapon stats (see statsFor()).
   BODY  speed units/s, turn rad/s, armor = fraction of damage blocked,
         segHP = HP of each tail segment, baseSeg / massPerSeg / maxSeg = tail growth,
         model = folder files used when the 3D model is available
   WEAPON reload s, heatPerShot / cool = overheat gauge (0..1), splash = blast radius */
const CLASSES = {
  speedy: {
    key: 'speedy', name: 'SPEEDY', img: 'bodies/speedy.webp', model: { full: 'bodies/speedy_full.glb' }, mount: [0.2, 0.822, 0.044], tscale: 0.78,
    speed: 15, boost: 1.35, turn: 2.9, hp: 100, armor: 0, shield: 40, segHP: 22,
    baseSeg: 6, massPerSeg: 3, maxSeg: 70, spacing: 1.0, radius: 0.72, headR: 1.15,
    dashCd: 5, mineCd: 7, repairCd: 10, stats: { speed: 0.92, armor: 0.3 }
  },
  heavy: {
    key: 'heavy', name: 'HEAVY', img: 'bodies/heavy.webp',
    model: { full: 'bodies/heavy_full.glb' }, mount: [0.245, 0.772, 0.052],
    speed: 10, boost: 1.3, turn: 1.9, hp: 180, armor: 0.3, shield: 60, segHP: 45,
    baseSeg: 5, massPerSeg: 4, maxSeg: 55, spacing: 1.02, radius: 0.85, headR: 1.45,
    dashCd: 7, mineCd: 7, repairCd: 10, stats: { speed: 0.45, armor: 0.95 }
  },
  plasma: {
    key: 'plasma', name: 'PLASMA', img: 'bodies/plasma.webp', model: { full: 'bodies/plasma_full.glb' }, mount: [-0.16, 0.83, -0.16], tscale: 0.9,
    speed: 12.5, boost: 1.35, turn: 2.4, hp: 130, armor: 0.15, shield: 50, segHP: 32,
    baseSeg: 6, massPerSeg: 3, maxSeg: 65, spacing: 0.95, radius: 0.68, headR: 1.25,
    dashCd: 6, mineCd: 7, repairCd: 10, stats: { speed: 0.7, armor: 0.6 }
  }
};
const CLASS_KEYS = ['speedy', 'heavy', 'plasma'];

const WEAPONS = {
  light: {
    key: 'light', name: 'TWIN LIGHT CANNON', img: 'weapons/light.webp', model: 'weapons/light.glb', mdl: { pz: 0.139, h: 0.45, muz: [[-0.025, 0.325, 0.6], [0.025, 0.325, 0.6]] }, turretTurn: 7,
    reload: 0.12, dmg: 7, bulletSpeed: 85, spread: 0.035, range: 48,
    heatPerShot: 0.05, cool: 0.6, splash: 0, bullet: 'light', volley: 'alternate', stats: { damage: 0.45, reload: 0.95 }
  },
  cannon: {
    key: 'cannon', name: 'HEAVY AP-2 TWIN', img: 'weapons/cannon.webp', model: 'weapons/cannon.glb', mdl: { pz: 0.17, h: 0.65, muz: [[-0.04, 0.469, 0.74], [0.04, 0.469, 0.74]] }, turretTurn: 3.2,
    reload: 0.8, dmg: 20, bulletSpeed: 62, spread: 0.012, range: 46,
    heatPerShot: 0.17, cool: 0.45, splash: 4.2, bullet: 'shell', volley: 'both', stats: { damage: 0.9, reload: 0.35 }
  },
  plasma: {
    key: 'plasma', name: 'PLASMA LANCE', img: 'weapons/plasma.webp', model: 'weapons/plasma.glb', mdl: { pz: 0.247, h: 0.456, muz: [[0, 0.268, 0.6]] }, turretTurn: 4.8,
    reload: 0.34, dmg: 15, bulletSpeed: 120, spread: 0.008, range: 52,
    heatPerShot: 0.1, cool: 0.5, splash: 1.6, bullet: 'plasma', volley: 'single', stats: { damage: 0.7, reload: 0.6 }
  }
};
const WEAPON_KEYS = ['light', 'cannon', 'plasma'];
const DEFAULT_WEAPON = { speedy: 'light', heavy: 'cannon', plasma: 'plasma' };
const DEFAULT_BODY = { light: 'speedy', cannon: 'heavy', plasma: 'plasma' };
const STATS_CACHE = {};
/** Combined stats of a body + weapon (cached). */
function statsFor(body, weapon) {
  const k = body + '/' + weapon;
  if (!STATS_CACHE[k]) {
    const B = CLASSES[body] || CLASSES.heavy, W = WEAPONS[weapon] || WEAPONS[DEFAULT_WEAPON[body]];
    STATS_CACHE[k] = Object.assign({}, B, W, { key: B.key, name: B.name, wkey: W.key, wname: W.name, stats: Object.assign({}, B.stats, W.stats) });
  }
  return STATS_CACHE[k];
}

/* Paints: primary armor, accent plates, glow lines. cost 0 = free. */
const PAINTS = {
  speedy: [
    { name: 'Factory', primary: 0x49b3c8, accent: 0xd3303a, glow: 0x5ff0ff, cost: 0 },
    { name: 'Arctic', primary: 0xdfe8ee, accent: 0x2b6fd6, glow: 0x8fd8ff, cost: 0 },
    { name: 'Sunset', primary: 0xf08a2c, accent: 0x6a2fb0, glow: 0xffd36b, cost: 300 },
    { name: 'Toxic', primary: 0x98d63a, accent: 0x1c1f22, glow: 0xc8ff4a, cost: 600 }
  ],
  heavy: [
    { name: 'Factory', primary: 0x56683c, accent: 0xe0782a, glow: 0xff8a2a, cost: 0 },
    { name: 'Desert', primary: 0xb79a66, accent: 0x6b4423, glow: 0xffc25a, cost: 0 },
    { name: 'Night Ops', primary: 0x33373d, accent: 0xb8282c, glow: 0xff4040, cost: 300 },
    { name: 'Glacier', primary: 0xc9d6de, accent: 0x2f88a8, glow: 0x6fe4ff, cost: 600 }
  ],
  plasma: [
    { name: 'Factory', primary: 0x5a4f9c, accent: 0xb8c2d8, glow: 0x55c8ff, cost: 0 },
    { name: 'Crimson', primary: 0x7d1f2a, accent: 0xc9a7a0, glow: 0xff7a3a, cost: 0 },
    { name: 'Emerald', primary: 0x1f6f63, accent: 0xb9d6cc, glow: 0x5dffb0, cost: 300 },
    { name: 'Royal Gold', primary: 0xb8902e, accent: 0xf2efe6, glow: 0xffe27a, cost: 600 }
  ]
};

/* Arena and match setup */
const ARENA = { half: 80, wallH: 3.2 };
const MATCH = { duration: 300, bots: 7, respawn: 3.5, spawnShield: 2.5 };
/* Supplies (keys 1-4, as in the first Wormstorm): cooldown in s, dur = effect time */
const SUPPLY_KINDS = ['heal', 'armor', 'power', 'speed'];
const SUPPLY = { cd: 15, heal: 0.5, armorMul: 0.5, powerMul: 1.6, speedMul: 1.45, dur: { armor: 20, power: 20, speed: 15 }, color: { heal: 0xe8322a, armor: 0xa8682e, power: 0xff5a1a, speed: 0xffd23a } };
const ABILITY = { dashTime: 1.0, dashMult: 2.15, mineArm: 0.7, mineR: 3.2, mineBlast: 5.2, mineDmg: 70, mineMax: 3, repairCost: 20, repairHeal: 0.45, repairTime: 2 };

/* Score rules */
const SCORE = { kill: 150, perDmg: 0.5 };

const BOT_NAMES = ['HEAVY_01', 'SPEEDY_03', 'PLASMA_X', 'IronCoil', 'Viper-7', 'Gorgon', 'Drillbit', 'Rustfang', 'Tremor', 'Sidewinder', 'Bolt', 'Anvil'];

/* Shop offers (local economy for the MVP) */
const SHOP = [
  { id: 'crate', name: 'Loot Crate', price: 500, cur: 'crystals', kind: 'crate', tone: 'blue' },
  { id: 'cry', name: 'Crystal Pack', price: 50, cur: 'gold', give: { crystals: 1000 }, kind: 'pack', tone: 'green' },
  { id: 'gold', name: 'Gold Pack', price: 1500, cur: 'crystals', give: { gold: 40 }, kind: 'gold', tone: 'orange' },
  { id: 'boost', name: 'Booster Pack', price: 0, cur: 'gold', kind: 'soon', tone: 'purple' }
];
