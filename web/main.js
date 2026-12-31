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

// Cinematic moody wet-asphalt & volumetric sodium-haze backdrop (Replaced vibe!)
function drawCinematicBackdrop(tick, leaderX, leaderY) {
  const w = canvas.width;
  const h = canvas.height;

  // 1. Stormy sky / distant mist band (top ~54px)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 62);
  if (mood === 0) {
    // Sodium dusk: stormy teal-charcoal into smoldering burnt-orange horizon
    skyGrad.addColorStop(0, "#10191d");
    skyGrad.addColorStop(0.45, "#23252a");
    skyGrad.addColorStop(1, "#5c2e22");
  } else if (mood === 1) {
    // Storm night: deep ink-teal
    skyGrad.addColorStop(0, "#070a0f");
    skyGrad.addColorStop(1, "#121a24");
  } else {
    // Overcast day: moody desaturated slate-sage
    skyGrad.addColorStop(0, "#2f3c40");
    skyGrad.addColorStop(1, "#525857");
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, 62);

  // Distant pine treeline silhouette along horizon
  for (let x = 0; x < w; x += 6) {
    const ph = 8 + ((x * 17) % 14);
    px(x, 56 - ph, 4, ph, mood === 2 ? "#2b3536" : "#12141a");
    px(x + 1, 56 - ph - 3, 2, 3, mood === 2 ? "#2b3536" : "#12141a");
  }

  // 2. Volumetric sodium-orange backlit fog glow from left-center (signature Replaced light!)
  if (mood === 0) {
    const haze = ctx.createRadialGradient(96, 52, 4, 96, 54, 138);
    haze.addColorStop(0, "rgba(255, 162, 92, 0.85)");
    haze.addColorStop(0.32, "rgba(224, 98, 52, 0.45)");
    haze.addColorStop(0.7, "rgba(130, 42, 32, 0.14)");
    haze.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
  } else if (mood === 1) {
    const moon = ctx.createRadialGradient(96, 36, 4, 96, 48, 120);
    moon.addColorStop(0, "rgba(130, 175, 200, 0.28)");
    moon.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);
  }

  // 3. Wet walkable 3/4 frontier road / dark ground (y = 56..154)
  const gGrad = ctx.createLinearGradient(0, 56, 0, h);
  if (mood === 0) {
    gGrad.addColorStop(0, "#1c181a");
    gGrad.addColorStop(0.5, "#151419");
    gGrad.addColorStop(1, "#0b0b0f");
  } else if (mood === 1) {
    gGrad.addColorStop(0, "#0c0e14");
    gGrad.addColorStop(1, "#06070a");
  } else {
    gGrad.addColorStop(0, "#383a38");
    gGrad.addColorStop(1, "#212324");
  }
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, 56, w, h - 56);

  // Subtle wet puddle highlights reflecting the sodium sky
  const puddles = [
    [62, 82, 46, 8],
    [138, 96, 58, 10],
    [214, 78, 40, 7],
    [88, 118, 64, 9],
  ];
  for (const [x, y, pw, ph] of puddles) {
    ctx.fillStyle = mood === 0
      ? "rgba(235, 118, 62, 0.14)"
      : mood === 1
      ? "rgba(100, 155, 190, 0.10)"
      : "rgba(180, 195, 200, 0.12)";
    ctx.fillRect(x, y, pw, ph);
    // Horizontal wet shimmer line
    const sh = Math.floor(tick / 12) % 3;
    ctx.fillStyle = mood === 0 ? "rgba(255, 185, 120, 0.22)" : "rgba(200, 220, 235, 0.16)";
    ctx.fillRect(x + 6 + sh * 3, y + 3, Math.floor(pw * 0.45), 1);
  }

  // Subtle warm lantern pool around active character at Storm Night
  if (mood === 1) {
    const glow = ctx.createRadialGradient(leaderX + 9, leaderY + 14, 2, leaderX + 9, leaderY + 14, 54);
    glow.addColorStop(0, "rgba(255, 168, 86, 0.32)");
    glow.addColorStop(0.6, "rgba(210, 96, 44, 0.10)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}

// Foreground dark silhouetted tall grass blades + diagonal rain streaks
function drawForegroundAtmosphere(tick) {
  const w = canvas.width;
  const h = canvas.height;

  // Falling diagonal rain streaks
  if (rainEnabled) {
    ctx.fillStyle = mood === 0 ? "rgba(255, 198, 150, 0.18)" : "rgba(175, 205, 225, 0.18)";
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 37 + tick * 2) % (w + 20)) - 10;
      const ry = ((i * 29 + tick * 5) % (h + 20)) - 10;
      ctx.fillRect(rx, ry, 1, 5);
      ctx.fillRect(rx - 1, ry + 5, 1, 4);
    }
  }

  // Foreground out-of-focus dark grass silhouettes along bottom edge (classic 2.5D depth!)
  for (let x = 0; x < w; x += 4) {
    const sway = Math.round(Math.sin(tick * 0.05 + x * 0.15));
    const gh = 6 + ((x * 13) % 10);
    px(x + sway, h - gh, 2, gh, "#07070a");
    // Rim-lit warm amber tips on a few foreground blades
    if (mood === 0 && x % 12 === 0) {
      px(x + sway, h - gh, 1, 3, "#d96b38");
    }
  }
}

function renderCloseupStrip(tick) {
  cctx.clearRect(0, 0, closeup.width, closeup.height);
  cctx.fillStyle = "#121318";
  cctx.fillRect(0, 0, closeup.width, closeup.height);
  // Subtle sodium rim backdrop inside inspector
  const g = cctx.createRadialGradient(24, 18, 2, 36, 18, 70);
  g.addColorStop(0, "rgba(235, 118, 62, 0.25)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  cctx.fillStyle = g;
  cctx.fillRect(0, 0, closeup.width, closeup.height);

  const ch = CHARACTERS[activeCharIdx];
  const runFrame = Math.floor(tick / 7) % 4;
  const dirs = [0, 1, 2, 3];
  for (let i = 0; i < 4; i++) {
    drawPixelCharacter(cctx, ch, 6 + i * 28, 4, dirs[i], runFrame, true, 1, false);
  }
}

async function boot() {
  const res = await fetch("/munacra.wasm");
  const bytes = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  const handle = sim.sim_create(42);

  const actors = CHARACTERS.map((ch, idx) => ({
    charIdx: idx,
    x: 84 + idx * 36,
    y: 78 + (idx % 2) * 8,
    dir: 2,
    moving: false,
    frame: 0,
  }));

  const trail = [];

  function stepActors(tick) {
    const leader = actors[activeCharIdx];
    let dx = 0;
    let dy = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1.5;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1.5;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1.0;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1.0;

    if (dx < 0) leader.dir = 1;
    else if (dx > 0) leader.dir = 2;
    else if (dy < 0) leader.dir = 3;
    else if (dy > 0) leader.dir = 0;

    leader.moving = dx !== 0 || dy !== 0;
    if (leader.moving) {
      leader.x = Math.max(8, Math.min(canvas.width - 26, leader.x + dx));
      leader.y = Math.max(48, Math.min(canvas.height - 38, leader.y + dy));
      leader.frame = Math.floor(tick / 6) % 4;
      trail.unshift({ x: leader.x, y: leader.y, dir: leader.dir });
      if (trail.length > 100) trail.pop();
    } else {
      leader.frame = 0;
    }

    let slot = 1;
    for (let i = 0; i < actors.length; i++) {
      if (i === activeCharIdx) continue;
      const a = actors[i];
      if (followEnabled && trail.length > slot * 16) {
        const target = trail[slot * 16];
        const adx = target.x - a.x;
        const ady = target.y - a.y;
        a.moving = Math.abs(adx) > 0.8 || Math.abs(ady) > 0.8;
        if (a.moving) {
          a.x += Math.sign(adx) * Math.min(1.5, Math.abs(adx));
          a.y += Math.sign(ady) * Math.min(1.0, Math.abs(ady));
          if (Math.abs(adx) >= Math.abs(ady)) a.dir = adx < 0 ? 1 : 2;
          else a.dir = ady < 0 ? 3 : 0;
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
    const leader = actors[activeCharIdx];
    drawCinematicBackdrop(tick, leader.x, leader.y);

    // Y-sort characters so depth reads naturally
    const sorted = [...actors].sort((a, b) => a.y - b.y);
    for (const a of sorted) {
      drawPixelCharacter(ctx, CHARACTERS[a.charIdx], a.x, a.y, a.dir, a.frame, a.moving, 1, true);
    }

    drawForegroundAtmosphere(tick);
    renderCloseupStrip(tick);

    const active = CHARACTERS[activeCharIdx];
    hud.innerHTML = `Active: <b>${active.name}</b> (${active.role}) · <kbd>WASD</kbd>/<kbd>Arrows</kbd> run · <kbd>1</kbd>–<kbd>4</kbd> switch · <kbd>R</kbd> rain · <kbd>T</kbd> mood`;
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
