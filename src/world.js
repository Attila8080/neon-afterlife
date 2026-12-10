// Builds the 3D map from a theme file and answers "what did I bump into /
// what did this bullet hit" questions about it.
import * as THREE from 'three';
import { MaterialLibrary } from './materials.js';

// BoxGeometry whose texture repeats every `tile` metres instead of
// stretching, so big walls and small crates look consistent.
function tiledBox(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // Face order in BoxGeometry: +x, -x, +y, -y, +z, -z (4 vertices each)
  const faceSize = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceSize[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * su) / tile, (uv.getY(idx) * sv) / tile);
    }
  }
  return g;
}

export class World {
  constructor(scene, theme) {
    this.scene = scene;
    this.theme = theme;
    this.group = new THREE.Group();
    this.solids = []; // axis-aligned boxes: { min: Vector3, max: Vector3 }
    this.materials = new MaterialLibrary(theme);
    scene.add(this.group);
    this.build();
  }

  build() {
    const { theme, group } = this;
    const map = theme.map;

    // Sky colour + fog
    this.scene.background = new THREE.Color(theme.background);
    if (theme.fog) this.scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far);

    // Lights
    const L = theme.lights || {};
    if (L.ambient) group.add(new THREE.AmbientLight(L.ambient.color, L.ambient.intensity));
    if (L.hemi) group.add(new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity));
    if (L.sun) {
      const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity);
      sun.position.set(...L.sun.pos);
      group.add(sun);
    }
    for (const p of L.points || []) {
      const light = new THREE.PointLight(p.color, p.intensity, p.distance ?? 25, 1.5);
      light.position.set(...p.pos);
      group.add(light);
    }

    // Floor
    const floorMat = this.materials.get(map.floorMaterial || 'floor');
    const fs = map.size + 4;
    const floorGeo = new THREE.PlaneGeometry(fs, fs);
    const uv = floorGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * fs) / floorMat.userData.tile, (uv.getY(i) * fs) / floorMat.userData.tile);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    // Blocks
    for (const b of map.blocks) {
      const mat = this.materials.get(b.mat, b.color);
      const [w, h, d] = b.size;
      const mesh = new THREE.Mesh(tiledBox(w, h, d, mat.userData.tile), mat);
      mesh.position.set(...b.pos);
      group.add(mesh);
      if (!b.noCollide) {
        const half = new THREE.Vector3(w / 2, h / 2, d / 2);
        const c = new THREE.Vector3(...b.pos);
        this.solids.push({ min: c.clone().sub(half), max: c.clone().add(half) });
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    for (const m of this.materials.cache.values()) {
      m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose();
    }
  }

  // Does a box (player body) overlap any solid?
  collides(minX, minY, minZ, maxX, maxY, maxZ) {
    if (minY < 0) return true; // floor
    for (const s of this.solids) {
      if (maxX > s.min.x && minX < s.max.x && maxY > s.min.y && minY < s.max.y && maxZ > s.min.z && minZ < s.max.z) return true;
    }
    return false;
  }

  // Distance along a ray to the first wall/block, or Infinity.
  raycast(origin, dir, maxDist = 200) {
    let best = maxDist;
    // floor
    if (dir.y < 0) {
      const t = -origin.y / dir.y;
      if (t >= 0 && t < best) best = t;
    }
    for (const s of this.solids) {
      const t = rayAabb(origin, dir, s.min, s.max);
      if (t !== null && t < best) best = t;
    }
    return best;
  }

  // Height of the highest surface under (x, z) — used to place spawns.
  groundHeight(x, z, r = 0.4) {
    let h = 0;
    for (const s of this.solids) {
      if (x + r > s.min.x && x - r < s.max.x && z + r > s.min.z && z - r < s.max.z && s.max.y < 6) h = Math.max(h, s.max.y);
    }
    return h;
  }
}

// Ray vs axis-aligned box ("slab" method). Returns distance or null.
export function rayAabb(o, d, min, max) {
  let tmin = 0, tmax = Infinity;
  for (const a of ['x', 'y', 'z']) {
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < min[a] || o[a] > max[a]) return null;
    } else {
      let t1 = (min[a] - o[a]) / d[a];
      let t2 = (max[a] - o[a]) / d[a];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}
