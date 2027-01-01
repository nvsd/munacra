import { TILE_W, TILE_H, SLAB_H, CAM_DIRS, worldToScreen, camDepth } from "./iso.js";

const WORLD_W = 12;
const WORLD_H = 9;

const TILE_VOID = 0;
const TILE_HULL = 1;
const TILE_MOSS = 2;
const TILE_POD = 3;
const TILE_CORE = 4;
const TILE_LAMP = 5;
const TILE_VINES = 6;
const TILE_HELM = 7;
const TILE_CONDUIT = 8;
const TILE_COT = 9;
const TILE_KITCHEN = 10;
const TILE_LOCKER = 11;
const TILE_BATHROOM = 12;

// Rotate 4-way screen-aligned character facing (0=down, 1=left, 2=right, 3=up) by 90° CW steps
const DIR_CW = [1, 3, 0, 2];
function rotateDir(dir, rot) {
  let d = dir;
  const r = ((rot % 4) + 4) % 4;
  for (let i = 0; i < r; i++) d = DIR_CW[d];
  return d;
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function bakeDimmed(img, brightness, saturate) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const g = c.getContext("2d");
  g.filter = `brightness(${brightness}) saturate(${saturate})`;
  g.drawImage(img, 0, 0);
  return c;
}

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext("2d");
  const lightCanvas = document.createElement("canvas");
  const lctx = lightCanvas.getContext("2d");

  // Pre-bake dimmed prop sprites once at startup (zero per-frame ctx.filter)
  const dimCore = bakeDimmed(assets.coreImg, 0.45, 0.35);
  const dimHelm = bakeDimmed(assets.helmImg, 0.5, 0.4);
  const dimLamp = bakeDimmed(assets.lampImg, 0.42, 0.25);

  const LIGHT_SCALE = 0.25;
  function ensureLightSize(w, h) {
    const lw = Math.max(64, Math.floor(w * LIGHT_SCALE));
    const lh = Math.max(64, Math.floor(h * LIGHT_SCALE));
    if (lightCanvas.width !== lw || lightCanvas.height !== lh) {
      lightCanvas.width = lw;
      lightCanvas.height = lh;
    }
  }

  function punchLight(x, y, radius, alpha = 1) {
    if (radius <= 1) return;
    const sx = x * LIGHT_SCALE;
    const sy = y * LIGHT_SCALE;
    const sr = radius * LIGHT_SCALE;
    const g = lctx.createRadialGradient(sx, sy, sr * 0.12, sx, sy, sr);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(0.58, `rgba(0,0,0,${alpha * 0.72})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, sr, 0, Math.PI * 2);
    lctx.fill();
  }

  function drawBloom(x, y, radius, rgb, alpha) {
    if (radius <= 1 || alpha <= 0.005) return;
    const [r, g, b] = rgb;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, radius);
    grad.addColorStop(0, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScrollingGround(scrollX, vignetteAlpha, w, h) {
    const gImg = assets.groundImg;
    const gw = 384;
    const gh = 384;
    const ox = -((scrollX * 2) % gw);
    const oy = -((scrollX * 1) % gh);
    ctx.imageSmoothingEnabled = true;
    for (let y = oy - gh; y < h + gh; y += gh) {
      for (let x = ox - gw; x < w + gw; x += gw) {
        ctx.drawImage(gImg, x, y, gw, gh);
      }
    }
    if (vignetteAlpha > 0.01) {
      const rOuter = Math.hypot(w, h) * 0.55;
      const vig = ctx.createRadialGradient(w / 2, h / 2, rOuter * 0.25, w / 2, h / 2, rOuter);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, `rgba(4, 6, 10, ${vignetteAlpha.toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Sims-style low cutaway wall stub along a front-facing edge (SE or SW)
  function drawCutawayWall(x1, y1, x2, y2, damaged) {
    const stubH = damaged ? 7 : 13;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2, y2 - stubH);
    ctx.lineTo(x1, y1 - stubH);
    ctx.closePath();
    ctx.fillStyle = damaged ? "#2e2824" : "#252930";
    ctx.fill();
    ctx.strokeStyle = "#11141a";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp top bevel cap (classic Sims cutaway cross-section line)
    ctx.beginPath();
    ctx.moveTo(x1, y1 - stubH);
    ctx.lineTo(x2, y2 - stubH);
    ctx.strokeStyle = damaged ? "rgba(180, 140, 95, 0.42)" : "rgba(165, 178, 192, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawDeckTile(getTile, tx, ty, tile, shakeY, w, h, rot) {
    const pos = worldToScreen(tx + 0.5, ty + 0.5, w, h, rot);
    const sx = pos.sx;
    const y = pos.sy - TILE_H / 2 + shakeY;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const dirs = CAM_DIRS[rot];

    const swVoid = getTile(tx + dirs.sw[0], ty + dirs.sw[1]) === TILE_VOID;
    const seVoid = getTile(tx + dirs.se[0], ty + dirs.se[1]) === TILE_VOID;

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

    const variant = (tx * 7 + ty * 13) & 3;
    const useMoss = tile === TILE_MOSS || tile === TILE_VINES;
    const img = useMoss ? assets.mossTiles[variant] : assets.hullTiles[variant];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, sx - hw, y, TILE_W, TILE_H);
  }

  function drawDiamondOutline(tx, ty, strokeStyle, fillStyle, lineWidth, shakeY, w, h, rot, inset = 0) {
    const pos = worldToScreen(tx + 0.5, ty + 0.5, w, h, rot);
    const sx = pos.sx;
    const y = pos.sy - TILE_H / 2 + shakeY;
    const hw = TILE_W / 2 - inset * 2;
    const hh = TILE_H / 2 - inset;
    if (hw <= 2 || hh <= 1) return;
    ctx.beginPath();
    ctx.moveTo(sx, y + inset);
    ctx.lineTo(sx + hw, y + TILE_H / 2);
    ctx.lineTo(sx, y + TILE_H - inset);
    ctx.lineTo(sx - hw, y + TILE_H / 2);
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawIsoDebug(getTile, s, cfg, hoverCell, shakeY, w, h, rot) {
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (cfg.debugCollision && t !== TILE_VOID) {
          const walkable = t === TILE_HULL || t === TILE_MOSS || t === TILE_CONDUIT || t === TILE_LAMP;
          drawDiamondOutline(tx, ty, null, walkable ? "rgba(70, 210, 130, 0.14)" : "rgba(240, 80, 80, 0.28)", 0, shakeY, w, h, rot, 0);
        }
        if (cfg.debugGrid) {
          const isHover = hoverCell && hoverCell.tx === tx && hoverCell.ty === ty;
          drawDiamondOutline(
            tx, ty,
            isHover ? "rgba(230, 237, 243, 0.9)" : (t === TILE_VOID ? "rgba(255,255,255,0.06)" : "rgba(139, 148, 158, 0.28)"),
            null, isHover ? 1.5 : 1, shakeY, w, h, rot, 0
          );
        }
      }
    }
  }

  function drawVineDrape(cx, cy, vw, vh, flipX = false) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flipX) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(assets.vinesImg, -vw / 2, -vh / 2, vw, vh);
    ctx.restore();
  }

  // Checks if there is an interior wall between adjacent tiles (ax,ay) and (bx,by)
  function hasInteriorBetween(getInteriorWallNw, getInteriorWallNe, ax, ay, bx, by) {
    if (ay === by) {
      if (bx === ax + 1) return getInteriorWallNw(bx, ay);
      if (ax === bx + 1) return getInteriorWallNw(ax, ay);
    }
    if (ax === bx) {
      if (by === ay + 1) return getInteriorWallNe(ax, by);
      if (ay === by + 1) return getInteriorWallNe(ax, ay);
    }
    return false;
  }

  return function render(s, getTile, getOvergrown, getDamaged, getInteriorWallNw, getInteriorWallNe, getTileAction, cfg, hoverCell, w, h, dpr = 1) {
    const rot = s.camRot || 0;
    const dirs = CAM_DIRS[rot];
    ensureLightSize(w, h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shakeAmp = cfg.driveShake / 10;
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * shakeAmp : 0;

    ctx.clearRect(0, 0, w, h);
    drawScrollingGround(s.scrollX, cfg.vignette / 100, w, h);

    // Draw deck tiles sorted back-to-front in current camera rotation
    const deckTiles = [];
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (t !== TILE_VOID) deckTiles.push({ tx, ty, t, d: camDepth(tx + 0.5, ty + 0.5, rot) });
      }
    }
    deckTiles.sort((a, b) => a.d - b.d);
    for (const dt of deckTiles) {
      drawDeckTile(getTile, dt.tx, dt.ty, dt.t, shakeY, w, h, rot);
    }

    // Subtle hover tile outline & active click-destination indicator
    if (hoverCell) {
      const ht = getTile(hoverCell.tx, hoverCell.ty);
      if (ht !== TILE_VOID) {
        const hAct = getTileAction(hoverCell.tx, hoverCell.ty);
        const hWalk = ht === TILE_HULL || ht === TILE_MOSS || ht === TILE_CONDUIT || ht === TILE_LAMP;
        if (hAct > 0) {
          drawDiamondOutline(hoverCell.tx, hoverCell.ty, "rgba(235, 242, 248, 0.58)", "rgba(235, 242, 248, 0.08)", 1.5, shakeY, w, h, rot, 2);
        } else if (hWalk && s.stage > 0) {
          drawDiamondOutline(hoverCell.tx, hoverCell.ty, "rgba(210, 220, 230, 0.28)", "rgba(210, 220, 230, 0.05)", 1, shakeY, w, h, rot, 2);
        }
      }
    }
    if (s.hasTarget) {
      const pulseInset = 10 + Math.sin(s.tick * 0.18) * 3;
      drawDiamondOutline(s.targetTx, s.targetTy, "rgba(230, 237, 243, 0.65)", "rgba(230, 237, 243, 0.08)", 1.25, shakeY, w, h, rot, pulseInset);
    }

    let corePos = worldToScreen(3.5, 2.5, w, h, rot);
    let podPos = worldToScreen(1.5, 4.5, w, h, rot);
    let helmPos = worldToScreen(8.5, 3.5, w, h, rot);
    const pPos = worldToScreen(s.wx, s.wy, w, h, rot);

    const drawables = [];
    const lampLights = [];

    // Sims-style walls:
    // - Back-facing edges (camNE, camNW) render FULL-HEIGHT armored bulkheads
    // - Front-facing edges (camSE, camSW) automatically CUT AWAY to low Sims wall stubs
    for (const dt of deckTiles) {
      const { tx, ty, d } = dt;
      const center = worldToScreen(tx + 0.5, ty + 0.5, w, h, rot);
      const sx = center.sx;
      const y = center.sy - TILE_H / 2 + shakeY;
      const hw = TILE_W / 2;
      const hh = TILE_H / 2;
      const isDamaged = getDamaged(tx, ty) !== 0;

      const neNx = tx + dirs.ne[0], neNy = ty + dirs.ne[1];
      const nwNx = tx + dirs.nw[0], nwNy = ty + dirs.nw[1];
      const seNx = tx + dirs.se[0], seNy = ty + dirs.se[1];
      const swNx = tx + dirs.sw[0], swNy = ty + dirs.sw[1];

      const neExt = getTile(neNx, neNy) === TILE_VOID;
      const neInt = !neExt && hasInteriorBetween(getInteriorWallNw, getInteriorWallNe, tx, ty, neNx, neNy);
      const nwExt = getTile(nwNx, nwNy) === TILE_VOID;
      const nwInt = !nwExt && hasInteriorBetween(getInteriorWallNw, getInteriorWallNe, tx, ty, nwNx, nwNy);
      const seExt = getTile(seNx, seNy) === TILE_VOID;
      const swExt = getTile(swNx, swNy) === TILE_VOID;

      if (neExt || neInt) {
        const useImg = (neExt && isDamaged) ? assets.hullWallDamagedImg : assets.hullWallImg;
        drawables.push({
          depth: d - 0.52,
          draw: () => {
            const ww = 56, wh = 92;
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(useImg, sx - 4, y + 26 - wh, ww, wh);
          },
        });
      }
      if (nwExt || nwInt) {
        const useImg = (nwExt && isDamaged) ? assets.hullWallDamagedImg : assets.hullWallImg;
        drawables.push({
          depth: d - 0.52,
          draw: () => {
            const ww = 56, wh = 92;
            ctx.save();
            ctx.translate(sx - 24, y + 26 - wh);
            ctx.scale(-1, 1);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(useImg, -ww / 2, 0, ww, wh);
            ctx.restore();
          },
        });
      }
      if (seExt) {
        drawables.push({
          depth: d + 0.52,
          draw: () => drawCutawayWall(sx + hw, y + hh, sx, y + TILE_H, isDamaged),
        });
      }
      if (swExt) {
        drawables.push({
          depth: d + 0.52,
          draw: () => drawCutawayWall(sx - hw, y + hh, sx, y + TILE_H, isDamaged),
        });
      }
    }

    // Populate all modular ship props & wall-mounted bulkhead lights
    for (const dt of deckTiles) {
      const { tx, ty, t, d } = dt;
      const ov = getOvergrown(tx, ty) !== 0;
      const pos = worldToScreen(tx + 0.5, ty + 0.5, w, h, rot);
      const flipVine = ((tx + ty) % 2) === 1;

      if (t === TILE_CORE) {
        corePos = pos;
        drawables.push({
          depth: d,
          draw: () => {
            const cw = 104, ch = 121;
            ctx.fillStyle = "rgba(4, 6, 10, 0.62)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 4, 42, 20, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(s.powerOn ? assets.coreImg : dimCore, pos.sx - cw / 2, pos.sy + shakeY - ch + 22, cw, ch);
            if (ov) drawVineDrape(pos.sx, pos.sy + shakeY - 40, 126, 116, false);
          },
        });
      } else if (t === TILE_POD) {
        podPos = pos;
        drawables.push({
          depth: d,
          draw: () => {
            const pw = 66, ph = 117;
            ctx.fillStyle = "rgba(4, 6, 10, 0.58)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 4, 28, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(assets.podImg, pos.sx - pw / 2 + 4, pos.sy + shakeY - ph + 16, pw, ph);
            if (ov) drawVineDrape(pos.sx, pos.sy + shakeY - 36, 92, 92, flipVine);
          },
        });
      } else if (t === TILE_COT) {
        drawables.push({
          depth: d,
          draw: () => {
            const cw = 96, ch = 66;
            ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 4, 38, 17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(assets.cotImg, pos.sx - cw / 2 + 2, pos.sy + shakeY - ch + 20, cw, ch);
          },
        });
      } else if (t === TILE_KITCHEN) {
        drawables.push({
          depth: d,
          draw: () => {
            const kw = 94, kh = 103;
            ctx.fillStyle = "rgba(4, 6, 10, 0.55)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 5, 38, 17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(assets.kitchenImg, pos.sx - kw / 2 + 4, pos.sy + shakeY - kh + 22, kw, kh);
          },
        });
      } else if (t === TILE_LOCKER) {
        drawables.push({
          depth: d,
          draw: () => {
            const lw = 56, lh = 101;
            ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 3, 24, 11, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(assets.lockerImg, pos.sx - lw / 2 + 4, pos.sy + shakeY - lh + 16, lw, lh);
          },
        });
      } else if (t === TILE_BATHROOM) {
        drawables.push({
          depth: d,
          draw: () => {
            const bw = 72, bh = 100;
            ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 4, 28, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(assets.bathroomImg, pos.sx - bw / 2 + 2, pos.sy + shakeY - bh + 20, bw, bh);
          },
        });
      } else if (t === TILE_HELM) {
        helmPos = pos;
        drawables.push({
          depth: d,
          draw: () => {
            const hw = 104, hh = 94;
            ctx.fillStyle = "rgba(4, 6, 10, 0.58)";
            ctx.beginPath();
            ctx.ellipse(pos.sx, pos.sy + shakeY + 5, 40, 18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(s.powerOn ? assets.helmImg : dimHelm, pos.sx - hw / 2, pos.sy + shakeY - hh + 24, hw, hh);
            if (ov) drawVineDrape(pos.sx, pos.sy + shakeY - 26, 116, 104, true);
          },
        });
      } else if (t === TILE_LAMP) {
        // Wall-mounted bulkhead sconce on the tile's world-NE wall (y - 1):
        // Renders on the full wall when that wall is currently back-facing (rot 0 = camNE, rot 3 = camNW)
        lampLights.push({ sx: pos.sx + 10, sy: pos.sy - 48 + shakeY, dim: ov });
        if (rot === 0 || rot === 3) {
          const flipSconce = rot === 3;
          const wallOffX = flipSconce ? -22 : 22;
          const wallOffY = -58;
          drawables.push({
            depth: d - 0.45,
            draw: () => {
              const sw = 28, sh = 27;
              ctx.save();
              ctx.translate(pos.sx + wallOffX, pos.sy + shakeY + wallOffY);
              if (flipSconce) ctx.scale(-1, 1);
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage((s.powerOn && !ov) ? assets.lampImg : dimLamp, -sw / 2, -sh / 2, sw, sh);
              ctx.restore();
              if (ov) drawVineDrape(pos.sx + wallOffX, pos.sy + shakeY + wallOffY + 6, 46, 48, flipVine);
            },
          });
        }
      }
    }

    if (s.stage > 0) {
      const pDepth = camDepth(s.wx, s.wy, rot);
      const pDir = rotateDir(s.dir, rot);
      drawables.push({
        depth: pDepth,
        draw: () => {
          const cellW = 96;
          const cellH = 108;
          const drawW = 74;
          const drawH = 84;
          const breath = s.moving ? 0 : Math.sin(s.tick * 0.06) * 0.7;

          ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
          ctx.beginPath();
          ctx.ellipse(pPos.sx, pPos.sy + shakeY - 1, s.moving ? 18 : 15, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.imageSmoothingEnabled = true;
          if (s.moving) {
            ctx.drawImage(
              assets.playerWalk,
              (s.frame % 4) * cellW, pDir * cellH, cellW, cellH,
              pPos.sx - drawW / 2, pPos.sy + shakeY - drawH + 4, drawW, drawH
            );
          } else {
            ctx.drawImage(
              assets.playerSheet,
              pDir * cellW, 0, cellW, cellH,
              pPos.sx - drawW / 2, pPos.sy + shakeY + breath - drawH + 4, drawW, drawH
            );
          }
        },
      });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // Fog / drifting mist layer
    if (cfg.fog > 0) {
      const fogAlpha = (cfg.fog / 100) * 0.26;
      const drift = (s.tick * 0.35) % w;
      ctx.fillStyle = `rgba(130, 155, 165, ${fogAlpha.toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const fx = ((i * 290 - drift) % (w + 260) + (w + 260)) % (w + 260) - 130;
        const fy = 40 + i * (h * 0.22);
        ctx.beginPath();
        ctx.ellipse(fx, fy, 160, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Lighting & glow pass
    const coreRgb = hexToRgb(cfg.coreColor);
    const ambRgb = hexToRgb(cfg.ambientColor);
    const pulse = Math.sin(s.tick * 0.09) * 10;

    if (s.powerOn) {
      drawBloom(corePos.sx, corePos.sy - 26 + shakeY, cfg.coreRadius * 0.78 + pulse, coreRgb, cfg.coreBloom / 100);
      for (const lp of lampLights) {
        if (!lp.dim) drawBloom(lp.sx, lp.sy, 115, coreRgb, (cfg.coreBloom / 100) * 0.7);
      }
    }

    const darkFraction = cfg.overrideDarkness ? (cfg.darkness / 100) : (s.darkness / 1000);
    if (darkFraction > 0.01) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      lctx.fillStyle = `rgba(${ambRgb[0]},${ambRgb[1]},${ambRgb[2]},${(darkFraction * 0.96).toFixed(2)})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lctx.globalCompositeOperation = "destination-out";
      punchLight(podPos.sx, podPos.sy - 10 + shakeY, 108, 0.85);
      if (s.stage > 0) {
        punchLight(pPos.sx, pPos.sy - 28 + shakeY, cfg.lanternRadius, 0.94);
      }
      if (s.powerOn) {
        punchLight(corePos.sx, corePos.sy - 22 + shakeY, cfg.coreRadius + pulse, 1.0);
        for (const lp of lampLights) {
          punchLight(lp.sx, lp.sy + 26, lp.dim ? 72 : 175, lp.dim ? 0.55 : 0.95);
        }
        punchLight(helmPos.sx, helmPos.sy - 18 + shakeY, 125, 0.85);
      }
      ctx.drawImage(lightCanvas, 0, 0, w, h);
    }

    // Weather: configurable rain streaks & rising core embers
    if (cfg.rainCount > 0 && cfg.rainAlpha > 0) {
      ctx.strokeStyle = `rgba(185, 210, 225, ${(cfg.rainAlpha / 100).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < cfg.rainCount; i++) {
        const rx = ((i * 71 + s.tick * (cfg.rainWind * 1.5)) % (w + 60) + (w + 60)) % (w + 60) - 30;
        const ry = ((i * 47 + s.tick * cfg.rainSpeed) % (h + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + cfg.rainWind * 2, ry + 12);
      }
      ctx.stroke();
    }

    if (s.powerOn && cfg.embers > 0) {
      for (let i = 0; i < cfg.embers; i++) {
        const ex = corePos.sx - 16 + ((i * 19 + Math.sin(s.tick * 0.05 + i) * 16) % 32);
        const ey = corePos.sy - 24 - ((s.tick * 1.1 + i * 23) % 76);
        ctx.fillStyle = i % 2 === 0 ? `rgba(${coreRgb[0]},${coreRgb[1]},${coreRgb[2]},0.88)` : "rgba(255, 232, 160, 0.8)";
        ctx.fillRect(Math.floor(ex), Math.floor(ey), 2, 2);
      }
    }

    if (cfg.debugGrid || cfg.debugCollision || cfg.debugAnchors) {
      drawIsoDebug(getTile, s, cfg, hoverCell, shakeY, w, h, rot);
    }
  };
}
