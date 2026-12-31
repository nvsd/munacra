const TILE_SIZE = 16;
const WORLD_W = 20;
const WORLD_H = 14;

const TILE_VOID = 0;
const TILE_DECK = 1;
const TILE_CORE = 2;
const TILE_WALL = 3;
const TILE_LAMP = 4;
const TILE_TURRET = 5;

const PHASE_NAMES = ["DAY", "DUSK", "NIGHT", "DAWN"];
const BUILD_COSTS = { 1: 2, 3: 2, 4: 3, 5: 5 };

const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// Offscreen lighting/darkness mask for cozy-inside / scary-outside night
const lightCanvas = document.createElement("canvas");
lightCanvas.width = WORLD_W * TILE_SIZE;
lightCanvas.height = WORLD_H * TILE_SIZE;
const lctx = lightCanvas.getContext("2d");

const phasePill = document.getElementById("phase-pill");
const salvagePill = document.getElementById("salvage-pill");
const corePill = document.getElementById("core-pill");
const navPill = document.getElementById("nav-pill");
const hud = document.getElementById("hud");
const toolButtons = [...document.querySelectorAll("button.tool[data-build]")];
const btnAnchor = document.getElementById("btn-anchor");
const btnSkip = document.getElementById("btn-skip");

let selectedBuild = TILE_DECK;
let hoverTile = null;

function setSelectedBuild(kind) {
  selectedBuild = kind;
  for (const b of toolButtons) {
    b.classList.toggle("active", Number(b.dataset.build) === kind);
  }
}

for (const b of toolButtons) {
  b.addEventListener("click", () => setSelectedBuild(Number(b.dataset.build)));
}

const keys = new Set();
let simApi = null;
let simHandle = 0n;

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === "Digit1") setSelectedBuild(TILE_DECK);
  if (e.code === "Digit2") setSelectedBuild(TILE_WALL);
  if (e.code === "Digit3") setSelectedBuild(TILE_LAMP);
  if (e.code === "Digit4") setSelectedBuild(TILE_TURRET);
  if (e.code === "Space" && simApi) simApi.sim_toggle_anchor(simHandle);
  if (e.code === "KeyT" && simApi) simApi.sim_skip_phase(simHandle);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

btnAnchor.addEventListener("click", () => { if (simApi) simApi.sim_toggle_anchor(simHandle); });
btnSkip.addEventListener("click", () => { if (simApi) simApi.sim_skip_phase(simHandle); });

function canvasToTile(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  return { tx: Math.floor(x / TILE_SIZE), ty: Math.floor(y / TILE_SIZE) };
}

canvas.addEventListener("mousemove", (e) => { hoverTile = canvasToTile(e); });
canvas.addEventListener("mouseleave", () => { hoverTile = null; });
canvas.addEventListener("mousedown", (e) => {
  if (!simApi) return;
  const { tx, ty } = canvasToTile(e);
  simApi.sim_build(simHandle, tx, ty, selectedBuild);
});

function currentInputMask() {
  let mask = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) mask |= INPUT_UP;
  if (keys.has("KeyS") || keys.has("ArrowDown")) mask |= INPUT_DOWN;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mask |= INPUT_LEFT;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mask |= INPUT_RIGHT;
  return mask;
}

function px(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

function hash2d(x, y) {
  return (((x * 374761393 + y * 668265263) ^ 0x5bf03635) >>> 0) % 97;
}

function drawScrollingFrontier(scrollX, darkness) {
  // Warm frontier sandstone/ash terrain during day, shifting cold indigo at dusk/night
  const nightMix = darkness / 1000;
  const bgR = Math.round(78 * (1 - nightMix) + 18 * nightMix);
  const bgG = Math.round(72 * (1 - nightMix) + 22 * nightMix);
  const bgB = Math.round(62 * (1 - nightMix) + 34 * nightMix);
  px(0, 0, canvas.width, canvas.height, `rgb(${bgR},${bgG},${bgB})`);

  const tileShift = Math.floor(scrollX / TILE_SIZE);
  const subShift = scrollX % TILE_SIZE;

  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = -1; tx <= WORLD_W; tx++) {
      const wx = tx + tileShift;
      const h = hash2d(wx, ty);
      const sx = tx * TILE_SIZE - subShift;
      const sy = ty * TILE_SIZE;
      if (h % 4 === 0) {
        px(sx + 3, sy + 6, 4, 2, `rgba(0,0,0,${0.12 + nightMix * 0.1})`);
      }
      if (h % 9 === 0) {
        // Small frontier scrub / rock ridge scrolling beneath the crawler
        px(sx + 6, sy + 4, 5, 3, nightMix > 0.5 ? "#1b2230" : "#625b4f");
        px(sx + 7, sy + 3, 3, 1, nightMix > 0.5 ? "#262f42" : "#807766");
      }
      if (h === 23 || h === 71) {
        // Subtle wind-carved dune streak
        px(sx + 1, sy + 11, 10, 1, `rgba(255,235,200,${0.08 * (1 - nightMix)})`);
      }
    }
  }
}

function drawDeck(tx, ty, anchored, tick) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  // Drop shadow beneath hull
  px(x + 2, y + 16, 14, 3, "rgba(0, 0, 0, 0.35)");
  // Steel plating
  px(x, y, 16, 16, "#464e5c");
  px(x + 1, y + 1, 14, 14, "#545e6e");
  // Subtle hull seams & rivets
  px(x + 2, y + 2, 1, 1, "#353b47");
  px(x + 13, y + 2, 1, 1, "#353b47");
  px(x + 2, y + 13, 1, 1, "#353b47");
  px(x + 13, y + 13, 1, 1, "#353b47");
  px(x + 1, y + 8, 14, 1, "#4a5363");
}

function drawCore(tx, ty, tick) {
  drawDeck(tx, ty, false, tick);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const pulse = Math.floor(tick / 8) % 3;
  // Heavy reactor housing
  px(x + 2, y + 2, 12, 12, "#2f3542");
  px(x + 3, y + 3, 10, 10, "#434c5e");
  // Glowing warm hearth core
  px(x + 5, y + 5, 6, 6, "#e85d04");
  px(x + 6, y + 6, 4, 4, pulse === 0 ? "#ffbe0b" : "#f48c06");
  px(x + 7, y + 7, 2, 2, "#fff3b0");
  // Corner struts
  px(x + 2, y + 2, 3, 2, "#747d8c");
  px(x + 11, y + 2, 3, 2, "#747d8c");
  px(x + 2, y + 12, 3, 2, "#747d8c");
  px(x + 11, y + 12, 3, 2, "#747d8c");
}

function drawWall(tx, ty, hp) {
  drawDeck(tx, ty, false, 0);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  px(x + 1, y + 2, 14, 12, "#2c323d");
  px(x + 2, y + 3, 12, 9, "#6c7585");
  px(x + 2, y + 3, 12, 2, "#8f99ab");
  px(x + 3, y + 8, 10, 2, "#4b5361");
  // Hazard stripe accent
  px(x + 4, y + 6, 2, 2, "#e09f3e");
  px(x + 10, y + 6, 2, 2, "#e09f3e");
  if (hp < 60) {
    px(x + 2, y + 1, 12, 2, "#1a1d24");
    px(x + 2, y + 1, Math.max(1, Math.floor((hp / 60) * 12)), 2, "#ff6b6b");
  }
}

function drawLamp(tx, ty, tick) {
  drawDeck(tx, ty, false, tick);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const glow = Math.floor(tick / 12) % 2;
  px(x + 6, y + 10, 4, 4, "#3b4252");
  px(x + 7, y + 5, 2, 6, "#636e82");
  // Lantern head
  px(x + 5, y + 2, 6, 5, "#4c3926");
  px(x + 6, y + 3, 4, 3, glow === 0 ? "#ffd166" : "#ffbe0b");
  px(x + 7, y + 4, 2, 1, "#fff8d6");
}

function drawTurret(tx, ty, hp) {
  drawDeck(tx, ty, false, 0);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  // Base ring
  px(x + 3, y + 4, 10, 10, "#2f3542");
  px(x + 4, y + 5, 8, 8, "#57606f");
  // Turret head & twin barrels
  px(x + 5, y + 4, 6, 5, "#747d8c");
  px(x + 6, y + 1, 1, 4, "#dfe4ea");
  px(x + 9, y + 1, 1, 4, "#dfe4ea");
  // Active status LED
  px(x + 7, y + 6, 2, 2, "#4cc9f0");
  if (hp < 35) {
    px(x + 2, y + 1, 12, 2, "#1a1d24");
    px(x + 2, y + 1, Math.max(1, Math.floor((hp / 35) * 12)), 2, "#ff6b6b");
  }
}

function drawCrewSprite(x, y, dir, frame, moving, jacketColor, accentColor, isCaptain) {
  const bob = moving ? (frame % 2 === 1 ? -1 : 0) : (frame === 1 ? 1 : 0);
  const cy = y + bob;
  px(x + 4, y + 14, 8, 2, "rgba(0,0,0,0.4)");

  // Boots
  const lf = moving && frame === 1 ? y + 12 : y + 13;
  const rf = moving && frame === 3 ? y + 12 : y + 13;
  px(x + 4, lf, 3, 2, "#242730");
  px(x + 9, rf, 3, 2, "#242730");

  // Frontier jumpsuit / parka
  px(x + 4, cy + 8, 8, 5, jacketColor);
  px(x + 3, cy + 8, 10, 3, accentColor);
  px(x + 4, cy + 11, 8, 1, "#2b2d38"); // belt

  // Head
  px(x + 4, cy + 3, 8, 5, "#f0c29e");
  // Cap / hood / hair
  px(x + 4, cy + 2, 8, 2, isCaptain ? "#3a2c2b" : "#2f3640");

  if (dir === 3) {
    px(x + 4, cy + 3, 8, 4, isCaptain ? "#3a2c2b" : "#2f3640");
  } else if (dir === 1) {
    px(x + 5, cy + 5, 1, 2, "#15171e");
  } else if (dir === 2) {
    px(x + 10, cy + 5, 1, 2, "#15171e");
  } else {
    px(x + 5, cy + 5, 1, 2, "#15171e");
    px(x + 10, cy + 5, 1, 2, "#15171e");
  }

  // Captain headlamp / visor glint
  if (isCaptain) {
    px(x + 6, cy + 2, 4, 1, "#f6bd60");
  }
}

function drawScrap(x, y, tick) {
  const bob = Math.floor(tick / 14) % 2;
  px(x - 4, y - 3 + bob, 8, 6, "#5c4d3c");
  px(x - 3, y - 2 + bob, 6, 4, "#b08968");
  px(x - 2, y - 1 + bob, 4, 2, "#f6bd60");
}

function drawEnemyBody(x, y, hitFlash, tick) {
  const wiggle = Math.floor(tick / 6) % 2;
  const body = hitFlash > 0 ? "#ffffff" : "#181320";
  const rim = hitFlash > 0 ? "#ffd6e0" : "#2d1e38";
  px(x - 5, y - 4 + wiggle, 10, 8, body);
  px(x - 4, y - 5 + wiggle, 8, 2, rim);
  px(x - 6, y - 1 + wiggle, 2, 4, body);
  px(x + 4, y - 1 + wiggle, 2, 4, body);
}

function drawEnemyEyes(x, y, tick) {
  const wiggle = Math.floor(tick / 6) % 2;
  // Glowing scary eyes drawn ABOVE the darkness mask!
  px(x - 3, y - 2 + wiggle, 2, 2, "#ff2a55");
  px(x + 1, y - 2 + wiggle, 2, 2, "#ff2a55");
  px(x - 2, y - 2 + wiggle, 1, 1, "#ffd6e0");
  px(x + 2, y - 2 + wiggle, 1, 1, "#ffd6e0");
}

function punchLight(x, y, radius, alpha = 1) {
  const g = lctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(0.65, `rgba(0,0,0,${alpha * 0.72})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

function drawWarmGlow(x, y, radius, intensity) {
  if (intensity <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
  g.addColorStop(0, `rgba(255, 190, 92, ${0.26 * intensity})`);
  g.addColorStop(0.6, `rgba(255, 140, 50, ${0.10 * intensity})`);
  g.addColorStop(1, "rgba(255, 120, 40, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

async function boot() {
  const res = await fetch("/munacra.wasm");
  const bytes = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  simApi = sim;
  simHandle = sim.sim_create(42);

  function snapshot() {
    const tick = sim.sim_get_tick(simHandle) >>> 0;
    const day = sim.sim_get_day(simHandle);
    const phase = sim.sim_get_phase(simHandle);
    const darkness = sim.sim_get_darkness(simHandle);
    const salvage = sim.sim_get_salvage(simHandle);
    const coreHp = sim.sim_get_core_hp(simHandle);
    const anchored = sim.sim_get_anchored(simHandle) === 1;
    const scrollX = sim.sim_get_scroll_x(simHandle);
    const x = sim.sim_get_x(simHandle);
    const y = sim.sim_get_y(simHandle);
    const dir = sim.sim_get_dir(simHandle);
    const frame = sim.sim_get_frame(simHandle);
    const moving = sim.sim_is_moving(simHandle) === 1;
    return { tick, day, phase, phaseName: PHASE_NAMES[phase], darkness, salvage, coreHp, anchored, scrollX, x, y, dir, frame, moving };
  }

  function render() {
    const s = snapshot();
    drawScrollingFrontier(s.scrollX, s.darkness);

    const lights = [];

    // Hover thruster glow on left edge of moving base
    if (!s.anchored) {
      const flicker = Math.floor(s.tick / 4) % 2;
      for (let ty = 1; ty < WORLD_H - 1; ty++) {
        for (let tx = 1; tx < WORLD_W - 1; tx++) {
          if (sim.sim_get_tile(simHandle, tx, ty) !== TILE_VOID && sim.sim_get_tile(simHandle, tx - 1, ty) === TILE_VOID) {
            px(tx * TILE_SIZE - 4 - flicker * 2, ty * TILE_SIZE + 5, 4 + flicker * 2, 6, "rgba(110, 210, 255, 0.35)");
            px(tx * TILE_SIZE - 2, ty * TILE_SIZE + 6, 2, 4, "rgba(210, 245, 255, 0.7)");
          }
        }
      }
    }

    // Draw drifting salvage pods
    for (let i = 0; i < 16; i++) {
      if (sim.sim_scrap_field(simHandle, i, 0) === 1) {
        drawScrap(sim.sim_scrap_field(simHandle, i, 1), sim.sim_scrap_field(simHandle, i, 2), s.tick);
      }
    }

    // Draw mobile base tiles
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const tile = sim.sim_get_tile(simHandle, tx, ty);
        if (tile === TILE_VOID) continue;
        const hp = sim.sim_get_tile_hp(simHandle, tx, ty);
        if (tile === TILE_DECK) drawDeck(tx, ty, s.anchored, s.tick);
        else if (tile === TILE_CORE) {
          drawCore(tx, ty, s.tick);
          lights.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, r: 78 + (Math.floor(s.tick / 10) % 3) });
        } else if (tile === TILE_WALL) drawWall(tx, ty, hp);
        else if (tile === TILE_LAMP) {
          drawLamp(tx, ty, s.tick);
          lights.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 6, r: 58 + (Math.floor(s.tick / 14) % 2) });
        } else if (tile === TILE_TURRET) {
          drawTurret(tx, ty, hp);
          lights.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, r: 22 });
        }
      }
    }

    // Draw colonists
    const cCount = sim.sim_colonist_count(simHandle);
    const roleColors = [
      ["#2a9d8f", "#40b5a6"], // engineer (teal)
      ["#e9c46a", "#f4d35e"], // botanist (ochre)
      ["#577590", "#7698b3"], // medic (slate)
    ];
    for (let i = 0; i < cCount; i++) {
      const cx = sim.sim_colonist_field(simHandle, i, 0);
      const cy = sim.sim_colonist_field(simHandle, i, 1);
      const cdir = sim.sim_colonist_field(simHandle, i, 2);
      const role = sim.sim_colonist_field(simHandle, i, 3);
      const cframe = sim.sim_colonist_field(simHandle, i, 5);
      const [j, a] = roleColors[role % roleColors.length];
      drawCrewSprite(cx, cy, cdir, cframe, true, j, a, false);
    }

    // Draw player captain + personal warm lantern
    drawCrewSprite(s.x, s.y, s.dir, s.frame, s.moving, "#c8553d", "#e07a5f", true);
    lights.push({ x: s.x + 8, y: s.y + 8, r: 34 });

    // Draw enemies (body under darkness)
    const activeEnemies = [];
    for (let i = 0; i < 32; i++) {
      if (sim.sim_enemy_field(simHandle, i, 0) === 1) {
        const ex = sim.sim_enemy_field(simHandle, i, 1);
        const ey = sim.sim_enemy_field(simHandle, i, 2);
        const flash = sim.sim_enemy_field(simHandle, i, 4);
        drawEnemyBody(ex, ey, flash, s.tick);
        activeEnemies.push({ ex, ey });
      }
    }

    // Draw turret plasma projectiles
    const activeProjs = [];
    for (let i = 0; i < 32; i++) {
      if (sim.sim_proj_field(simHandle, i, 0) === 1) {
        const bx = sim.sim_proj_field(simHandle, i, 1);
        const by = sim.sim_proj_field(simHandle, i, 2);
        activeProjs.push({ bx, by });
        lights.push({ x: bx, y: by, r: 18 });
      }
    }

    // Cozy warm amber bloom inside base as dusk/night falls
    const nightAlpha = s.darkness / 1000;
    for (const l of lights) {
      drawWarmGlow(l.x, l.y, l.r, Math.max(0.25, nightAlpha));
    }

    // Scary pitch-dark night overlay with cozy carved light pools
    if (s.darkness > 10) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      // Warm dusk tint transitioning to cold terrifying midnight
      const duskFactor = s.phase === 1 || s.phase === 3 ? 1 : 0;
      lctx.fillStyle = duskFactor
        ? `rgba(24, 12, 22, ${nightAlpha * 0.92})`
        : `rgba(4, 6, 14, ${nightAlpha * 0.95})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lctx.globalCompositeOperation = "destination-out";
      for (const l of lights) {
        punchLight(l.x, l.y, l.r, 1.0);
      }
      ctx.drawImage(lightCanvas, 0, 0);
    }

    // Draw glowing red eyes of night stalkers & bright turret bolts ABOVE darkness!
    for (const e of activeEnemies) {
      drawEnemyEyes(e.ex, e.ey, s.tick);
    }
    for (const p of activeProjs) {
      px(p.bx - 2, p.by - 2, 4, 4, "#4cc9f0");
      px(p.bx - 1, p.by - 1, 2, 2, "#ffffff");
    }

    // Build ghost preview
    if (hoverTile && hoverTile.tx > 0 && hoverTile.ty > 0 && hoverTile.tx < WORLD_W - 1 && hoverTile.ty < WORLD_H - 1) {
      const cur = sim.sim_get_tile(simHandle, hoverTile.tx, hoverTile.ty);
      const canAfford = s.salvage >= (BUILD_COSTS[selectedBuild] ?? 99);
      const valid = canAfford && (selectedBuild === TILE_DECK ? cur === TILE_VOID : cur === TILE_DECK);
      ctx.strokeStyle = valid ? "rgba(140, 233, 154, 0.9)" : "rgba(255, 107, 107, 0.65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(hoverTile.tx * TILE_SIZE + 0.5, hoverTile.ty * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }

    // Update top HUD pills
    phasePill.textContent = `${s.phaseName} ${s.day}`;
    phasePill.className = `pill ${s.phase === 2 ? "night" : s.phase === 0 ? "day" : "dusk"}`;
    salvagePill.textContent = `Salvage: ${s.salvage}`;
    corePill.textContent = `Core: ${s.coreHp}%`;
    navPill.textContent = s.anchored ? "Anchored" : "Cruising";
    btnAnchor.textContent = s.anchored ? "[Space] Cruise" : "[Space] Anchor";
    hud.textContent = `tick=${s.tick} · crew=${cCount} · hostiles=${activeEnemies.length} · WASD move · Click tile to build`;
  }

  window.render_game_to_text = () => JSON.stringify(snapshot());
  window.advanceTime = (ms, inputMask = 0) => {
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) sim.sim_step(simHandle, inputMask);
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
      sim.sim_step(simHandle, mask);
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
