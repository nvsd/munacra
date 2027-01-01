#!/usr/bin/env python3
"""Turns Sculta models into palette pixel art on the game's 2:1 grid (a tile is 64 x 32 pixels).

Needs Pillow and Sculta 0.6.0 (github.com/wrong-nebula/sculta/releases).
Run:  SCULTA=/path/to/sculta python3 tools/pixel_props/pixelate.py
Models are in models/, sprites land in out/. Nothing in assets/ is read or written.
"""
import colorsys, json, math, os, random, subprocess, sys, tempfile
from PIL import Image

SCULTA = os.environ.get("SCULTA", "sculta")
SS, TILE = 8, 32                       # render samples per pixel, pixels per tile edge
UNIT, RISE = TILE * math.sqrt(2), TILE * math.sqrt(2) * math.cos(math.radians(30))

def ramp(text):
    return [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in text.split()]

def mix(a, b, t):
    return [tuple(round(p * (1 - t) + q * t) for p, q in zip(c, d)) for c, d in zip(a, b)]

# Six steps each, darkest first
RAMP = {
    "steel":   ramp("171c20 272f34 3a4549 515e60 6d7977 929a92"),
    "teal":    ramp("151d1c 23312f 344744 4b605a 667c73 8c9d90"),
    "olive":   ramp("191d16 2a3025 3f4636 585f48 747a5d 979a78"),
    "rust":    ramp("1e120e 38211a 553223 74482f 936442 b0875d"),
    "cloth":   ramp("2b221c 4d3f32 6f5e4a 8e7d61 ab997b c8b896"),
    "blanket": ramp("1b1311 30231d 4a3628 654b36 82654a 9f8262"),
    "spring":  ramp("1a1412 3d2d25 5f4838 86694f ad8c69 c9ab84"),
    "dark":    ramp("0d0c0f 0d0c0f 151318 151318 1f1c21 1f1c21"),
    "paint":   ramp("5d5f59 7d7e75 a09f92 bdbaa9 d2cebb e2dfcc"),
}
RAMP["pillow"] = mix(RAMP["cloth"], [(150, 160, 170)] * 6, .08)
# Model colours, used only to tell materials apart in the render
CODE = {"steel": (0, .6, .9), "olive": (.45, .9, 0), "rust": (.9, .3, 0), "cloth": (.9, .75, 0),
        "blanket": (.9, 0, .7), "dark": (.3, 0, .9), "pillow": (0, .9, .5), "spring": (.9, 0, .2)}
HUE = {m: colorsys.rgb_to_hsv(*c)[0] for m, c in CODE.items()}
DIGIT = {"0": ".##. #..# #..# #..# #..# .##.", "4": "#..# #..# #### ...# ...# ...#",
         "1": ".#. ##. .#. .#. .#. ###", "7": "#### ...# ..#. ..#. .#.. .#.."}

# A bed spring seen from the game's camera: H light, M mid, D shade, k the dark inside it
SPRING = [".HHHH.", "HkkkkM", ".MMMD.", "HkkkkD", ".MMMD.", "HkkkkD", ".MMDD."]
# Where they stand in the bed (tile x, tile y, how far they have sprung up in pixels)
SPRINGS = [(1.346, .221, 0), (1.065, .44, 1), (1.315, .44, 0)]


def project(x, y, z):
    return (y - x) * TILE, (x + y) * TILE / 2 - z * RISE


def noise(seed, step):
    r, g = random.Random(seed), {}
    def at(x, y):
        x0, y0 = math.floor(x / step), math.floor(y / step)
        fx, fy = x / step - x0, y / step - y0
        v = [g.setdefault(p, r.random()) for p in ((x0, y0), (x0 + 1, y0), (x0, y0 + 1), (x0 + 1, y0 + 1))]
        return (v[0] * (1 - fx) + v[1] * fx) * (1 - fy) + (v[2] * (1 - fx) + v[3] * fx) * fy
    return at


def render(model, w, h, ox, oy):
    """The model at w x h sprite pixels, its origin on pixel corner (ox, oy), from the game's camera."""
    s, c, q = .5, math.cos(math.radians(30)), math.sqrt(.5)
    away, up, right = (c * q, c * q, s), (-s * q, -s * q, c), (-q, q, 0)
    a, b = (w / 2 - ox) / UNIT, (oy - h / 2) / UNIT
    target = [right[i] * a + up[i] * b for i in range(3)]
    camera = dict(eye=[target[i] + away[i] * 20 for i in range(3)], target=target, up=[0, 0, 1],
                  width=w * SS, height=h * SS, ortho_height=h / UNIT)
    with tempfile.TemporaryDirectory() as tmp:
        cam, png = os.path.join(tmp, "camera.json"), os.path.join(tmp, "render.png")
        with open(cam, "w") as f:
            json.dump(camera, f)
        r = subprocess.run([SCULTA, "render", "--scene", "--camera", cam, "--out", png, "-"],
                           input=model, capture_output=True, text=True)
        if r.returncode:
            sys.exit(r.stdout + r.stderr)
        return Image.open(png).convert("RGB")


def face_limits():
    """Brightness limits between left, right and top faces, measured from a plain cube."""
    px = render('a = box(1,1,1, at=(0.5,0.5,0.5)) | mat("m",color=(0.558,0.186,0),roughness=1)\n', 80, 90, 40, 40)
    l, r, t = (max(px.getpixel((x * SS, y * SS))) / 255 for x, y in ((24, 40), (56, 40), (40, 17)))
    return (l + r) / 2, (r + t) / 2


def sprite(model, w, h, ox, oy, seed, rusts=None, wear=.5, swap=None, number=None, springs=False):
    with open(f"models/{model}.sculta") as f:
        px = render(f.read(), w, h, ox, oy).load()
    low, high = LIMITS
    cell = {}
    for y in range(h):
        for x in range(w):
            hit = {}
            for j in range(SS):
                for i in range(SS):
                    hue, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in px[x * SS + i, y * SS + j]))
                    if s > .3 and v > .1:
                        m = min(HUE, key=lambda k: min(abs(HUE[k] - hue), 1 - abs(HUE[k] - hue)))
                        hit.setdefault(m, []).append(v)
            if sum(map(len, hit.values())) >= SS * SS * .42:
                m = max(hit, key=lambda k: len(hit[k]))
                v = sorted(hit[m])[len(hit[m]) // 2]
                cell[x, y] = (m, 1 if v < low else 2 if v < high else 3)
    near = lambda x, y: ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
    # Steps from each pixel to the nearest edge of its face, where water sits and rust starts
    far = {p: 0 if any(cell.get(n) != cell[p] for n in near(*p)) else 9 for p in cell}
    for d in range(1, 5):
        for p in [p for p in cell if far[p] == 9 and any(far.get(n) == d - 1 for n in near(*p))]:
            far[p] = d
    big, fine, speck = noise(seed, 6), noise(seed + 1, 2), noise(seed + 2, 1.3)
    floor = {x: max(q for p, q in cell if p == x) for x in {p for p, _ in cell}}
    rust = {}
    if rusts:
        for (x, y), (m, t) in cell.items():
            if m == rusts:
                rust[x, y] = (.42 * fine(x, y) + .34 * big(x, y) + .2 * max(0, 1 - far[x, y] / 3)
                              + .16 * max(0, 1 - (floor[x] - y) / 14) + wear - .5)
        # Runs: heavy spots leak straight down the same face and fade out
        for (x, y), r in sorted(rust.items(), key=lambda e: e[0][1]):
            up = (x, y - 1)
            if cell[x, y][1] < 3 and cell.get(up) == cell[x, y] and speck(x, 0) > .45:
                rust[x, y] = max(r, rust[up] - .035)
    img = Image.new("RGBA", (w, h))
    out = img.load()
    for (x, y), (m, t) in cell.items():
        above, below = cell.get((x, y - 1)), cell.get((x, y + 1))
        base = RAMP[(swap or {}).get(m, m)]
        r = rust.get((x, y), 0)
        if t == 3 and below and below[1] < 3 and below[0] == m:
            t = 4                                                   # lit front lip
        if above and above[0] != m and m != "dark" and above[1] >= t:
            t -= 1                                                  # contact shade
        if m == "blanket":
            # The far side of each fold is hidden from this camera, so the creases are drawn:
            # along the bed's width on top, straight down where the cloth hangs
            wave = round(1.2 * big(x, y))
            if t == 3:
                t = (4, 3, 2, 3, 3)[(y - x // 2 + wave) % 5]
            elif t == 2:
                t = (3, 2, 1, 2)[(x + wave) % 4]
            if speck(x, y) > .8 and above and below:
                base, t = RAMP["cloth"], 1                          # worn through
        elif m in ("cloth", "pillow"):
            stain = .85 * big(x, y) + .15 * fine(x, y)
            base = mix(base, RAMP["rust"], .4) if stain > .66 else base
        elif r > .74 and speck(x, y) > .6:
            base, t = RAMP["rust"], 0                               # eaten through
        elif r > .62:
            base = RAMP["rust"]
        elif r > .53:
            base = mix(base, RAMP["rust"], .5)
        elif m not in ("dark", "spring") and fine(x, y) < .22:
            t += 1
        if above and (not below or (x - 1, y) not in cell or (x + 1, y) not in cell):
            t -= 1                                                  # silhouette
        if m == "blanket" and not below and speck(x, 7) > .6:
            continue
        out[x, y] = base[max(0, min(5, t))] + (255,)
    if springs:
        # Torn ticking frays pale around the hole, with threads hanging into it
        hole = {p for p, (m, _) in cell.items() if m == "dark" and p[0] > ox - 43 and p[1] < oy + 16}
        for x, y in sorted(hole):
            if cell.get((x, y + 1), ("",))[0] == "cloth":
                out[x, y + 1] = RAMP["cloth"][5 if speck(x, y) > .4 else 4] + (255,)
            if cell.get((x, y - 1), ("",))[0] == "cloth" and speck(x, y) > .5:
                for k in range(1 + int(speck(y, x) * 4)):
                    if (x, y + k) in hole:
                        out[x, y + k] = RAMP["cloth"][3 - min(k, 2)] + (255,)
        ink = {"H": RAMP["spring"][4], "M": RAMP["spring"][3], "D": RAMP["spring"][2], "k": RAMP["dark"][0]}
        for sx, sy, rise in sorted(SPRINGS, key=lambda s: s[0] + s[1]):
            a, b = project(sx, sy, .41)
            a, b = math.floor(ox + a) - 3, math.floor(oy + b) - len(SPRING) - rise + 1
            for j, row in enumerate(SPRING):
                for i, bit in enumerate(row):
                    if bit != "." and (a + i, b + j) in cell:
                        out[a + i, b + j] = ink[bit] + (255,)
    if number:
        # Stencilled on the door, following its slope; chipped, but never past reading
        px0, py0 = project(.385, .085, 1.23 - .43)
        chips, col = random.Random(seed), 0
        for ch in number:
            rows = DIGIT[ch].split()
            for j, row in enumerate(rows):
                for i, bit in enumerate(row):
                    if bit == "#":
                        p = (math.floor(ox + px0) + col + i, math.floor(oy + py0) + (col + 2) // 2 + j)
                        out[p] = RAMP["paint"][chips.choice((1, 2, 3, 3, 3))] + (255,)
            col += len(rows[0]) + 1
    return img


def trim(img):
    return img.crop(img.getbbox())


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    os.makedirs("out", exist_ok=True)
    LIMITS = face_limits()
    locker = dict(model="locker", w=32, h=70, ox=14, oy=54, rusts="steel")
    small = dict(model="crate_small", w=32, h=32, ox=18, oy=15, rusts="olive")
    made = {
        "bed": sprite("bed", 82, 68, 54, 26, 5, springs=True),
        "crate": sprite("crate", 44, 42, 26, 18, 3, "olive", .40),
        "crate_small": sprite(seed=8, wear=.39, **small),
        "locker_plain": sprite(seed=11, wear=.46, **locker),
        "locker_rust": sprite(seed=23, wear=.66, **locker),
        "locker_17": sprite(seed=31, wear=.48, swap={"steel": "teal"}, number="17", **locker),
    }
    made = {k: trim(v) for k, v in made.items()}
    # Locker 04 keeps the little crate that stands beside it
    l04, c = trim(sprite(seed=42, wear=.46, number="04", **locker)), trim(sprite(seed=17, wear=.39, **small))
    both = Image.new("RGBA", (18 + c.width, l04.height + 4))
    both.alpha_composite(l04, (0, 0))
    both.alpha_composite(c, (18, both.height - c.height))
    made["locker_04"] = both
    for name, img in made.items():
        img.save(f"out/{name}.png")
        print(name, img.size)
    print("colours", len({c for i in made.values() for _, c in i.getcolors() if c[3]}))
