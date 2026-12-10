// Visual and sound effects: laser tracers, impact sparks, the gun you hold,
// and simple synth sounds (no audio files needed).
import * as THREE from 'three';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  tracer(from, to, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.items.push({ obj: line, life: 0.12, max: 0.12 });

    // Spark at the impact point
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 6, 4),
      new THREE.MeshBasicMaterial({ color, transparent: true }),
    );
    spark.position.copy(to);
    this.scene.add(spark);
    this.items.push({ obj: spark, life: 0.2, max: 0.2, grow: 3 });
  }

  // Ghostly puff when someone is defeated
  burst(pos, color) {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 6, 4),
        new THREE.MeshBasicMaterial({ color, transparent: true }),
      );
      m.position.set(pos.x, pos.y + 1, pos.z);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(6);
      this.scene.add(m);
      this.items.push({ obj: m, life: 0.7, max: 0.7, vel: v });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const k = Math.max(0, it.life / it.max);
      it.obj.material.opacity = k;
      if (it.grow) it.obj.scale.setScalar(1 + (1 - k) * it.grow);
      if (it.vel) it.obj.position.addScaledVector(it.vel, dt);
      if (it.life <= 0) {
        this.scene.remove(it.obj);
        it.obj.geometry.dispose(); it.obj.material.dispose();
        this.items.splice(i, 1);
      }
    }
  }

  clear() {
    for (const it of this.items) { this.scene.remove(it.obj); it.obj.geometry.dispose(); it.obj.material.dispose(); }
    this.items = [];
  }
}

// The blaster you see in your own hands.
export class ViewModel {
  constructor(camera) {
    this.root = new THREE.Group();
    this.mat = new THREE.MeshStandardMaterial({ color: '#3a3150', emissive: '#241a40', emissiveIntensity: 0.8, roughness: 0.45, metalness: 0.4 });
    this.glow = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#22f3ff', emissiveIntensity: 1.1 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.5), this.mat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 10), this.mat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.38;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.025, 0.36), this.glow);
    strip.position.set(0, 0.03, -0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.08), this.mat);
    grip.position.set(0, -0.12, 0.12); grip.rotation.x = 0.3;
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }));
    this.flash.position.z = -0.56;
    this.gun = new THREE.Group();
    this.gun.add(body, barrel, strip, grip, this.flash);
    this.gun.scale.setScalar(0.7);
    this.root.add(this.gun);
    this.home = new THREE.Vector3(0.2, -0.19, -0.5);
    this.aimHome = new THREE.Vector3(0, -0.13, -0.38);
    this.gun.position.copy(this.home);
    this.kick = 0;
    this.reloadSpin = 0;
    camera.add(this.root);
  }

  setColor(color) {
    this.glow.emissive.set(color);
    this.flash.material.color.set(color);
  }

  fire() {
    this.kick = 1;
    this.flash.material.opacity = 1;
  }

  update(dt, { aiming, moving, reloading, time }) {
    this.kick = Math.max(0, this.kick - dt * 12);
    this.flash.material.opacity = Math.max(0, this.flash.material.opacity - dt * 20);
    const target = aiming ? this.aimHome : this.home;
    this.gun.position.lerp(target, Math.min(1, dt * 14));
    const bob = moving ? Math.sin(time * 11) * 0.012 : 0;
    this.gun.position.y += bob;
    this.gun.position.z += this.kick * 0.05;
    this.gun.rotation.x = this.kick * 0.12 + (reloading ? -0.7 : 0) * 0.6;
    this.root.visible = true;
  }
}

// Tiny synthesiser for retro arcade sound effects.
export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  beep({ freq = 440, to = freq, dur = 0.1, type = 'square', vol = 0.2 }, distance = 0) {
    const ctx = this.ensure();
    if (!ctx || this.volume <= 0) return;
    const fall = 1 / (1 + distance * 0.08);
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol * this.volume * fall, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  shoot(distance = 0) { this.beep({ freq: 900, to: 180, dur: 0.09, type: 'square', vol: 0.08 }, distance); }
  hit(head) { this.beep({ freq: head ? 1600 : 1100, to: head ? 1800 : 1200, dur: 0.05, type: 'triangle', vol: 0.15 }); }
  hurt() { this.beep({ freq: 220, to: 90, dur: 0.18, type: 'sawtooth', vol: 0.15 }); }
  kill() { this.beep({ freq: 400, to: 1400, dur: 0.25, type: 'triangle', vol: 0.18 }); }
  die() { this.beep({ freq: 600, to: 60, dur: 0.6, type: 'sawtooth', vol: 0.15 }); }
  jump() { this.beep({ freq: 300, to: 500, dur: 0.07, type: 'sine', vol: 0.06 }); }
  reload() { this.beep({ freq: 200, to: 260, dur: 0.12, type: 'square', vol: 0.06 }); }
}
