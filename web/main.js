import { CHARACTERS, drawPixelCharacter } from "./sprites.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const closeup = document.getElementById("closeup");
const cctx = closeup.getContext("2d");
cctx.imageSmoothingEnabled = false;

const lightCanvas = document.createElement("canvas");
lightCanvas.width = canvas.width;
lightCanvas.height = canvas.height;
const lctx = lightCanvas.getContext("2d");

const rosterEl = document.getElementById("roster");
const btnFollow = document.getElementById("btn-follow");
const btnLight = document.getElementById("btn-light");
const hud = document.getElementById("hud");

const LIGHT_MODES = ["DAY", "DUSK", "NIGHT"];
let lightMode = 0; // 0=DAY, 1=DUSK, 2=NIGHT
let activeCharIdx = 0;
let followEnabled = true;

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
  if (e.code === "KeyT") cycleLight();
  if (e.code === "KeyF") toggleFollow();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

function cycleLight() {
  lightMode = (lightMode + 1) % 3;
  btnLight.textContent = `Lighting: ${LIGHT_MODES[lightMode]} (T)`;
  btnLight.className = `pill ${lightMode === 2 ? "night" : lightMode === 1 ? "dusk" : ""}`;
}

function toggleFollow() {
  followEnabled = !followEnabled;
  btnFollow.textContent = `Follow: ${followEnabled ? "ON" : "OFF"}`;
}

btnLight.addEventListener("click", cycleLight);
btnFollow.addEventListener("click", toggleFollow);

// Build roster buttons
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

// Warm Eastward-inspired ochre frontier clearing (clean backdrop so characters pop!)
function drawStudioGround(tick) {
  // Warm golden-ochre sandy earth
  px(0, 0, canvas.width, canvas.height, "#cc8f4b");
  // Subtle warm top glow & earthy vignette edges
  px(0, 0, canvas.width, 14, "#d9a059");
  px(0, canvas.height - 14, canvas.width, 14, "#b87a3d");

  // Soft painterly patches & tiny grass tufts (deterministic)
  const patches = [
    [18, 22, 34, 14, "#bd8040"],
    [156, 18, 42, 16, "#bd8040"],
    [92, 86, 48, 18, "#bd8040"],
    [24, 90, 32, 12, "#d69a54"],
    [168, 82, 36, 14, "#d69a54"],
  ];
  for (const [x, y, w, h, c] of patches) px(x, y, w, h, c);

  // Subtle pixel pebbles & dusty grass blades
  const tufts = [
    [28, 28], [64, 18], [142, 26], [192, 36],
    [36, 76], [84, 98], [134, 94], [186, 88],
    [52, 54], [166, 56],
  ];
  for (const [tx, ty] of tufts) {
    px(tx, ty, 2, 1, "#8f6236");
    px(tx + 1, ty - 2, 1, 2, "#637a52");
    px(tx + 3, ty - 1, 1, 2, "#4e6342");
  }

  // Cozy little frontier campfire lantern in upper-center for lighting reference
  const fx = 112;
  const fy = 28;
  const fl = Math.floor(tick / 6) % 3;
  px(fx - 5, fy + 4, 10, 3, "rgba(38, 28, 36, 0.35)");
  px(fx - 4, fy + 2, 8, 3, "#54484d");
  px(fx - 3, fy + 1, 6, 2, "#73442a");
  px(fx - 2, fy - 2 + (fl === 1 ? 1 : 0), 4, 4, "#d95b26");
  px(fx - 1, fy - 4 + (fl === 2 ? 1 : 0), 2, 5, "#f7b538");
  px(fx - 1, fy - 1, 2, 2, "#fff5cc");
}

function renderCloseupStrip(tick) {
  cctx.clearRect(0, 0, closeup.width, closeup.height);
  cctx.fillStyle = "#241d29";
  cctx.fillRect(0, 0, closeup.width, closeup.height);

  const ch = CHARACTERS[activeCharIdx];
  const walkFrame = Math.floor(tick / 9) % 4;
  // Show all 4 directions side-by-side (Down, Left, Right, Up)
  const dirs = [0, 1, 2, 3];
  for (let i = 0; i < 4; i++) {
    drawPixelCharacter(cctx, ch, 6 + i * 27, 5, dirs[i], walkFrame, true, 1);
  }
}

function punchLight(x, y, radius) {
  const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.6, "rgba(0,0,0,0.72)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

// Local smooth character actors (backed by Blood WASM clock + deterministic tick!)
async function boot() {
  const res = await fetch("/munacra.wasm");
  const bytes = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  const handle = sim.sim_create(42);

  // 4 crew actors on the open clearing
  const actors = CHARACTERS.map((ch, idx) => ({
    charIdx: idx,
    x: 68 + idx * 28,
    y: 58 + (idx % 2) * 6,
    dir: 0,
    moving: false,
    frame: 0,
  }));

  // Trail history for Eastward-style companion following!
  const trail = [];

  function stepActors(tick) {
    const leader = actors[activeCharIdx];
    let dx = 0;
    let dy = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;

    if (dx < 0) leader.dir = 1;
    else if (dx > 0) leader.dir = 2;
    else if (dy < 0) leader.dir = 3;
    else if (dy > 0) leader.dir = 0;

    leader.moving = dx !== 0 || dy !== 0;
    if (leader.moving) {
      leader.x = Math.max(8, Math.min(canvas.width - 26, leader.x + dx));
      leader.y = Math.max(10, Math.min(canvas.height - 28, leader.y + dy));
      leader.frame = Math.floor(tick / 7) % 4;
      trail.unshift({ x: leader.x, y: leader.y, dir: leader.dir });
      if (trail.length > 90) trail.pop();
    } else {
      leader.frame = Math.floor(tick / 28) % 2;
    }

    // Companion follow line (like Sam following John in Eastward!)
    let slot = 1;
    for (let i = 0; i < actors.length; i++) {
      if (i === activeCharIdx) continue;
      const a = actors[i];
      if (followEnabled && trail.length > slot * 16) {
        const target = trail[slot * 16];
        const adx = target.x - a.x;
        const ady = target.y - a.y;
        a.moving = Math.abs(adx) > 0.5 || Math.abs(ady) > 0.5;
        if (a.moving) {
          a.x += Math.sign(adx);
          a.y += Math.sign(ady);
          if (Math.abs(adx) >= Math.abs(ady)) a.dir = adx < 0 ? 1 : 2;
          else a.dir = ady < 0 ? 3 : 0;
          a.frame = Math.floor((tick + slot * 5) / 7) % 4;
        } else {
          a.frame = Math.floor((tick + slot * 11) / 28) % 2;
        }
      } else {
        a.moving = false;
        a.frame = Math.floor((tick + slot * 11) / 28) % 2;
      }
      slot++;
    }
  }

  function render(tick) {
    drawStudioGround(tick);

    // Y-sort characters so overlapping feet/heads layer naturally
    const sorted = [...actors].sort((a, b) => a.y - b.y);
    for (const a of sorted) {
      drawPixelCharacter(ctx, CHARACTERS[a.charIdx], a.x, a.y, a.dir, a.frame, a.moving, 1);
    }

    // Optional Dusk / Night cozy lantern lighting check
    if (lightMode > 0) {
      const leader = actors[activeCharIdx];
      const isNight = lightMode === 2;
      const alpha = isNight ? 0.92 : 0.48;

      // Warm golden bloom from campfire + leader lantern
      for (const [lx, ly, lr] of [[112, 28, 52], [leader.x + 9, leader.y + 11, 44]]) {
        const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
        g.addColorStop(0, "rgba(255, 194, 102, 0.25)");
        g.addColorStop(1, "rgba(255, 140, 48, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }

      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      lctx.fillStyle = isNight ? `rgba(8, 10, 20, ${alpha})` : `rgba(42, 20, 34, ${alpha})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
      lctx.globalCompositeOperation = "destination-out";
      punchLight(112, 28, 54);
      punchLight(leader.x + 9, leader.y + 11, 48);
      ctx.drawImage(lightCanvas, 0, 0);
    }

    renderCloseupStrip(tick);

    const active = CHARACTERS[activeCharIdx];
    hud.innerHTML = `Active: <b>${active.name}</b> (${active.role}) · <kbd>WASD</kbd>/<kbd>Arrows</kbd> walk · <kbd>1</kbd>–<kbd>4</kbd> switch · <kbd>F</kbd> follow · <kbd>T</kbd> Day/Dusk/Night`;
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
