import { TILE_W, TILE_H, SLAB_H, worldToScreen } from "./iso.js";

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

  // Pre-bake dimmed prop sprites once at startup (eliminates expensive per-frame ctx.filter)
  const dimCore = bakeDimmed(assets.coreImg, 0.45, 0.35);
  const dimHelm = bakeDimmed(assets.helmImg, 0.5, 0.4);
  const dimLamp = bakeDimmed(assets.lampImg, 0.48, 0.35);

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
      const vig = ctx.createRadialGradient(
        w / 2, h / 2, rOuter * 0.25,
        w / 2, h / 2, rOuter
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, `rgba(4, 6, 10, ${vignetteAlpha.toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawDeckTile(getTile, tx, ty, tile, shakeY, w, h) {
    const { sx, sy } = worldToScreen(tx, ty, w, h);
    const y = sy + shakeY;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;

    const swVoid = getTile(tx, ty + 1) === TILE_VOID;
    const seVoid = getTile(tx + 1, ty) === TILE_VOID;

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

    const nwVoid = getTile(tx, ty - 1) === TILE_VOID;
    const neVoid = getTile(tx - 1, ty) === TILE_VOID;
    ctx.strokeStyle = "rgba(160, 172, 186, 0.16)";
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

  function drawIsoDebug(getTile, s, cfg, hoverCell, shakeY, w, h) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        const { sx, sy } = worldToScreen(tx, ty, w, h);
        const y = sy + shakeY;

        if (cfg.debugCollision && t !== TILE_VOID) {
          const walkable = t === TILE_HULL || t === TILE_MOSS || t === TILE_CONDUIT;
          ctx.fillStyle = walkable ? "rgba(70, 210, 130, 0.14)" : "rgba(240, 80, 80, 0.28)";
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx + hw, y + hh);
          ctx.lineTo(sx, y + TILE_H);
          ctx.lineTo(sx - hw, y + hh);
          ctx.closePath();
          ctx.fill();
        }
        if (cfg.debugGrid) {
          const isHover = hoverCell && hoverCell.tx === tx && hoverCell.ty === ty;
          ctx.strokeStyle = isHover ? "rgba(230, 237, 243, 0.9)" : (t === TILE_VOID ? "rgba(255,255,255,0.06)" : "rgba(139, 148, 158, 0.28)");
          ctx.lineWidth = isHover ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx + hw, y + hh);
          ctx.lineTo(sx, y + TILE_H);
          ctx.lineTo(sx - hw, y + hh);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
    if (cfg.debugAnchors) {
      const pts = [
        { label: `core d=8.0`, ...worldToScreen(4.5, 3.5, w, h) },
      ];
      if (s.stage > 0) {
        pts.push({ label: `player d=${(s.wx + s.wy).toFixed(1)}`, ...worldToScreen(s.wx, s.wy, w, h) });
      }
      ctx.font = "10px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left";
      for (const p of pts) {
        ctx.strokeStyle = "#c9d1d9";
        ctx.beginPath();
        ctx.moveTo(p.sx - 6, p.sy + shakeY);
        ctx.lineTo(p.sx + 6, p.sy + shakeY);
        ctx.moveTo(p.sx, p.sy + shakeY - 6);
        ctx.lineTo(p.sx, p.sy + shakeY + 6);
        ctx.stroke();
        ctx.fillStyle = "#e6edf3";
        ctx.fillText(p.label, p.sx + 8, p.sy + shakeY - 4);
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

  function drawDiamondOutline(tx, ty, strokeStyle, fillStyle, lineWidth, shakeY, w, h, inset = 0) {
    const { sx, sy } = worldToScreen(tx, ty, w, h);
    const y = sy + shakeY;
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

  return function render(s, getTile, getOvergrown, getDamaged, getInteriorWallNw, getInteriorWallNe, getTileAction, cfg, hoverCell, w, h, dpr = 1) {
    ensureLightSize(w, h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shakeAmp = cfg.driveShake / 10;
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * shakeAmp : 0;

    ctx.clearRect(0, 0, w, h);
    drawScrollingGround(s.scrollX, cfg.vignette / 100, w, h);

    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (t !== TILE_VOID) drawDeckTile(getTile, tx, ty, t, shakeY, w, h);
      }
    }

    // Subtle hover tile outline & active click-destination indicator
    if (hoverCell) {
      const ht = getTile(hoverCell.tx, hoverCell.ty);
      if (ht !== TILE_VOID) {
        const hAct = getTileAction(hoverCell.tx, hoverCell.ty);
        const hWalk = ht === TILE_HULL || ht === TILE_MOSS || ht === TILE_CONDUIT;
        if (hAct > 0) {
          drawDiamondOutline(hoverCell.tx, hoverCell.ty, "rgba(235, 242, 248, 0.58)", "rgba(235, 242, 248, 0.08)", 1.5, shakeY, w, h, 2);
        } else if (hWalk && s.stage > 0) {
          drawDiamondOutline(hoverCell.tx, hoverCell.ty, "rgba(210, 220, 230, 0.28)", "rgba(210, 220, 230, 0.05)", 1, shakeY, w, h, 2);
        }
      }
    }
    if (s.hasTarget) {
      const pulseInset = 10 + Math.sin(s.tick * 0.18) * 3;
      drawDiamondOutline(s.targetTx, s.targetTy, "rgba(230, 237, 243, 0.65)", "rgba(230, 237, 243, 0.08)", 1.25, shakeY, w, h, pulseInset);
    }

    let corePos = worldToScreen(2.5, 3.5, w, h);
    let podPos = worldToScreen(5.5, 2.5, w, h);
    let helmPos = worldToScreen(8.5, 3.5, w, h);
    const pPos = worldToScreen(s.wx, s.wy, w, h);

    const drawables = [];
    const lampLights = [];

    // Modular perimeter & interior hull framing:
    // - Back exterior edges (NE/NW) + interior partition walls (NW) get armored bulkhead panels
    // - Front exterior edges (SE/SW) get low industrial safety railings
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (t === TILE_VOID) continue;
        const { sx, sy } = worldToScreen(tx, ty, w, h);
        const y = sy + shakeY;
        const isDamaged = getDamaged(tx, ty) !== 0;
        const wallImg = isDamaged ? assets.hullWallDamagedImg : assets.hullWallImg;
        const railImg = isDamaged ? assets.hullRailDamagedImg : assets.hullRailImg;

        const neVoid = getTile(tx, ty - 1) === TILE_VOID;
        const neInterior = getInteriorWallNe(tx, ty);
        const nwVoid = getTile(tx - 1, ty) === TILE_VOID;
        const nwInterior = getInteriorWallNw(tx, ty);
        const seVoid = getTile(tx + 1, ty) === TILE_VOID;
        const swVoid = getTile(tx, ty + 1) === TILE_VOID;

        if (neVoid || neInterior) {
          const useImg = neInterior ? assets.hullWallImg : wallImg;
          drawables.push({
            depth: tx + ty - 0.15,
            draw: () => {
              const ww = 56, wh = 92;
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(useImg, sx - 4, y + 26 - wh, ww, wh);
            },
          });
        }
        if (nwVoid || nwInterior) {
          const useImg = nwInterior ? assets.hullWallImg : wallImg;
          drawables.push({
            depth: tx + ty - 0.15,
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
        if (seVoid) {
          drawables.push({
            depth: tx + ty + 1.15,
            draw: () => {
              const rw = 56, rh = 52;
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(railImg, sx - 4, y + TILE_H + 3 - rh, rw, rh);
            },
          });
        }
        if (swVoid) {
          drawables.push({
            depth: tx + ty + 1.15,
            draw: () => {
              const rw = 56, rh = 52;
              ctx.save();
              ctx.translate(sx - 24, y + TILE_H + 3 - rh);
              ctx.scale(-1, 1);
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(railImg, -rw / 2, 0, rw, rh);
              ctx.restore();
            },
          });
        }
      }
    }

    // Populate all modular ship props directly from Blood's tile grid + vine overlays on top
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        const ov = getOvergrown(tx, ty) !== 0;
        const pos = worldToScreen(tx + 0.5, ty + 0.5, w, h);
        const depth = tx + 0.5 + ty + 0.5;
        const flipVine = ((tx + ty) % 2) === 1;

        if (t === TILE_CORE) {
          corePos = pos;
          drawables.push({
            depth,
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
            depth,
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
            depth,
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
            depth,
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
            depth,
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
            depth,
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
            depth,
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
          lampLights.push({ sx: pos.sx - 8, sy: pos.sy - 62 + shakeY, dim: ov });
          drawables.push({
            depth,
            draw: () => {
              const lw = 38, lh = 100;
              ctx.fillStyle = "rgba(4, 6, 10, 0.5)";
              ctx.beginPath();
              ctx.ellipse(pos.sx, pos.sy + shakeY + 2, 16, 8, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage((s.powerOn && !ov) ? assets.lampImg : dimLamp, pos.sx - lw / 2 - 4, pos.sy + shakeY - lh + 10, lw, lh);
              if (ov) drawVineDrape(pos.sx - 2, pos.sy + shakeY - 46, 72, 74, flipVine);
            },
          });
        }
      }
    }

    if (s.stage > 0) {
      drawables.push({
        depth: s.wx + s.wy,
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
              (s.frame % 4) * cellW, s.dir * cellH, cellW, cellH,
              pPos.sx - drawW / 2, pPos.sy + shakeY - drawH + 4, drawW, drawH
            );
          } else {
            ctx.drawImage(
              assets.playerSheet,
              s.dir * cellW, 0, cellW, cellH,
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

    // Lighting & glow pass driven by dev panel config
    const coreRgb = hexToRgb(cfg.coreColor);
    const ambRgb = hexToRgb(cfg.ambientColor);
    const pulse = Math.sin(s.tick * 0.09) * 10;

    if (s.powerOn) {
      drawBloom(corePos.sx, corePos.sy - 26 + shakeY, cfg.coreRadius * 0.78 + pulse, coreRgb, cfg.coreBloom / 100);
      for (const lp of lampLights) {
        if (!lp.dim) drawBloom(lp.sx, lp.sy, 110, coreRgb, (cfg.coreBloom / 100) * 0.65);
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
          punchLight(lp.sx, lp.sy + 26, lp.dim ? 72 : 165, lp.dim ? 0.55 : 0.94);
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

    // F1 Iso debug overlays
    if (cfg.debugGrid || cfg.debugCollision || cfg.debugAnchors) {
      drawIsoDebug(getTile, s, cfg, hoverCell, shakeY, w, h);
    }
  };
}
