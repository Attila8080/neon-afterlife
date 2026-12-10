// Turns the MATERIAL SLOTS in a theme file into real three.js materials.
// If a slot has a `texture` image (e.g. from Leonardo) that image is used.
// Otherwise a placeholder pattern is drawn here in code.
import * as THREE from 'three';

const SIZE = 256;
const loader = new THREE.TextureLoader();

function canvas() {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return [c, c.getContext('2d')];
}

// Tiny repeatable random numbers so patterns look the same on every device.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---- Placeholder pattern painters --------------------------------------
// Each returns [colourCanvas, glowCanvas|null]. The glow canvas is black
// everywhere except the parts that should shine in the dark.
const PAINTERS = {
  solid(s) {
    const [c, g] = canvas(); g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    return [c, s.glow > 0 ? c : null];
  },

  grid(s) {
    const [c, g] = canvas(); const [e, ge] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, SIZE, SIZE);
    for (const ctx of [g, ge]) {
      ctx.strokeStyle = s.line; ctx.lineWidth = 4; ctx.strokeRect(0, 0, SIZE, SIZE);
      ctx.lineWidth = 2; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(SIZE / 2, 0); ctx.lineTo(SIZE / 2, SIZE); ctx.moveTo(0, SIZE / 2); ctx.lineTo(SIZE, SIZE / 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    return [c, e];
  },

  panel(s) {
    const [c, g] = canvas(); const [e, ge] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 4; g.strokeRect(14, 14, SIZE - 28, SIZE - 28);
    for (const ctx of [g, ge]) {
      ctx.fillStyle = s.line;
      ctx.fillRect(0, 0, SIZE, 4); ctx.fillRect(0, SIZE - 4, SIZE, 4);
      ctx.fillRect(SIZE / 2 - 30, SIZE - 30, 60, 6);
    }
    return [c, e];
  },

  stripes(s) {
    const [c, g] = canvas(); const [e, ge] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, SIZE, SIZE);
    for (const ctx of [g, ge]) {
      ctx.fillStyle = s.line;
      for (let x = 0; x < SIZE; x += 64) ctx.fillRect(x + 24, 0, 16, SIZE);
    }
    return [c, e];
  },

  cabinet(s) {
    const [c, g] = canvas(); const [e, ge] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, SIZE, SIZE);
    for (const ctx of [g, ge]) {
      ctx.fillStyle = s.line;
      ctx.fillRect(0, 30, SIZE, 10); ctx.fillRect(0, 50, SIZE, 4);
      ctx.fillRect(0, SIZE - 60, SIZE, 6);
    }
    return [c, e];
  },

  screen(s) {
    const [c, g] = canvas(); const r = rng(7);
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    const cols = [s.line, '#ff2bd6', '#ffe62b', '#39ff6a'];
    for (let i = 0; i < 70; i++) {
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.fillRect(((r() * 16) | 0) * 16, ((r() * 16) | 0) * 16, 16, 16);
    }
    return [c, c];
  },

  carpet(s) {
    const [c, g] = canvas(); const r = rng(3);
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = s.line;
    for (let i = 0; i < 2500; i++) { g.globalAlpha = r() * 0.5; g.fillRect(r() * SIZE, r() * SIZE, 2, 2); }
    g.globalAlpha = 1;
    return [c, null];
  },

  block(s) {
    const [c, g] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, SIZE, 10); g.fillRect(0, 0, 10, SIZE);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, SIZE - 10, SIZE, 10); g.fillRect(SIZE - 10, 0, 10, SIZE);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.arc(SIZE / 2, SIZE / 2, 50, 0, Math.PI * 2); g.fill();
    return [c, null];
  },

  wood(s) {
    const [c, g] = canvas(); const r = rng(11);
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = s.line; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const y = r() * SIZE; g.globalAlpha = 0.3 + r() * 0.4;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(SIZE / 3, y + r() * 12 - 6, (2 * SIZE) / 3, y + r() * 12 - 6, SIZE, y); g.stroke();
    }
    g.globalAlpha = 1;
    return [c, null];
  },

  noise(s) {
    const [c, g] = canvas(); const r = rng(5);
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = s.line;
    for (let i = 0; i < 900; i++) { g.globalAlpha = 0.25 + r() * 0.5; const z = 2 + r() * 5; g.fillRect(r() * SIZE, r() * SIZE, z, z); }
    g.globalAlpha = 1;
    return [c, s.glow > 0 ? c : null];
  },

  stone(s) {
    const [c, g] = canvas();
    g.fillStyle = s.color; g.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = s.line; g.lineWidth = 5;
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 64 : 0;
      for (let x = -64; x < SIZE; x += 128) g.strokeRect(x + off, row * 64, 128, 64);
    }
    return [c, null];
  },
};

function toTexture(cv, colorSpace = THREE.SRGBColorSpace) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = colorSpace;
  t.anisotropy = 4;
  return t;
}

function loadImage(url) {
  const t = loader.load(url, undefined, undefined, () => console.warn('Texture not found:', url));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Builds and caches materials for one theme.
export class MaterialLibrary {
  constructor(theme) {
    this.theme = theme;
    this.cache = new Map();
  }

  // `colorOverride` lets one block recolour a slot (e.g. each corner's trim).
  get(slotName, colorOverride) {
    const key = slotName + '|' + (colorOverride || '');
    if (this.cache.has(key)) return this.cache.get(key);

    const slot = this.theme.materials[slotName];
    if (!slot) throw new Error(`Map uses material "${slotName}" but the theme has no slot with that name.`);
    const s = colorOverride ? { ...slot, color: colorOverride, line: slot.procedural === 'solid' ? colorOverride : slot.line } : slot;

    const mat = new THREE.MeshStandardMaterial({ roughness: slot.roughness ?? 0.8, metalness: slot.metalness ?? 0.05 });

    if (slot.texture) {
      // Your own image texture
      mat.map = loadImage(slot.texture);
      if (colorOverride) mat.color.set(colorOverride);
      if (slot.glowTexture) {
        mat.emissiveMap = loadImage(slot.glowTexture);
        mat.emissive.set('#ffffff');
        mat.emissiveIntensity = slot.glow ?? 1;
      }
    } else {
      // Placeholder pattern drawn in code
      const painter = PAINTERS[slot.procedural] || PAINTERS.solid;
      const [colorCv, glowCv] = painter(s);
      mat.map = toTexture(colorCv);
      if (glowCv && (slot.glow ?? 0) > 0) {
        mat.emissiveMap = glowCv === colorCv ? mat.map : toTexture(glowCv);
        mat.emissive.set('#ffffff');
        mat.emissiveIntensity = slot.glow;
      }
    }
    mat.userData.tile = slot.tile ?? 2;
    this.cache.set(key, mat);
    return mat;
  }
}
