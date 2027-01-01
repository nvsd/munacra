// 2:1 isometric projection aligned to the opening ship deck (960x540)
// Tile (4.5, 3.5) maps to the central Core Reactor at (476, 268).
export function worldToScreen(wx, wy) {
  const dx = wx - 4.5;
  const dy = wy - 3.5;
  return {
    sx: 476 + dx * 82 - dy * 62,
    sy: 268 + dx * 45 + dy * 34,
  };
}
