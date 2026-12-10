// Small helpers that make map files short and readable.
// Units are metres. y is up. The map is centred on (0, 0).

// A box standing on height `y` (default: the floor).
// x/z = centre on the ground, w = width (x), d = depth (z), h = height.
export function box(x, z, w, d, h, mat, extra = {}) {
  const y = extra.y ?? 0;
  return { pos: [x, y + h / 2, z], size: [w, h, d], mat, ...extra };
}

// Copy a list of blocks into all four quarters of the map by rotating it
// 90 degrees at a time. Great for fair, symmetrical 4-player maps.
export function mirror4(blocks) {
  const out = [];
  for (let q = 0; q < 4; q++) {
    for (const b of blocks) out.push(rotateBlock(b, q));
  }
  return out;
}

function rotateBlock(b, q) {
  let [x, y, z] = b.pos;
  let [w, h, d] = b.size;
  for (let i = 0; i < q; i++) {
    [x, z] = [-z, x];
    [w, d] = [d, w];
  }
  const copy = { ...b, pos: [x, y, z], size: [w, h, d] };
  // Optional per-quarter variations, e.g. a different colour or material in each corner.
  if (b.quarterColor) copy.color = b.quarterColor[q];
  if (b.quarterMat) copy.mat = b.quarterMat[q];
  delete copy.quarterColor;
  delete copy.quarterMat;
  return copy;
}

// Same idea for spawn points: [x, z, facingAngle].
export function mirrorSpawns(spawns) {
  const out = [];
  for (let q = 0; q < 4; q++) {
    for (const [x0, z0] of spawns) {
      let x = x0, z = z0;
      for (let i = 0; i < q; i++) [x, z] = [-z, x];
      out.push([x, z, Math.atan2(x, z)]); // face the middle
    }
  }
  return out;
}

// A short staircase going up to height `top`, starting at (x, z) and climbing
// in direction (dx, dz) (one of the 4 axis directions).
export function stairs(x, z, dx, dz, top, width, mat, steps = 4) {
  const out = [];
  const stepH = top / steps;
  const stepLen = 0.9;
  for (let i = 0; i < steps; i++) {
    const h = stepH * (i + 1);
    const cx = x + dx * stepLen * (i + 0.5);
    const cz = z + dz * stepLen * (i + 0.5);
    const w = dx !== 0 ? stepLen : width;
    const d = dz !== 0 ? stepLen : width;
    out.push(box(cx, cz, w, d, h, mat));
  }
  return out;
}

// Outer walls of a square arena of size `size` and height `h`.
export function perimeter(size, h, mat, thickness = 1) {
  const s = size / 2;
  return [
    box(0, -s - thickness / 2, size + thickness * 2, thickness, h, mat),
    box(0, s + thickness / 2, size + thickness * 2, thickness, h, mat),
    box(-s - thickness / 2, 0, thickness, size, h, mat),
    box(s + thickness / 2, 0, thickness, size, h, mat),
  ];
}
