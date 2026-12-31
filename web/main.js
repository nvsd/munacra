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

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

// Painterly dark reflective water/ash-sea with drifting cloud reflections & ripples
function drawAtmosphericExpanse(scrollX, darkness, phase, tick) {
  const nm = darkness / 1000;
  const dusk = phase === 1 || phase === 3 ? Math.sin(nm * Math.PI) : 0;

  // Vertical painterly gradient bands (subtle pixel bands, not harsh flat fill)
  const bands = 14;
  const bandH = Math.ceil(canvas.height / bands);
  for (let b = 0; b < bands; b++) {
    const t = b / (bands - 1);
    // Day: moody overcast slate-olive water; Dusk: warm muted amber-plum; Night: deep ink slate
    const dayR = lerp(52, 34, t);
    const dayG = lerp(58, 42, t);
    const dayB = lerp(56, 46, t);

    const nightR = lerp(14, 7, t);
    const nightG = lerp(16, 10, t);
    const nightB = lerp(24, 16, t);

    const r = Math.min(255, lerp(dayR, nightR, nm) + Math.round(dusk * (38 - t * 24)));
    const g = Math.min(255, lerp(dayG, nightG, nm) + Math.round(dusk * (16 - t * 10)));
    const bl = Math.min(255, lerp(dayB, nightB, nm) + Math.round(dusk * 10));
    px(0, b * bandH, canvas.width, bandH, `rgb(${r},${g},${bl})`);
  }

  // Slow-drifting painterly cloud/mist silhouettes reflected in the dark water
  const mistShift = Math.floor(scrollX * 0.45);
  for (let i = 0; i < 9; i++) {
    const mx = ((i * 73 - mistShift) % (canvas.width + 80) + (canvas.width + 80)) % (canvas.width + 80) - 40;
    const my = 12 + ((i * 37) % (canvas.height - 28));
    const mw = 26 + (i % 3) * 14;
    const mh = 6 + (i % 2) * 4;
    const mistAlpha = (0.10 - nm * 0.05) + dusk * 0.08;
    const mistCol = dusk > 0.2
      ? `rgba(215, 168, 128, ${mistAlpha.toFixed(3)})`
      : `rgba(148, 160, 168, ${Math.max(0.03, mistAlpha).toFixed(3)})`;
    px(mx, my, mw, mh, mistCol);
    px(mx + 4, my - 2, mw - 8, 2, mistCol);
  }

  // Crisp horizontal water shimmer ripples scrolling past
  const tileShift = Math.floor(scrollX / TILE_SIZE);
  const subShift = scrollX % TILE_SIZE;
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = -1; tx <= WORLD_W; tx++) {
      const wx = tx + tileShift;
      const h = hash2d(wx, ty);
      const sx = tx * TILE_SIZE - subShift;
      const sy = ty * TILE_SIZE;
      if (h % 5 === 0) {
        const shimmer = ((tick >> 4) + h) % 4 === 0 ? 1 : 0;
        const len = 4 + (h % 6);
        const alpha = (0.16 - nm * 0.08) + shimmer * 0.06;
        px(sx + (h % 7), sy + (h % 11) + 2, len, 1, `rgba(195, 208, 212, ${Math.max(0.04, alpha).toFixed(3)})`);
      }
      if (h % 13 === 0) {
        // Dark submerged reef / shadow patch
        px(sx + 2, sy + 5, 9, 4, `rgba(8, 11, 16, ${(0.22 + nm * 0.1).toFixed(2)})`);
      }
    }
  }
}

// Shimmering water reflection directly below the southern hull edge (Kingdom Two Crowns signature!)
function drawHullReflections(sim, handle, lights, darkness, tick) {
  const nm = darkness / 1000;
  for (let ty = 1; ty < WORLD_H - 1; ty++) {
    for (let tx = 1; tx < WORLD_W - 1; tx++) {
      const tile = sim.sim_get_tile(handle, tx, ty);
      if (tile === TILE_VOID) continue;
      if (sim.sim_get_tile(handle, tx, ty + 1) === TILE_VOID) {
        const x = tx * TILE_SIZE;
        const y = (ty + 1) * TILE_SIZE;
        // Dark hull reflection in water
        for (let row = 0; row < 14; row += 2) {
          const wave = Math.round(Math.sin((tick * 0.08) + row * 0.7 + tx) * 1.4);
          const a = Math.max(0.05, 0.34 - row * 0.022);
          px(x + 1 + wave, y + 4 + row, 14, 1, `rgba(12, 14, 18, ${a.toFixed(2)})`);
        }
      }
    }
  }
  // Shimmering golden firelight streaks reflected in water below the rig
  for (const l of lights) {
    if (!l.warm) continue;
    for (let row = 0; row < 16; row += 2) {
      const ry = l.y + 22 + row;
      if (ry >= canvas.height) break;
      const rtx = Math.floor(l.x / TILE_SIZE);
      const rty = Math.floor(ry / TILE_SIZE);
      if (rtx >= 0 && rtx < WORLD_W && rty >= 0 && rty < WORLD_H && sim.sim_get_tile(handle, rtx, rty) === TILE_VOID) {
        const wave = Math.round(Math.sin(tick * 0.12 + row * 0.9) * 2);
        const w = Math.max(2, Math.floor((l.r * 0.22) - row * 0.6));
        const a = (0.28 + nm * 0.25) * (1 - row / 18);
        px(l.x - w / 2 + wave, ry, w, 1, `rgba(255, 188, 92, ${a.toFixed(2)})`);
      }
    }
  }
}

// Weathered iron & timber mobile hull deck with 3D-ish chunky southern hull skirt
function drawDeck(sim, handle, tx, ty) {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const h = hash2d(tx, ty);
  const southVoid = sim.sim_get_tile(handle, tx, ty + 1) === TILE_VOID;
  const northVoid = sim.sim_get_tile(handle, tx, ty - 1) === TILE_VOID;

  // Base weathered slate-stone / iron deck
  px(x, y, 16, 16, "#2c3038");
  px(x + 1, y + 1, 14, 14, h % 2 === 0 ? "#434952" : "#3f454e");

  // Multi-tone stone/iron plate texture & weathered bevels
  px(x + 1, y + 1, 14, 1, "#59606b"); // top highlight
  px(x + 1, y + 14, 14, 1, "#2f343d"); // bottom shade
  px(x + 1, y + 8, 14, 1, "#353a43");  // plank/plate seam
  px(x + 8, y + 1, 1, 7, "#353a43");
  px(x + 4 + (h % 5), y + 9, 1, 5, "#353a43");

  // Subtle warm timber / moss flecks
  if (h % 3 === 0) px(x + 3, y + 4, 2, 1, "#535a65");
  if (h % 4 === 0) px(x + 11, y + 11, 2, 1, "#353b38");
  // Corner rivets
  px(x + 2, y + 2, 1, 1, "#262a31");
  px(x + 13, y + 2, 1, 1, "#262a31");
  px(x + 2, y + 13, 1, 1, "#262a31");
  px(x + 13, y + 13, 1, 1, "#262a31");

  // Top parapet trim on northern hull edge
  if (northVoid) {
    px(x, y, 16, 2, "#636a76");
    px(x, y + 2, 16, 1, "#23272e");
  }

  // Thick timber-and-stone barge hull wall along southern exposed edge!
  if (southVoid) {
    px(x, y + 15, 16, 2, "#594433"); // timber rim
    px(x, y + 17, 16, 4, "#3b2d22"); // dark hull wall
    px(x + 1, y + 17, 6, 3, "#4d3a2c"); // weathered brick/plank block
    px(x + 8, y + 17, 7, 3, "#463427");
    px(x, y + 21, 16, 1, "#1e1712"); // waterline shadow
  }
}

// Cozy stone-and-iron Hearth Reactor with flickering layered fire & rising embers
function drawCore(sim, handle, tx, ty, tick) {
  drawDeck(sim, handle, tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const f = Math.floor(tick / 6) % 4;

  // Stone hearth base ring
  px(x + 1, y + 3, 14, 12, "#24272e");
  px(x + 2, y + 4, 12, 10, "#4c525c");
  px(x + 3, y + 5, 10, 8, "#383d46");
  // Corner iron brackets with warm firelight catch
  px(x + 2, y + 4, 3, 2, "#7c6c5e");
  px(x + 11, y + 4, 3, 2, "#7c6c5e");
  px(x + 2, y + 12, 3, 2, "#635447");
  px(x + 11, y + 12, 3, 2, "#635447");

  // Charred coal bed
  px(x + 4, y + 8, 8, 4, "#291815");
  px(x + 5, y + 9, 6, 2, "#7a2315");

  // Layered flickering pixel fire (like the Kingdom campfire!)
  px(x + 5, y + 5 + (f === 1 ? 1 : 0), 6, 5, "#c44512");
  px(x + 6, y + 3 + (f === 2 ? 1 : 0), 4, 6, "#eb7a1c");
  px(x + 7, y + 2 + (f === 0 ? 1 : 0), 2, 6, "#f7b538");
  px(x + 7, y + 5, 2, 3, "#fff1b8");

  // Rising embers
  const e1y = y + 1 - ((tick >> 2) % 7);
  const e2y = y + 2 - (((tick + 11) >> 2) % 8);
  px(x + 6 + (f % 2), e1y, 1, 1, "#ffd166");
  px(x + 9 - (f % 2), e2y, 1, 1, "#f48c06");
}

// Weathered multi-brick armored barricade wall
function drawWall(sim, handle, tx, ty, hp) {
  drawDeck(sim, handle, tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  // Wall shadow
  px(x + 1, y + 13, 14, 2, "rgba(10, 12, 16, 0.5)");
  // Dark outline & body
  px(x + 1, y + 1, 14, 13, "#20242b");
  // Battlement crenelations at top
  px(x + 2, y + 1, 3, 2, "#7c8491");
  px(x + 7, y + 1, 3, 2, "#7c8491");
  px(x + 12, y + 1, 2, 2, "#7c8491");
  // Brick courses
  px(x + 2, y + 3, 5, 4, "#676f7c");
  px(x + 8, y + 3, 6, 4, "#5d6572");
  px(x + 2, y + 8, 7, 4, "#525965");
  px(x + 10, y + 8, 4, 4, "#5c6470");
  // Top-edge warm bevel highlights
  px(x + 2, y + 3, 5, 1, "#858d9a");
  px(x + 8, y + 3, 6, 1, "#7b8390");
  // Iron reinforcement band
  px(x + 2, y + 7, 12, 1, "#323741");

  if (hp < 60) {
    px(x + 2, y - 1, 12, 2, "#14171c");
    px(x + 2, y - 1, Math.max(1, Math.floor((hp / 60) * 12)), 2, "#d9534f");
  }
}

// Wrought-iron hanging lantern post
function drawLamp(sim, handle, tx, ty, tick) {
  drawDeck(sim, handle, tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const sway = Math.floor(tick / 18) % 2;

  px(x + 5, y + 12, 6, 3, "rgba(10, 12, 16, 0.45)");
  // Timber & iron post
  px(x + 6, y + 11, 4, 3, "#2b2f38");
  px(x + 7, y + 3, 2, 9, "#484e59");
  px(x + 7, y + 2, 5, 1, "#5c6370"); // cross-arm
  // Hanging warm lantern
  px(x + 10 + sway, y + 3, 1, 1, "#323740");
  px(x + 9 + sway, y + 4, 4, 5, "#2b221a");
  px(x + 10 + sway, y + 5, 2, 3, "#f7b538");
  px(x + 10 + sway, y + 5, 1, 2, "#fff3c4");
}

// Weathered brass-and-iron sentry turret
function drawTurret(sim, handle, tx, ty, hp) {
  drawDeck(sim, handle, tx, ty);
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  px(x + 2, y + 12, 12, 3, "rgba(10, 12, 16, 0.45)");
  // Heavy tripod base
  px(x + 3, y + 5, 10, 9, "#22262e");
  px(x + 4, y + 6, 8, 7, "#49505c");
  px(x + 5, y + 7, 6, 5, "#606876");
  // Brass armored housing
  px(x + 4, y + 3, 8, 6, "#8c6d46");
  px(x + 5, y + 3, 6, 2, "#b59262");
  // Twin gun barrels
  px(x + 5, y + 0, 2, 4, "#323740");
  px(x + 9, y + 0, 2, 4, "#323740");
  px(x + 5, y + 0, 1, 3, "#8b94a3");
  px(x + 9, y + 0, 1, 3, "#8b94a3");
  // Glowing targeting lens
  px(x + 7, y + 5, 2, 2, "#72efdd");

  if (hp < 35) {
    px(x + 2, y - 1, 12, 2, "#14171c");
    px(x + 2, y - 1, Math.max(1, Math.floor((hp / 35) * 12)), 2, "#d9534f");
  }
}

// Detailed moody pixel-art crew/captain sprites with dark outlines & shaded cloaks
function drawCrewSprite(x, y, dir, frame, moving, cloakDark, cloakMid, cloakHi, isCaptain) {
  const bob = moving ? (frame % 2 === 1 ? -1 : 0) : (frame === 1 ? 1 : 0);
  const cy = y + bob;

  // Ground shadow
  px(x + 4, y + 14, 8, 2, "rgba(8, 10, 14, 0.5)");

  // Dark boots
  const lf = moving && frame === 1 ? y + 12 : y + 13;
  const rf = moving && frame === 3 ? y + 12 : y + 13;
  px(x + 5, lf, 2, 2, "#1a181c");
  px(x + 9, rf, 2, 2, "#1a181c");

  // Cloak / coat with pixel outline & folded shading
  px(x + 3, cy + 7, 10, 6, "#1b1a20");
  px(x + 4, cy + 7, 8, 5, cloakDark);
  px(x + 4, cy + 7, 6, 4, cloakMid);
  px(x + 5, cy + 7, 3, 2, cloakHi);
  // Leather belt & brass clasp
  px(x + 4, cy + 10, 8, 1, "#2a201b");
  px(x + 7, cy + 10, 2, 1, "#d4a359");

  // Head with crisp dark outline
  px(x + 4, cy + 1, 8, 6, "#1b1a20");
  px(x + 5, cy + 2, 6, 5, "#d9b08c");
  px(x + 5, cy + 2, 6, 2, isCaptain ? "#3b2c2a" : "#2e313b"); // hair/hood

  if (dir === 3) {
    px(x + 5, cy + 2, 6, 5, isCaptain ? "#3b2c2a" : "#2e313b");
    px(x + 6, cy + 3, 4, 2, isCaptain ? "#523e3b" : "#424654");
  } else if (dir === 1) {
    px(x + 6, cy + 4, 1, 2, "#17161c");
    px(x + 8, cy + 2, 3, 4, isCaptain ? "#3b2c2a" : "#2e313b");
  } else if (dir === 2) {
    px(x + 9, cy + 4, 1, 2, "#17161c");
    px(x + 5, cy + 2, 3, 4, isCaptain ? "#3b2c2a" : "#2e313b");
  } else {
    px(x + 6, cy + 4, 1, 2, "#17161c");
    px(x + 9, cy + 4, 1, 2, "#17161c");
  }

  // Captain scarf / warm lantern brooch
  if (isCaptain) {
    px(x + 5, cy + 7, 6, 1, "#e09f3e");
  }
}

function drawScrap(x, y, tick) {
  const bob = Math.floor(tick / 16) % 2;
  // Water ring around floating salvage crate
  px(x - 6, y + 3, 12, 1, "rgba(180, 195, 200, 0.2)");
  px(x - 5, y - 3 + bob, 10, 7, "#1e1b18");
  px(x - 4, y - 2 + bob, 8, 5, "#6b533b");
  px(x - 3, y - 1 + bob, 6, 3, "#8f7052");
  px(x - 1, y - 1 + bob, 2, 3, "#d4a359"); // brass clasp
}

function drawEnemyBody(x, y, hitFlash, tick) {
  const w = Math.floor(tick / 7) % 2;
  const c1 = hitFlash > 0 ? "#fff1e6" : "#120e18";
  const c2 = hitFlash > 0 ? "#ffccd5" : "#23192d";
  // Shadowy hunched silhouette + wispy tendrils
  px(x - 5, y - 4 + w, 10, 8, c1);
  px(x - 4, y - 5 + w, 8, 2, c2);
  px(x - 6, y - 1 + w, 2, 5, c1);
  px(x + 4, y - 1 + w, 2, 5, c1);
  px(x - 3, y + 4, 2, 2 - w, "rgba(18, 14, 24, 0.7)");
  px(x + 1, y + 4, 2, 1 + w, "rgba(18, 14, 24, 0.7)");
}

function drawEnemyEyes(x, y, tick) {
  const w = Math.floor(tick / 7) % 2;
  px(x - 3, y - 2 + w, 2, 2, "#e63946");
  px(x + 1, y - 2 + w, 2, 2, "#e63946");
  px(x - 2, y - 2 + w, 1, 1, "#ffd6e0");
  px(x + 2, y - 2 + w, 1, 1, "#ffd6e0");
}

function punchLight(x, y, radius, alpha = 1) {
  const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(0.58, `rgba(0,0,0,${alpha * 0.75})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

function drawWarmGlow(x, y, radius, intensity, isBolt = false) {
  if (intensity <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
  if (isBolt) {
    g.addColorStop(0, `rgba(114, 239, 221, ${0.35 * intensity})`);
    g.addColorStop(1, "rgba(114, 239, 221, 0)");
  } else {
    g.addColorStop(0, `rgba(255, 194, 102, ${0.28 * intensity})`);
    g.addColorStop(0.55, `rgba(235, 130, 48, ${0.12 * intensity})`);
    g.addColorStop(1, "rgba(210, 90, 30, 0)");
  }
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
    drawAtmosphericExpanse(s.scrollX, s.darkness, s.phase, s.tick);

    const lights = [];
    // Pre-collect lights so water reflections can mirror them!
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const tile = sim.sim_get_tile(simHandle, tx, ty);
        if (tile === TILE_CORE) {
          lights.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, r: 84 + (Math.floor(s.tick / 10) % 3), warm: true });
        } else if (tile === TILE_LAMP) {
          lights.push({ x: tx * TILE_SIZE + 10, y: ty * TILE_SIZE + 6, r: 62 + (Math.floor(s.tick / 14) % 2), warm: true });
        } else if (tile === TILE_TURRET) {
          lights.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, r: 22, warm: false });
        }
      }
    }
    lights.push({ x: s.x + 8, y: s.y + 8, r: 34, warm: true });

    // Water reflections beneath the rig
    drawHullReflections(sim, simHandle, lights, s.darkness, s.tick);

    // Subtle hover wake on left hull edge when cruising
    if (!s.anchored) {
      const f = Math.floor(s.tick / 5) % 2;
      for (let ty = 1; ty < WORLD_H - 1; ty++) {
        for (let tx = 1; tx < WORLD_W - 1; tx++) {
          if (sim.sim_get_tile(simHandle, tx, ty) !== TILE_VOID && sim.sim_get_tile(simHandle, tx - 1, ty) === TILE_VOID) {
            px(tx * TILE_SIZE - 5 - f * 2, ty * TILE_SIZE + 6, 5 + f * 2, 4, "rgba(180, 210, 220, 0.22)");
            px(tx * TILE_SIZE - 2, ty * TILE_SIZE + 7, 2, 2, "rgba(230, 245, 250, 0.48)");
          }
        }
      }
    }

    // Floating salvage crates
    for (let i = 0; i < 16; i++) {
      if (sim.sim_scrap_field(simHandle, i, 0) === 1) {
        drawScrap(sim.sim_scrap_field(simHandle, i, 1), sim.sim_scrap_field(simHandle, i, 2), s.tick);
      }
    }

    // Mobile base deck & structures
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const tile = sim.sim_get_tile(simHandle, tx, ty);
        if (tile === TILE_VOID) continue;
        const hp = sim.sim_get_tile_hp(simHandle, tx, ty);
        if (tile === TILE_DECK) drawDeck(sim, simHandle, tx, ty);
        else if (tile === TILE_CORE) drawCore(sim, simHandle, tx, ty, s.tick);
        else if (tile === TILE_WALL) drawWall(sim, simHandle, tx, ty, hp);
        else if (tile === TILE_LAMP) drawLamp(sim, simHandle, tx, ty, s.tick);
        else if (tile === TILE_TURRET) drawTurret(sim, simHandle, tx, ty, hp);
      }
    }

    // Crew colonists (muted, grounded Kingdom-style wool/leather palettes)
    const cCount = sim.sim_colonist_count(simHandle);
    const rolePalettes = [
      ["#2d544c", "#3e7065", "#568c7f"], // engineer (mossy teal)
      ["#6e5632", "#947444", "#b5915b"], // botanist (warm ochre)
      ["#3b4b5e", "#52667d", "#6c839e"], // medic (slate blue)
    ];
    for (let i = 0; i < cCount; i++) {
      const cx = sim.sim_colonist_field(simHandle, i, 0);
      const cy = sim.sim_colonist_field(simHandle, i, 1);
      const cdir = sim.sim_colonist_field(simHandle, i, 2);
      const role = sim.sim_colonist_field(simHandle, i, 3);
      const cframe = sim.sim_colonist_field(simHandle, i, 5);
      const [d, m, hi] = rolePalettes[role % rolePalettes.length];
      drawCrewSprite(cx, cy, cdir, cframe, true, d, m, hi, false);
    }

    // Player captain (deep rust/crimson weathered cloak)
    drawCrewSprite(s.x, s.y, s.dir, s.frame, s.moving, "#6e2929", "#943b37", "#b55248", true);

    // Night stalker bodies (under darkness mask)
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

    // Turret bolts
    const activeProjs = [];
    for (let i = 0; i < 32; i++) {
      if (sim.sim_proj_field(simHandle, i, 0) === 1) {
        const bx = sim.sim_proj_field(simHandle, i, 1);
        const by = sim.sim_proj_field(simHandle, i, 2);
        activeProjs.push({ bx, by });
        lights.push({ x: bx, y: by, r: 20, warm: false, bolt: true });
      }
    }

    // Warm cozy firelight bloom over the base
    const nightAlpha = s.darkness / 1000;
    for (const l of lights) {
      drawWarmGlow(l.x, l.y, l.r, l.bolt ? 1.0 : Math.max(0.32, nightAlpha), !!l.bolt);
    }

    // Pitch-dark atmospheric night overlay with cozy carved warm pools
    if (s.darkness > 10) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      const duskFactor = s.phase === 1 || s.phase === 3 ? 1 : 0;
      lctx.fillStyle = duskFactor
        ? `rgba(22, 14, 24, ${nightAlpha * 0.90})`
        : `rgba(5, 7, 14, ${nightAlpha * 0.95})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lctx.globalCompositeOperation = "destination-out";
      for (const l of lights) {
        punchLight(l.x, l.y, l.r, 1.0);
      }
      ctx.drawImage(lightCanvas, 0, 0);
    }

    // Glowing stalker eyes & bright plasma bolts ABOVE darkness
    for (const e of activeEnemies) {
      drawEnemyEyes(e.ex, e.ey, s.tick);
    }
    for (const p of activeProjs) {
      px(p.bx - 2, p.by - 2, 4, 4, "#72efdd");
      px(p.bx - 1, p.by - 1, 2, 2, "#ffffff");
    }

    // Build ghost preview
    if (hoverTile && hoverTile.tx > 0 && hoverTile.ty > 0 && hoverTile.tx < WORLD_W - 1 && hoverTile.ty < WORLD_H - 1) {
      const cur = sim.sim_get_tile(simHandle, hoverTile.tx, hoverTile.ty);
      const canAfford = s.salvage >= (BUILD_COSTS[selectedBuild] ?? 99);
      const valid = canAfford && (selectedBuild === TILE_DECK ? cur === TILE_VOID : cur === TILE_DECK);
      ctx.strokeStyle = valid ? "rgba(180, 235, 170, 0.85)" : "rgba(230, 100, 100, 0.65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(hoverTile.tx * TILE_SIZE + 0.5, hoverTile.ty * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }

    // HUD pills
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
