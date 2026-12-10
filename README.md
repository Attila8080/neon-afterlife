# Neon Afterlife

A 4-player online first-person shooter that runs in a web browser.
Four ghosts fight inside a haunted 80s arcade. Plays on PC (mouse and keyboard
or controller) and on Xbox in the Edge browser (controller, or mouse and keyboard).

## How to play

1. One person picks **Host online game**. A 4-letter room code appears at the top left.
2. Up to three friends type that code and press **Join**.
3. Empty spots are filled with bots (untick "Fill empty spots with bots" to turn that off).
4. First ghost to 15 kills wins. A new round starts after a few seconds.

**Practice vs bots** works offline, with no room code.

A link like `.../index.html?join=ABCD` opens the menu with the code already typed in.

| Action | PC | Controller |
| --- | --- | --- |
| Move | WASD | Left stick |
| Aim | Mouse | Right stick |
| Shoot | Left click | RT |
| Zoom | Right click | LT |
| Jump | Space | A |
| Reload | R | X |
| Sprint | Shift | Click left stick (or LB) |
| Scores | Tab | View button |
| Pause | Esc | Menu button |

**On a phone or tablet** (hold it sideways): drag on the left half to move, drag on the right half to aim, hold **FIRE** (you can drag on it to aim while shooting), tap **JUMP**, **R** to reload and **ZOOM** to zoom. Push the move stick all the way forward to sprint.

In menus a controller works too: D-pad or stick to move, A to press, B to go back.

## Running it yourself

There is nothing to install or build. It is plain HTML and JavaScript.
Serve the folder with any web server and open it, for example:

```
npx serve .
```

then open the address it prints. (Opening `index.html` straight from disk will not work,
because browsers block modules from `file://`.)

## How online play works

It uses [PeerJS](https://peerjs.com/), which connects browsers directly (WebRTC).
The host's browser acts as the game server: it keeps score, decides who got hit,
and runs the bots. The free public PeerJS service is only used to introduce
players to each other.

Good to know:
- The host should keep the game tab in front. If the host's tab is hidden, the browser
  slows it down and the game stutters for everyone.
- On some strict networks (some offices, schools, or mobile hotspots) direct connections fail.
  Fixing that needs a TURN relay server, which can be added in `src/net.js` (`iceServers`).
- For testing you can point it at your own PeerJS server: `?peerhost=127.0.0.1&peerport=9000`.

## Maps and themes

Each map is one file in `src/themes/`:

- `neon.js`: **Neon Arcade** (main map)
- `toybox.js`: **Toybox Warfare**
- `seasons.js`: **Four Seasons Arena**

A theme file holds the player colours, lighting, fog, glow, the material slots, and the
layout (a list of boxes plus spawn points). To add a map, copy one of these files, change it,
and add it to the list in `src/themes/index.js`. It shows up in the menu by itself.

Layout helpers live in `src/maps/helpers.js`. `mirror4()` copies one quarter of a map into
all four corners so every player gets a fair, matching side.

## Adding your own textures (e.g. from Leonardo)

Every surface uses a **material slot** from its theme file, for example:

```js
floor: { procedural: 'grid', color: '#100421', line: PINK, glow: 0.55, tile: 4, texture: null, glowTexture: null },
```

Right now every slot shows a placeholder pattern drawn in code. To use a real texture:

1. Make a seamless, tileable square image (1024×1024 is a good size).
2. Save it in `textures/<theme>/`, e.g. `textures/neon/floor.png`.
3. Set `texture: 'textures/neon/floor.png'` in that slot.
4. Optional, for neon parts that should glow in the dark: make a second image that is black
   everywhere except the glowing lines, and set `glowTexture` to it. `glow` sets how bright.
5. `tile` is how many metres one copy of the image covers before it repeats.

See `textures/README.md` for the full list of slots on each map.

## Tuning the game

`src/config.js` holds the numbers: kills to win, health, respawn time, move speed, jump height,
weapon damage, fire rate, magazine size and so on.

## Files

- `index.html`, `css/style.css`: page, menus and HUD
- `src/main.js`: start-up, menus, settings and the main loop
- `src/game.js`: match rules, shooting, scoring, online sync
- `src/net.js`: online connection (host and join)
- `src/input.js`: keyboard, mouse and controller (including the Xbox Edge fix)
- `src/touch.js`: on-screen controls for phones and tablets
- `src/player.js`: movement and collision
- `src/bots.js`: computer players
- `src/world.js`, `src/materials.js`: builds the map and its materials
- `src/avatar.js`, `src/effects.js`: ghost models, lasers, the gun in your hands, sounds
- `vendor/`: copies of three.js 0.187 and PeerJS 1.5.5, so nothing loads from other sites
