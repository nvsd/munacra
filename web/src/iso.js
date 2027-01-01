// True 2:1 isometric projection (fixed camera angle, centered dynamically in any viewport)
export const TILE_W = 96;
export const TILE_H = 48;
export const SLAB_H = 18;

export const PIVOT_X = 5.0;
export const PIVOT_Y = 3.5;

export function worldToScreen(wx, wy, canvasW, canvasH) {
  const dx = wx - PIVOT_X;
  const dy = wy - PIVOT_Y;
  return {
    sx: Math.round(canvasW / 2) + (dx - dy) * (TILE_W / 2),
    sy: Math.round(canvasH / 2) + (dx + dy) * (TILE_H / 2),
  };
}

export function screenToWorld(sx, sy, canvasW, canvasH) {
  const dx = sx - Math.round(canvasW / 2);
  const dy = sy - Math.round(canvasH / 2);
  return {
    wx: PIVOT_X + (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2,
    wy: PIVOT_Y + (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2,
  };
}
