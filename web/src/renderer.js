import { TILE_W, TILE_H, SLAB_H, worldToScreen } from "./iso.js";

const WORLD_W = 10;
const WORLD_H = 8;

const TILE_VOID = 0;
const TILE_HULL = 1;
const TILE_MOSS = 2;
const TILE_VINES = 6;
const TILE_CONDUIT = 8;

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext("2d");
  const lightCanvas = document.createElement("canvas");
  const lctx = lightCanvas.getContext("2d");

  function ensureLightSize() {
    if (lightCanvas.width !== canvas.width || lightCanvas.height !== canvas.height) {
      lightCanvas.width = canvas.width;
      lightCanvas.height = canvas.height;
    }
  }

  function punchLight(x, y, radius, alpha = 1) {
    if (radius <= 1) return;
    const g = lctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(0.58, `rgba(0,0,0,${alpha * 0.72})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, radius, 0, Math.PI * 2);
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

  function drawWorldMarker(x, y, label, tick) {
    const bob = Math.round(Math.sin(tick * 0.08) * 3);
    const bx = Math.round(x);
    const by = Math.round(y - 24 + bob);
    ctx.font = "bold 11px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(10, 12, 18, 0.88)";
    ctx.fillRect(bx - tw / 2 - 7, by - 13, tw + 14, 18);
    ctx.strokeStyle = "#d9823b";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - tw / 2 - 7 + 0.5, by - 13 + 0.5, tw + 13, 17);
    ctx.fillStyle = "#ffe3c4";
    ctx.textAlign = "center";
    ctx.fillText(label, bx, by);
  }

  function drawScrollingGround(scrollX, vignetteAlpha) {
    const gImg = assets.groundImg;
    const gw = 384;
    const gh = 384;
    const ox = -((scrollX * 2) % gw);
    const oy = -((scrollX * 1) % gh);
    ctx.imageSmoothingEnabled = true;
    for (let y = oy - gh; y < canvas.height + gh; y += gh) {
      for (let x = ox - gw; x < canvas.width + gw; x += gw) {
        ctx.drawImage(gImg, x, y, gw, gh);
      }
    }
    if (vignetteAlpha > 0.01) {
      const rOuter = Math.hypot(canvas.width, canvas.height) * 0.55;
      const vig = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, rOuter * 0.25,
        canvas.width / 2, canvas.height / 2, rOuter
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, `rgba(4, 6, 10, ${vignetteAlpha.toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function drawDeckTile(getTile, tx, ty, tile, shakeY) {
    const { sx, sy } = worldToScreen(tx, ty, canvas.width, canvas.height);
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

  function drawIsoDebug(getTile, s, cfg, hoverCell, shakeY) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        const { sx, sy } = worldToScreen(tx, ty, canvas.width, canvas.height);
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
          ctx.strokeStyle = isHover ? "rgba(255, 210, 110, 0.9)" : (t === TILE_VOID ? "rgba(255,255,255,0.06)" : "rgba(120, 220, 255, 0.28)");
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
        { label: `core d=8.0`, ...worldToScreen(4.5, 3.5, canvas.width, canvas.height) },
      ];
      if (s.stage > 0) {
        pts.push({ label: `player d=${(s.wx + s.wy).toFixed(1)}`, ...worldToScreen(s.wx, s.wy, canvas.width, canvas.height) });
      }
      ctx.font = "10px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left";
      for (const p of pts) {
        ctx.strokeStyle = "#ffd166";
        ctx.beginPath();
        ctx.moveTo(p.sx - 6, p.sy + shakeY);
        ctx.lineTo(p.sx + 6, p.sy + shakeY);
        ctx.moveTo(p.sx, p.sy + shakeY - 6);
        ctx.lineTo(p.sx, p.sy + shakeY + 6);
        ctx.stroke();
        ctx.fillStyle = "#ffd166";
        ctx.fillText(p.label, p.sx + 8, p.sy + shakeY - 4);
      }
    }
  }

  return function render(s, getTile, cfg, hoverCell) {
    ensureLightSize();
    const shakeAmp = cfg.driveShake / 10;
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * shakeAmp : 0;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawScrollingGround(s.scrollX, cfg.vignette / 100);

    if (s.driveOn) {
      const rear = worldToScreen(1.0, 3.5, canvas.width, canvas.height);
      const fl = Math.sin(s.tick * 0.35) * 14;
      drawBloom(rear.sx - 24, rear.sy + shakeY, 76 + fl, [110, 230, 255], 0.7);
    }

    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        const t = getTile(tx, ty);
        if (t !== TILE_VOID) drawDeckTile(getTile, tx, ty, t, shakeY);
      }
    }

    const corePos = worldToScreen(4.5, 3.5, canvas.width, canvas.height);
    const pPos = worldToScreen(s.wx, s.wy, canvas.width, canvas.height);

    const drawables = [
      {
        depth: 4.5 + 3.5,
        draw: () => {
          const cw = 104;
          const ch = 121;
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

    // Fog / drifting mist layer
    if (cfg.fog > 0) {
      const fogAlpha = (cfg.fog / 100) * 0.26;
      const drift = (s.tick * 0.35) % canvas.width;
      ctx.fillStyle = `rgba(130, 155, 165, ${fogAlpha.toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const fx = ((i * 290 - drift) % (canvas.width + 260) + (canvas.width + 260)) % (canvas.width + 260) - 130;
        const fy = 40 + i * (canvas.height * 0.22);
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
    }

    const darkFraction = cfg.overrideDarkness ? (cfg.darkness / 100) : (s.darkness / 1000);
    if (darkFraction > 0.01) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      lctx.fillStyle = `rgba(${ambRgb[0]},${ambRgb[1]},${ambRgb[2]},${(darkFraction * 0.96).toFixed(2)})`;
      lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lctx.globalCompositeOperation = "destination-out";
      const podPos = worldToScreen(2.5, 3.5, canvas.width, canvas.height);
      punchLight(podPos.sx, podPos.sy - 10 + shakeY, 92, 0.8);
      if (s.stage > 0) {
        punchLight(pPos.sx, pPos.sy - 28 + shakeY, cfg.lanternRadius, 0.94);
      }
      if (s.powerOn) {
        punchLight(corePos.sx, corePos.sy - 22 + shakeY, cfg.coreRadius + pulse, 1.0);
      }
      ctx.drawImage(lightCanvas, 0, 0);
    }

    // Weather: configurable rain streaks & rising core embers
    if (cfg.rainCount > 0 && cfg.rainAlpha > 0) {
      ctx.strokeStyle = `rgba(185, 210, 225, ${(cfg.rainAlpha / 100).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < cfg.rainCount; i++) {
        const rx = ((i * 71 + s.tick * (cfg.rainWind * 1.5)) % (canvas.width + 60) + (canvas.width + 60)) % (canvas.width + 60) - 30;
        const ry = ((i * 47 + s.tick * cfg.rainSpeed) % (canvas.height + 40)) - 20;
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
      drawIsoDebug(getTile, s, cfg, hoverCell, shakeY);
    }

    // Minimal in-world interact prompt
    const podPos = worldToScreen(2.5, 3.5, canvas.width, canvas.height);
    if (s.prompt === 1) drawWorldMarker(podPos.sx, podPos.sy - 20, "[E] Wake Up", s.tick);
    else if (s.prompt === 2) drawWorldMarker(corePos.sx, corePos.sy - 88, "[E] Restart Core", s.tick);
    else if (s.prompt === 3) {
      const vp = worldToScreen(6.5, 3.5, canvas.width, canvas.height);
      drawWorldMarker(vp.sx, vp.sy - 20, "[E] Clear Vines", s.tick);
    } else if (s.prompt === 4) {
      const hp = worldToScreen(7.5, 3.5, canvas.width, canvas.height);
      drawWorldMarker(hp.sx, hp.sy - 20, "[E] Engage Drive", s.tick);
    }
  };
}
