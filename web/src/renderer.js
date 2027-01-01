import { worldToScreen } from "./iso.js";

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext("2d");

  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = canvas.width;
  lightCanvas.height = canvas.height;
  const lctx = lightCanvas.getContext("2d");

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

  return function render(s) {
    const shakeY = s.driveOn ? Math.sin(s.tick * 0.45) * 1.2 : 0;

    // 1. Ship environment plate
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(assets.shipImg, 0, shakeY, canvas.width, canvas.height);

    // 2. Twin rear thruster plasma plumes when drive is online
    if (s.driveOn) {
      const fl = Math.sin(s.tick * 0.35) * 14;
      drawBloom(74, 178 + shakeY, 72 + fl, "rgba(110, 230, 255, 0.72)", "rgba(35, 130, 210, 0)");
      drawBloom(248, 72 + shakeY, 64 + fl, "rgba(110, 230, 255, 0.65)", "rgba(35, 130, 210, 0)");
    }

    // 3. Player character sprite (bottom-center foot anchor)
    const pPos = worldToScreen(s.wx, s.wy);
    if (s.stage > 0) {
      const cellW = 96;
      const cellH = 108;
      const drawW = 78;
      const drawH = 88;
      const bob = s.moving ? Math.abs(Math.sin(s.tick * 0.28)) * -4 : Math.sin(s.tick * 0.06) * 0.8;
      const tilt = s.moving ? Math.sin(s.tick * 0.28) * 0.045 : 0;

      ctx.fillStyle = "rgba(4, 6, 10, 0.52)";
      ctx.beginPath();
      ctx.ellipse(pPos.sx, pPos.sy + shakeY - 1, 16, 7, 0, 0, Math.PI * 2);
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
    }

    // 4. Cozy-inside / scary-outside lighting pass
    const nm = s.darkness / 1000;
    const pulse = Math.sin(s.tick * 0.09) * 10;

    if (s.powerOn) {
      drawBloom(476, 252 + shakeY, 180 + pulse, "rgba(255, 176, 78, 0.24)", "rgba(230, 100, 35, 0)");
      drawBloom(164, 168 + shakeY, 85, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
      drawBloom(535, 148 + shakeY, 85, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
      drawBloom(730, 240 + shakeY, 90, "rgba(255, 170, 75, 0.14)", "rgba(230, 100, 35, 0)");
    } else {
      drawBloom(476, 252 + shakeY, 110, "rgba(8, 14, 24, 0.65)", "rgba(8, 14, 24, 0)");
    }

    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    const darkAlpha = s.powerOn ? (0.35 + nm * 0.58) : (0.68 + nm * 0.24);
    lctx.fillStyle = s.powerOn
      ? `rgba(4, 6, 12, ${darkAlpha.toFixed(2)})`
      : `rgba(5, 10, 18, ${darkAlpha.toFixed(2)})`;
    lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    lctx.globalCompositeOperation = "destination-out";
    punchLight(276, 178 + shakeY, 96, 0.85);
    if (s.stage > 0) {
      punchLight(pPos.sx, pPos.sy - 28 + shakeY, s.powerOn ? 115 : 130, 0.92);
    }
    if (s.powerOn) {
      punchLight(476, 252 + shakeY, 260 + pulse, 1.0);
      punchLight(175, 175 + shakeY, 130, 0.9);
      punchLight(540, 160 + shakeY, 145, 0.92);
      punchLight(735, 255 + shakeY, 155, 0.92);
      punchLight(790, 355 + shakeY, 130, 0.88);
    }
    ctx.drawImage(lightCanvas, 0, 0);

    // 5. Rain streaks, core embers, and distant night eyes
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

    // 6. Floating in-world interact markers
    if (s.prompt === 1) drawWorldMarker(276, 152, "[E] Wake Up", s.tick);
    else if (s.prompt === 2) drawWorldMarker(476, 200, "[E] Restart 2188 Core", s.tick);
    else if (s.prompt === 3) drawWorldMarker(655, 315, "[E] Clear Vines", s.tick);
    else if (s.prompt === 4) drawWorldMarker(795, 315, "[E] Engage Drive", s.tick);
  };
}
