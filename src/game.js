// The match itself: players, shooting, scores, respawns and online sync.
//
// One player is the HOST (keeps score, decides hits, runs bots).
// Everyone else is a CLIENT (moves their own ghost, sends shots to the host).
// Offline practice is just "host with nobody else connected".
import * as THREE from 'three';
import { RULES, WEAPON, NET, MOVE } from './config.js';
import { World } from './world.js';
import { createPlayer, movePlayer, eyePos, lookDir, rayPlayer } from './player.js';
import { createGhost, animateGhost, setGhostName } from './avatar.js';
import { Effects, ViewModel } from './effects.js';
import { BotBrain, botDir } from './bots.js';
import { escapeHtml } from './hud.js';

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const r3 = (n) => Math.round(n * 1000) / 1000;

export class Game {
  constructor({ scene, camera, input, hud, sound, settings }) {
    this.scene = scene;
    this.camera = camera;
    this.input = input;
    this.hud = hud;
    this.sound = sound;
    this.settings = settings;
    this.effects = new Effects(scene);
    this.viewModel = new ViewModel(camera);
    this.running = false;
  }

  // ------------------------------------------------------------------ setup
  // opts: { mode: 'offline'|'host'|'client', theme, name, bots, net, slot }
  start(opts) {
    this.mode = opts.mode;
    this.isHost = opts.mode !== 'client';
    this.theme = opts.theme;
    this.colors = this.theme.playerColors;
    this.fillBots = !!opts.bots;
    this.net = opts.net || null;
    this.time = 0;
    this.netTimer = 0;
    this.matchOver = false;
    this.restartAt = 0;
    this.players = [null, null, null, null];
    this.brains = new Map();
    this.connSlot = new Map();

    this.world = new World(this.scene, this.theme);

    const slot = opts.slot ?? 0;
    this.local = this.addPlayer(slot, opts.name, false, true);
    this.viewModel.setColor(this.colors[slot]);
    this.hud.setColor(this.colors[slot]);
    document.getElementById('scanlines').classList.toggle('hidden', !this.theme.scanlines);

    if (this.isHost) {
      if (this.fillBots) this.refillBots();
      for (const p of this.players) if (p) this.spawn(p);
    }

    this.running = true;
    this.hud.show(true);
    this.refreshHud();
  }

  stop() {
    this.running = false;
    this.net?.close();
    this.net = null;
    for (const p of this.players) if (p?.avatar) this.scene.remove(p.avatar);
    this.players = [null, null, null, null];
    this.effects.clear();
    this.world?.dispose();
    this.world = null;
    this.hud.show(false);
    this.hud.setCenter('');
    document.getElementById('scanlines').classList.add('hidden');
  }

  addPlayer(slot, name, isBot, isLocal = false) {
    const p = createPlayer(slot, name || this.theme.playerNames[slot], isBot);
    p.life = 0;
    p.isLocal = isLocal;
    if (!p.isLocal) {
      p.avatar = createGhost(this.colors[slot], p.name, this.theme.ghostGlow ?? 0.6);
      p.avatar.visible = false;
      this.scene.add(p.avatar);
    }
    this.players[slot] = p;
    if (isBot) this.brains.set(slot, new BotBrain(0.35 + Math.random() * 0.35));
    return p;
  }

  removePlayer(slot) {
    const p = this.players[slot];
    if (!p) return;
    if (p.avatar) this.scene.remove(p.avatar);
    this.players[slot] = null;
    this.brains.delete(slot);
  }

  freeSlot() {
    for (let i = 0; i < RULES.maxPlayers; i++) if (!this.players[i] || this.players[i].isBot) return i;
    return -1;
  }

  refillBots() {
    for (let i = 0; i < RULES.maxPlayers; i++) {
      if (!this.players[i]) {
        const bot = this.addPlayer(i, this.theme.playerNames[i] + ' Bot', true);
        if (this.running) this.spawn(bot);
      }
    }
  }

  // ------------------------------------------------------------ host: rules
  pickSpawn(p) {
    const spawns = this.theme.map.spawns;
    let best = spawns[0], bestScore = -Infinity;
    for (const s of spawns) {
      let nearest = 999;
      for (const o of this.players) {
        if (!o || o === p || !o.alive) continue;
        nearest = Math.min(nearest, Math.hypot(o.pos.x - s[0], o.pos.z - s[1]));
      }
      const score = nearest + Math.random() * 6;
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  spawn(p) {
    const [x, z, yaw] = this.pickSpawn(p);
    p.pos.set(x, this.world.groundHeight(x, z), z);
    p.vel.set(0, 0, 0);
    p.yaw = yaw; p.pitch = 0;
    p.hp = RULES.maxHealth;
    p.alive = true;
    p.ammo = WEAPON.magazine;
    p.reloadingUntil = 0;
    p.life = (p.life || 0) + 1;
    if (p.avatar) p.avatar.position.copy(p.pos);
    if (p.isLocal) this.onLocalSpawn();
    this.broadcast({ t: 'spawn', s: p.slot, p: [r3(p.pos.x), r3(p.pos.y), r3(p.pos.z)], y: r3(yaw), l: p.life });
  }

  // A shot fired by `shooter` from `o` in direction `d` (host decides what it hit)
  resolveShot(shooter, o, d) {
    if (!shooter.alive || this.matchOver) return null;
    let dist = this.world.raycast(o, d, WEAPON.range);
    let victim = null, head = false;
    for (const p of this.players) {
      if (!p || p === shooter || !p.alive) continue;
      const hit = rayPlayer(o, d, p);
      if (hit && hit.dist < dist) { dist = hit.dist; victim = p; head = hit.head; }
    }
    const end = v2.copy(o).addScaledVector(d, dist);
    if (victim) this.damage(victim, head ? WEAPON.headDamage : WEAPON.bodyDamage, shooter, head);
    return end;
  }

  damage(victim, amount, shooter, head) {
    victim.hp -= amount;
    victim.lastDamageAt = this.time;
    const dead = victim.hp <= 0;
    this.sendHit(shooter.slot, victim.slot, head, Math.max(0, victim.hp));
    if (dead) {
      victim.hp = 0;
      victim.alive = false;
      victim.deaths++;
      victim.respawnAt = this.time + RULES.respawnSeconds;
      shooter.kills++;
      const msg = { t: 'kill', k: shooter.slot, v: victim.slot };
      this.broadcast(msg);
      this.onKill(msg);
      if (shooter.kills >= RULES.killsToWin) {
        this.matchOver = true;
        this.restartAt = this.time + RULES.restartSeconds;
        const end = { t: 'end', w: shooter.slot };
        this.broadcast(end);
        this.onEnd(end);
      }
    }
  }

  sendHit(by, target, head, hp) {
    const msg = { t: 'hit', b: by, v: target, h: head ? 1 : 0, hp };
    this.broadcast(msg);
    this.onHit(msg);
  }

  hostTick(dt) {
    for (const p of this.players) {
      if (!p) continue;
      // Respawn
      if (!p.alive && !this.matchOver && this.time >= p.respawnAt && p.respawnAt > 0) this.spawn(p);
      // Slowly heal when out of the fight
      if (p.alive && p.hp < RULES.maxHealth && this.time - p.lastDamageAt > RULES.healthRegenDelay) {
        p.hp = Math.min(RULES.maxHealth, p.hp + RULES.healthRegenPerSec * dt);
      }
      // Bots
      if (p.isBot && p.alive) this.botTick(p, dt);
    }

    if (this.matchOver && this.time >= this.restartAt) this.restartMatch();

    // Send the world state to everyone
    this.netTimer += dt;
    if (this.net && this.netTimer >= 1 / NET.tickRate) {
      this.netTimer = 0;
      this.net.broadcast(this.snapshot());
    }
  }

  botTick(bot, dt) {
    const brain = this.brains.get(bot.slot);
    if (!brain) return;
    const cmd = this.matchOver ? { moveX: 0, moveY: 0 } : brain.think(bot, this.players, this.world, dt, this.time);
    movePlayer(this.world, bot, cmd, dt);
    if (cmd.fire) this.tryFire(bot, false, () => botDir(bot, brain.spread()));
    if (bot.ammo <= 0 && !bot.reloadingUntil) bot.reloadingUntil = this.time + WEAPON.reloadTime;
  }

  restartMatch() {
    this.matchOver = false;
    for (const p of this.players) if (p) { p.kills = 0; p.deaths = 0; }
    this.broadcast({ t: 'reset' });
    this.hud.setCenter('');
    for (const p of this.players) if (p) this.spawn(p);
  }

  snapshot() {
    return {
      t: 'snap',
      ps: this.players.filter(Boolean).map((p) => [
        p.slot, r3(p.pos.x), r3(p.pos.y), r3(p.pos.z), r3(p.yaw), r3(p.pitch),
        Math.ceil(p.hp), p.alive ? 1 : 0, p.kills, p.deaths,
      ]),
    };
  }

  roster() {
    return { t: 'roster', list: this.players.map((p) => p && { s: p.slot, n: p.name, b: p.isBot ? 1 : 0 }) };
  }

  broadcast(msg) {
    if (this.isHost && this.net) this.net.broadcast(msg);
  }

  // ------------------------------------------------------ host: networking
  onPeerJoin(conn) {
    const slot = this.freeSlot();
    if (slot < 0) { this.net.send(conn, { t: 'full' }); setTimeout(() => conn.close(), 500); return; }
    this.connSlot.set(conn, { slot, pending: true });
  }

  onPeerMessage(conn, msg) {
    const info = this.connSlot.get(conn);
    if (!info) return;
    if (msg.t === 'hello' && info.pending) {
      info.pending = false;
      const slot = info.slot;
      if (this.players[slot]?.isBot) this.removePlayer(slot);
      const name = String(msg.n || '').slice(0, 12) || this.theme.playerNames[slot];
      const p = this.addPlayer(slot, name, false);
      this.net.send(conn, { t: 'welcome', s: slot, theme: this.theme.id });
      this.net.broadcast(this.roster());
      this.spawn(p);
      this.hud.killMessage(`<b style="color:${this.colors[slot]}">${escapeHtml(name)}</b> joined`);
      return;
    }
    const p = this.players[info.slot];
    if (!p || p.isBot) return;
    if (msg.t === 'st') {
      if (msg.l !== p.life || !p.alive) return; // old message from before a respawn
      p.pos.set(msg.p[0], msg.p[1], msg.p[2]);
      p.yaw = msg.y; p.pitch = msg.x;
    } else if (msg.t === 'sh') {
      if (this.time < p.nextShotAt - 0.05) return; // firing too fast, ignore
      p.nextShotAt = this.time + WEAPON.fireInterval;
      const o = v1.fromArray(msg.o);
      // Don't trust a shot from far away from where that player actually is
      if (o.distanceTo(eyePos(p, new THREE.Vector3())) > 3) return;
      const d = new THREE.Vector3().fromArray(msg.d).normalize();
      const end = this.resolveShot(p, o.clone(), d);
      if (end) {
        this.net.broadcast({ t: 'fx', s: p.slot, o: msg.o, e: end.toArray().map(r3) }, conn);
        this.drawShot(p, o, end);
      }
    }
  }

  onPeerLeave(conn) {
    const info = this.connSlot.get(conn);
    this.connSlot.delete(conn);
    if (!info || info.pending) return;
    const p = this.players[info.slot];
    if (p && !p.isBot) {
      this.hud.killMessage(`<b style="color:${this.colors[p.slot]}">${escapeHtml(p.name)}</b> left`);
      this.removePlayer(info.slot);
      if (this.fillBots) this.refillBots();
      this.net?.broadcast(this.roster());
    }
  }

  // ---------------------------------------------------- client: networking
  onHostMessage(msg) {
    switch (msg.t) {
      case 'roster':
        for (let i = 0; i < RULES.maxPlayers; i++) {
          const r = msg.list[i];
          const p = this.players[i];
          if (!r) { if (p && !p.isLocal) this.removePlayer(i); continue; }
          if (p?.isLocal) continue;
          if (!p || p.isBot !== !!r.b) { this.removePlayer(i); this.addPlayer(i, r.n, !!r.b); this.brains.delete(i); }
          else if (p.name !== r.n) { p.name = r.n; setGhostName(p.avatar, r.n, this.colors[i]); }
        }
        break;
      case 'snap':
        for (const [s, x, y, z, yaw, pitch, hp, alive, kills, deaths] of msg.ps) {
          const p = this.players[s];
          if (!p) continue;
          p.hp = hp; p.kills = kills; p.deaths = deaths;
          if (p.isLocal) {
            if (p.alive && !alive) p.alive = false;
            continue;
          }
          p.alive = !!alive;
          p.pos.set(x, y, z); p.yaw = yaw; p.pitch = pitch;
        }
        break;
      case 'spawn': {
        const p = this.players[msg.s];
        if (!p) break;
        p.pos.fromArray(msg.p); p.yaw = msg.y; p.pitch = 0; p.vel.set(0, 0, 0);
        p.alive = true; p.hp = RULES.maxHealth; p.life = msg.l;
        if (p.avatar) p.avatar.position.copy(p.pos);
        if (p.isLocal) { p.ammo = WEAPON.magazine; p.reloadingUntil = 0; this.onLocalSpawn(); }
        break;
      }
      case 'fx': {
        const p = this.players[msg.s];
        if (p) this.drawShot(p, v1.fromArray(msg.o), v2.fromArray(msg.e));
        break;
      }
      case 'hit': this.onHit(msg); break;
      case 'kill': this.onKill(msg); break;
      case 'end': this.onEnd(msg); break;
      case 'reset':
        this.matchOver = false;
        this.hud.setCenter('');
        for (const p of this.players) if (p) { p.kills = 0; p.deaths = 0; }
        break;
    }
  }

  // ------------------------------------------------- shared event handlers
  onHit(msg) {
    const victim = this.players[msg.v];
    if (victim) victim.hp = msg.hp;
    if (msg.b === this.local.slot) { this.hud.hitmarker(!!msg.h); this.sound.hit(!!msg.h); }
    if (msg.v === this.local.slot) { this.hud.hurt(); this.sound.hurt(); this.local.lastDamageAt = this.time; }
  }

  onKill(msg) {
    const k = this.players[msg.k], v = this.players[msg.v];
    if (!k || !v) return;
    v.alive = false;
    v.hp = 0;
    this.effects.burst(v.pos, this.colors[v.slot]);
    const kn = `<b style="color:${this.colors[k.slot]}">${escapeHtml(k.name)}</b>`;
    const vn = `<b style="color:${this.colors[v.slot]}">${escapeHtml(v.name)}</b>`;
    this.hud.killMessage(`${kn} ✦ ${vn}`);
    if (k === this.local) this.sound.kill();
    if (v === this.local) {
      this.sound.die();
      this.killedBy = k.name;
      this.deadAt = this.time;
    }
  }

  onEnd(msg) {
    this.matchOver = true;
    this.restartAt = this.time + RULES.restartSeconds;
    const w = this.players[msg.w];
    const name = w ? (w === this.local ? 'YOU WIN!' : `${w.name} wins!`) : 'Round over';
    this.hud.setCenter(name);
    this.hud.showScoreboard(true);
    this.endShownUntil = this.time + RULES.restartSeconds;
  }

  onLocalSpawn() {
    this.killedBy = null;
    this.camera.position.copy(eyePos(this.local, v1));
  }

  // ------------------------------------------------------------- shooting
  tryFire(p, isLocalHuman, getDir) {
    if (!p.alive || this.matchOver) return;
    if (p.reloadingUntil) {
      if (this.time < p.reloadingUntil) return;
      p.reloadingUntil = 0;
      p.ammo = WEAPON.magazine;
    }
    if (this.time < p.nextShotAt) return;
    if (p.ammo <= 0) { this.startReload(p); return; }
    p.nextShotAt = this.time + WEAPON.fireInterval;
    p.ammo--;

    const o = eyePos(p, new THREE.Vector3());
    const d = getDir();
    if (isLocalHuman) {
      this.viewModel.fire();
      // Start the visible laser at the gun, not between the eyes
      const muzzle = new THREE.Vector3(0.18, -0.12, -0.6).applyQuaternion(this.camera.quaternion).add(o);
      if (this.isHost) {
        const end = this.resolveShot(p, o, d);
        if (end) {
          this.drawShot(p, muzzle, end, true);
          this.broadcast({ t: 'fx', s: p.slot, o: muzzle.toArray().map(r3), e: end.toArray().map(r3) });
        }
      } else {
        // Client: show the laser right away, host decides the damage
        let dist = this.world.raycast(o, d, WEAPON.range);
        for (const other of this.players) {
          if (!other || other === p || !other.alive) continue;
          const h = rayPlayer(o, d, other);
          if (h && h.dist < dist) dist = h.dist;
        }
        this.drawShot(p, muzzle, o.clone().addScaledVector(d, dist), true);
        this.net.send({ t: 'sh', o: o.toArray().map(r3), d: d.toArray().map((n) => Math.round(n * 10000) / 10000) });
      }
      if (p.ammo <= 0) this.startReload(p);
    } else {
      // Bot on the host
      const end = this.resolveShot(p, o, d);
      if (end) {
        const from = o.clone(); from.y -= 0.25;
        this.drawShot(p, from, end);
        this.broadcast({ t: 'fx', s: p.slot, o: from.toArray().map(r3), e: end.toArray().map(r3) });
      }
    }
  }

  startReload(p) {
    if (p.reloadingUntil || p.ammo === WEAPON.magazine) return;
    p.reloadingUntil = this.time + WEAPON.reloadTime;
    if (p.isLocal) this.sound.reload();
  }

  drawShot(p, from, to, mine = false) {
    this.effects.tracer(from, to, this.colors[p.slot]);
    if (!mine) this.sound.shoot(from.distanceTo(this.camera.position));
    else this.sound.shoot(0);
  }

  // ------------------------------------------------------------ main loop
  // `inp` = this frame's controls from input.js (all zero while paused)
  update(dt, inp) {
    if (!this.running) return;
    this.time += dt;
    const me = this.local;

    // Local player: look + move + shoot
    if (me.alive) {
      me.yaw -= inp.lookX;
      me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - inp.lookY));
      const wasGround = me.onGround;
      movePlayer(this.world, me, this.matchOver ? { moveX: 0, moveY: 0 } : inp, dt);
      if (inp.jump && wasGround && !me.onGround) this.sound.jump();
      if (inp.reload) this.startReload(me);
      if (inp.fire) {
        const moving = Math.hypot(me.vel.x, me.vel.z) > 1 || !me.onGround;
        const spread = (inp.aim ? WEAPON.spreadAim : WEAPON.spreadHip) + (moving ? WEAPON.spreadMoving * (inp.aim ? 0.4 : 1) : 0);
        this.tryFire(me, true, () => lookDir(me.yaw + (Math.random() - 0.5) * spread * 2, me.pitch + (Math.random() - 0.5) * spread * 2, new THREE.Vector3()));
      }
      if (me.reloadingUntil && this.time >= me.reloadingUntil) { me.reloadingUntil = 0; me.ammo = WEAPON.magazine; }
    }

    // Client: tell the host where we are
    if (!this.isHost) {
      this.netTimer += dt;
      if (this.netTimer >= 1 / NET.tickRate) {
        this.netTimer = 0;
        if (me.alive) this.net.send({ t: 'st', p: [r3(me.pos.x), r3(me.pos.y), r3(me.pos.z)], y: r3(me.yaw), x: r3(me.pitch), l: me.life });
      }
    } else {
      this.hostTick(dt);
    }

    // Camera
    const cam = this.camera;
    if (me.alive) {
      cam.position.copy(eyePos(me, v1));
      cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    } else {
      // Float up slowly like a ghost while waiting to respawn
      cam.position.y += dt * 0.6;
      cam.rotation.x = Math.max(-0.9, cam.rotation.x - dt * 0.4);
    }
    const targetFov = inp.aim && me.alive ? WEAPON.aimFov : WEAPON.normalFov;
    if (Math.abs(cam.fov - targetFov) > 0.1) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 12); cam.updateProjectionMatrix(); }

    this.viewModel.root.visible = me.alive;
    if (me.alive) this.viewModel.update(dt, {
      aiming: inp.aim, moving: me.onGround && Math.hypot(me.vel.x, me.vel.z) > 1, reloading: !!me.reloadingUntil, time: this.time,
    });

    // Other players: glide smoothly to their latest position
    const k = Math.min(1, dt * 15);
    for (const p of this.players) {
      if (!p || p.isLocal || !p.avatar) continue;
      const a = p.avatar;
      if (a.position.distanceToSquared(p.pos) > 25) a.position.copy(p.pos);
      else a.position.lerp(p.pos, k);
      let dy = p.yaw - a.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      a.rotation.y += dy * k;
      a.position.y += Math.sin(this.time * 3 + p.slot) * 0.04; // ghostly hover
      animateGhost(a, this.time, p.pitch, p.alive);
      a.visible = p.alive;
    }

    this.effects.update(dt);
    this.updateHud(inp);
  }

  updateHud(inp) {
    const me = this.local;
    this.hud.health(me.hp);
    this.hud.ammo(me.ammo, !!me.reloadingUntil);
    this.hud.showScoreboard(!!inp.scores || (this.matchOver && this.time < (this.endShownUntil || 0)));
    if (!me.alive && !this.matchOver) {
      this.hud.setCenter(this.killedBy ? `Spooked by ${this.killedBy}` : 'Get ready...');
    } else if (!this.matchOver && this.hud.center.textContent) {
      this.hud.setCenter('');
    }
    this.hudTimer = (this.hudTimer || 0) + 1;
    if (this.hudTimer % 10 === 0) this.refreshHud();
  }

  refreshHud() {
    this.hud.scores(this.players, this.colors, this.local.slot);
  }
}

export { MOVE };
