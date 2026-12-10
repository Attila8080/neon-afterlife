// FOUR SEASONS ARENA — alternative map.
// Each corner is a season (spring, summer, autumn, winter) and they all
// meet at a stone plaza in the middle.
import { box, mirror4, mirrorSpawns, stairs, perimeter } from '../maps/helpers.js';

const SPRING = '#ff8fc8', SUMMER = '#ffb627', AUTUMN = '#ff5a1f', WINTER = '#8fdcff';
const SIZE = 56;

// quarterMat gives each corner its own season material.
const GROUND = ['grass', 'sand', 'leaves', 'snow'];
const COVER = ['hedge', 'rock', 'log', 'ice'];

const quarter = [
  // Season ground tile covering this quarter
  box(14, 14, 28, 28, 0.04, 'grass', { quarterMat: GROUND, noCollide: true }),

  // Hill / lookout in the corner
  box(21, 21, 8, 8, 2.4, 'rock', { quarterMat: COVER }),
  ...stairs(13.4, 21, 1, 0, 2.4, 3, 'stone', 4),

  // Cover pieces in this season's style
  box(9, 11, 5, 1.2, 1.3, 'hedge', { quarterMat: COVER }),
  box(20, 8, 1.4, 5, 1.1, 'hedge', { quarterMat: COVER }),
  box(6, 4.5, 2, 2, 1.4, 'rock', { quarterMat: COVER }),
  box(15, 2, 1.8, 1.8, 2.4, 'rock', { quarterMat: COVER }),

  // Big tree trunk
  box(10, 20, 1.8, 1.8, 9, 'bark'),
  box(10, 20, 5, 5, 3, 'canopy', { y: 6, quarterColor: [SPRING, '#3fa34d', AUTUMN, '#eef6ff'] }),
];

const middle = [
  // Stone plaza where the seasons meet
  box(0, 0, 10, 10, 1.5, 'stone'),
  ...mirror4([
    ...stairs(0, 7.7, 0, -1, 1.5, 3, 'stone', 3),
    box(3.6, 3.6, 1.2, 1.2, 1.1, 'stone', { y: 1.5 }),
  ]),
];

export default {
  id: 'seasons',
  name: 'Four Seasons Arena',
  description: 'Spring, summer, autumn and winter corners meet in the middle.',

  playerColors: [SPRING, SUMMER, AUTUMN, WINTER],
  playerNames: ['Spring', 'Summer', 'Autumn', 'Winter'],

  background: '#9ccfff',
  fog: { color: '#cfe6ff', near: 35, far: 110 },
  scanlines: false,
  bloom: { strength: 0.2, radius: 0.3, threshold: 0.85 },

  lights: {
    ambient: { color: '#ffffff', intensity: 0.7 },
    hemi: { sky: '#cfe8ff', ground: '#8a7a55', intensity: 1.0 },
    sun: { pos: [-25, 45, 15], color: '#fff4dc', intensity: 2.5 },
    points: [],
  },

  // MATERIAL SLOTS — see neon.js for how to swap in Leonardo textures.
  materials: {
    floor:  { procedural: 'noise',   color: '#8a8a80', line: '#7a7a70', glow: 0, tile: 4, texture: null, glowTexture: null },
    wall:   { procedural: 'stone',   color: '#8c8f99', line: '#6b6e78', glow: 0, tile: 3, texture: null, glowTexture: null },
    grass:  { procedural: 'noise',   color: '#6cc24a', line: '#ff9ed2', glow: 0, tile: 3, texture: null, glowTexture: null },
    sand:   { procedural: 'noise',   color: '#e8c77a', line: '#d9b260', glow: 0, tile: 3, texture: null, glowTexture: null },
    leaves: { procedural: 'noise',   color: '#c0612a', line: '#e8a030', glow: 0, tile: 3, texture: null, glowTexture: null },
    snow:   { procedural: 'noise',   color: '#f4f8ff', line: '#d6e6f5', glow: 0, tile: 3, texture: null, glowTexture: null },
    hedge:  { procedural: 'noise',   color: '#3d8f3a', line: '#ff8fc8', glow: 0, tile: 1.5, texture: null, glowTexture: null },
    rock:   { procedural: 'stone',   color: '#b9a27a', line: '#8f7a55', glow: 0, tile: 2, texture: null, glowTexture: null },
    log:    { procedural: 'wood',    color: '#7a4a25', line: '#5a3418', glow: 0, tile: 1.5, texture: null, glowTexture: null },
    ice:    { procedural: 'noise',   color: '#bfe9ff', line: '#ffffff', glow: 0.15, tile: 2, texture: null, glowTexture: null },
    stone:  { procedural: 'stone',   color: '#a3a3a8', line: '#828288', glow: 0, tile: 2, texture: null, glowTexture: null },
    bark:   { procedural: 'wood',    color: '#5e3d22', line: '#3e2814', glow: 0, tile: 1.5, texture: null, glowTexture: null },
    canopy: { procedural: 'noise',   color: '#ffffff', line: '#dddddd', glow: 0, tile: 2, texture: null, glowTexture: null },
  },

  map: {
    size: SIZE,
    wallHeight: 7,
    floorMaterial: 'floor',
    blocks: [...perimeter(SIZE, 7, 'wall'), ...middle, ...mirror4(quarter)],
    spawns: mirrorSpawns([[20, 13], [12, 24]]),
  },
};
