const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const lightCanvas = document.createElement("canvas");
lightCanvas.width = canvas.width;
lightCanvas.height = canvas.height;
const lctx = lightCanvas.getContext("2d");

const powerPill = document.getElementById("power-pill");
const drivePill = document.getElementById("drive-pill");
const btnDark = document.getElementById("btn-dark");
const btnReset = document.getElementById("btn-reset");
const objectiveEl = document.getElementById("objective");
const promptBtn = document.getElementById("prompt-btn");
const hud = document.getElementById("hud");

const SUB = 100;
const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_INTERACT = 16;

// Calibrated 2:1 isometric projection aligned directly to ship_opening.jpg (960x540)
// Tile (4.5, 3.5) sits at the central Core Reactor (476, 268)
// +X runs rear-left -> front-right bow; +Y runs back-right wall -> front-left hull
function worldToScreen(wx, wy) {
  const dx = wx - 4.5;
  const dy = wy - 3.5;
  return {
    sx: 476 + dx * 82 - dy * 62,
    sy: 268 + dx * 45 + dy * 34,
  };
}

const STAGE_OBJECTIVES = [
  "2188 Stasis Pod offline — press [E] or move to wake up.",
  "Ship power dead. Walk to the central Core Reactor and press [E].",
  "Power restored. Walk toward the bow and clear the overgrown vines [E].",
  "Path clear. Walk to the bow Helm Console and press [E] to engage drive.",
  "Drive online. Ancient 2188 rig underway — explore or press [R] to replay.",
];

const PROMPT_LABELS = {
  1: "[E] Wake Up",
  2: "[E] Restart 2188 Core",
  3: "[E] Clear Overgrown Vines",
  4: "[E] Engage Ship Drive",
};

const keys = new Set();
let interactQueued = false;
let simApi = null;
let simHandle = 0n;

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === "KeyE" || e.code === "Space") interactQueued = true;
  if (e.code === "KeyT" && simApi) simApi.sim_cycle_darkness(simHandle);
  if (e.code === "KeyR" && simApi) simHandle = simApi.sim_create(2188);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

btnDark.addEventListener("click", () => { if (simApi) simApi.sim_cycle_darkness(simHandle); });
btnReset.addEventListener("click", () => { if (simApi) simHandle = simApi.sim_create(2188); });
promptBtn.addEventListener("click", () => { if (simApi) simApi.sim_interact(simHandle); });

function currentInputMask() {
  let mask = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) mask |= INPUT_UP;
  if (keys.has("KeyS") || keys.has("ArrowDown")) mask |= INPUT_DOWN;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mask |= INPUT_LEFT;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mask |= INPUT_RIGHT;
  if (interactQueued) {
    mask |= INPUT_INTERACT;
    interactQueued = false;
  }
  return mask;
}

function punchLight(x, y, radius, alpha = 1) {
  const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(0.6, `rgba(0,0,0,${alpha * 0.72})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

function drawBloom(x, y, radius, c0, c1) {
  const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorldMarker(x, y, label, tick) {
  const bob = Math.round(Math.sin(tick * 0.08) * 3);
  const bx = Math.round(x);
  const by = Math.round(y - 34 + bob);
  ctx.font = "bold 12px ui-monospace, Menlo, monospace";
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = "rgba(12, 14, 20, 0.85)";
  ctx.fillRect(bx - tw / 2 - 8, by - 14, tw + 16, 20);
  ctx.strokeStyle = "#f08a4b";
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - tw / 2 - 8 + 0.5, by - 14 + 0.5, tw + 15, 19);
  ctx.fillStyle = "#ffe3c4";
  ctx.textAlign = "center";
  ctx.fillText(label, bx, by);
}

async function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function boot() {
  const [wasmRes, shipImg, playerSheet] = await Promise.all([
    fetch("/munacra.wasm"),
    loadImage("/assets/ship_opening.jpg"),
    loadImage("/assets/player_sheet.png"),
  ]);
  const bytes = await wasmRes.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  simApi = sim;
  simHandle = sim.sim_create(2188);

  function snapshot() {
    const tick = sim.sim_get_tick(simHandle) >>> 0;
    const stage = sim.sim_get_stage(simHandle);
    const powerOn = sim.sim_get_power(simHandle) === 1;
    const driveOn = sim.sim_get_drive(simHandle) === 1;
    const darkness = sim.sim_get_darkness(simHandle);
    const scrollX = sim.sim_get_scroll_x(simHandle);
    const wx = sim.sim_get_wx(simHandle) / SUB;
    const wy = sim.sim_get_wy(simHandle) / SUB;
    const dir = sim.sim_get_dir(simHandle);
    const frame = sim.sim_get_frame(simHandle);
    const moving = sim.sim_is_moving(simHandle) === 1;
    const prompt = sim.sim_get_prompt(simHandle);
    return { tick, stage, powerOn, driveOn, darkness, scrollX, wx, wy, dir, frame, moving, prompt };
  }

  function render() {
    const s = snapshot();
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * 1.2 : 0;

    // 1. Draw the REPLACED-inspired overgrown 2188 ship plate
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(shipImg, 0, shakeY, canvas.width, canvas.height);

    // 2. Twin rear thruster plasma plumes when drive is engaged!
    if (s.driveOn) {
      const fl = Math.sin(s.tick * 0.35) * 14;
      drawBloom(74, 178 + shakeY, 72 + fl, "rgba(110, 230, 255, 0.72)", "rgba(35, 130, 210, 0)");
      drawBloom(248, 72 + shakeY, 64 + fl, "rgba(110, 230, 255, 0.65)", "rgba(35, 130, 210, 0)");
    }

    // 3. Draw high-craft transparent cyberpunk drifter sprite (bottom-center foot anchor)
    const pPos = worldToScreen(s.wx, s.wy);
    if (s.stage > 0) {
      const cellW = 96;
      const cellH = 108;
      const drawW = 78;
      const drawH = 88;
      const bob = s.moving ? Math.abs(Math.sin(s.tick * 0.28)) * -4 : Math.sin(s.tick * 0.06) * 0.8;
      const tilt = s.moving ? Math.sin(s.tick * 0.28) * 0.045 : 0;

      // Soft ground contact shadow beneath boots
      ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
      ctx.beginPath();
      ctx.ellipse(pPos.sx, pPos.sy + shakeY - 1, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(pPos.sx, pPos.sy + shakeY + bob);
      ctx.rotate(tilt);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        playerSheet,
        s.dir * cellW, 0, cellW, cellH,
        -drawW / 2, -drawH + 4, drawW, drawH
      );
      ctx.restore();
    }

    // 4. Dynamic cozy-inside / scary-outside lighting pass
    const nm = s.darkness / 1000;
    const pulse = Math.sin(s.tick * 0.09) * 10;

    // Warm golden hearth + lamp bloom when power is ON
    if (s.powerOn) {
      drawBloom(476, 252 + shakeY, 180 + pulse, "rgba(255, 176, 78, 0.24)", "rgba(230, 100, 35, 0)");
      drawBloom(164, 168 + shakeY, 85, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
      drawBloom(535, 148 + shakeY, 85, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
      drawBloom(730, 240 + shakeY, 90, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
    } else {
      // Cold dead core dim overlay when power is OFF
      drawBloom(476, 252 + shakeY, 110, "rgba(8, 14, 24, 0.65)", "rgba(8, 14, 24, 0)");
    }

    // Darkness mask: unpowered ship = cold eerie dark; powered ship = warm cozy lit refuge in pitch-dark night
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    const darkAlpha = s.powerOn ? (0.35 + nm * 0.58) : (0.68 + nm * 0.24);
    lctx.fillStyle = s.powerOn
      ? `rgba(4, 6, 12, ${darkAlpha.toFixed(2)})`
      : `rgba(5, 10, 18, ${darkAlpha.toFixed(2)})`;
    lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    lctx.globalCompositeOperation = "destination-out";
    // Faint cyan glow from cracked stasis pod always visible
    punchLight(276, 178 + shakeY, 96, 0.85);
    if (s.stage > 0) {
      // Player personal lantern/rim aura
      punchLight(pPos.sx, pPos.sy - 28 + shakeY, s.powerOn ? 115 : 130, 0.92);
    }
    if (s.powerOn) {
      // Cozy warm light pools inside the ship!
      punchLight(476, 252 + shakeY, 260 + pulse, 1.0);
      punchLight(175, 175 + shakeY, 130, 0.9);
      punchLight(540, 160 + shakeY, 145, 0.92);
      punchLight(735, 255 + shakeY, 155, 0.92);
      punchLight(790, 355 + shakeY, 130, 0.88);
    }
    ctx.drawImage(lightCanvas, 0, 0);

    // 5. Subtle diagonal cyberpunk rain streaks + rising core embers
    ctx.fillStyle = "rgba(185, 210, 225, 0.16)";
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 71 + s.tick * 4) % (canvas.width + 40)) - 20;
      const ry = ((i * 47 + s.tick * 11) % (canvas.height + 40)) - 20;
      ctx.fillRect(rx, ry, 1, 12);
    }
    if (s.powerOn) {
      for (let i = 0; i < 8; i++) {
        const ex = 468 + ((i * 19 + Math.sin(s.tick * 0.05 + i) * 14) % 24);
        const ey = 250 - ((s.tick * 1.1 + i * 23) % 70);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 210, 110, 0.8)" : "rgba(240, 120, 48, 0.7)";
        ctx.fillRect(Math.floor(ex), Math.floor(ey), 2, 2);
      }
    }

    // Eerie glowing eyes out in the dark beyond the hull at night
    if (s.darkness > 520) {
      const blink = Math.floor(s.tick / 55) % 7 !== 0;
      if (blink) {
        ctx.fillStyle = "#ff2a55";
        ctx.fillRect(88, 430, 4, 2);
        ctx.fillRect(96, 430, 4, 2);
        ctx.fillRect(845, 112, 4, 2);
        ctx.fillRect(853, 112, 4, 2);
      }
    }

    // 6. Floating in-world [E] prompt right over the active objective
    if (s.prompt === 1) drawWorldMarker(276, 152, "[E] Wake Up", s.tick);
    else if (s.prompt === 2) drawWorldMarker(476, 200, "[E] Restart 2188 Core", s.tick);
    else if (s.prompt === 3) drawWorldMarker(655, 315, "[E] Clear Vines", s.tick);
    else if (s.prompt === 4) drawWorldMarker(795, 315, "[E] Engage Drive", s.tick);

    // HUD updates
    if (s.prompt > 0) {
      promptBtn.textContent = PROMPT_LABELS[s.prompt] ?? "[E] Interact";
      promptBtn.classList.add("visible");
    } else {
      promptBtn.classList.remove("visible");
    }
    objectiveEl.textContent = STAGE_OBJECTIVES[s.stage] ?? "";
    powerPill.textContent = s.powerOn ? "Power: ON" : "Power: OFF";
    powerPill.className = `pill ${s.powerOn ? "on" : ""}`;
    drivePill.textContent = s.driveOn ? "Drive: UNDERWAY" : "Drive: IDLE";
    drivePill.className = `pill ${s.driveOn ? "on" : ""}`;
    hud.innerHTML = `tick=${s.tick} · dark=${Math.round(nm * 100)}% · <kbd>WASD</kbd> move · <kbd>E</kbd> interact · <kbd>T</kbd> toggle night · <kbd>R</kbd> reset`;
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
  objectiveEl.textContent = `Error: ${err.message}`;
  console.error(err);
});
