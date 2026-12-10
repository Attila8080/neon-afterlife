// What players look like: a glowing ghost in their colour, plus a name tag.
// Placeholder art made in code. Swap for a real model later if you like.
import * as THREE from 'three';

function nameTag(text, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Trebuchet MS, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 12;
  g.fillStyle = '#ffffff';
  g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true }));
  s.scale.set(1.6, 0.4, 1);
  return s;
}

export function createGhost(color, name, glow = 0.6) {
  const group = new THREE.Group();
  const col = new THREE.Color(color);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: col, emissive: col, emissiveIntensity: glow,
    transparent: true, opacity: 0.82, roughness: 0.4,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0a0012' });

  // Body: a rounded capsule with a wavy cone "tail"
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 6, 16), bodyMat);
  body.position.y = 0.95;
  group.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 16, 1, true), bodyMat);
  tail.rotation.x = Math.PI;
  tail.position.y = 0.32;
  group.add(tail);

  // Head
  const head = new THREE.Group();
  head.position.y = 1.52;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), bodyMat);
  head.add(skull);
  for (const x of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), eyeMat);
    eye.position.set(x, 0.04, -0.26);
    eye.scale.set(1, 1.4, 0.6);
    head.add(eye);
  }
  group.add(head);

  // Little arms holding a blaster
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.6), new THREE.MeshStandardMaterial({ color: '#222', emissive: col, emissiveIntensity: 0.4 }));
  gun.position.set(0.3, 1.05, -0.4);
  group.add(gun);

  const tag = nameTag(name, color);
  tag.position.y = 2.15;
  group.add(tag);

  group.userData = { head, body, tail, bodyMat, tag, baseOpacity: 0.82 };
  return group;
}

// Gentle floating/bobbing so ghosts feel alive.
export function animateGhost(g, time, pitch, alive) {
  const { head, tail, bodyMat } = g.userData;
  head.rotation.x = -pitch * 0.6;
  tail.rotation.y = time * 3;
  tail.scale.x = 1 + Math.sin(time * 6) * 0.08;
  bodyMat.opacity = alive ? g.userData.baseOpacity : 0.15;
  g.visible = true;
}

export function setGhostName(g, name, color) {
  const old = g.userData.tag;
  g.remove(old);
  old.material.map.dispose(); old.material.dispose();
  const tag = nameTag(name, color);
  tag.position.y = 2.15;
  g.add(tag);
  g.userData.tag = tag;
}
