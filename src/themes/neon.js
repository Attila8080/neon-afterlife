// NEON ARCADE AFTERLIFE — the main map.
// Four ghosts fight inside a haunted 80s arcade: glowing grids, CRT scanlines,
// one neon colour per player.
//
// Everything about the look and layout lives in this one file, so a new map
// is "copy this file, change the numbers".
import { box, mirror4, mirrorSpawns, stairs, perimeter } from '../maps/helpers.js';

const PINK = '#ff2bd6', CYAN = '#22f3ff', YELLOW = '#ffe62b', GREEN = '#39ff6a';
const SIZE = 56;

// One quarter of the map. mirror4() copies it into all four corners.
const quarter = [
  // Raised corner platform with a neon edge in that corner's player colour
  box(21, 21, 8, 8, 2.4, 'platform'),
  box(21, 17, 8, 0.2, 0.15, 'trim', { y: 2.4, noCollide: true, quarterColor: [PINK, CYAN, YELLOW, GREEN] }),
  box(17, 21, 0.2, 8, 0.15, 'trim', { y: 2.4, noCollide: true, quarterColor: [PINK, CYAN, YELLOW, GREEN] }),
  ...stairs(13.4, 21, 1, 0, 2.4, 3, 'platform', 4),

  // A row of arcade cabinets with glowing screens
  box(7, 11, 1.4, 1.1, 2.3, 'cabinet'),
  box(7, 10.42, 1.0, 0.06, 0.8, 'screen', { y: 1.25, noCollide: true }),
  box(9, 11, 1.4, 1.1, 2.3, 'cabinet'),
  box(9, 10.42, 1.0, 0.06, 0.8, 'screen', { y: 1.25, noCollide: true }),
  box(11, 11, 1.4, 1.1, 2.3, 'cabinet'),
  box(11, 10.42, 1.0, 0.06, 0.8, 'screen', { y: 1.25, noCollide: true }),

  // Tall pillar with a glowing ring
  box(10, 20, 2, 2, 8, 'pillar'),
  box(10, 20, 2.2, 2.2, 0.2, 'trim', { y: 3.2, noCollide: true, quarterColor: [CYAN, YELLOW, GREEN, PINK] }),

  // Prize counter (low cover you can shoot over)
  box(20, 8, 1.2, 5, 1.1, 'cover'),
  box(20, 8, 1.3, 5.1, 0.1, 'trim', { y: 1.1, noCollide: true, quarterColor: [PINK, CYAN, YELLOW, GREEN] }),

  // Crates near the middle
  box(6, 4.5, 2, 2, 1.4, 'cover'),
  box(15, 2, 1.6, 1.6, 2.4, 'cover'),

  // Wall-side ticket machines
  box(27, 6, 1, 2, 2.6, 'cabinet'),
];

// The middle: a raised dance stage with stairs on all four sides
const middle = [
  box(0, 0, 10, 10, 1.5, 'platform'),
  ...mirror4([
    box(0, 5.02, 10.1, 0.12, 0.12, 'trim', { y: 1.42, noCollide: true, color: PINK }), // glowing edge
    ...stairs(0, 7.7, 0, -1, 1.5, 3, 'platform', 3),
    box(3.6, 3.6, 1.2, 1.2, 1.0, 'cover', { y: 1.5 }),
  ]),
];

export default {
  id: 'neon',
  name: 'Neon Arcade',
  description: 'Haunted 80s arcade. Glowing grids and CRT glow.',

  // One colour per player slot (1-4)
  playerColors: [PINK, CYAN, YELLOW, GREEN],
  playerNames: ['Pinky Phantom', 'Cyan Specter', 'Yellow Wraith', 'Green Ghoul'],

  // Sky, fog and post effects
  background: '#07020f',
  fog: { color: '#0b0318', near: 18, far: 70 },
  scanlines: true,
  ghostGlow: 0.25,         // how much the player ghosts glow
  bloom: { strength: 0.75, radius: 0.45, threshold: 0.55 },

  lights: {
    ambient: { color: '#6a5aa8', intensity: 0.6 },
    hemi: { sky: '#5b2bff', ground: '#3a1060', intensity: 0.5 },
    sun: null,
    points: [
      { pos: [0, 7, 0], color: PINK, intensity: 12, distance: 26 },
      { pos: [19, 6, 19], color: PINK, intensity: 14, distance: 20 },
      { pos: [-19, 6, 19], color: CYAN, intensity: 14, distance: 20 },
      { pos: [-19, 6, -19], color: YELLOW, intensity: 14, distance: 20 },
      { pos: [19, 6, -19], color: GREEN, intensity: 14, distance: 20 },
    ],
  },

  // MATERIAL SLOTS
  // Each surface type in the map uses one of these slots.
  // `procedural` = the placeholder pattern drawn by the game.
  // To use your own Leonardo texture instead, put the image in
  // textures/neon/ and set `texture` (and optionally `glowTexture`) below,
  // e.g. texture: 'textures/neon/floor.png'. `tile` = metres per repeat.
  materials: {
    floor:    { procedural: 'grid',    color: '#100421', line: PINK, glow: 0.55, tile: 4, texture: null, glowTexture: null },
    wall:     { procedural: 'panel',   color: '#150a2c', line: CYAN, glow: 0.8, tile: 4, texture: null, glowTexture: null },
    platform: { procedural: 'grid',    color: '#1b0a36', line: CYAN, glow: 0.7, tile: 2, texture: null, glowTexture: null },
    pillar:   { procedural: 'stripes', color: '#1a0b2e', line: '#9b4dff', glow: 0.9, tile: 2, texture: null, glowTexture: null },
    cover:    { procedural: 'panel',   color: '#22103d', line: YELLOW, glow: 0.7, tile: 2, texture: null, glowTexture: null },
    cabinet:  { procedural: 'cabinet', color: '#0e0a1c', line: PINK, glow: 0.9, tile: 2.3, texture: null, glowTexture: null },
    screen:   { procedural: 'screen',  color: '#001a22', line: CYAN, glow: 2.0, tile: 1, texture: null, glowTexture: null },
    trim:     { procedural: 'solid',   color: CYAN, glow: 1.3, texture: null, glowTexture: null },
  },

  map: {
    size: SIZE,
    wallHeight: 9,
    floorMaterial: 'floor',
    blocks: [...perimeter(SIZE, 9, 'wall'), ...middle, ...mirror4(quarter)],
    spawns: mirrorSpawns([[20, 13], [12, 24]]),
  },
};
