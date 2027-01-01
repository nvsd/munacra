import { createRenderer } from "./renderer.js";

const canvas = document.getElementById("game");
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

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function boot() {
  const [
    wasmRes,
    groundImg,
    coreImg,
    playerSheet,
    hull0, hull1, hull2, hull3,
    moss0, moss1, moss2, moss3,
  ] = await Promise.all([
    fetch("/munacra.wasm"),
    loadImage("/assets/tiles/ground_ruins.jpg"),
    loadImage("/assets/props/core_reactor.png"),
    loadImage("/assets/sprites/player_sheet.png"),
    loadImage("/assets/tiles/deck_hull_0.png"),
    loadImage("/assets/tiles/deck_hull_1.png"),
    loadImage("/assets/tiles/deck_hull_2.png"),
    loadImage("/assets/tiles/deck_hull_3.png"),
    loadImage("/assets/tiles/deck_moss_0.png"),
    loadImage("/assets/tiles/deck_moss_1.png"),
    loadImage("/assets/tiles/deck_moss_2.png"),
    loadImage("/assets/tiles/deck_moss_3.png"),
  ]);
  const bytes = await wasmRes.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const sim = instance.exports;
  simApi = sim;
  simHandle = sim.sim_create(2188);

  const renderFrame = createRenderer(canvas, {
    groundImg,
    coreImg,
    playerSheet,
    hullTiles: [hull0, hull1, hull2, hull3],
    mossTiles: [moss0, moss1, moss2, moss3],
  });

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

  function updateHud(s) {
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
    hud.innerHTML = `tick=${s.tick} · dark=${Math.round((s.darkness / 1000) * 100)}% · <kbd>WASD</kbd> move · <kbd>E</kbd> interact · <kbd>T</kbd> toggle night · <kbd>R</kbd> reset`;
  }

  const getTile = (tx, ty) => sim.sim_get_tile(simHandle, tx, ty);

  function tickAndDraw() {
    const s = snapshot();
    renderFrame(s, getTile);
    updateHud(s);
    return s;
  }

  window.render_game_to_text = () => JSON.stringify(snapshot());
  window.advanceTime = (ms, inputMask = 0) => {
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) sim.sim_step(simHandle, inputMask);
    return tickAndDraw();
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
    tickAndDraw();
    requestAnimationFrame(loop);
  }
  tickAndDraw();
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  objectiveEl.textContent = `Error: ${err.message}`;
  console.error(err);
});
