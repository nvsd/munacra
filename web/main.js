const TILE_SIZE = 16;
const WORLD_W = 16;
const WORLD_H = 12;

const TILE_GRASS = 0;
const TILE_PATH = 1;
const TILE_TREE = 2;
const TILE_ROCK = 3;
const TILE_CAMPFIRE = 4;

const DIR_NAMES = ["down", "left", "right", "up"];

const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
const hud = document.getElementById("hud");

const keys = new Set();
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

function currentInputMask() {
  let mask = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) mask |= INPUT_UP;
  if (keys.has("KeyS") || keys.has("ArrowDown")) mask |= INPUT_DOWN;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mask |= INPUT_LEFT;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mask |= INPUT_RIGHT;
  return mask;
}

function hash2d(x, y) {
  return (((x * 374761393 + y * 668265263) ^ 0x5bf03635) >>> 0) % 97;
}

function px(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

function drawGrass(tx, ty) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const h = hash2d(tx, ty);
  px(x, y, 16, 16, h % 2 === 0 ? "#3f6a3b" : "#3a6337");
  // Subtle grass tufts
  if (h % 3 === 0) {
    px(x + 3, y + 5, 1, 2, "#4f8048");
    px(x + 4, y + 6, 1, 1, "#4f8048");
  }
  if (h % 5 === 0) {
    px(x + 11, y + 11, 1, 2, "#2f532c");
    px(x + 12, y + 10, 1, 2, "#558c4d");
  }
  // Occasional tiny wildflower
  if (h === 11 || h === 47 || h === 73) {
    px(x + 7, y + 8, 2, 2, "#f4d35e");
    px(x + 7, y + 10, 1, 2, "#2d522a");
  }
}

function drawPath(tx, ty) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  px(x, y, 16, 16, "#7b6d5a");
  // Cobblestone highlights & mortar
  px(x + 1, y + 1, 6, 5, "#8f806b");
  px(x + 8, y + 2, 7, 5, "#887965");
  px(x + 2, y + 8, 6, 6, "#8a7b67");
  px(x + 9, y + 9, 6, 5, "#958670");
  px(x + 2, y + 2, 2, 1, "#a69780");
  px(x + 10, y + 10, 2, 1, "#a69780");
}

function drawTree(tx, ty) {
  drawGrass(tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  // Ground shadow
  px(x + 3, y + 13, 10, 2, "rgba(12, 20, 14, 0.45)");
  // Trunk
  px(x + 6, y + 11, 4, 4, "#5c3c24");
  px(x + 7, y + 11, 1, 4, "#744c2e");
  // Pine tiers
  px(x + 2, y + 8, 12, 4, "#1e4228");
  px(x + 3, y + 5, 10, 4, "#275432");
  px(x + 5, y + 2, 6, 4, "#31683d");
  px(x + 7, y + 1, 2, 2, "#417e4d");
  // Snow/light leaf tips
  px(x + 4, y + 6, 2, 1, "#4d8f58");
  px(x + 6, y + 3, 2, 1, "#5ca367");
}

function drawRock(tx, ty) {
  drawGrass(tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  px(x + 2, y + 12, 12, 3, "rgba(12, 20, 14, 0.4)");
  px(x + 3, y + 6, 10, 7, "#5e6570");
  px(x + 4, y + 4, 8, 3, "#77808d");
  px(x + 5, y + 5, 4, 2, "#959eab");
  // Moss patch
  px(x + 4, y + 6, 3, 2, "#487643");
  px(x + 10, y + 10, 2, 2, "#434952");
}

function drawCampfire(tx, ty, tick) {
  drawPath(tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const flicker = Math.floor(tick / 6) % 3;

  // Warm firelight glow
  ctx.fillStyle = flicker === 0 ? "rgba(255, 168, 56, 0.14)" : "rgba(255, 140, 42, 0.18)";
  ctx.beginPath();
  ctx.arc(x + 8, y + 8, 22 + flicker * 2, 0, Math.PI * 2);
  ctx.fill();

  // Stone ring
  px(x + 3, y + 11, 10, 3, "#555c66");
  px(x + 4, y + 10, 8, 2, "#6d7582");
  // Logs
  px(x + 4, y + 9, 8, 2, "#59351c");
  px(x + 5, y + 8, 6, 2, "#734626");
  // Flames
  px(x + 5, y + 5 + (flicker === 1 ? 1 : 0), 6, 4, "#e85d04");
  px(x + 6, y + 3 + (flicker === 2 ? 1 : 0), 4, 5, "#f48c06");
  px(x + 7, y + 4 + (flicker === 0 ? -1 : 0), 2, 4, "#ffdd67");
  // Spark
  if (flicker === 0) px(x + 6, y + 1, 1, 1, "#ffdd67");
  if (flicker === 2) px(x + 10, y + 2, 1, 1, "#faa307");
}

// 16x16 pixel-art hooded monarch / colonist
function drawCharacter(x, y, dir, frame, moving) {
  const bob = moving ? (frame % 2 === 1 ? -1 : 0) : (frame === 1 ? 1 : 0);
  const cy = y + bob;

  // Drop shadow on ground (does not bob)
  px(x + 3, y + 14, 10, 2, "rgba(10, 14, 18, 0.45)");

  // Boots (alternate during walk cycle)
  const leftFootY = moving && frame === 1 ? y + 12 : y + 13;
  const rightFootY = moving && frame === 3 ? y + 12 : y + 13;
  px(x + 4, leftFootY, 3, 2, "#2b211e");
  px(x + 9, rightFootY, 3, 2, "#2b211e");

  // Crimson cloak / tunic
  px(x + 3, cy + 8, 10, 5, "#9e2a2b");
  px(x + 4, cy + 7, 8, 6, "#b83336");
  // Cloak shadow & belt
  px(x + 3, cy + 12, 10, 1, "#701d1e");
  px(x + 4, cy + 10, 8, 1, "#4a2c20");
  px(x + 7, cy + 10, 2, 1, "#f4d35e"); // gold belt buckle

  // Shoulders / cape collar
  px(x + 3, cy + 7, 10, 2, "#c93b3e");

  // Head
  px(x + 4, cy + 2, 8, 5, "#f1c29b");
  // Hair / hood back
  px(x + 3, cy + 2, 10, 2, "#3d2638");

  if (dir === 3) {
    // Facing UP: back of hood/hair covers head
    px(x + 4, cy + 2, 8, 5, "#3d2638");
    px(x + 5, cy + 3, 6, 3, "#52344c");
  } else if (dir === 1) {
    // Facing LEFT
    px(x + 8, cy + 2, 4, 5, "#3d2638");
    px(x + 5, cy + 4, 1, 2, "#1b1d24"); // eye
    px(x + 4, cy + 5, 1, 1, "#e09f7d"); // cheek
  } else if (dir === 2) {
    // Facing RIGHT
    px(x + 4, cy + 2, 4, 5, "#3d2638");
    px(x + 10, cy + 4, 1, 2, "#1b1d24"); // eye
    px(x + 11, cy + 5, 1, 1, "#e09f7d"); // cheek
  } else {
    // Facing DOWN
    px(x + 5, cy + 4, 1, 2, "#1b1d24"); // left eye
    px(x + 10, cy + 4, 1, 2, "#1b1d24"); // right eye
    px(x + 4, cy + 6, 1, 1, "#e09f7d");
    px(x + 11, cy + 6, 1, 1, "#e09f7d");
  }

  // Little gold crown on top (Kingdom Two Crowns nod!)
  px(x + 5, cy + 1, 6, 1, "#e09f3e");
  px(x + 5, cy + 0, 1, 1, "#f4d35e");
  px(x + 7, cy + 0, 2, 1, "#fff3b0");
  px(x + 10, cy + 0, 1, 1, "#f4d35e");
}

async function boot() {
  const res = await fetch("/munacra.wasm");
  const bytes = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;

  const handle = sim.sim_create(WORLD_W, WORLD_H, 42);

  function snapshot() {
    const x = sim.sim_get_x(handle);
    const y = sim.sim_get_y(handle);
    const dir = sim.sim_get_dir(handle);
    const frame = sim.sim_get_frame(handle);
    const moving = sim.sim_is_moving(handle) === 1;
    const tick = sim.sim_get_tick(handle) >>> 0;
    return { x, y, tileX: Math.floor((x + 8) / TILE_SIZE), tileY: Math.floor((y + 12) / TILE_SIZE), dir: DIR_NAMES[dir] ?? "down", dirId: dir, frame, moving, tick };
  }

  function render() {
    const s = snapshot();
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const tile = sim.sim_get_tile(handle, tx, ty);
        if (tile === TILE_PATH) drawPath(tx, ty);
        else if (tile === TILE_TREE) drawTree(tx, ty);
        else if (tile === TILE_ROCK) drawRock(tx, ty);
        else if (tile === TILE_CAMPFIRE) drawCampfire(tx, ty, s.tick);
        else drawGrass(tx, ty);
      }
    }
    drawCharacter(s.x, s.y, s.dirId, s.frame, s.moving);
    hud.textContent = `tick=${s.tick}  pos=(${s.x},${s.y})  tile=(${s.tileX},${s.tileY})  dir=${s.dir}  ${s.moving ? "walk" : "idle"}[${s.frame}]`;
  }

  // Agent-first test hooks
  window.render_game_to_text = () => JSON.stringify(snapshot());
  window.advanceTime = (ms, inputMask = 0) => {
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) sim.sim_step(handle, inputMask);
    render();
    return snapshot();
  };

  let acc = 0;
  let last = performance.now();
  function loop(now) {
    acc += Math.min(100, now - last);
    last = now;
    const mask = currentInputMask();
    while (acc >= 16) {
      sim.sim_step(handle, mask);
      acc -= 16;
    }
    render();
    requestAnimationFrame(loop);
  }
  render();
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  hud.textContent = `WASM error: ${err.message}`;
  console.error(err);
});
