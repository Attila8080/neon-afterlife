// Player data + movement physics (walking, jumping, bumping into things).
import * as THREE from 'three';
import { MOVE, RULES, WEAPON } from './config.js';

export function createPlayer(slot, name, isBot = false) {
  return {
    slot,
    name,
    isBot,
    isLocal: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    onGround: false,
    hp: RULES.maxHealth,
    alive: false,
    kills: 0,
    deaths: 0,
    lastDamageAt: -999,
    respawnAt: 0,
    // weapon
    ammo: WEAPON.magazine,
    reloadingUntil: 0,
    nextShotAt: 0,
    // for smooth drawing of other players
    target: { pos: new THREE.Vector3(), yaw: 0, pitch: 0 },
    avatar: null,
  };
}

export function eyePos(p, out = new THREE.Vector3()) {
  return out.set(p.pos.x, p.pos.y + MOVE.eyeHeight, p.pos.z);
}

export function lookDir(yaw, pitch, out = new THREE.Vector3()) {
  const cp = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
}

const R = MOVE.radius;

function hits(world, x, y, z) {
  return world.collides(x - R, y, z - R, x + R, y + MOVE.height, z + R);
}

// Highest block top under the player's footprint that is at or below maxY.
function supportTop(world, x, z, maxY) {
  let top = 0;
  for (const s of world.solids) {
    if (x + R > s.min.x && x - R < s.max.x && z + R > s.min.z && z - R < s.max.z && s.max.y <= maxY + 0.001) {
      top = Math.max(top, s.max.y);
    }
  }
  return top;
}

// One physics step. `cmd` = { moveX, moveY, jump, sprint }.
export function movePlayer(world, p, cmd, dt) {
  // Wanted direction on the ground, relative to where we look
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  const fx = -sin, fz = -cos; // forward
  const rx = cos, rz = -sin;  // right
  let wx = fx * cmd.moveY + rx * cmd.moveX;
  let wz = fz * cmd.moveY + rz * cmd.moveX;
  const speed = cmd.sprint && cmd.moveY > 0.3 ? MOVE.sprintSpeed : MOVE.walkSpeed;
  wx *= speed; wz *= speed;

  // Accelerate toward the wanted speed (snappy on the ground, floaty in air)
  const accel = p.onGround ? MOVE.groundAccel : MOVE.airAccel;
  const dvx = wx - p.vel.x, dvz = wz - p.vel.z;
  const dl = Math.hypot(dvx, dvz);
  const maxDv = accel * dt;
  if (dl > maxDv) { p.vel.x += (dvx / dl) * maxDv; p.vel.z += (dvz / dl) * maxDv; }
  else { p.vel.x = wx; p.vel.z = wz; }

  if (cmd.jump && p.onGround) { p.vel.y = MOVE.jumpSpeed; p.onGround = false; }
  p.vel.y -= MOVE.gravity * dt;

  // Move one axis at a time so we slide along walls
  const pos = p.pos;
  for (const axis of ['x', 'z']) {
    const step = p.vel[axis] * dt;
    if (!step) continue;
    const nx = axis === 'x' ? pos.x + step : pos.x;
    const nz = axis === 'z' ? pos.z + step : pos.z;
    if (!hits(world, nx, pos.y, nz)) {
      pos.x = nx; pos.z = nz;
    } else if (p.onGround && !hits(world, nx, pos.y + MOVE.stepHeight, nz)) {
      // Walk up a step
      pos.x = nx; pos.z = nz;
      pos.y = supportTop(world, nx, nz, pos.y + MOVE.stepHeight);
    } else {
      p.vel[axis] = 0;
    }
  }

  const ny = pos.y + p.vel.y * dt;
  if (!hits(world, pos.x, ny, pos.z)) {
    pos.y = ny;
    p.onGround = false;
    // Stick to the ground when walking down small steps
    if (p.vel.y <= 0 && pos.y > 0) {
      const below = supportTop(world, pos.x, pos.z, pos.y);
      if (pos.y - below < 0.08) { pos.y = below; p.vel.y = 0; p.onGround = true; }
    }
  } else if (p.vel.y < 0) {
    pos.y = supportTop(world, pos.x, pos.z, pos.y);
    p.vel.y = 0;
    p.onGround = true;
  } else {
    p.vel.y = 0; // bumped head
  }

  // Safety net: never fall out of the world
  if (pos.y < -5) pos.y = 2;
}

// Hit test for a shot against a player. Returns {dist, head} or null.
// The ghost is treated as a stack of spheres (body) plus one for the head.
const BODY = [[0.45, 0.42], [0.85, 0.42], [1.2, 0.38]];
const HEAD = [1.55, 0.27];
const tmp = new THREE.Vector3();

function raySphere(o, d, c, r) {
  tmp.subVectors(o, c);
  const b = tmp.dot(d);
  const cc = tmp.lengthSq() - r * r;
  const h = b * b - cc;
  if (h < 0) return null;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : null;
}

export function rayPlayer(o, d, p) {
  const c = new THREE.Vector3();
  let best = null;
  const th = raySphere(o, d, c.set(p.pos.x, p.pos.y + HEAD[0], p.pos.z), HEAD[1]);
  if (th !== null) best = { dist: th, head: true };
  for (const [h, r] of BODY) {
    const t = raySphere(o, d, c.set(p.pos.x, p.pos.y + h, p.pos.z), r);
    if (t !== null && (!best || t < best.dist - 0.05)) best = { dist: t, head: false };
  }
  return best;
}
