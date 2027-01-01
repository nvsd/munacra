// True 2:1 isometric projection centered dynamically in any viewport size
export const TILE_W = 96;
export const TILE_H = 48;
export const SLAB_H = 18;

export function getOrigin(canvasW, canvasH) {
  // Center the 2-room ship (x=1..9, y=1..6 -> center 5.5, 3.5) cleanly in the viewport
  return {
    ox: Math.round(canvasW / 2 - (5.5 - 3.5) * (TILE_W / 2)),
    oy: Math.round(canvasH / 2 - (5.5 + 3.5) * (TILE_H / 2)),
  };
}

export function worldToScreen(wx, wy, canvasW, canvasH) {
  const { ox, oy } = getOrigin(canvasW, canvasH);
  return {
    sx: ox + (wx - wy) * (TILE_W / 2),
    sy: oy + (wx + wy) * (TILE_H / 2),
  };
}

export function screenToWorld(sx, sy, canvasW, canvasH) {
  const { ox, oy } = getOrigin(canvasW, canvasH);
  const dx = sx - ox;
  const dy = sy - oy;
  return {
    wx: (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2,
    wy: (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2,
  };
}
