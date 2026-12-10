// Game rules and feel. Tweak these numbers to change how the game plays.
export const RULES = {
  maxPlayers: 4,
  killsToWin: 15,
  respawnSeconds: 3,
  restartSeconds: 8,      // pause after someone wins before the next round
  maxHealth: 100,
  healthRegenDelay: 4,    // seconds without taking damage before healing
  healthRegenPerSec: 20,
};

export const MOVE = {
  walkSpeed: 6.5,
  sprintSpeed: 9.5,
  groundAccel: 60,
  airAccel: 14,
  friction: 10,
  jumpSpeed: 7.6,
  gravity: 22,
  stepHeight: 0.65,       // how tall a step you can walk up without jumping
  radius: 0.35,
  height: 1.7,
  eyeHeight: 1.55,
};

// The "Ecto Blaster": the one weapon everyone starts with.
export const WEAPON = {
  name: 'Ecto Blaster',
  fireInterval: 0.11,     // seconds between shots
  magazine: 24,
  reloadTime: 1.5,
  bodyDamage: 18,
  headDamage: 40,
  range: 120,
  spreadHip: 0.014,       // radians of random spread
  spreadAim: 0.004,
  spreadMoving: 0.02,
  aimFov: 50,
  normalFov: 78,
};

export const NET = {
  tickRate: 20,           // network updates per second
  idPrefix: 'neon-afterlife-v1-',
};
