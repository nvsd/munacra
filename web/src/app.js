import { createRenderer } from "./renderer.js";
import { screenToWorld } from "./iso.js";
import { createDefaultConfig, initDevPanel } from "./dev-panel.js";

const viewport = document.getElementById("viewport");
const canvas = document.getElementById("game");

const SUB = 100;
const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_INTERACT = 16;

const keys = new Set();
let interactQueued = false;
let simApi = null;
let simHandle = 0n;
let hoverCell = null;

let viewW = 960;
let viewH = 540;
let dpr = window.devicePixelRatio || 1;

function resizeCanvas() {
  const rect = viewport.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
  viewW = Math.max(320, Math.floor(rect.width));
  viewH = Math.max(200, Math.floor(rect.height));
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const { wx, wy } = screenToWorld(sx, sy, viewW, viewH);
  hoverCell = { tx: Math.floor(wx), ty: Math.floor(wy) };
});
canvas.addEventListener("mouseleave", () => { hoverCell = null; });

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === "KeyE" || e.code === "Space") interactQueued = true;
  if (e.code === "KeyR" && simApi) simHandle = simApi.sim_create(2188);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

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
    podImg,
    helmImg,
    vinesImg,
    lampImg,
    playerSheet,
    playerWalk,
    hull0, hull1, hull2, hull3,
    moss0, moss1, moss2, moss3,
  ] = await Promise.all([
    fetch("/munacra.wasm"),
    loadImage("/assets/tiles/ground_ruins.jpg"),
    loadImage("/assets/props/core_reactor.png"),
    loadImage("/assets/props/stasis_pod.png"),
    loadImage("/assets/props/helm_console.png"),
    loadImage("/assets/props/vines_overlay.png"),
    loadImage("/assets/props/lamp_post.png"),
    loadImage("/assets/sprites/player_sheet.png"),
    loadImage("/assets/sprites/player_walk.png"),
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

  const cfg = createDefaultConfig();
  const renderFrame = createRenderer(canvas, {
    groundImg,
    coreImg,
    podImg,
    helmImg,
    vinesImg,
    lampImg,
    playerSheet,
    playerWalk,
    hullTiles: [hull0, hull1, hull2, hull3],
    mossTiles: [moss0, moss1, moss2, moss3],
  });

  const getTile = (tx, ty) => sim.sim_get_tile(simHandle, tx, ty);
  const getOvergrown = (tx, ty) => sim.sim_get_overgrown(simHandle, tx, ty);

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
    const promptTx = sim.sim_get_prompt_tx(simHandle);
    const promptTy = sim.sim_get_prompt_ty(simHandle);
    const vinesLeft = sim.sim_get_vines_remaining(simHandle);
    return { tick, stage, powerOn, driveOn, darkness, scrollX, wx, wy, dir, frame, moving, prompt, promptTx, promptTy, vinesLeft };
  }

  const devPanel = initDevPanel(cfg, {
    onResize: resizeCanvas,
    onStepOne: () => { sim.sim_step(simHandle, currentInputMask()); },
    onInteract: () => { sim.sim_interact(simHandle); },
    onReset: () => { simHandle = simApi.sim_create(2188); },
  });

  function draw() {
    const s = snapshot();
    renderFrame(s, getTile, getOvergrown, cfg, hoverCell, viewW, viewH, dpr);
    const hTxt = hoverCell ? `hover=(${hoverCell.tx},${hoverCell.ty})` : "";
    devPanel.setReadout(`tick=${s.tick} stage=${s.stage} vines=${s.vinesLeft} pwr=${s.powerOn ? 1 : 0} drv=${s.driveOn ? 1 : 0} ${hTxt}`);
    return s;
  }

  window.render_game_to_text = () => JSON.stringify(snapshot());
  window.advanceTime = (ms, inputMask = 0) => {
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) sim.sim_step(simHandle, inputMask);
    return draw();
  };

  let acc = 0;
  let last = performance.now();
  function loop(now) {
    if (document.hidden) {
      last = now;
      requestAnimationFrame(loop);
      return;
    }
    acc += Math.min(100, now - last) * cfg.simSpeed;
    last = now;
    const mask = currentInputMask();
    while (acc >= 16) {
      sim.sim_step(simHandle, mask);
      acc -= 16;
    }
    draw();
    requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) last = performance.now();
  });
  draw();
  requestAnimationFrame(loop);
}

boot().catch((err) => console.error(err));
