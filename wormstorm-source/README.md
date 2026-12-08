# Wormstorm.online — Worm-Tank Battle (MVP prototype)

A 3D browser game that mixes **Slither.io** (grow a long tail, crash = explode) with **Tanki Online**
(armored hull, independent 360° turret, overheat, garage). Built with **three.js r128** and plain
JavaScript. No build step, no image or model files: every texture and model is generated in code.

## Run it locally

Any of these work:

1. **Just open the file**: double-click `index.html` (Chrome, Edge, Firefox, Safari).
   You need internet the first time, for three.js and the fonts from the CDN.
2. **A local web server** (recommended, same as production):
   ```bash
   cd wormtank
   python3 -m http.server 8080      # or:  npx serve .
   ```
   Then open http://localhost:8080
3. **Phone on the same Wi-Fi**: run option 2, then open `http://<your-PC-IP>:8080` on the phone
   and turn it to landscape.

To publish it, upload the whole folder (`index.html`, `css/`, `js/`) to GitHub Pages or any static host.

## Controls

| | PC | Mobile |
|---|---|---|
| Steer | `A` / `D` (or arrows) | left virtual stick (push fully to boost) |
| Boost / brake | `W` / `S` | — |
| Aim turret | mouse | right virtual stick |
| Fire | left click or `Space` | right stick (aim + fire) |
| Dash | `Shift` | DASH button |
| Mine | `E` | MINE button |
| Repair | `R` (costs 20 energy) | REPAIR button |
| Pause | `Esc` / `P` | pause button |

## Rules implemented

- **Movement**: the head always moves forward (Slither style). Its path is recorded and the tail segments
  are placed at fixed distances along it, so the tail follows smoothly.
- **Growth**: glowing crystals add mass. Mass adds tail segments and makes the worm slightly bigger.
- **Shooting**: head hits deal HP damage; shield absorbs damage first; armor reduces it.
  Hitting the outer tail segments **cuts them off** and drops orange scrap. The first few "core"
  segments can't be cut: they pass half the damage to the head.
- **Overheat**: every shot heats the gun; at 100% it locks for 2 seconds.
- **Snake crash**: head into a wall, a concrete obstacle or another worm's tail = explosion, and the
  whole worm becomes collectible crystals. The tail owner (or the last attacker) gets the kill.
- **Abilities**: Dash (speed burst + spark trail), Mine (dropped at the tail tip, proximity trigger,
  max 3), Repair (heals 45% over 2 s for 20 energy).
- **Classes**: Speedy (fast, twin rapid light cannon), Heavy (slow, armored, dual cannon with splash,
  treads on every segment), Plasma (balanced, fast plasma bolts, drill tail).
- **Bots**: 7 AI worms. They pick goals (enemies to circle-strafe, crystal clusters, wander points),
  forward-simulate each candidate heading to avoid walls and tails, lead their shots, and use dash,
  mines and repair.
- **Match**: 5 minutes, respawn after 3 s with 2.5 s spawn protection, results screen with rewards
  (crystals, gold, XP, level-ups). Profile, paints and best scores are saved in `localStorage`.

## Project structure

```
index.html        markup for every screen + the HUD (HTML/CSS overlay on the canvas)
css/style.css     futuristic military UI, responsive (PC, phone landscape, phone portrait)
js/config.js      ALL balance numbers: classes, paints, arena, match, abilities, shop
js/utils.js       math helpers, seeded RNG, profile save/load, WebAudio sound synth
js/textures.js    procedural canvas textures (dirt, concrete, metal, hazard, glow…)
js/models.js      procedural 3D models: heads, tail segments, tail tips, garage showcase
js/arena.js       industrial arena + AABB collision / line-of-sight queries
js/effects.js     GPU particles, explosions, shockwaves, muzzle flashes, camera shake
js/worm.js        the Worm-Tank entity + instanced tail renderer (1 draw call per part)
js/combat.js      bullets, splash, mines, crystals/scrap, crash rules
js/ai.js          bot brain
js/input.js       keyboard/mouse + dual virtual joysticks
js/hud.js         radar, kill feed, Top-5, meters, cooldowns, messages
js/menu.js        hangar scene, main menu, garage, shop, leaderboard, settings
js/i18n.js        Armenian / Russian / English texts
js/api.js         Supabase auth + saved progress
js/net.js         online rooms over Supabase Realtime
js/main.js        renderer, game loop, match flow, camera
```

Tuning tip: almost everything you want to tweak (speeds, damage, reload, overheat, tail growth,
match length, number of bots) is in `js/config.js`.

## Accounts, database and online battles (Supabase)

- **Login / register**: username + password (Supabase Auth). Old Wormstorm accounts sign in unchanged.
- **Progress** is stored in table `public.wt_players` (level, XP, crystals, gold, class, paints, best score).
  The client can only change it through server functions that check prices and cap rewards:
  `wt_profile`, `wt_set_class`, `wt_paint`, `wt_finish_match`, `wt_buy`. The leaderboard reads `wt_players`.
- **Online battles** use Supabase Realtime (no Node server needed, works on GitHub Pages):
  lobby presence picks a room with a free slot (max 8 players, bots fill up), every client simulates its own
  worm and sends 10 packets/s, the room host runs the bots and crystals, the shooter reports hits to the
  victim's owner, the victim announces its death. Rounds last 5 minutes with a 12 s break.
- Supabase keys are in `js/api.js` (`SUPA`). If Supabase is unreachable the game falls back to local accounts
  on the device (development only).
- **Languages**: Armenian, Russian, English (`js/i18n.js`).
