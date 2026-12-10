// Simple computer players so you can practise alone or fill empty spots.
// Only the host runs bots; everyone else just sees them as normal players.
import * as THREE from 'three';
import { eyePos, lookDir } from './player.js';
import { WEAPON } from './config.js';

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpD = new THREE.Vector3();

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class BotBrain {
  constructor(skill = 0.5) {
    this.skill = skill;      // 0 = easy, 1 = hard
    this.goal = null;
    this.strafe = 1;
    this.strafeTimer = 0;
    this.reaction = 0;
    this.lastTarget = null;
    this.stuckTimer = 0;
    this.lastPos = new THREE.Vector3();
    this.aimError = new THREE.Vector2();
  }

  canSee(world, from, to) {
    tmpD.subVectors(to, from);
    const dist = tmpD.length();
    tmpD.divideScalar(dist);
    return world.raycast(from, tmpD, dist) >= dist - 0.3;
  }

  // Returns a movement command and whether to shoot this frame.
  think(bot, players, world, dt, now) {
    const cmd = { moveX: 0, moveY: 0, jump: false, sprint: false, fire: false };
    const eye = eyePos(bot, tmpA);

    // Pick the closest enemy we can see
    let target = null, best = Infinity;
    for (const p of players) {
      if (!p || p === bot || !p.alive) continue;
      tmpB.set(p.pos.x, p.pos.y + 1.1, p.pos.z);
      const d = eye.distanceTo(tmpB);
      if (d < best && d < 60 && this.canSee(world, eye, tmpB)) { best = d; target = p; }
    }

    if (target !== this.lastTarget) {
      this.lastTarget = target;
      this.reaction = 0.35 + (1 - this.skill) * 0.4; // pause before reacting
      this.aimError.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.15);
    }

    let turnTo = null, pitchTo = 0;
    if (target) {
      tmpB.set(target.pos.x, target.pos.y + 1.1, target.pos.z);
      tmpD.subVectors(tmpB, eye);
      turnTo = Math.atan2(-tmpD.x, -tmpD.z) + this.aimError.x;
      pitchTo = Math.atan2(tmpD.y, Math.hypot(tmpD.x, tmpD.z)) + this.aimError.y;
      this.aimError.multiplyScalar(Math.max(0, 1 - dt * (1 + this.skill * 2))); // aim settles in over time

      // Strafe side to side, keep a comfy distance
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) { this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeTimer = 0.6 + Math.random() * 1.2; }
      cmd.moveX = this.strafe;
      cmd.moveY = best > 14 ? 1 : best < 6 ? -0.6 : 0;
      this.reaction -= dt;
      const aimOff = Math.abs(angleDiff(turnTo, bot.yaw));
      cmd.fire = this.reaction <= 0 && aimOff < 0.12;
      if (Math.random() < dt * 0.3) cmd.jump = true;
      this.goal = null;
    } else {
      // Wander between random spots on the map
      if (!this.goal || bot.pos.distanceTo(this.goal) < 2) {
        const s = world.theme.map.size / 2 - 4;
        this.goal = new THREE.Vector3((Math.random() * 2 - 1) * s, 0, (Math.random() * 2 - 1) * s);
      }
      tmpD.subVectors(this.goal, bot.pos);
      turnTo = Math.atan2(-tmpD.x, -tmpD.z);
      pitchTo = 0;
      cmd.moveY = 1;
      cmd.sprint = true;
    }

    // Turn smoothly toward where we want to look
    const turnSpeed = 4 + this.skill * 5;
    if (turnTo !== null) {
      const d = angleDiff(turnTo, bot.yaw);
      bot.yaw += Math.sign(d) * Math.min(Math.abs(d), turnSpeed * dt);
      bot.pitch += (pitchTo - bot.pitch) * Math.min(1, dt * 6);
    }

    // Got stuck on a wall? Jump, then pick a new place to go.
    this.stuckTimer += dt;
    if (this.stuckTimer > 0.6) {
      const moved = bot.pos.distanceTo(this.lastPos);
      if (moved < 0.5 && (cmd.moveX || cmd.moveY)) {
        cmd.jump = true;
        if (Math.random() < 0.5) this.goal = null;
        this.strafe = -this.strafe;
      }
      this.lastPos.copy(bot.pos);
      this.stuckTimer = 0;
    }
    return cmd;
  }

  // Bots are a bit less accurate than the weapon's normal spread.
  spread() {
    return WEAPON.spreadHip + (1 - this.skill) * 0.03;
  }
}

export function botDir(bot, spread, out = new THREE.Vector3()) {
  lookDir(bot.yaw + (Math.random() - 0.5) * spread * 2, bot.pitch + (Math.random() - 0.5) * spread * 2, out);
  return out;
}
