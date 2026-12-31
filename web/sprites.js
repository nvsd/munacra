// Hand-crafted 18x24 Eastward-inspired pixel character sprites
// Dark plum-charcoal outline (#261e29), warm 3-tone shading, 4 directions + walk/idle bounce.
//
// Palette keys used in matrices:
//  . = transparent
//  O = dark plum-charcoal outline
//  H = hair / hood main, h = hair highlight, d = hair shadow
//  S = skin main, s = skin shadow, B = blush/cheek
//  E = eye dark, W = eye/goggle glint
//  V = vest/cloak main, v = vest shadow, l = vest highlight
//  T = tunic/sleeve main, t = tunic shadow
//  A = accent (scarf/belt/goggles), a = accent highlight
//  P = pants main, p = pants shadow
//  K = boot dark, k = boot highlight

export const CHARACTERS = [
  {
    id: "captain",
    name: "Captain",
    role: "Rig Boss · Terracotta vest & beard",
    hasBeard: true,
    palette: {
      O: "#261e29",
      H: "#4e4347",
      h: "#6e6166",
      d: "#362d33",
      S: "#f0c29c",
      s: "#d49a74",
      B: "#e3957b",
      E: "#221a24",
      W: "#fff6e5",
      V: "#c95b3c",
      v: "#9c3e29",
      l: "#e07a58",
      T: "#588173",
      t: "#3d5e54",
      A: "#d99f48",
      a: "#f5cb78",
      P: "#455266",
      p: "#313b4a",
      K: "#382824",
      k: "#594139",
    },
  },
  {
    id: "scout",
    name: "Scout",
    role: "Companion · Silver hair & ochre scarf",
    hasBeard: false,
    palette: {
      O: "#261e29",
      H: "#ebe2d3",
      h: "#fffaf0",
      d: "#bfb2a0",
      S: "#f4cbb0",
      s: "#d9a384",
      B: "#eb9d8d",
      E: "#261e29",
      W: "#ffffff",
      V: "#426c7a",
      v: "#2f4f5c",
      l: "#5f8f9e",
      T: "#6d8c69",
      t: "#4e694b",
      A: "#e09f3e",
      a: "#f6c96b",
      P: "#4a4354",
      p: "#342e3d",
      K: "#4a332a",
      k: "#6e4d3f",
    },
  },
  {
    id: "engineer",
    name: "Engineer",
    role: "Mechanic · Brass goggles & olive rig suit",
    hasBeard: false,
    palette: {
      O: "#261e29",
      H: "#6b4232",
      h: "#8f5b46",
      d: "#4a2c22",
      S: "#e0ac84",
      s: "#bf855e",
      B: "#cf836b",
      E: "#221a24",
      W: "#9bf6ff",
      V: "#6c7a4e",
      v: "#4e5938",
      l: "#8c9c68",
      T: "#b55d3c",
      t: "#874027",
      A: "#d49b42",
      a: "#f7ce76",
      P: "#3f464f",
      p: "#2b3038",
      K: "#302624",
      k: "#4f3f3b",
    },
  },
  {
    id: "medic",
    name: "Botanist",
    role: "Crew · Hooded slate poncho & pack",
    hasBeard: false,
    palette: {
      O: "#261e29",
      H: "#4c546b",
      h: "#6a7491",
      d: "#343a4d",
      S: "#f2c8a7",
      s: "#d49f7d",
      B: "#e69a8a",
      E: "#221a24",
      W: "#fff8eb",
      V: "#555f78",
      v: "#3c4459",
      l: "#75819e",
      T: "#d9ccb4",
      t: "#b3a48b",
      A: "#7aa368",
      a: "#a3c98d",
      P: "#4a3e3a",
      p: "#332a27",
      K: "#2e2422",
      k: "#4d3d39",
    },
  },
];

// 18 cols x 22 rows base templates per direction.
// Walk frames shift legs/arms cleanly in code so every pixel stays crisp.
const FRONT_BASE = [
  "......OOOOOO......",
  "....OOhHHHHhOO....",
  "...OhHHHHHHHHhO...",
  "...OHHHHHHHHHHO...",
  "..OdHHOOOOOOHHdO..",
  "..OdHOSsSSsSOHdO..",
  "..OdHOSEssESOHdO..",
  "...OHOSSSSSSOHdO..",
  "...OHOsBBBBsOHO...",
  "....OOssSSssOO....",
  "...OOTAAAAAAATO...",
  "..OTTOlVVVVlOTTO..",
  "..OTTOVVVVVVOTTO..",
  "..OTtOVVVVVVOtTO..",
  "..OSsOvvAAvvOsSO..",
  "...OOOPPPPPPOOO...",
  "....OOPPppPPOO....",
  "....OOPpOOppOO....",
  "....OOpO..OpOO....",
  "....OkkO..OkkO....",
  "....OKKO..OKKO....",
  ".....OO....OO.....",
];

const FRONT_BEARD = [
  "......OOOOOO......",
  "....OOhHHHHhOO....",
  "...OhHHHHHHHHhO...",
  "...OHHHHHHHHHHO...",
  "..OdHHOOOOOOHHdO..",
  "..OdHOSsSSsSOHdO..",
  "..OdHOSEssESOHdO..",
  "...OHOSddddSOHdO..",
  "...OHOdHHHHdOHO...",
  "....OOddHHddOO....",
  "...OOTAAAAAAATO...",
  "..OTTOlVVVVlOTTO..",
  "..OTTOVVVVVVOTTO..",
  "..OTtOVVVVVVOtTO..",
  "..OSsOvvAAvvOsSO..",
  "...OOOPPPPPPOOO...",
  "....OOPPppPPOO....",
  "....OOPpOOppOO....",
  "....OOpO..OpOO....",
  "....OkkO..OkkO....",
  "....OKKO..OKKO....",
  ".....OO....OO.....",
];

const BACK_BASE = [
  "......OOOOOO......",
  "....OOhHHHHhOO....",
  "...OhHHHHHHHHhO...",
  "...OHHHHHHHHHHO...",
  "..OdHHHHHHHHHHdO..",
  "..OdHHHHHHHHHHdO..",
  "..OdHHdHHHHdHHdO..",
  "...OdHddddddHdO...",
  "...OOddddddddOO...",
  "....OOTAAAATOO....",
  "...OTTOlVVlOTTO...",
  "..OTTOVVVVVVOTTO..",
  "..OTTOVVVVVVOTTO..",
  "..OTtOvvVVvvOtTO..",
  "..OSsOvvAAvvOsSO..",
  "...OOOPPPPPPOOO...",
  "....OOPPppPPOO....",
  "....OOPpOOppOO....",
  "....OOpO..OpOO....",
  "....OkkO..OkkO....",
  "....OKKO..OKKO....",
  ".....OO....OO.....",
];

const SIDE_RIGHT_BASE = [
  "......OOOOOO......",
  "....OOhHHHHhOO....",
  "...OhHHHHHHHHhO...",
  "...OHHHHHHHHHHO...",
  "..OdHHHHHOOOOHO...",
  "..OdHHHHOSSsSO....",
  "..OdHHHHOSSESO....",
  "...OdHHHOSSSSO....",
  "...OOdHHOsBSSO....",
  ".....OOOsssOO.....",
  "....OOAAAAAAOO....",
  "...OOVlVVVVllOO...",
  "...OOVVTTTVVVO....",
  "...OOvVTTtVVvO....",
  "....OvvOSsOvvO....",
  "....OOPPPPPPOO....",
  ".....OOPPppOO.....",
  ".....OOPppPOO.....",
  ".....OOpOOpOO.....",
  ".....OkkOOkkO.....",
  ".....OKKOOKKO.....",
  "......OO..OO......",
];

const SIDE_RIGHT_BEARD = [
  "......OOOOOO......",
  "....OOhHHHHhOO....",
  "...OhHHHHHHHHhO...",
  "...OHHHHHHHHHHO...",
  "..OdHHHHHOOOOHO...",
  "..OdHHHHOSSsSO....",
  "..OdHHHHOSSESO....",
  "...OdHHHOSdddO....",
  "...OOdHHOdHHHO....",
  ".....OOOddddO.....",
  "....OOAAAAAAOO....",
  "...OOVlVVVVllOO...",
  "...OOVVTTTVVVO....",
  "...OOvVTTtVVvO....",
  "....OvvOSsOvvO....",
  "....OOPPPPPPOO....",
  ".....OOPPppOO.....",
  ".....OOPppPOO.....",
  ".....OOpOOpOO.....",
  ".....OkkOOkkO.....",
  ".....OKKOOKKO.....",
  "......OO..OO......",
];

// Engineer goggles overlay on forehead (rows 2-4)
function applyGoggles(rows, dir) {
  const out = rows.slice();
  if (dir === 0) {
    out[2] = "...OHaAOOAaAHO....".slice(0, 18);
    out[3] = "...OHaWOOAWaHO....".slice(0, 18);
  } else if (dir === 2) {
    out[2] = "...OHHHHAAaAOO....".slice(0, 18);
    out[3] = "...OHHHHAAWaOO....".slice(0, 18);
  }
  return out;
}

// Mirror a sprite horizontally for LEFT direction
function mirrorRows(rows) {
  return rows.map((r) => r.split("").reverse().join(""));
}

// Apply crisp walk-cycle stride to lower legs (rows 17..21)
function applyWalkStride(rows, dir, frame, moving) {
  if (!moving) return rows;
  const out = rows.slice();
  if (dir === 0 || dir === 3) {
    // Front / Back alternating foot lift
    if (frame === 1) {
      out[18] = "....OkkO..OpOO....";
      out[19] = "....OKKO..OkkO....";
      out[20] = ".....OO...OKKO....";
      out[21] = "...........OO.....";
    } else if (frame === 3) {
      out[18] = "....OOpO..OkkO....";
      out[19] = "....OkkO..OKKO....";
      out[20] = "....OKKO...OO.....";
      out[21] = ".....OO...........";
    }
  } else {
    // Side stride (split legs on frames 1 and 3)
    if (frame === 1) {
      out[18] = "....OOpO...OpO....";
      out[19] = "...OkkO....OkkO...";
      out[20] = "...OKKO....OKKO...";
      out[21] = "....OO......OO....";
    } else if (frame === 3) {
      out[18] = ".....OOpO.OpOO....";
      out[19] = ".....OkkOOkkO.....";
      out[20] = ".....OKKOOKKO.....";
      out[21] = "......OO..OO......";
    }
  }
  return out;
}

export function drawPixelCharacter(ctx, charDef, x, y, dir, frame, moving, scale = 1) {
  let rows;
  if (dir === 0) {
    rows = charDef.hasBeard ? FRONT_BEARD : FRONT_BASE;
  } else if (dir === 3) {
    rows = BACK_BASE;
  } else {
    rows = charDef.hasBeard ? SIDE_RIGHT_BEARD : SIDE_RIGHT_BASE;
  }

  if (charDef.id === "engineer" && dir !== 3) {
    rows = applyGoggles(rows, dir === 1 ? 2 : dir);
  }

  rows = applyWalkStride(rows, dir === 1 ? 2 : dir, frame, moving);
  if (dir === 1) {
    rows = mirrorRows(rows);
  }

  const bob = moving ? (frame % 2 === 1 ? -1 : 0) : (frame === 1 ? 1 : 0);

  // Soft oval Eastward-style pixel shadow at feet
  ctx.fillStyle = "rgba(38, 28, 36, 0.38)";
  ctx.fillRect(Math.floor(x + 3 * scale), Math.floor(y + 20 * scale), Math.floor(12 * scale), Math.floor(3 * scale));
  ctx.fillRect(Math.floor(x + 5 * scale), Math.floor(y + 19 * scale), Math.floor(8 * scale), Math.floor(5 * scale));

  const pal = charDef.palette;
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
