// TOYBOX WARFARE — alternative map.
// Tiny soldiers fighting across a kid's bedroom floor. Everything is giant:
// building blocks are walls, books are cover, the toy box is a fortress.
import { box, mirror4, mirrorSpawns, stairs, perimeter } from '../maps/helpers.js';

const RED = '#ff3b3b', BLUE = '#2f7bff', YELLOW = '#ffd21f', GREEN = '#2fd35a';
const SIZE = 56;

const quarter = [
  // Toy box fortress in each corner (climb the block stairs)
  box(21, 21, 8, 8, 2.6, 'toybox', { quarterColor: [RED, BLUE, YELLOW, GREEN] }),
  ...stairs(13.4, 21, 1, 0, 2.6, 3, 'block', 4),

  // Stack of giant building blocks
  box(8, 12, 2.2, 2.2, 2.2, 'block', { color: RED }),
  box(10.2, 12, 2.2, 2.2, 2.2, 'block', { color: BLUE }),
  box(9.1, 12, 2.2, 2.2, 2.2, 'block', { y: 2.2, color: YELLOW }),

  // A pile of books (low cover)
  box(20, 8, 3, 4.5, 0.6, 'book', { color: '#7a2b9b' }),
  box(20, 8, 2.6, 4.0, 0.6, 'book', { y: 0.6, color: '#2b8b9b' }),

  // Crayon box and a toy drum
  box(6, 4.5, 2, 1.2, 1.4, 'crayons'),
  box(15, 2, 1.8, 1.8, 1.6, 'drum'),

  // Table leg (tall pillar)
  box(10, 20, 1.6, 1.6, 9, 'wood'),
];

const middle = [
  // Wooden toy castle in the middle
  box(0, 0, 10, 10, 1.5, 'wood'),
  ...mirror4([
    ...stairs(0, 7.7, 0, -1, 1.5, 3, 'block', 3),
    box(3.9, 3.9, 1.6, 1.6, 2.2, 'wood', { y: 1.5 }), // castle towers
  ]),
];

export default {
  id: 'toybox',
  name: 'Toybox Warfare',
  description: 'Tiny soldiers in a giant kid\'s bedroom.',

  playerColors: [RED, BLUE, YELLOW, GREEN],
  playerNames: ['Red Squad', 'Blue Squad', 'Yellow Squad', 'Green Squad'],

  background: '#bcd8ff',
  fog: { color: '#cfe2ff', near: 30, far: 95 },
  scanlines: false,
  bloom: { strength: 0.25, radius: 0.3, threshold: 0.8 },

  lights: {
    ambient: { color: '#ffffff', intensity: 0.9 },
    hemi: { sky: '#fff5e0', ground: '#7aa0ff', intensity: 1.0 },
    sun: { pos: [20, 40, 10], color: '#fff1d6', intensity: 2.2 },
    points: [],
  },

  // MATERIAL SLOTS — see neon.js for how to swap in Leonardo textures.
  materials: {
    floor:   { procedural: 'carpet',  color: '#3e6fd8', line: '#5a88ee', glow: 0, tile: 3, texture: null, glowTexture: null },
    wall:    { procedural: 'stripes', color: '#fff3d6', line: '#ffc9a8', glow: 0, tile: 3, texture: null, glowTexture: null },
    toybox:  { procedural: 'panel',   color: '#ffffff', line: '#ffffff', glow: 0, tile: 2, texture: null, glowTexture: null },
    block:   { procedural: 'block',   color: '#ffcf3a', line: '#ffffff', glow: 0, tile: 2.2, texture: null, glowTexture: null },
    book:    { procedural: 'stripes', color: '#7a2b9b', line: '#f0e6c8', glow: 0, tile: 1, texture: null, glowTexture: null },
    crayons: { procedural: 'stripes', color: '#2fd35a', line: '#ffd21f', glow: 0, tile: 1, texture: null, glowTexture: null },
    drum:    { procedural: 'stripes', color: '#ff3b3b', line: '#ffffff', glow: 0, tile: 0.8, texture: null, glowTexture: null },
    wood:    { procedural: 'wood',    color: '#b27a45', line: '#8a5a2e', glow: 0, tile: 2, texture: null, glowTexture: null },
  },

  map: {
    size: SIZE,
    wallHeight: 12,
    floorMaterial: 'floor',
    blocks: [...perimeter(SIZE, 12, 'wall'), ...middle, ...mirror4(quarter)],
    spawns: mirrorSpawns([[20, 13], [12, 24]]),
  },
};
