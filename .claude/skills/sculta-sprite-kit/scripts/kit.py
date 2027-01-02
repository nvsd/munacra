#!/usr/bin/env python3
"""Builds a game prop's sprites (looks x states x views, plus decals) from one Sculta model.

  python3 kit.py KIT.json --out DIR [--shape]     exits 1 if a check fails

--shape draws plain grey blocks, for approving size and silhouette before any detail.
Needs Pillow and Sculta 0.6 (set SCULTA=/path/to/sculta if it is not on PATH).
"""
import argparse, colorsys, itertools, json, math, os, random, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw

SS = 8                                              # render samples per sprite pixel
C30 = math.cos(math.radians(30))
GREY = [(40, 42, 46), (70, 74, 80), (104, 109, 116), (142, 148, 155), (176, 182, 188), (205, 210, 214)]
NORMAL = {"x": (1, 0), "-x": (-1, 0), "y": (0, 1), "-y": (0, -1)}
MOODS = ("wear", "swap", "moss", "grime")           # state settings that age the surface, not the shape
FONT = {"0": ".##. #..# #..# #..# #..# .##.", "1": ".#. ##. .#. .#. .#. ###",
        "2": "###. ...# ..#. .#.. #... ####", "3": "###. ...# .##. ...# ...# ###.",
        "4": "#..# #..# #### ...# ...# ...#", "5": "#### #... ###. ...# ...# ###.",
        "6": ".##. #... ###. #..# #..# .##.", "7": "#### ...# ..#. ..#. .#.. .#..",
        "8": ".##. #..# .##. #..# #..# .##.", "9": ".##. #..# #..# .### ...# .##.",
        "-": "... ... ### ... ... ..."}


def ramp(text):
    return [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in text.split()]


def mix(a, b, t):
    return [tuple(round(p * (1 - t) + q * t) for p, q in zip(c, d)) for c, d in zip(a, b)]


def noise(seed, step):
    r, g = random.Random(seed), {}
    def at(x, y):
        x0, y0 = math.floor(x / step), math.floor(y / step)
        fx, fy = x / step - x0, y / step - y0
        v = [g.setdefault(p, r.random()) for p in ((x0, y0), (x0 + 1, y0), (x0, y0 + 1), (x0 + 1, y0 + 1))]
        return (v[0] * (1 - fx) + v[1] * fx) * (1 - fy) + (v[2] * (1 - fx) + v[3] * fx) * fy
    return at


class View:
    """The game's 2:1 camera after `turn` quarter turns around the prop. Sculta's light follows the
    camera, so every view is lit from the same side of the screen."""

    def __init__(self, footprint, height, edge, turn, offset=(0, 0), depth=0, bleed=0):
        (fx, fy), (ox, oy) = footprint, offset
        self.edge, self.unit = edge, edge * math.sqrt(2)
        self.centre = (fx / 2 - ox, fy / 2 - oy)     # the footprint centre, in model coordinates
        a = math.radians(45 + 90 * turn)
        self.away = (C30 * math.cos(a), C30 * math.sin(a), .5)
        self.right = (-math.sin(a), math.cos(a), 0)
        self.up = (-.5 * math.cos(a), -.5 * math.sin(a), C30)
        half = (fx + fy + 4 * bleed) * edge / 2
        pad = 8                                     # room to notice a model that leaves its tiles
        self.w = 2 * math.ceil(half + pad)
        below = math.ceil(half / 2 + depth * self.unit * C30 + pad)
        self.h = below + math.ceil(half / 2 + height * self.unit * C30 + pad)
        self.ax, self.ay = self.w // 2, self.h - below
        corners = [self.project(x - ox, y - oy, 0) 
                   for x in (-bleed, fx + bleed) for y in (-bleed, fy + bleed)]
        self.left, self.rightmost = min(corners)[0], max(corners)[0]
        front = max(corners, key=lambda p: p[1])
        self.front = front[0], front[1] + depth * self.unit * C30

    def project(self, x, y, z):
        d = (x - self.centre[0], y - self.centre[1], z)
        dot = lambda v: sum(p * q for p, q in zip(d, v)) * self.unit
        return self.ax + dot(self.right), self.ay - dot(self.up)

    def outside(self, x, y):
        """True if a sprite pixel cannot belong to something standing inside the footprint."""
        x, y = x + .5, y + .5
        return (x < self.left - 1 or x > self.rightmost + 1
                or y > self.front[1] - abs(x - self.front[0]) / 2 + 1.5)

    def render(self, model):
        a, b = (self.w / 2 - self.ax) / self.unit, (self.ay - self.h / 2) / self.unit
        target = [(*self.centre, 0)[i] + self.right[i] * a + self.up[i] * b for i in range(3)]
        camera = dict(eye=[target[i] + self.away[i] * 50 for i in range(3)], target=target, up=[0, 0, 1],
                      width=self.w * SS, height=self.h * SS, ortho_height=self.h / self.unit)
        with tempfile.TemporaryDirectory() as tmp:
            cam, png = os.path.join(tmp, "camera.json"), os.path.join(tmp, "render.png")
            with open(cam, "w") as f:
                json.dump(camera, f)
            try:
                r = subprocess.run([os.environ.get("SCULTA", "sculta"), "render", "--scene", "--camera", cam,
                                    "--out", png, "-"], input=model, capture_output=True, text=True)
            except FileNotFoundError:
                sys.exit("Sculta not found: put it on PATH or set SCULTA=/path/to/sculta")
            if r.returncode or not os.path.exists(png):
                sys.exit("Sculta could not render the model:\n" + r.stdout + r.stderr)
            with Image.open(png) as img:
                return img.convert("RGB")


def label(material, names):
    """A vivid stand-in colour that only says which material a pixel is."""
    return tuple(c * .62 for c in colorsys.hsv_to_rgb(names.index(material) / len(names), 1, .9))


def prepare(source, state, settings, names):
    """The model text for one state: variables set, other states' parts dropped, materials labelled."""
    lines = []
    for line in source.split("\n"):
        only = re.search(r"#\s*when:\s*(.+)$", line)
        if only and state not in re.split(r"[,\s]+", only[1].strip()):
            continue
        var = re.match(r"(\w+)\s*=", line)
        if var and var[1] in settings:
            line = f"{var[1]} = {settings[var[1]]}"
        lines.append(line)
    text = "\n".join(lines)
    missing = [k for k in settings if not re.search(rf"(?m)^{k}\s*=", source)]
    if missing:
        sys.exit(f"State '{state}' sets {missing}, which the model never defines")
    def paint(m):
        if m[1] not in names:
            sys.exit(f"Material '{m[1]}' has no colours in the style file")
        return 'mat("%s",color=(%s),roughness=1)' % (m[1], ",".join(f"{c:.3f}" for c in label(m[1], names)))
    return re.sub(r'mat\("(\w+)"\)', paint, text)


def read_cells(view, model, names, limits):
    """Each sprite pixel's material and face tone (1 left, 2 right, 3 top), by majority vote: no blending."""
    px = view.render(model).load()
    hues = {m: colorsys.rgb_to_hsv(*label(m, names))[0] for m in names}
    cell, seen = {}, {}
    def read(rgb):
        if rgb not in seen:
            h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in rgb))
            seen[rgb] = (min(hues, key=lambda k: min(abs(hues[k] - h), 1 - abs(hues[k] - h))), v) if s > .3 and v > .1 else None
        return seen[rgb]
    for y in range(view.h):
        for x in range(view.w):
            hit = {}
            for j in range(SS):
                for i in range(SS):
                    got = read(px[x * SS + i, y * SS + j])
                    if got:
                        hit.setdefault(got[0], []).append(got[1])
            if sum(map(len, hit.values())) >= SS * SS * .42:
                m = max(hit, key=lambda k: len(hit[k]))
                v = sorted(hit[m])[len(hit[m]) // 2]
                cell[x, y] = (m, 1 if v < limits[0] else 2 if v < limits[1] else 3)
    return cell


def face_limits(edge, names):
    view = View((1, 1), 1, edge, 0)
    px = view.render(prepare(f'a = box(1,1,1, at=(0.5,0.5,0.5)) | mat("{names[0]}")\n', "", {}, names))
    tones = []
    for p in ((1, .5, .5), (.5, 1, .5), (.5, .5, 1)):
        x, y = view.project(*p)
        tones.append(max(px.getpixel((int(x * SS), int(y * SS)))) / 255)
    return (tones[0] + tones[1]) / 2, (tones[1] + tones[2]) / 2


def draw(cell, view, look, ramps, shape, mood, kit):
    img = Image.new("RGBA", (view.w, view.h))
    out = img.load()
    seed, swap = look.get("seed", 1), {**look.get("swap", {}), **mood.get("swap", {})}
    wear = {} if shape else {m: w + mood.get("wear", 0) for m, w in look.get("wear", {}).items()}
    moss, grime, glow = mood.get("moss", 0), mood.get("grime", 0), kit.get("glow", [])
    stains, folds = kit.get("stains", []), kit.get("folds", [])
    near = lambda x, y: ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
    # Steps from each pixel to the edge of its face, where water sits and rust starts
    far = {p: 0 if any(cell.get(n) != cell[p] for n in near(*p)) else 9 for p in cell}
    for d in range(1, 5):
        for p in [p for p in cell if far[p] == 9 and any(far.get(n) == d - 1 for n in near(*p))]:
            far[p] = d
    big, fine, speck = noise(seed, 6), noise(seed + 1, 2), noise(seed + 2, 1.3)
    floor = {}
    for x, y in cell:
        floor[x] = max(y, floor.get(x, 0))
    worn = {}
    for (x, y), (m, t) in cell.items():
        if m in wear:
            worn[x, y] = (.42 * fine(x, y) + .34 * big(x, y) + .2 * max(0, 1 - far[x, y] / 3)
                          + .16 * max(0, 1 - (floor[x] - y) / 14) + wear[m] - .5)
    for (x, y) in sorted(worn, key=lambda p: p[1]):  # heavy spots leak straight down the same face
        if cell[x, y][1] < 3 and cell.get((x, y - 1)) == cell[x, y] and speck(x, 0) > .45:
            worn[x, y] = max(worn[x, y], worn[x, y - 1] - .035)
    for (x, y), (m, t) in cell.items():
        above, below = cell.get((x, y - 1)), cell.get((x, y + 1))
        if shape:
            out[x, y] = GREY[t] + (255,)
            continue
        base, r = ramps[swap.get(m, m)], worn.get((x, y), 0)
        if m in glow:
            out[x, y] = base[min(5, t + (fine(x, y) > .55) + (far[x, y] > 1))] + (255,)
            continue
        if m in folds:                                              # creases hide on a slope's far side
            wave = round(1.2 * big(x, y))
            t = (4, 3, 2, 3, 3)[(y - x // 2 + wave) % 5] if t == 3 else (3, 2, 1, 2)[(x + wave) % 4]
        if m in stains and .8 * big(x, y) + .2 * fine(x, y) < grime:
            base = mix(base, ramps["rust"], .45)
        if t == 3 and below and below[1] < 3 and below[0] == m:
            t = 4                                                   # lit front lip
        if above and above[0] != m and above[1] >= t:
            t -= 1                                                  # contact shade
        if r > .74 and speck(x, y) > .6:
            base, t = ramps["rust"], 0                              # eaten through
        elif r > .62:
            base = ramps["rust"]
        elif r > .53:
            base = mix(base, ramps["rust"], .5)
        elif m in wear and fine(x, y) < .22:
            t += 1                                                  # rubbed bright
        if moss and m != "dark" and .55 * big(x, y) + .45 * fine(x, y) + (.12 if t >= 3 else -.06) > 1 - moss:
            base, t = ramps["moss"], t + (speck(x, y) > .6)
        if above and (not below or (x - 1, y) not in cell or (x + 1, y) not in cell):
            t -= 1                                                  # silhouette
        out[x, y] = base[max(0, min(5, t))] + (255,)
    return img


def decal(view, spec, place, ramps, seed):
    """Stencilled text as its own layer, or None when its face is turned away from this view."""
    n = NORMAL[place["normal"]]
    if n[0] * view.away[0] + n[1] * view.away[1] <= 0:
        return None
    img = Image.new("RGBA", (view.w, view.h))
    x0, y0 = view.project(*place["at"])
    tangent = (-n[1], n[0], 0)
    slope = 1 if tangent[0] * view.up[0] + tangent[1] * view.up[1] < 0 else -1
    chips, col = random.Random(seed), 0
    for ch in spec["text"]:
        rows = FONT[ch].split()
        for j, row in enumerate(rows):
            for i, bit in enumerate(row):
                if bit == "#":                      # upright digits that step along the face together
                    p = math.floor(x0) + col + i, math.floor(y0) + slope * ((col + 2) // 2) + j
                    img.putpixel(p, ramps[spec.get("paint", "paint")][chips.choice((1, 2, 3, 3, 3))] + (255,))
        col += len(rows[0]) + 1
    return img


def solid(img):
    return {(i % img.width, i // img.width): c for i, c in enumerate(img.getdata()) if c[3]}


def difference(a, b):
    a, b = solid(a), solid(b)
    return sum(a.get(p) != b.get(p) for p in a.keys() | b.keys()) / max(1, len(a.keys() | b.keys()))


def save(img, path):
    """Write a PNG unless the file already holds these pixels: machines pack PNGs differently, and git would see a change."""
    try:
        with Image.open(path) as old:
            if (old.mode, old.size, old.convert("RGBA").tobytes()) == (img.mode, img.size, img.convert("RGBA").tobytes()):
                return
    except OSError:    # no file yet, or a damaged one
        pass
    img.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kit")
    ap.add_argument("--out", required=True)
    ap.add_argument("--shape", action="store_true")
    args = ap.parse_args()
    here = os.path.dirname(os.path.abspath(args.kit))
    with open(args.kit) as f:
        kit = json.load(f)
    with open(os.path.join(here, kit["style"])) as f:
        style = json.load(f)
    with open(os.path.join(here, kit["model"])) as f:
        source = f.read()
    ramps = {k: ramp(v) for k, v in style["ramps"].items()}
    names = sorted(set(re.findall(r'mat\("(\w+)"\)', source)))
    if not 0 < len(names) <= 12:
        sys.exit(f"The model uses {len(names)} materials; 1 to 12 can be told apart")
    edge, name = style["tile_width"] // 2, kit["name"]
    looks = {"shape": {}} if args.shape else kit["looks"]
    glow = kit.get("glow", [])
    decals = {} if args.shape else kit.get("decals", {})
    for group in (looks, kit["states"], decals):
        for key in group:
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", key):
                sys.exit(f"Use lowercase words joined by '-' in names, not '{key}'")
    limits, problems, notes, made, entries = face_limits(edge, names), [], [], {}, []
    allowed = {c for r in ramps.values() for t in (0, .45, .5) for c in mix(r, ramps["rust"], t)}
    os.makedirs(args.out, exist_ok=True)

    for turn in kit.get("views", [0]):
        view = View(kit["footprint"], kit["height"], edge, turn, kit.get("offset", (0, 0)),
                    kit.get("depth", 0), kit.get("bleed", 0))
        layers = {}
        for state, settings in kit["states"].items():
            mood = {k: settings[k] for k in MOODS if k in settings}
            settings = {k: v for k, v in settings.items() if k not in MOODS}
            cell = read_cells(view, prepare(source, state, settings, names), names, limits)
            if not cell:
                sys.exit(f"State '{state}' rendered nothing")
            over = sum(view.outside(*p) for p in cell)
            if over:
                problems.append(f"view {turn}, {state}: {over} pixels fall outside the {kit['footprint']} tile footprint")
            if any(x in (0, view.w - 1) or y in (0, view.h - 1) for x, y in cell):
                problems.append(f"view {turn}, {state}: cut off at the canvas edge; raise \"height\" or shrink the model")
            lonely = sum(not any((x + i, y + j) in cell for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j) for x, y in cell)
            if lonely:
                notes.append(f"view {turn}, {state}: {lonely} stray pixels; thicken that part in the model")
            for look, spec in looks.items():
                img = draw(cell, view, spec, ramps, args.shape, mood, kit)
                layers["sprite", look, state] = img
                if glow and not args.shape and look == next(iter(looks)):
                    lit = Image.new("RGBA", img.size)
                    for p, (m, _) in cell.items():
                        if m in glow:
                            lit.putpixel(p, img.getpixel(p))
                    if lit.getbbox():
                        layers["glow", "on", state] = lit
                if not args.shape and {c[:3] for c in solid(img).values()} - allowed:
                    problems.append(f"{look} {state}: colours outside the style's palette")
            for stamp in [] if args.shape else kit.get("stamps", []):
                if state in stamp["states"] and turn in stamp.get("views", [0]):
                    x0, y0 = (math.floor(c) for c in view.project(*stamp["at"]))
                    for look in looks:
                        for j, row in enumerate(stamp["rows"]):
                            for i, c in enumerate(row):
                                if c != "." and (x0 + i, y0 + j) in cell:
                                    layers["sprite", look, state].putpixel(
                                        (x0 + i, y0 + j), ramps[stamp["ramp"]][int(c)] + (255,))
            for key, spec in decals.items():
                place = spec["on"].get(state, spec["on"].get("*"))
                img = place and decal(view, spec, place, ramps, len(key))
                if img:
                    layers["decal", key, state] = img
                    n = NORMAL[place["normal"]]
                    face = 1 if n[0] * view.right[0] + n[1] * view.right[1] < 0 else 2
                    off = sum(cell.get(p, (0, 0))[1] != face for p in solid(img))
                    if off:
                        problems.append(f"view {turn}, decal {key}, {state}: {off} pixels miss the face it is painted on")
        for look in looks:
            for a, b in itertools.combinations(kit["states"], 2):
                d = difference(layers["sprite", look, a], layers["sprite", look, b])
                if d < .05:
                    notes.append(f"view {turn}, {look}: {a} and {b} differ by only {d:.0%}; players may miss it")
        # One crop for the whole view, so changing state or look never moves the prop
        boxes = [i.getbbox() for i in layers.values()]
        box = min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)
        for (kind, key, state), img in layers.items():
            img = made[turn, kind, key, state] = img.crop(box)
            part = {"decal": f"decal-{key}", "glow": "glow"}.get(kind, key)
            file = f"{name}_{part}_{state}_v{turn}.png"
            save(img, os.path.join(args.out, file))
            entries.append(dict(file=file, kind=kind, name=key, state=state, view=turn, size=list(img.size),
                                anchor=[view.ax - box[0], view.ay - box[1]]))

    with open(os.path.join(args.out, f"{name}.json"), "w") as f:
        json.dump(dict(name=name, footprint=kit["footprint"], tile=[edge * 2, edge],
                       anchor="pixel offset from top left to the ground centre of the footprint",
                       sprites=entries), f, indent=1)
    sheet(made, kit, looks, decals, edge, os.path.join(args.out, f"{name}_sheet.png"))
    print(f"{len(entries)} sprites in {args.out}")
    for n in notes:
        print("note:", n)
    for p in problems:
        print("PROBLEM:", p)
    sys.exit(bool(problems))


def sheet(made, kit, looks, decals, edge, path):
    """Every look and state at 4x on its tiles; the first look also wears the decals, one per row below."""
    rows = [(t, l, None) for t in kit.get("views", [0]) for l in looks]
    rows += [(t, next(iter(looks)), d) for t in kit.get("views", [0]) for d in decals]
    w = max(i.width for i in made.values()) + 12
    h = max(i.height for i in made.values()) + 14
    img = Image.new("RGB", (w * 4 * len(kit["states"]), h * 4 * len(rows)), (52, 50, 50))
    text = ImageDraw.Draw(img)
    for r, (turn, look, mark) in enumerate(rows):
        for c, state in enumerate(kit["states"]):
            small = Image.new("RGBA", (w, h))
            base = made[turn, "sprite", look, state]
            small.alpha_composite(base, (6, 10))
            if mark and (turn, "decal", mark, state) in made:
                small.alpha_composite(made[turn, "decal", mark, state], (6, 10))
            big = small.resize((w * 4, h * 4), Image.NEAREST)
            img.paste(big, (c * w * 4, r * h * 4), big)
            text.text((c * w * 4 + 8, r * h * 4 + 6), f"{look}{' + ' + mark if mark else ''} / {state} / view {turn}", fill="white")
    save(img, path)


if __name__ == "__main__":
    main()
