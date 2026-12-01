# Emberwild — Survive the Duskwood

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mihawnk-nft/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mihawnk-nft/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

An original 2D survival game, built for the make.fun bounty
**"Make the best survival game"** (`best-survival-game-20261130-2200`).

You are Rowan, a lone wanderer in the Duskwood. Gather by day, build by
dusk, and survive the Gloomfangs when night falls. Everything — art, sound,
names — is original, drawn and synthesized in code. No assets, no network,
no libraries: vanilla JavaScript + canvas, all files under `game/`.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

| Key | Action |
| --- | ------ |
| WASD / arrows | Move |
| E (hold) | Gather wood, stone, berries |
| F | Attack with axe / spear / golok |
| G | Shoot an arrow (needs the bow) |
| C | Craft menu (campfire, wall, shelter, spear, torch, bow, arrows, golok) — or click, or keys 1–8 |
| Q | Eat a berry or meat (+hunger, +health; meat restores more) |
| P / Esc | Pause |
| M | Mute |

On a phone, the same controls appear on screen: a virtual joystick (left
thumb) plus big action buttons (right thumb) — Gather, Attack, Shoot,
Craft, Eat. No keyboard needed.

## The loop

- **Day** — chop pines, mine rocks, pick berries. Hunger drains; berries and
  meat feed you. **Wild boars** roam by day: they paw the ground first
  (watch the red warning line), then charge in a straight line — dodge
  sideways. **Duskwood bears** lumber around day and night; they only attack
  when you come close, but one swipe hurts a lot.
- **Dusk** — spend what you gathered: a **campfire** keeps you warm, heals you
  and pushes wolves back; a **wall** blocks them; a **shelter** shields you
  from rain and cold; a **spear** hits twice as hard; a **golok** swings
  faster and wider; a **bow** lets you hunt from a distance; a **torch**
  lights your way.
- **Night** — the **Gloomfangs** hunt, and the bears are still out. Fight
  them off or fall back to the fire. Slain predators drop **meat** — eat it
  with Q for a big hunger refill. Survive to dawn and the day counter ticks up.
- **Weather** — rain and fog roll in on their own; the fire crackles, the wind
  hums, the wolves howl, the bear growls — all synthesized live with WebAudio.

## Layout

```
main.ts            hand-in program: copies game/ + screenshots/ to /output,
                   writes dossier.json via vendor/makefun-game.ts
serve.ts           local static server (node serve.ts → :8080)
game/
  index.html       the page
  src/
    main.js        state machine, frame loop, day clock, weather
    config.js      every tuning number in one place
    random.js      seeded RNG + value noise (deterministic worlds)
    world.js       terrain gen, nodes, structures, day/night, clock
    player.js      movement, vitals, gathering, fighting
    enemies.js     the Gloomfang pack: chase, fire-shy, bite, drop fangs
    items.js       inventory slots + floating pickup toasts
    crafting.js    the five recipes and what they cost
    render.js      canvas world drawing: tiles, trees, fire, night light
    ui.js          HUD, minimap, title / craft / pause / game-over screens
    audio.js       synthesized WebAudio: wind, chop, howl, crackle
    input.js       keyboard + mouse, edge-triggered actions
    shots.js       screenshot scenes: an autopilot that really plays
shots.json         the four screenshot scenes (cover, day, night, dawn)
screenshots/       4 real renders of the game's own code
vendor/
  makefun-game.ts  the kit's library, unchanged
```

## Screenshots

Taken by the game's own autopilot (`game/src/shots.js`): each scene plays
the real rules forward from a fresh seeded world, then renders one frame in
a headless browser — never edited, composited or borrowed.

1. `1-cover.jpg` — dusk base camp: fire, wall, shelter, spear, Gloomfangs closing in
2. `2-day.jpg` — morning gathering at a pine
3. `3-night.jpg` — deep night, rain, torch, wolves at the firelight's edge
4. `4-dawn.jpg` — foggy dawn by the shelter, the night survived

## License

MIT — see [LICENSE](LICENSE).
