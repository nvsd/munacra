// True 2:1 isometric projection with 4-way Sims-style camera rotation (rot = 0..3)
export const TILE_W = 96;
export const TILE_H = 48;
export const SLAB_H = 18;

// Ship center pivot in world tile coordinates
export const PIVOT_X = 5.0;
export const PIVOT_Y = 3.5;

// Camera-relative cardinal neighbor offsets in world space for each rotation (0..3)
export const CAM_DIRS = [
  { ne: [0, -1], nw: [-1, 0], se: [1, 0], sw: [0, 1] },  // rot 0
  { ne: [-1, 0], nw: [0, 1], se: [0, -1], sw: [1, 0] },  // rot 1 (90° CW)
  { ne: [0, 1], nw: [1, 0], se: [-1, 0], sw: [0, -1] },  // rot 2 (180°)
  { ne: [1, 0], nw: [0, -1], se: [0, 1], sw: [-1, 0] },  // rot 3 (270° CW)
];

export function rotatePoint(wx, wy, rot = 0) {
  const dx = wx - PIVOT_X;
  const dy = wy - PIVOT_Y;
  const r = ((rot % 4) + 4) % 4;
  if (r === 1) return { rx: -dy, ry: dx };
  if (r === 2) return { rx: -dx, ry: -dy };
  if (r === 3) return { rx: dy, ry: -dx };
  return { rx: dx, ry: dy };
}

export function unrotatePoint(rx, ry, rot = 0) {
  const r = ((rot % 4) + 4) % 4;
  if (r === 1) return { wx: PIVOT_X + ry, wy: PIVOT_Y - rx };
  if (r === 2) return { wx: PIVOT_X - rx, wy: PIVOT_Y - ry };
  if (r === 3) return { wx: PIVOT_X - ry, wy: PIVOT_Y + rx };
  return { wx: PIVOT_X + rx, wy: PIVOT_Y + ry };
}

export function worldToScreen(wx, wy, canvasW, canvasH, rot = 0) {
  const { rx, ry } = rotatePoint(wx, wy, rot);
  return {
    sx: Math.round(canvasW / 2) + (rx - ry) * (TILE_W / 2),
    sy: Math.round(canvasH / 2) + (rx + ry) * (TILE_H / 2),
  };
}

export function screenToWorld(sx, sy, canvasW, canvasH, rot = 0) {
  const dx = sx - Math.round(canvasW / 2);
  const dy = sy - Math.round(canvasH / 2);
  const rx = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
  const ry = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
  return unrotatePoint(rx, ry, rot);
}

export function camDepth(wx, wy, rot = 0) {
  const { rx, ry } = rotatePoint(wx, wy, rot);
  return rx + ry;
}
