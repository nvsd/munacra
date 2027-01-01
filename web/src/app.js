import { createRenderer } from "./renderer.js";
import { screenToWorld, worldToScreen, camDepth } from "./iso.js";
import { createDefaultConfig, initDevPanel } from "./dev-panel.js";

const viewport = document.getElementById("viewport");
const canvas = document.getElementById("game");

const WORLD_W = 12;
const WORLD_H = 9;
const SUB = 100;

const TILE_POD = 3;
const TILE_CORE = 4;
const TILE_LAMP = 5;
const TILE_HELM = 7;

let simApi = null;
let simHandle = 0n;
let hoverCell = null;
let camRot = 0; // 0..3 (Q / E to rotate 90° Sims-style)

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

// Hit-test tall prop sprites front-to-back before falling back to floor tile projection
function pickTile(sx, sy) {
  if (simApi && simHandle !== 0n) {
    const props = [];
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = simApi.sim_get_tile(simHandle, tx, ty);
        if (t === TILE_CORE || t === TILE_POD || t === TILE_HELM || t === TILE_LAMP) {
          props.push({ tx, ty, t, depth: camDepth(tx + 0.5, ty + 0.5, camRot) });
        }
      }
    }
    props.sort((a, b) => b.depth - a.depth);
    for (const p of props) {
      const pos = worldToScreen(p.tx + 0.5, p.ty + 0.5, viewW, viewH, camRot);
      let hw = 44, top = 76, bot = 18;
      if (p.t === TILE_CORE) { hw = 46; top = 96; bot = 20; }
      else if (p.t === TILE_POD) { hw = 36; top = 104; bot = 16; }
      else if (p.t === TILE_HELM) { hw = 46; top = 72; bot = 20; }
      else if (p.t === TILE_LAMP) { hw = 28; top = 92; bot = 8; }
      if (sx >= pos.sx - hw && sx <= pos.sx + hw && sy >= pos.sy - top && sy <= pos.sy + bot) {
        return { tx: p.tx, ty: p.ty };
      }
    }
  }
  const { wx, wy } = screenToWorld(sx, sy, viewW, viewH, camRot);
  return { tx: Math.floor(wx), ty: Math.floor(wy) };
}

function updateCursor() {
  if (!simApi || simHandle === 0n || !hoverCell) {
    canvas.style.cursor = "default";
    return;
  }
  const act = simApi.sim_tile_action(simHandle, hoverCell.tx, hoverCell.ty);
  canvas.style.cursor = act > 0 ? "pointer" : "default";
}

canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  hoverCell = pickTile(e.clientX - rect.left, e.clientY - rect.top);
  updateCursor();
});
canvas.addEventListener("pointerleave", () => {
  hoverCell = null;
  canvas.style.cursor = "default";
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !simApi || simHandle === 0n) return;
  const rect = canvas.getBoundingClientRect();
  const cell = pickTile(e.clientX - rect.left, e.clientY - rect.top);
  hoverCell = cell;
  simApi.sim_click(simHandle, cell.tx, cell.ty);
  updateCursor();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyR" && simApi) simHandle = simApi.sim_create(2188);
  if (e.code === "KeyQ") camRot = (camRot + 3) % 4;
  if (e.code === "KeyE") camRot = (camRot + 1) % 4;
});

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
    hullWallImg,
    hullWallDamagedImg,
    hullRailImg,
    hullRailDamagedImg,
    cotImg,
    kitchenImg,
    lockerImg,
    bathroomImg,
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
    loadImage("/assets/props/wall_light.png"),
    loadImage("/assets/props/hull_wall.png"),
    loadImage("/assets/props/hull_wall_damaged.png"),
    loadImage("/assets/props/hull_railing.png"),
    loadImage("/assets/props/hull_railing_damaged.png"),
    loadImage("/assets/props/prop_cot.png"),
    loadImage("/assets/props/prop_kitchenette.png"),
    loadImage("/assets/props/prop_locker.png"),
    loadImage("/assets/props/prop_bathroom.png"),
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
    hullWallImg,
    hullWallDamagedImg,
    hullRailImg,
    hullRailDamagedImg,
    cotImg,
    kitchenImg,
    lockerImg,
    bathroomImg,
    playerSheet,
    playerWalk,
    hullTiles: [hull0, hull1, hull2, hull3],
    mossTiles: [moss0, moss1, moss2, moss3],
  });

  const getTile = (tx, ty) => sim.sim_get_tile(simHandle, tx, ty);
  const getOvergrown = (tx, ty) => sim.sim_get_overgrown(simHandle, tx, ty);
  const getDamaged = (tx, ty) => sim.sim_get_damaged(simHandle, tx, ty);
  const getInteriorWallNw = (tx, ty) => sim.sim_has_interior_wall_nw(simHandle, tx, ty) === 1;
  const getInteriorWallNe = (tx, ty) => sim.sim_has_interior_wall_ne(simHandle, tx, ty) === 1;
  const getTileAction = (tx, ty) => sim.sim_tile_action(simHandle, tx, ty);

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
    const hasTarget = sim.sim_has_target(simHandle) === 1;
    const targetTx = sim.sim_get_target_tx(simHandle);
    const targetTy = sim.sim_get_target_ty(simHandle);
    const prompt = sim.sim_get_prompt(simHandle);
    const promptTx = sim.sim_get_prompt_tx(simHandle);
    const promptTy = sim.sim_get_prompt_ty(simHandle);
    const vinesLeft = sim.sim_get_vines_remaining(simHandle);
    const dmgLeft = sim.sim_get_damaged_remaining(simHandle);
    return {
      tick, stage, powerOn, driveOn, darkness, scrollX,
      wx, wy, dir, frame, moving, camRot,
      hasTarget, targetTx, targetTy,
      prompt, promptTx, promptTy, vinesLeft, dmgLeft,
    };
  }

  const devPanel = initDevPanel(cfg, {
    onResize: resizeCanvas,
    onStepOne: () => { sim.sim_step(simHandle, 0); },
    onInteract: () => { sim.sim_interact(simHandle); },
    onReset: () => { simHandle = simApi.sim_create(2188); },
  });

  function draw() {
    const s = snapshot();
    renderFrame(s, getTile, getOvergrown, getDamaged, getInteriorWallNw, getInteriorWallNe, getTileAction, cfg, hoverCell, viewW, viewH, dpr);
    const hTxt = hoverCell ? `hover=(${hoverCell.tx},${hoverCell.ty})` : "";
    devPanel.setReadout(`tick=${s.tick} rot=${camRot * 90}° stage=${s.stage} vines=${s.vinesLeft} dmg=${s.dmgLeft} pwr=${s.powerOn ? 1 : 0} ${hTxt}`);
    return s;
  }

  window.render_game_to_text = () => JSON.stringify(snapshot());
  window.rotateCamera = (delta = 1) => { camRot = ((camRot + delta) % 4 + 4) % 4; return draw(); };
  window.clickTile = (tx, ty) => { sim.sim_click(simHandle, tx, ty); return draw(); };
  window.advanceTime = (ms) => {
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < steps; i++) sim.sim_step(simHandle, 0);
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
    while (acc >= 16) {
      sim.sim_step(simHandle, 0);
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
