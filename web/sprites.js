// Tall, slender, realistic-proportioned pixel characters (~18x32)
// Inspired by Replaced / The Last Night: dark dramatic silhouettes, flowing coats,
// warm sodium/amber rim-lighting, and fluid multi-frame stride.
//
// Palette keys:
//  . = transparent
//  D = deepest shadow silhouette
//  C = coat / body main dark tone
//  M = coat midtone
//  R = warm sodium-orange rim highlight (backlit edge!)
//  G = bright golden rim peak
//  S = skin / face shadow
//  L = skin rim-lit highlight
//  H = hat / hood / hair dark
//  A = accent (scarf / visor / lamp / strap)
//  P = pants / legs dark
//  B = boots

export const CHARACTERS = [
  {
    id: "drifter",
    name: "Drifter",
    role: "Wide-brim hat · Long weathered trenchcoat",
    style: "hat",
    palette: {
      D: "#0c0d12",
      C: "#1b2421",
      M: "#2c3b35",
      R: "#d96b38",
      G: "#ffb067",
      S: "#8a5a44",
      L: "#e89d6b",
      H: "#15171d",
      A: "#c94c2e",
      P: "#161a21",
      B: "#101217",
    },
  },
  {
    id: "scout",
    name: "Runner",
    role: "Hooded rain poncho · Glowing amber collar",
    style: "hood",
    palette: {
      D: "#0b0c12",
      C: "#1e222e",
      M: "#333a4d",
      R: "#e07a3c",
      G: "#ffc27a",
      S: "#94644e",
      L: "#f0ab7d",
      H: "#181c26",
      A: "#f4a236",
      P: "#151821",
      B: "#0f1117",
    },
  },
  {
    id: "mechanic",
    name: "Tech",
    role: "Heavy rig jacket · Cyan optic visor",
    style: "visor",
    palette: {
      D: "#0b0d11",
      C: "#262321",
      M: "#3d3732",
      R: "#d46a35",
      G: "#ffad60",
      S: "#7d523e",
      L: "#d99266",
      H: "#1c1a19",
      A: "#5ce1e6",
      P: "#1b1d22",
      B: "#111216",
    },
  },
  {
    id: "warden",
    name: "Warden",
    role: "Tattered frontier cloak · Lantern pack",
    style: "cloak",
    palette: {
      D: "#0c0b10",
      C: "#291c22",
      M: "#422b33",
      R: "#e06d3b",
      G: "#ffb56b",
      S: "#8c5c46",
      L: "#e69c6c",
      H: "#1e151a",
      A: "#ffd166",
      P: "#19151d",
      B: "#100e14",
    },
  },
];

// 18 cols x 30 rows — tall, slender realistic proportions (head ~5px, torso+coat ~13px, legs ~11px)
// Side-right profile (mirrored for left)
const SIDE_IDLE = [
  ".......DDDD.......",
  "......RHHHH.......",
  ".....GRHHHHH......",
  "......RHHSLH......",
  "......RHHLL.......",
  ".......DSSH.......",
  "......GRAA........",
  ".....GRCCCM.......",
  ".....RCCCCM.......",
  ".....RCCMMMD......",
  "....GRCCCMMD......",
  "....RCCCCMMD......",
  "....RCCCMMDDD.....",
  "....RCCCCMDDD.....",
  "...GRCCCMMDDD.....",
  "...RCCCCMMDDD.....",
  "...RCCCCMDDDD.....",
  "...RCCCCMDDDD.....",
  "...RCCC.MDDDD.....",
  "..GRCC..PPDD......",
  "..RCC...PPD.......",
  "........PPD.......",
  ".......RPPD.......",
  ".......RPPD.......",
  ".......RPPD.......",
  ".......RPP........",
  ".......RBB........",
  ".......DBBB.......",
  ".......DBBBB......",
  ".................."];

// 4-frame fluid athletic run/walk cycle (like the Replaced silhouette!)
const SIDE_RUN_0 = [
  "........DDDD......",
  ".......RHHHH......",
  "......GRHHHHH.....",
  ".......RHHSLH.....",
  ".......RHHLL......",
  "........DSSH......",
  ".......GRAA.......",
  "......GRCCCM......",
  ".....GRCCCCM......",
  ".....RCCCCMMD.....",
  "....GRCCCMMMMD....",
  "....RCCCCMM.MD....",
  "...GRCCCMMD..L....",
  "...RCCCCMDD.......",
  "..GRCCCMMD........",
  "..RCCCCMMDD.......",
  ".GRCCCM..PPD......",
  ".RCCC....PPPD.....",
  ".RCC....RPP.PD....",
  ".......RPP..PP....",
  "......RPP....PP...",
  ".....RPP.....PP...",
  "....RPP.......PP..",
  "...RPP........BB..",
  "...RBB........BBB.",
  "..DBB..........BB.",
  "..DBB.............",
  "..................",
  "..................",
  ".................."];

const SIDE_RUN_1 = [
  ".......DDDD.......",
  "......RHHHH.......",
  ".....GRHHHHH......",
  "......RHHSLH......",
  "......RHHLL.......",
  ".......DSSH.......",
  "......GRAA........",
  ".....GRCCCM.......",
  ".....RCCCCM.......",
  "....GRCCCMMD......",
  "....RCCCCMMD......",
  "....RCCCMMDDD.....",
  "...GRCCCCMDDD.....",
  "...RCCCCMMDDD.....",
  "...RCCCCMDDDD.....",
  "..GRCCCM.PDDD.....",
  "..RCCC...PPD......",
  "..RCC...RPPD......",
  "........RPPD......",
  ".......RPP.PD.....",
  ".......RPP..P.....",
  ".......RPP..P.....",
  ".......RPP..B.....",
  "........PP..BB....",
  "........BB..BB....",
  "........BBB.......",
  "........BBB.......",
  "..................",
  "..................",
  ".................."];

const SIDE_RUN_2 = [
  "........DDDD......",
  ".......RHHHH......",
  "......GRHHHHH.....",
  ".......RHHSLH.....",
  ".......RHHLL......",
  "........DSSH......",
  ".......GRAA.......",
  "......GRCCCM......",
  ".....GRCCCCM......",
  ".....RCCCCMMD.....",
  "....GRCCCMMMD.....",
  "....RCCCCMMDD.....",
  "...GRCCCMMDDD.....",
  "...RCCCCMDDDD.....",
  "..GRCCCMMDDD......",
  "..RCCCC..PPD......",
  ".GRCCC..RPPPD.....",
  ".RCC...RPP..PD....",
  "......RPP...PP....",
  ".....RPP.....PP...",
  "....RPP.......PP..",
  "....RPP.......PP..",
  "...RBB........BB..",
  "...DBB........BBB.",
  "..DBB..........BB.",
  "..................",
  "..................",
  "..................",
  "..................",
  ".................."];

const SIDE_RUN_3 = [
  ".......DDDD.......",
  "......RHHHH.......",
  ".....GRHHHHH......",
  "......RHHSLH......",
  "......RHHLL.......",
  ".......DSSH.......",
  "......GRAA........",
  ".....GRCCCM.......",
  ".....RCCCCM.......",
  "....GRCCCMMD......",
  "....RCCCCMMD......",
  "....RCCCMMDDD.....",
  "...GRCCCCMDDD.....",
  "...RCCCCMMDDD.....",
  "...RCCCCMDDDD.....",
  "..GRCCCM.PPDD.....",
  "..RCCC..RPPD......",
  "..RCC...RPPD......",
  ".......RPPD.......",
  ".......RPPD.......",
  ".......RPPD.......",
  ".......RPPD.......",
  ".......RPP........",
  ".......RBB........",
  ".......DBBB.......",
  ".......DBBB.......",
  "..................",
  "..................",
  "..................",
  ".................."];

const FRONT_IDLE = [
  ".......DDDD.......",
  "......RHHHHH......",
  ".....GRHHHHHH.....",
  "......RHSSLH......",
  "......RHLSLH......",
  ".......DSSD.......",
  ".....GRAAAAD......",
  "....GRCCCCCC......",
  "....RCCCCMMMD.....",
  "....RCCCMMMMD.....",
  "...GRCCCMMMMD.....",
  "...RCCCCMMMMDD....",
  "...RCCCCMMMMDD....",
  "...RCCCCMMMMDD....",
  "...RCCCCMMMMDD....",
  "...RCCCCMMMMDD....",
  "...RCCC.MMMMDD....",
  "...RCCC.MMMMDD....",
  "...RCC..P..PDD....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RB..BD.....",
  "......DRB..BBD....",
  "......DBB..BBD....",
  "..................",
  ".................."];

const BACK_IDLE = [
  ".......DDDD.......",
  "......RHHHHH......",
  ".....GRHHHHHH.....",
  "......RHHHHHH.....",
  "......RHHHHHD.....",
  ".......DHHHD......",
  ".....GRCCCCD......",
  "....GRCCCCCC......",
  "....RCCCCCMMD.....",
  "....RCCCCCMMD.....",
  "...GRCCCCCMMD.....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCCCCCMMMDD....",
  "...RCC..P..PDD....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RP..PD.....",
  ".......RB..BD.....",
  "......DRB..BBD....",
  "......DBB..BBD....",
  "..................",
  ".................."];

function applyStyleHat(rows, style, dir) {
  const out = rows.slice();
  if (style === "hat") {
    // Wide-brim noir frontier hat (signature Replaced silhouette!)
    if (dir === 0 || dir === 3) {
      out[0] = "......RDDDD.......";
      out[1] = ".....GRHHHHH......";
      out[2] = "...GGRHHHHHHHDD...";
    } else {
      out[0] = "......RDDDD.......";
      out[1] = ".....GRHHHHH......";
      out[2] = "...GGRHHHHHHHHHD..";
    }
  } else if (style === "visor" && dir !== 3) {
    // Glowing cyan optic visor
    if (dir === 0) out[3] = "......RHAAAH......";
    else out[3] = "......RHHAAH......";
  } else if (style === "cloak") {
    // Lantern pack glow on back
    if (dir === 2 || dir === 1) {
      out[9] = "....GACCCMMD......";
      out[10] = "...GACCCMMMD......";
    } else if (dir === 3) {
      out[9] = "....RCCAAAMMD.....";
      out[10] = "...GRCCAAAMMD.....";
    }
  }
  return out;
}

function applyFrontBackStride(rows, frame, moving) {
  if (!moving) return rows;
  const out = rows.slice();
  if (frame === 1) {
    out[24] = ".......RB..PD.....";
    out[25] = "......DRB..PD.....";
    out[26] = "...........BBD....";
    out[27] = "...........BBD....";
  } else if (frame === 3) {
    out[24] = ".......RP..BD.....";
    out[25] = ".......RP..BBD....";
    out[26] = "......DRB.........";
    out[27] = "......DBB.........";
  }
  return out;
}

function mirrorRows(rows) {
  return rows.map((r) => r.split("").reverse().join(""));
}

export function drawPixelCharacter(ctx, charDef, x, y, dir, frame, moving, scale = 1, reflect = false) {
  let rows;
  if (dir === 0) {
    rows = applyFrontBackStride(FRONT_IDLE, frame, moving);
  } else if (dir === 3) {
    rows = applyFrontBackStride(BACK_IDLE, frame, moving);
  } else {
    if (!moving) rows = SIDE_IDLE;
    else if (frame === 0) rows = SIDE_RUN_0;
    else if (frame === 1) rows = SIDE_RUN_1;
    else if (frame === 2) rows = SIDE_RUN_2;
    else rows = SIDE_RUN_3;
  }

  rows = applyStyleHat(rows, charDef.style, dir);
  if (dir === 1) {
    rows = mirrorRows(rows);
  }

  const bob = moving ? (frame % 2 === 0 ? -1 : 0) : 0;
  const pal = charDef.palette;

  // Wet ground reflection (subtle inverted shadow+rim shimmer on wet asphalt!)
  if (reflect) {
    for (let r = rows.length - 4; r >= 4; r -= 2) {
      const line = rows[r];
      const ry = y + (27 + (rows.length - 4 - r) * 0.45) * scale;
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === ".") continue;
        ctx.fillStyle = (ch === "R" || ch === "G" || ch === "A")
          ? "rgba(235, 130, 70, 0.16)"
          : "rgba(6, 7, 12, 0.22)";
        ctx.fillRect(Math.floor(x + c * scale), Math.floor(ry), scale, scale);
      }
    }
  }

  // Ground contact shadow
  ctx.fillStyle = "rgba(4, 5, 9, 0.6)";
  ctx.fillRect(Math.floor(x + 4 * scale), Math.floor(y + 26 * scale), Math.floor(10 * scale), Math.floor(2 * scale));

  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === ".") continue;
      const color = pal[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x + c * scale), Math.floor(y + (r + bob) * scale), scale, scale);
    }
  }
}
