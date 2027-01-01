import { CHARACTERS, drawPixelCharacter } from "./sprites.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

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

const WORLD_W = 10;
const WORLD_H = 8;
const SUB = 100;

const TILE_VOID = 0;
const TILE_HULL = 1;
const TILE_MOSS = 2;
const TILE_POD = 3;
const TILE_CORE = 4;
const TILE_LAMP = 5;
const TILE_VINES = 6;
const TILE_HELM = 7;
const TILE_CONDUIT = 8;

const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_INTERACT = 16;

const ISO_W = 32;
const ISO_H = 16;
const SLAB_H = 9;
const ORIGIN_X = 148;
const ORIGIN_Y = 34;

function worldToIso(wx, wy) {
  return {
    sx: ORIGIN_X + (wx - wy) * (ISO_W / 2),
    sy: ORIGIN_Y + (wx + wy) * (ISO_H / 2),
  };
}

const STAGE_OBJECTIVES = [
  "2188 Stasis Pod offline — press [E] or move to wake up.",
  "Ship power dead. Walk to the overgrown Core Reactor and press [E].",
  "Power restored. Clear the vines blocking the forward Helm [E].",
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

function px(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

function drawBackdrop(scrollX, darkness, driveOn, tick) {
  const w = canvas.width;
  const h = canvas.height;
  const nm = darkness / 1000;

  // Overgrown ruined Earth expanse around the crashed 2188 ship
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, nm > 0.6 ? "#06080d" : "#151d1e");
  bg.addColorStop(0.5, nm > 0.6 ? "#090c14" : "#1c2420");
  bg.addColorStop(1, nm > 0.6 ? "#040509" : "#101614");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle overgrown terrain ridges / rusted highway debris scrolling when underway
  const drift = scrollX % 64;
  for (let i = -2; i < 8; i++) {
    const x0 = i * 64 - drift;
    const col = nm > 0.6 ? "rgba(26, 38, 44, 0.25)" : "rgba(54, 74, 58, 0.35)";
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, 12);
    ctx.lineTo(x0 + 80, 52);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 - 30, 118);
    ctx.lineTo(x0 + 50, 158);
    ctx.stroke();
  }

  // Distant mossy ruin monoliths & trees in outer gloom
  const ruins = [
    [22, 24, 14, 24],
    [274, 18, 18, 30],
    [288, 134, 16, 22],
    [16, 132, 12, 20],
  ];
  for (const [rx, ry, rw, rh] of ruins) {
    const ox = ((rx - (scrollX >> 1)) % (w + 40) + (w + 40)) % (w + 40) - 20;
    px(ox, ry, rw, rh, nm > 0.6 ? "#0c1018" : "#1a2224");
    px(ox, ry, rw, 3, nm > 0.6 ? "#15211c" : "#2e4733"); // moss cap
  }

  // Thruster exhaust glow behind rear of ship when drive is online!
  if (driveOn) {
    const fl = Math.floor(tick / 4) % 2;
    const rear = worldToIso(1.0, 3.5);
    const g = ctx.createRadialGradient(rear.sx - 10, rear.sy + 4, 2, rear.sx - 14, rear.sy + 6, 34 + fl * 4);
    g.addColorStop(0, "rgba(105, 225, 255, 0.65)");
    g.addColorStop(0.5, "rgba(60, 150, 220, 0.22)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawIsoDeckTile(sim, handle, tx, ty, tile, powerOn, tick) {
  const { sx, sy } = worldToIso(tx, ty);
  const hw = ISO_W / 2;
  const hh = ISO_H / 2;

  const isMoss = tile === TILE_MOSS;
  const topColor = isMoss ? "#2a3b2e" : ((tx + ty) % 2 === 0 ? "#282c36" : "#232730");

  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + hw, sy + hh);
  ctx.lineTo(sx, sy + ISO_H);
  ctx.lineTo(sx - hw, sy + hh);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  ctx.strokeStyle = "rgba(7, 9, 14, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Overgrown moss tufts & creeping roots on mossy tiles
  if (isMoss) {
    px(sx - 5, sy + 6, 4, 2, "#3a5739");
    px(sx + 2, sy + 8, 5, 2, "#476942");
    px(sx - 1, sy + 4, 3, 1, "#5c8252");
  }

  // 2188 floor conduit strips (glow faintly cyan once power is back!)
  if (tile === TILE_CONDUIT) {
    const col = powerOn ? ((tick >> 4) % 2 === 0 ? "#48cae4" : "#90e0ef") : "#1c222b";
    px(sx - 6, sy + 7, 12, 2, col);
  }

  // Thick weathered 2188 hull slab on exposed SW and SE edges + hanging vines!
  const swVoid = sim.sim_get_tile(handle, tx, ty + 1) === TILE_VOID;
  const seVoid = sim.sim_get_tile(handle, tx + 1, ty) === TILE_VOID;

  if (swVoid) {
    ctx.beginPath();
    ctx.moveTo(sx - hw, sy + hh);
    ctx.lineTo(sx, sy + ISO_H);
    ctx.lineTo(sx, sy + ISO_H + SLAB_H);
    ctx.lineTo(sx - hw, sy + hh + SLAB_H);
    ctx.closePath();
    ctx.fillStyle = "#181c24";
    ctx.fill();
    // Hanging vines over hull edge
    if ((tx + ty) % 2 === 0) {
      px(sx - 10, sy + 11, 2, 7, "#2f4f32");
      px(sx - 9, sy + 14, 1, 5, "#426b40");
    }
  }
  if (seVoid) {
    ctx.beginPath();
    ctx.moveTo(sx + hw, sy + hh);
    ctx.lineTo(sx, sy + ISO_H);
    ctx.lineTo(sx, sy + ISO_H + SLAB_H);
    ctx.lineTo(sx + hw, sy + hh + SLAB_H);
    ctx.closePath();
    ctx.fillStyle = "#10131a";
    ctx.fill();
    if (tx % 2 === 0) {
      px(sx + 6, sy + 12, 2, 6, "#254028");
    }
  }
}

function drawStasisPod(tx, ty, awake, powerOn, tick) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  // Cracked 2188 cryo/stasis pod
  px(sx - 8, sy - 6, 16, 10, "#191e26");
  px(sx - 7, sy - 10, 14, 10, "#2f3847");
  // Glass canopy (dim teal flicker)
  const glass = awake ? "#1f363d" : ((tick >> 4) % 2 === 0 ? "#2c5e69" : "#3a7d8c");
  px(sx - 5, sy - 9, 10, 6, glass);
  px(sx - 3, sy - 8, 4, 2, "#72c2d1");
  // Moss creeping over the pod corner
  px(sx + 3, sy - 10, 4, 3, "#3c5c3b");
  px(sx + 5, sy - 7, 2, 3, "#2d472d");
  // Status LED
  px(sx - 6, sy - 4, 2, 1, powerOn ? "#5ce1e6" : "#d94e34");
}

function drawCoreReactor(tx, ty, powerOn, tick) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  const f = Math.floor(tick / 6) % 3;
  // Heavy 2188 cylindrical fusion core housing
  px(sx - 8, sy - 4, 16, 8, "#161921");
  px(sx - 7, sy - 13, 14, 13, "#2c3240");
  px(sx - 6, sy - 15, 12, 4, "#40495c");
  if (!powerOn) {
    // Dead, dark, overgrown core
    px(sx - 4, sy - 10, 8, 7, "#14181f");
    px(sx - 5, sy - 14, 5, 4, "#355436");
    px(sx + 2, sy - 9, 4, 5, "#2b452d");
    // Weak red standby blink
    if ((tick >> 5) % 2 === 0) px(sx - 1, sy - 6, 2, 1, "#c93b2b");
  } else {
    // Warm cozy amber-gold reactor glow!
    px(sx - 4, sy - 11, 8, 8, "#d95b1e");
    px(sx - 3, sy - 10 + (f === 1 ? 1 : 0), 6, 6, "#f7a438");
    px(sx - 2, sy - 9, 4, 4, "#fff2bd");
    // Subtle cyan containment rings
    px(sx - 6, sy - 12, 12, 1, "#5ce1e6");
    px(sx - 6, sy - 3, 12, 1, "#5ce1e6");
  }
}

function drawLampPost(tx, ty, powerOn, tick) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  px(sx - 2, sy - 1, 4, 3, "#151820");
  px(sx - 1, sy - 13, 2, 13, "#3c4454");
  px(sx - 3, sy - 14, 6, 3, "#272d38");
  if (powerOn) {
    const fl = (tick >> 4) % 2;
    px(sx - 2, sy - 13, 4, 2, fl === 0 ? "#ffd166" : "#ffbe0b");
    px(sx - 1, sy - 13, 2, 1, "#fff8db");
  } else {
    px(sx - 2, sy - 13, 4, 2, "#1c2029");
  }
}

function drawVines(tx, ty) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  // Thick gnarled roots & glowing spores blocking the path
  px(sx - 9, sy - 4, 18, 7, "#1e3322");
  px(sx - 7, sy - 9, 14, 8, "#2e4d31");
  px(sx - 5, sy - 12, 10, 6, "#3f6940");
  px(sx - 3, sy - 10, 4, 2, "#578753");
  px(sx + 2, sy - 6, 3, 2, "#4f7a4c");
}

function drawHelm(tx, ty, powerOn, driveOn, tick) {
  const { sx, sy } = worldToIso(tx + 0.5, ty + 0.5);
  // Angled 2188 cyberpunk helm console
  px(sx - 6, sy - 4, 12, 7, "#171b24");
  px(sx - 5, sy - 11, 10, 9, "#2d3545");
  if (powerOn) {
    const screen = driveOn ? "#5ce1e6" : ((tick >> 3) % 2 === 0 ? "#f08a4b" : "#ffb56b");
    px(sx - 4, sy - 10, 8, 5, "#111b24");
    px(sx - 3, sy - 9, 6, 3, screen);
    // Tiny holo projection above console when drive is on
    if (driveOn) {
      px(sx - 4, sy - 16, 8, 4, "rgba(92, 225, 230, 0.35)");
      px(sx - 2, sy - 15, 4, 2, "rgba(180, 248, 255, 0.7)");
    }
  } else {
    px(sx - 4, sy - 10, 8, 5, "#12151c");
  }
}

function punchLight(x, y, radius) {
  const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.6, "rgba(0,0,0,0.75)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

function drawGlow(x, y, radius, color0, color1) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
  g.addColorStop(0, color0);
  g.addColorStop(1, color1);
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
  simHandle = sim.sim_create(2188);

  const playerChar = CHARACTERS[0];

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
    drawBackdrop(s.scrollX, s.darkness, s.driveOn, s.tick);

    // 1. Draw 2:1 isometric hull deck tiles
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = sim.sim_get_tile(simHandle, tx, ty);
        if (t !== TILE_VOID) {
          drawIsoDeckTile(sim, simHandle, tx, ty, t, s.powerOn, s.tick);
        }
      }
    }

    // 2. Collect props + player for clean isometric depth sorting (wx + wy)
    const drawables = [];
    const lights = [];

    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = sim.sim_get_tile(simHandle, tx, ty);
        if (t === TILE_POD) {
          drawables.push({ depth: tx + ty + 1.0, draw: () => drawStasisPod(tx, ty, s.stage > 0, s.powerOn, s.tick) });
          const p = worldToIso(tx + 0.5, ty + 0.5);
          lights.push({ x: p.sx, y: p.sy - 6, r: 28, cyan: true });
        } else if (t === TILE_CORE) {
          drawables.push({ depth: tx + ty + 1.0, draw: () => drawCoreReactor(tx, ty, s.powerOn, s.tick) });
          if (s.powerOn) {
            const p = worldToIso(tx + 0.5, ty + 0.5);
            lights.push({ x: p.sx, y: p.sy - 8, r: 92 + (Math.floor(s.tick / 10) % 3), warm: true });
          }
        } else if (t === TILE_LAMP) {
          drawables.push({ depth: tx + ty + 1.0, draw: () => drawLampPost(tx, ty, s.powerOn, s.tick) });
          if (s.powerOn) {
            const p = worldToIso(tx + 0.5, ty + 0.5);
            lights.push({ x: p.sx, y: p.sy - 12, r: 62, warm: true });
          }
        } else if (t === TILE_VINES) {
          drawables.push({ depth: tx + ty + 1.0, draw: () => drawVines(tx, ty) });
        } else if (t === TILE_HELM) {
          drawables.push({ depth: tx + ty + 1.0, draw: () => drawHelm(tx, ty, s.powerOn, s.driveOn, s.tick) });
          if (s.powerOn) {
            const p = worldToIso(tx + 0.5, ty + 0.5);
            lights.push({ x: p.sx, y: p.sy - 8, r: 44, cyan: s.driveOn, warm: !s.driveOn });
          }
        }
      }
    }

    // Player character (hidden/inside pod while sleeping, steps out once awake)
    const pIso = worldToIso(s.wx, s.wy);
    if (s.stage > 0) {
      drawables.push({
        depth: s.wx + s.wy,
        draw: () => drawPixelCharacter(ctx, playerChar, pIso.sx - 9, pIso.sy - 26, s.dir, s.frame, s.moving, 1, false),
      });
      lights.push({ x: pIso.sx, y: pIso.sy - 12, r: s.powerOn ? 36 : 44, warm: true });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // 3. Cozy warm / cyberpunk light bloom
    const nm = s.darkness / 1000;
    for (const l of lights) {
      if (l.warm) {
        drawGlow(l.x, l.y, l.r, `rgba(255, 178, 86, ${(0.18 + nm * 0.16).toFixed(2)})`, "rgba(220, 90, 30, 0)");
      } else if (l.cyan) {
        drawGlow(l.x, l.y, l.r, "rgba(92, 225, 230, 0.22)", "rgba(40, 140, 180, 0)");
      }
    }

    // 4. Darkness overlay (cozy inside lit ship, scary dark outside!)
    if (s.darkness > 20) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      lctx.fillStyle = `rgba(4, 6, 12, ${(nm * 0.94).toFixed(2)})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lctx.globalCompositeOperation = "destination-out";
      for (const l of lights) punchLight(l.x, l.y, l.r);
      ctx.drawImage(lightCanvas, 0, 0);
    }

    // Eerie glowing eyes out in the dark once night sets in
    if (s.darkness > 580) {
      const blink = Math.floor(s.tick / 50) % 7 !== 0;
      if (blink) {
        const ey1 = (s.tick >> 5) % 2;
        px(28, 38 + ey1, 2, 1, "#e63946");
        px(32, 38 + ey1, 2, 1, "#e63946");
        px(286, 142, 2, 1, "#e63946");
        px(290, 142, 2, 1, "#e63946");
      }
    }

    // Floating [E] indicator above nearby interactable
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
