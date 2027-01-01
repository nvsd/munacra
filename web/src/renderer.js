import { TILE_W, TILE_H, SLAB_H, worldToScreen } from "./iso.js";

const WORLD_W = 10;
const WORLD_H = 8;

const TILE_VOID = 0;
const TILE_MOSS = 2;
const TILE_POD = 3;
const TILE_CORE = 4;
const TILE_LAMP = 5;
const TILE_VINES = 6;
const TILE_HELM = 7;

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext("2d");

  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = canvas.width;
  lightCanvas.height = canvas.height;
  const lctx = lightCanvas.getContext("2d");

  function punchLight(x, y, radius, alpha = 1) {
    const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(0.58, `rgba(0,0,0,${alpha * 0.72})`);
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
    const by = Math.round(y - 24 + bob);
    ctx.font = "bold 12px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(12, 14, 20, 0.88)";
    ctx.fillRect(bx - tw / 2 - 8, by - 14, tw + 16, 20);
    ctx.strokeStyle = "#f08a4b";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - tw / 2 - 8 + 0.5, by - 14 + 0.5, tw + 15, 19);
    ctx.fillStyle = "#ffe3c4";
    ctx.textAlign = "center";
    ctx.fillText(label, bx, by);
  }

  // Layer 1: Seamless scrolling dark ruined-Earth ground outside the hull
  function drawScrollingGround(scrollX) {
    const gImg = assets.groundImg;
    const gw = 384;
    const gh = 384;
    // Scroll smoothly along the 2:1 isometric forward direction (-2, -1)
    const ox = -((scrollX * 2) % gw);
    const oy = -((scrollX * 1) % gh);
    ctx.imageSmoothingEnabled = true;
    for (let y = oy - gh; y < canvas.height + gh; y += gh) {
      for (let x = ox - gw; x < canvas.width + gw; x += gw) {
        ctx.drawImage(gImg, x, y, gw, gh);
      }
    }
    // Subtle dark atmospheric vignette around outer wasteland
    const vig = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, 140,
      canvas.width / 2, canvas.height / 2, 560
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0.08)");
    vig.addColorStop(1, "rgba(4, 6, 10, 0.72)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Layer 2: Modular 2:1 isometric Nano Banana deck tile + chunky hull slab thickness
  function drawDeckTile(getTile, tx, ty, tile, shakeY) {
    const { sx, sy } = worldToScreen(tx, ty);
    const y = sy + shakeY;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;

    const swVoid = getTile(tx, ty + 1) === TILE_VOID;
    const seVoid = getTile(tx + 1, ty) === TILE_VOID;

    // Ground drop shadow under exposed outer hull edges
    if (swVoid || seVoid) {
      ctx.fillStyle = "rgba(3, 4, 8, 0.55)";
      ctx.beginPath();
      ctx.moveTo(sx, y + SLAB_H + 6);
      ctx.lineTo(sx + hw, y + hh + SLAB_H + 6);
      ctx.lineTo(sx, y + TILE_H + SLAB_H + 6);
      ctx.lineTo(sx - hw, y + hh + SLAB_H + 6);
      ctx.closePath();
      ctx.fill();
    }

    // Thick weathered steel hull underside (SW & SE exposed edges)
    if (swVoid) {
      ctx.beginPath();
      ctx.moveTo(sx - hw, y + hh);
      ctx.lineTo(sx, y + TILE_H);
      ctx.lineTo(sx, y + TILE_H + SLAB_H);
      ctx.lineTo(sx - hw, y + hh + SLAB_H);
      ctx.closePath();
      ctx.fillStyle = "#262930";
      ctx.fill();
      ctx.strokeStyle = "#12141a";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (seVoid) {
      ctx.beginPath();
      ctx.moveTo(sx + hw, y + hh);
      ctx.lineTo(sx, y + TILE_H);
      ctx.lineTo(sx, y + TILE_H + SLAB_H);
      ctx.lineTo(sx + hw, y + hh + SLAB_H);
      ctx.closePath();
      ctx.fillStyle = "#181b21";
      ctx.fill();
      ctx.strokeStyle = "#0c0e13";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Textured 2:1 isometric Nano Banana diamond tile (deterministic variant per tile)
    const variant = ((tx * 7 + ty * 13) & 3);
    const useMoss = tile === TILE_MOSS || tile === TILE_VINES;
    const img = useMoss ? assets.mossTiles[variant] : assets.hullTiles[variant];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, sx - hw, y, TILE_W, TILE_H);

    // Subtle crisp dark bevel along exposed NW/NE rim so hull reads clearly against wasteland
    const nwVoid = getTile(tx, ty - 1) === TILE_VOID;
    const neVoid = getTile(tx - 1, ty) === TILE_VOID;
    ctx.strokeStyle = "rgba(180, 140, 100, 0.22)";
    ctx.lineWidth = 1;
    if (nwVoid) {
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + hw, y + hh);
      ctx.stroke();
    }
    if (neVoid) {
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx - hw, y + hh);
      ctx.stroke();
    }
  }

  return function render(s, getTile) {
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * 1.2 : 0;

    // 1. Scrolling ruined Earth outside the ship
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawScrollingGround(s.scrollX);

    // Rear thruster glow when underway
    if (s.driveOn) {
      const rear = worldToScreen(1.0, 3.5);
      const fl = Math.sin(s.tick * 0.35) * 14;
      drawBloom(rear.sx - 24, rear.sy + shakeY, 76 + fl, "rgba(110, 230, 255, 0.72)", "rgba(35, 130, 210, 0)");
    }

    // 2. Modular 2:1 isometric ship deck (painter's order back-to-front)
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (t !== TILE_VOID) {
          drawDeckTile(getTile, tx, ty, t, shakeY);
        }
      }
    }

    // 3. True isometric depth sorting (wx + wy) for cut-out Core Reactor + Player!
    const corePos = worldToScreen(4.5, 3.5);
    const pPos = worldToScreen(s.wx, s.wy);

    const drawables = [
      {
        // Core Reactor anchored at bottom-center feet (4.5, 3.5)
        depth: 4.5 + 3.5,
        draw: () => {
          const cw = 104;
          const ch = 121;
          // Ground contact shadow beneath reactor
          ctx.fillStyle = "rgba(4, 6, 10, 0.62)";
          ctx.beginPath();
          ctx.ellipse(corePos.sx, corePos.sy + shakeY + 4, 42, 20, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          if (!s.powerOn) ctx.filter = "brightness(0.45) saturate(0.35)";
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(assets.coreImg, corePos.sx - cw / 2, corePos.sy + shakeY - ch + 22, cw, ch);
          ctx.restore();
        },
      },
    ];

    if (s.stage > 0) {
      drawables.push({
        depth: s.wx + s.wy,
        draw: () => {
          const cellW = 96;
          const cellH = 108;
          const drawW = 74;
          const drawH = 84;
          const bob = s.moving ? Math.abs(Math.sin(s.tick * 0.28)) * -4 : Math.sin(s.tick * 0.06) * 0.8;
          const tilt = s.moving ? Math.sin(s.tick * 0.28) * 0.045 : 0;

          ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
          ctx.beginPath();
          ctx.ellipse(pPos.sx, pPos.sy + shakeY - 1, 15, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(pPos.sx, pPos.sy + shakeY + bob);
          ctx.rotate(tilt);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(
            assets.playerSheet,
            s.dir * cellW, 0, cellW, cellH,
            -drawW / 2, -drawH + 4, drawW, drawH
          );
          ctx.restore();
        },
      });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // 4. Unified REPLACED-style lighting pass (glues tiles + props + player together!)
    const nm = s.darkness / 1000;
    const pulse = Math.sin(s.tick * 0.09) * 10;

    if (s.powerOn) {
      drawBloom(corePos.sx, corePos.sy - 26 + shakeY, 210 + pulse, "rgba(255, 178, 78, 0.28)", "rgba(230, 100, 35, 0)");
    }

    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    const darkAlpha = s.powerOn ? (0.38 + nm * 0.56) : (0.68 + nm * 0.24);
    lctx.fillStyle = s.powerOn
      ? `rgba(4, 6, 12, ${darkAlpha.toFixed(2)})`
      : `rgba(5, 10, 18, ${darkAlpha.toFixed(2)})`;
    lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    lctx.globalCompositeOperation = "destination-out";
    const podPos = worldToScreen(2.5, 3.5);
    punchLight(podPos.sx, podPos.sy - 10 + shakeY, 92, 0.8);
    if (s.stage > 0) {
      punchLight(pPos.sx, pPos.sy - 28 + shakeY, s.powerOn ? 115 : 135, 0.94);
    }
    if (s.powerOn) {
      punchLight(corePos.sx, corePos.sy - 22 + shakeY, 290 + pulse, 1.0);
    }
    ctx.drawImage(lightCanvas, 0, 0);

    // 5. Diagonal rain streaks & warm core embers
    ctx.fillStyle = "rgba(185, 210, 225, 0.16)";
    for (let i = 0; i < 60; i++) {
      const rx = ((i * 71 + s.tick * 4) % (canvas.width + 40)) - 20;
      const ry = ((i * 47 + s.tick * 11) % (canvas.height + 40)) - 20;
      ctx.fillRect(rx, ry, 1, 12);
    }
    if (s.powerOn) {
      for (let i = 0; i < 8; i++) {
        const ex = corePos.sx - 12 + ((i * 19 + Math.sin(s.tick * 0.05 + i) * 14) % 24);
        const ey = corePos.sy - 24 - ((s.tick * 1.1 + i * 23) % 72);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 210, 110, 0.85)" : "rgba(240, 120, 48, 0.72)";
        ctx.fillRect(Math.floor(ex), Math.floor(ey), 2, 2);
      }
    }

    // 6. Floating in-world interact markers aligned to real tile positions
    if (s.prompt === 1) drawWorldMarker(podPos.sx, podPos.sy - 20, "[E] Wake Up", s.tick);
    else if (s.prompt === 2) drawWorldMarker(corePos.sx, corePos.sy - 88, "[E] Restart 2188 Core", s.tick);
    else if (s.prompt === 3) {
      const vp = worldToScreen(6.5, 3.5);
      drawWorldMarker(vp.sx, vp.sy - 20, "[E] Clear Vines", s.tick);
    } else if (s.prompt === 4) {
      const hp = worldToScreen(7.5, 3.5);
      drawWorldMarker(hp.sx, hp.sy - 20, "[E] Engage Drive", s.tick);
    }
  };
}
