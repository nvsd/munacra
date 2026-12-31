import { CHARACTERS, drawPixelCharacter } from "./sprites.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const closeup = document.getElementById("closeup");
const cctx = closeup.getContext("2d");
cctx.imageSmoothingEnabled = false;

const rosterEl = document.getElementById("roster");
const btnFollow = document.getElementById("btn-follow");
const btnLight = document.getElementById("btn-light");
const btnRain = document.getElementById("btn-rain");
const hud = document.getElementById("hud");

const MOODS = ["SODIUM DUSK", "STORM NIGHT", "OVERCAST DAY"];
let mood = 0;
let activeCharIdx = 0;
let followEnabled = true;
let rainEnabled = true;

// 2:1 Isometric grid dimensions (6x6 starter mobile rig deck)
const GRID = 6;
const ISO_W = 32;
const ISO_H = 16;
const SLAB_H = 8;
const ORIGIN_X = Math.floor(canvas.width / 2);
const ORIGIN_Y = 46;

function worldToIso(wx, wy) {
  return {
    sx: ORIGIN_X + (wx - wy) * (ISO_W / 2),
    sy: ORIGIN_Y + (wx + wy) * (ISO_H / 2),
  };
}

function screenToWorld(sx, sy) {
  const dx = sx - ORIGIN_X;
  const dy = sy - ORIGIN_Y;
  const wx = (dx / (ISO_W / 2) + dy / (ISO_H / 2)) / 2;
  const wy = (dy / (ISO_H / 2) - dx / (ISO_W / 2)) / 2;
  return { wx, wy };
}

let hoverCell = null;
canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
  const { wx, wy } = screenToWorld(sx, sy);
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  hoverCell = (tx >= 0 && tx < GRID && ty >= 0 && ty < GRID) ? { tx, ty } : null;
});
canvas.addEventListener("mouseleave", () => { hoverCell = null; });

const keys = new Set();
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === "Digit1") selectChar(0);
  if (e.code === "Digit2") selectChar(1);
  if (e.code === "Digit3") selectChar(2);
  if (e.code === "Digit4") selectChar(3);
  if (e.code === "KeyT") cycleMood();
  if (e.code === "KeyF") toggleFollow();
  if (e.code === "KeyR") toggleRain();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

function cycleMood() {
  mood = (mood + 1) % 3;
  btnLight.textContent = `Mood: ${MOODS[mood]} (T)`;
}
function toggleFollow() {
  followEnabled = !followEnabled;
  btnFollow.textContent = `Follow: ${followEnabled ? "ON" : "OFF"} (F)`;
}
function toggleRain() {
  rainEnabled = !rainEnabled;
  btnRain.textContent = `Rain: ${rainEnabled ? "ON" : "OFF"} (R)`;
}

btnLight.addEventListener("click", cycleMood);
btnFollow.addEventListener("click", toggleFollow);
btnRain.addEventListener("click", toggleRain);

const charButtons = CHARACTERS.map((ch, idx) => {
  const b = document.createElement("button");
  b.className = `char-btn ${idx === 0 ? "active" : ""}`;
  b.innerHTML = `<kbd>${idx + 1}</kbd> ${ch.name}`;
  b.title = ch.role;
  b.addEventListener("click", () => selectChar(idx));
  rosterEl.appendChild(b);
  return b;
});

function selectChar(idx) {
  activeCharIdx = idx;
  charButtons.forEach((b, i) => b.classList.toggle("active", i === idx));
}

function px(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

// Draw a 2:1 isometric diamond tile + optional left/right vertical slab faces
function drawIsoTile(tx, ty, topColor, rimColor, wetHighlight, drawLeftSlab, drawRightSlab) {
  const { sx, sy } = worldToIso(tx, ty);
  const hw = ISO_W / 2;
  const hh = ISO_H / 2;

  // Diamond top face
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + hw, sy + hh);
  ctx.lineTo(sx, sy + ISO_H);
  ctx.lineTo(sx - hw, sy + hh);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  // Subtle top-left backlit sodium rim along NW edge
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx - hw + 1, sy + hh);
  ctx.lineTo(sx, sy + 1);
  ctx.lineTo(sx + hw - 1, sy + hh);
  ctx.stroke();

  // Subtle tile seam
  ctx.strokeStyle = "rgba(6, 7, 12, 0.45)";
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + hw, sy + hh);
  ctx.lineTo(sx, sy + ISO_H);
  ctx.lineTo(sx - hw, sy + hh);
  ctx.closePath();
  ctx.stroke();

  if (wetHighlight) {
    px(sx - 5, sy + hh - 1, 8, 1, mood === 0 ? "rgba(240, 130, 72, 0.22)" : "rgba(170, 210, 230, 0.16)");
  }

  // SW exposed vertical hull thickness (darker left face)
  if (drawLeftSlab) {
    ctx.beginPath();
    ctx.moveTo(sx - hw, sy + hh);
    ctx.lineTo(sx, sy + ISO_H);
    ctx.lineTo(sx, sy + ISO_H + SLAB_H);
    ctx.lineTo(sx - hw, sy + hh + SLAB_H);
    ctx.closePath();
    ctx.fillStyle = mood === 2 ? "#2b2f36" : "#15171e";
    ctx.fill();
    // Sodium rim catch on vertical edge
    px(sx - hw, sy + hh, 1, SLAB_H, mood === 0 ? "#8a4626" : "#2d3440");
  }

  // SE exposed vertical hull thickness (deep shadow right face)
  if (drawRightSlab) {
    ctx.beginPath();
    ctx.moveTo(sx + hw, sy + hh);
    ctx.lineTo(sx, sy + ISO_H);
    ctx.lineTo(sx, sy + ISO_H + SLAB_H);
    ctx.lineTo(sx + hw, sy + hh + SLAB_H);
    ctx.closePath();
    ctx.fillStyle = mood === 2 ? "#1e2229" : "#0d0f14";
    ctx.fill();
  }
}

function drawIsoHearth(tx, ty, tick) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  const f = Math.floor(tick / 6) % 4;
  // Isometric brazier/reactor base
  px(sx - 6, sy - 2, 12, 5, "#15171d");
  px(sx - 5, sy - 4, 10, 5, "#2d313b");
  px(sx - 4, sy - 5, 8, 3, "#494f5c");
  // Glowing hearth embers & layered flame
  px(sx - 3, sy - 7 + (f === 1 ? 1 : 0), 6, 4, "#c94a18");
  px(sx - 2, sy - 10 + (f === 2 ? 1 : 0), 4, 6, "#f08524");
  px(sx - 1, sy - 12 + (f === 0 ? 1 : 0), 2, 6, "#ffcb57");
  px(sx - 1, sy - 8, 2, 3, "#fff5cc");
  // Rising ember sparks
  px(sx - 2 + (f % 3), sy - 13 - ((tick >> 2) % 7), 1, 1, "#ffd166");
  px(sx + 2 - (f % 2), sy - 12 - (((tick + 9) >> 2) % 8), 1, 1, "#f48c06");
}

function drawBackdrop(tick) {
  const w = canvas.width;
  const h = canvas.height;

  // Deep atmospheric expanse scrolling gently beneath the isometric mobile rig
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 0) {
    bg.addColorStop(0, "#0e151a");
    bg.addColorStop(0.45, "#1f1c20");
    bg.addColorStop(1, "#090a0e");
  } else if (mood === 1) {
    bg.addColorStop(0, "#06080d");
    bg.addColorStop(1, "#0a0e16");
  } else {
    bg.addColorStop(0, "#293538");
    bg.addColorStop(1, "#192124");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle isometric motion streaks drifting beneath the floating rig
  const drift = (tick >> 1) % 48;
  ctx.strokeStyle = mood === 0 ? "rgba(220, 120, 70, 0.08)" : "rgba(150, 185, 200, 0.08)";
  ctx.lineWidth = 1;
  for (let i = -2; i < 10; i++) {
    const x0 = i * 48 - drift;
    ctx.beginPath();
    ctx.moveTo(x0, 20);
    ctx.lineTo(x0 + 64, 52);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 - 20, 108);
    ctx.lineTo(x0 + 44, 140);
    ctx.stroke();
  }

  // Volumetric sodium-orange haze from upper-left (Replaced backlight!)
  if (mood === 0) {
    const haze = ctx.createRadialGradient(84, 34, 6, 98, 48, 150);
    haze.addColorStop(0, "rgba(255, 154, 82, 0.52)");
    haze.addColorStop(0.4, "rgba(214, 88, 46, 0.22)");
    haze.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawForegroundRain(tick) {
  if (!rainEnabled) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = mood === 0 ? "rgba(255, 198, 150, 0.16)" : "rgba(175, 205, 225, 0.18)";
  for (let i = 0; i < 38; i++) {
    const rx = ((i * 37 + tick * 2) % (w + 20)) - 10;
    const ry = ((i * 29 + tick * 5) % (h + 20)) - 10;
    ctx.fillRect(rx, ry, 1, 5);
    ctx.fillRect(rx - 1, ry + 5, 1, 4);
  }
}

function renderCloseupStrip(tick) {
  cctx.clearRect(0, 0, closeup.width, closeup.height);
  cctx.fillStyle = "#121318";
  cctx.fillRect(0, 0, closeup.width, closeup.height);
  const g = cctx.createRadialGradient(24, 18, 2, 36, 18, 70);
  g.addColorStop(0, "rgba(235, 118, 62, 0.25)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  cctx.fillStyle = g;
  cctx.fillRect(0, 0, closeup.width, closeup.height);

  const ch = CHARACTERS[activeCharIdx];
  const runFrame = Math.floor(tick / 7) % 4;
  for (let i = 0; i < 4; i++) {
    drawPixelCharacter(cctx, ch, 6 + i * 28, 4, i, runFrame, true, 1, false);
  }
}

async function boot() {
  const res = await fetch("/munacra.wasm");
  const bytes = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  const handle = sim.sim_create(42);

  // Actors live in continuous isometric tile space (0..GRID, 0..GRID)
  const actors = CHARACTERS.map((ch, idx) => ({
    charIdx: idx,
    wx: 1.5 + idx * 0.9,
    wy: 3.8 + (idx % 2) * 0.5,
    dir: 2,
    moving: false,
    frame: 0,
  }));

  const trail = [];

  function stepActors(tick) {
    const leader = actors[activeCharIdx];
    // Screen-aligned WASD mapped cleanly into isometric axes!
    let sx = 0;
    let sy = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) sx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) sx += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) sy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) sy += 1;

    // Convert screen vector to iso world delta
    const speed = 0.055;
    const dwx = (sx + sy) * speed;
    const dwy = (sy - sx) * speed;

    if (sx < 0) leader.dir = 1;
    else if (sx > 0) leader.dir = 2;
    else if (sy < 0) leader.dir = 3;
    else if (sy > 0) leader.dir = 0;

    leader.moving = sx !== 0 || sy !== 0;
    if (leader.moving) {
      leader.wx = Math.max(0.35, Math.min(GRID - 0.35, leader.wx + dwx));
      leader.wy = Math.max(0.35, Math.min(GRID - 0.35, leader.wy + dwy));
      leader.frame = Math.floor(tick / 6) % 4;
      trail.unshift({ wx: leader.wx, wy: leader.wy, dir: leader.dir });
      if (trail.length > 100) trail.pop();
    } else {
      leader.frame = 0;
    }

    let slot = 1;
    for (let i = 0; i < actors.length; i++) {
      if (i === activeCharIdx) continue;
      const a = actors[i];
      if (followEnabled && trail.length > slot * 14) {
        const target = trail[slot * 14];
        const adx = target.wx - a.wx;
        const ady = target.wy - a.wy;
        const dist = Math.hypot(adx, ady);
        a.moving = dist > 0.06;
        if (a.moving) {
          a.wx += (adx / dist) * Math.min(speed * 1.15, dist);
          a.wy += (ady / dist) * Math.min(speed * 1.15, dist);
          // Determine screen-space facing
          const screenDx = adx - ady;
          const screenDy = adx + ady;
          if (Math.abs(screenDx) >= Math.abs(screenDy)) a.dir = screenDx < 0 ? 1 : 2;
          else a.dir = screenDy < 0 ? 3 : 0;
          a.frame = Math.floor((tick + slot * 4) / 6) % 4;
        } else {
          a.frame = 0;
        }
      } else {
        a.moving = false;
        a.frame = 0;
      }
      slot++;
    }
  }

  function render(tick) {
    drawBackdrop(tick);

    // Draw isometric 6x6 mobile deck back-to-front (painter's order: tx + ty)
    for (let ty = 0; ty < GRID; ty++) {
      for (let tx = 0; tx < GRID; tx++) {
        const checker = (tx + ty) % 2 === 0;
        const top = mood === 2
          ? (checker ? "#464d54" : "#3e454c")
          : mood === 1
          ? (checker ? "#181c24" : "#14171f")
          : (checker ? "#24242b" : "#1f1f26");
        const rim = mood === 0 ? "rgba(224, 118, 62, 0.25)" : "rgba(140, 175, 195, 0.14)";
        const wet = (tx * 7 + ty * 13) % 5 === 0;
        drawIsoTile(tx, ty, top, rim, wet, ty === GRID - 1, tx === GRID - 1);
      }
    }

    // Hover diamond highlight
    if (hoverCell) {
      const { sx, sy } = worldToIso(hoverCell.tx, hoverCell.ty);
      ctx.strokeStyle = "rgba(244, 176, 98, 0.75)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + ISO_W / 2, sy + ISO_H / 2);
      ctx.lineTo(sx, sy + ISO_H);
      ctx.lineTo(sx - ISO_W / 2, sy + ISO_H / 2);
      ctx.closePath();
      ctx.stroke();
    }

    // Warm cozy hearth bloom over the center of the isometric deck
    const hc = worldToIso(2.5, 2.5);
    const bloom = ctx.createRadialGradient(hc.sx, hc.sy, 4, hc.sx, hc.sy, mood === 1 ? 82 : 64);
    bloom.addColorStop(0, mood === 1 ? "rgba(255, 176, 86, 0.42)" : "rgba(255, 168, 82, 0.26)");
    bloom.addColorStop(0.6, "rgba(214, 92, 40, 0.08)");
    bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Depth-sort hearth + all 4 tall characters by isometric depth (wx + wy)
    const drawables = [
      { depth: 2.5 + 2.5, draw: () => drawIsoHearth(2, 2, tick) },
      ...actors.map((a) => ({
        depth: a.wx + a.wy,
        draw: () => {
          const { sx, sy } = worldToIso(a.wx, a.wy);
          drawPixelCharacter(ctx, CHARACTERS[a.charIdx], sx - 9, sy - 26, a.dir, a.frame, a.moving, 1, true);
        },
      })),
    ];
    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    drawForegroundRain(tick);
    renderCloseupStrip(tick);

    const active = CHARACTERS[activeCharIdx];
    hud.innerHTML = `Isometric 2:1 · Active: <b>${active.name}</b> · <kbd>WASD</kbd>/<kbd>Arrows</kbd> move · <kbd>1</kbd>–<kbd>4</kbd> switch · <kbd>R</kbd> rain · <kbd>T</kbd> mood`;
  }

  let acc = 0;
  let last = performance.now();
  function loop(now) {
    acc += Math.min(100, now - last);
    last = now;
    let tick = sim.sim_get_tick(handle) >>> 0;
    while (acc >= 16) {
      tick = sim.sim_step(handle, 0) >>> 0;
      stepActors(tick);
      acc -= 16;
    }
    render(tick);
    requestAnimationFrame(loop);
  }
  render(0);
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  hud.textContent = `Error: ${err.message}`;
  console.error(err);
});
