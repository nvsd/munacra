// True 2:1 isometric projection for the modular ship grid (10x8 world, hull at x=1..8, y=1..6)
export const TILE_W = 96;
export const TILE_H = 48;
export const SLAB_H = 18;
export const ORIGIN_X = 430;
export const ORIGIN_Y = 72;

export function worldToScreen(wx, wy) {
  return {
    sx: ORIGIN_X + (wx - wy) * (TILE_W / 2),
    sy: ORIGIN_Y + (wx + wy) * (TILE_H / 2),
  };
}
