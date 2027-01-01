#!/usr/bin/env python3
"""Cuts variant sprites out of the hand-made art in assets/. Needs Pillow. Run from the repo root.

Everything written here is a crop, recolour or reshape of an existing sprite, so rerun it after
editing a source sprite. Sources are never modified.
"""
import math
import os
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

T, P, A = "assets/tiles/", "assets/props/", "assets/aged/"


def lattice(x, y, seed):
    n = (x * 374761393 + y * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1103515245) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535


def noise(x, y, seed):
    """Smooth noise in 0..1, two octaves."""
    total = 0.0
    for o, amp in ((1, 0.68), (2.3, 0.32)):
        u, v = x * o, y * o
        i, j = math.floor(u), math.floor(v)
        a, b = u - i, v - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        top = lattice(i, j, seed) * (1 - a) + lattice(i + 1, j, seed) * a
        low = lattice(i, j + 1, seed) * (1 - a) + lattice(i + 1, j + 1, seed) * a
        total += amp * (top * (1 - b) + low * b)
    return total


def smooth(lo, hi, v):
    t = min(1.0, max(0.0, (v - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def ground():
    """Lifts the painted puddles off the ground: dry variants plus loose puddle sprites."""
    src = Image.open(T + "ground_ruins.jpg").convert("RGB")
    w, h = src.size
    px = src.load()
    wet = Image.new("L", (w, h), 0)
    m = wet.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if b > r + 14 and b > g + 6 and b > 44:
                m[x, y] = 255
    # Drop specks, close holes
    wet = wet.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))

    m, seen, blobs = wet.load(), set(), []
    for y in range(h):
        for x in range(w):
            if m[x, y] < 128 or (x, y) in seen:
                continue
            stack, pts = [(x, y)], []
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and m[nx, ny] >= 128 and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            blobs.append(pts)

    # Whole puddles only: big enough, and not cut by the texture edge
    whole = []
    for pts in sorted(blobs, key=len, reverse=True):
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        if len(pts) > 350 and min(xs) > 6 and min(ys) > 6 and max(xs) < w - 7 and max(ys) < h - 7:
            whole.append((pts, (min(xs) - 6, min(ys) - 6, max(xs) + 7, max(ys) + 7)))
    for i, (pts, box) in enumerate(whole[:4]):
        one = Image.new("L", (w, h), 0)
        o = one.load()
        for x, y in pts:
            o[x, y] = 255
        one = one.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
        cut = src.convert("RGBA")
        cut.putalpha(one)
        cut.crop(box).save(f"{T}puddle_{i}.png")
    print("puddles:", [b for _, b in whole])

    # Patch each wet area from dry ground elsewhere in the texture
    dry, left = src, wet.filter(ImageFilter.MaxFilter(9))
    for dx, dy in ((97, 61), (-131, 83), (59, -149), (203, 31), (-71, -97), (157, 173)):
        other = ImageChops.offset(src, dx, dy)
        other_wet = ImageChops.offset(wet.filter(ImageFilter.MaxFilter(9)), dx, dy)
        use = ImageChops.subtract(left, other_wet)
        dry = Image.composite(other, dry, use.filter(ImageFilter.GaussianBlur(1.5)))
        left = ImageChops.subtract(left, use)
    dry.save(T + "ground_dry_0.jpg", quality=92)

    # More variants: different middle, same borders, so they all tile with each other
    mid = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mid).ellipse((60, 60, w - 60, h - 60), fill=255)
    mid = mid.filter(ImageFilter.GaussianBlur(24))
    for i, (turn, dx, dy) in enumerate(((Image.ROTATE_180, 190, 77), (Image.FLIP_LEFT_RIGHT, 260, 210)), 1):
        swap = ImageChops.offset(dry.transpose(turn), dx, dy)
        Image.composite(swap, dry, mid).save(f"{T}ground_dry_{i}.jpg", quality=92)


CRATE = [(70, 209), (112, 190), (144, 204), (144, 240), (98, 260), (69, 246)]
DIGITS = {  # stencil strokes in a 4 x 7 cell
    "1": ["..#.", ".##.", "..#.", "..#.", "..#.", "..#.", ".###"],
    "7": ["####", "...#", "..#.", "..#.", ".#..", ".#..", ".#.."],
}


def lockers():
    """Splits the locker sprite into a crate and crate-free lockers with other numbers and paint."""
    src = Image.open(P + "prop_locker.png").convert("RGBA")
    w, h = src.size
    shape = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shape).polygon(CRATE, fill=255)
    crate = src.copy()
    crate.putalpha(ImageChops.multiply(src.getchannel("A"), shape))
    crate.crop((66, 188, 144, 260)).save(P + "prop_crate.png")

    # Rebuild the side panel the crate was hiding, from the same panel higher up
    px, sh = src.copy(), shape.load()
    p = px.load()
    for y in range(h):
        for x in range(w):
            if sh[x, y]:
                floor_line = 245 - (x - 60) * 0.5
                p[x, y] = src.getpixel((x, y - 56)) if x < 107 and y < floor_line else (0, 0, 0, 0)

    for y in range(248, h):
        for x in range(64, w):
            p[x, y] = (0, 0, 0, 0)

    # Paint out the "04" using the door steel beside each bright pixel
    clean = px.copy()
    c = clean.load()
    for y in range(84, 130):
        for x in range(9, 43):
            if any(sum(p[x + i, y + j][:3]) > 330 for i in (-1, 0, 1) for j in (-1, 0, 1)):
                c[x, y] = p[10 + (x * 7 + y * 3) % 12, 130 + (x + y * 5) % 14]
    for name, number, paint in (
        ("prop_locker_plain", "", (1.0, 1.0, 1.0)),
        ("prop_locker_rust", "", (1.14, 0.94, 0.80)),
        ("prop_locker_17", "17", (0.86, 1.02, 0.94)),
    ):
        im = clean.copy()
        q = im.load()
        for y in range(h):
            for x in range(w):
                r, g, b, a = q[x, y]
                q[x, y] = (min(255, int(r * paint[0])), min(255, int(g * paint[1])), min(255, int(b * paint[2])), a)
        for n, ch in enumerate(number):
            for gy, row in enumerate(DIGITS[ch]):
                for gx, on in enumerate(row):
                    if on != "#":
                        continue
                    for dy in range(4):
                        for dx in range(3):
                            x = 12 + n * 14 + gx * 3 + dx
                            y = 88 + gy * 4 + dy + (x - 12) // 2
                            if (x * 5 + y * 11) % 13:  # chipped paint
                                q[x, y] = (158, 160, 152, 255)
        im.crop((0, 0, 108, 260)).save(f"{P}{name}.png")


# Front edges are drawn three pixels to the point. One tile edge is 44 points wide and drops 22.
EDGE_W, DROP, SKIRT = 132, 66, 90


def flat(name):
    """Undoes a wall sprite's 2:1 slope so sections can be cut out of it square."""
    im = Image.open(P + name).convert("RGBA")
    return im.transform((im.width, 200), Image.AFFINE, (1, 0, 0, 0.5, 1, 0), Image.NEAREST)


def slope(im):
    """Puts the 2:1 slope back, falling to the right."""
    size = (im.width, im.height + DROP)
    return im.transform(size, Image.AFFINE, (1, 0, 0, -DROP / im.width, 1, 0), Image.BICUBIC)


def cut(im, box, w, h):
    return im.crop(box).resize((w, h), Image.LANCZOS)


def stack(*parts):
    out = Image.new("RGBA", (parts[0].width, sum(p.height for p in parts)))
    y = 0
    for part in parts:
        out.paste(part, (0, y))
        y += part.height
    return out


def front_edges():
    """Cutaway hull for the front of the ship, cut from the back wall sprites."""
    wall, window, torn = flat("hull_wall.png"), flat("hull_wall_window.png"), flat("hull_wall_damaged.png")
    plating = cut(window, (2, 94, 111, 163), EDGE_W, SKIRT)
    piping = cut(wall, (6, 122, 117, 198), EDGE_W, SKIRT)
    cap = cut(wall, (3, 2, 112, 26), EDGE_W, 27)

    slope(stack(cap, plating)).save(P + "front_hull_0.png")
    slope(stack(cap, piping)).save(P + "front_hull_1.png")
    slope(cut(torn, (8, 100, 112, 192), EDGE_W, 27 + SKIRT)).save(P + "front_hull_torn.png")
    slope(stack(cap, cut(wall, (3, 26, 112, 46), EDGE_W, 15))).save(P + "wall_stub.png")

    curb = Image.open(P + "hull_railing_damaged.png").convert("RGBA")
    curb = curb.transform((128, 80), Image.AFFINE, (1, 0, 0, -0.5, 1, 58), Image.NEAREST)
    slope(stack(cut(curb, (16, 60, 122, 73), EDGE_W, 15), plating)).save(P + "front_hatch.png")

    # Windshield: the window's own frame, with its glass thinned so the cockpit shows through
    pane = cut(window, (11, 32, 100, 97), EDGE_W, 78)
    q = pane.load()
    for y in range(13, 63):
        for x in range(16, EDGE_W - 12):
            r, g, b, a = q[x, y]
            if b > r + 8:
                q[x, y] = (r, g, b, 95)
    slope(stack(pane, plating)).save(P + "front_windshield.png")


def ramp():
    """Boarding ramp: deck grating laid from the hatch sill down to the ground."""
    deck = Image.open(T + "deck_hull_0.png").convert("RGBA")
    k, ax, ay, bx, by = 3, 44, 22, -66, 63
    im = Image.new("RGBA", (110 * k, 92 * k))
    q = im.load()
    det = ax * by - bx * ay
    for py in range(im.height):
        for px in range(im.width):
            x, y = px / k - 66, py / k
            for lift in (0, 5):  # top surface, then its thickness below
                u = (x * by - (y - lift) * bx) / det
                v = (ax * (y - lift) - ay * x) / det
                if 0 <= u < 1 and 0 <= v < 1:
                    t = 0.04 + 0.92 * ((v * 2) % 1)
                    e = 0.04 + 0.92 * u
                    r, g, b, a = deck.getpixel((min(127, int(64 + (e - t) * 62)), min(63, int(32 * (e + t)))))
                    f = 1.5 if u < 0.06 or u > 0.94 else 1.15
                    f = f if lift == 0 else 0.45
                    q[px, py] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), 255)
                    break
    im.save(P + "boarding_ramp.png")


def earth():
    """Dirt banked against the hull, and the trench the ship cut on its way in."""
    src = Image.open(T + "ground_dry_0.jpg").convert("RGB")
    rnd = random.Random(2188)
    # One continuous bank per stretch of hull, sheared to the edge it lies against: (tiles long, runs down to the right, depth)
    k, up, out = 2, 30, 46
    for n, (tiles, falls, deep) in enumerate([(6.9, True, 0.8), (1.9, True, 1.0), (5.3, False, 1.15)]):
        w, h = int(tiles * 44 * k), int((tiles * 22 + up + out) * k)
        im = Image.new("RGBA", (w, h))
        q = im.load()
        ph = [rnd.random() * 6.28 for _ in range(6)]
        clod = [rnd.random() for _ in range(w // 5 + 2)]
        for px in range(w):
            t = px / k
            ends = min(1.0, t / 26, (tiles * 44 - t) / 26)
            ends = math.sin(ends * math.pi / 2)
            n1 = 0.5 + 0.28 * math.sin(t / 31 + ph[0]) + 0.22 * math.sin(t / 13 + ph[1])
            n2 = 0.5 + 0.30 * math.sin(t / 37 + ph[2]) + 0.20 * math.sin(t / 11 + ph[3])
            rough = clod[px // 5] * (1 - px % 5 / 5) + clod[px // 5 + 1] * (px % 5 / 5)
            rise = min(27, ends * deep * (13 + 17 * n1 + 2.5 * rough))
            spread = ends * deep * (16 + 20 * n2 + 2 * rough)
            base = up + (t / 2 if falls else tiles * 22 - t / 2)
            for py in range(h):
                v = py / k - base
                if v < -rise or v > spread:
                    continue
                r, g, b = src.getpixel(((px * 2 // 3 + n * 170) % 512, (py * 2 // 3 + 60) % 512))
                lum = 0.35 * r + 0.5 * g + 0.15 * b
                d = (v + rise) / max(0.01, rise + spread)
                f = 2.0 - 1.1 * d + 0.35 * math.sin(t / 7 + v / 3 + ph[4]) * (1 - d)
                a = min(1.0, (v + rise) / 1.2, (spread - v) / 7)
                q[px, py] = (min(255, int(lum * f * 1.16)), min(255, int(lum * f)), min(255, int(lum * f * 0.78)), int(255 * max(0, a)))
        im.save(f"{T}dirt_bank_{n}.png")

    # Trench covers 6 x 5 tiles, one and a half pixels to the point
    k, lx, ly = 1.5, 6.0, 5.0
    w, h = int((lx + ly) * 44 * k), int((lx + ly) * 22 * k)
    im = Image.new("RGBA", (w, h))
    q = im.load()
    streak = [0.75 + 0.5 * rnd.random() for _ in range(64)]
    for py in range(h):
        for px in range(w):
            sx, sy = px / k - ly * 44, py / k
            x, y = (sx / 44 + sy / 22) / 2, (sy / 22 - sx / 44) / 2
            if not (0 <= x < lx and 0 <= y < ly):
                continue
            far = x / lx  # 0 at the first touchdown, 1 at the stern
            half = (0.50 + 0.38 * far) * ly / 2 + 0.10 * math.sin(x * 5) + 0.06 * math.sin(x * 13)
            d = (y - ly / 2) / half
            m = abs(d)
            if m >= 1.0:
                continue
            r, g, b = src.getpixel((int(px / 1.5) % 512, int(py / 1.5 + 90) % 512))
            if m < 0.70:
                s = (d + 1) * 30
                f = (0.34 + 0.22 * m) * (streak[int(s) % 64] * (1 - s % 1) + streak[(int(s) + 1) % 64] * (s % 1))
            else:
                f = (1.9 if d < 0 else 1.5) * (0.75 + 0.25 * math.sin((m - 0.70) / 0.30 * math.pi))
            # Silted up and slumped: shallower floor, lower rims, and ground that has crept back over it
            f = 0.62 * f + 0.38 * 0.95
            back = smooth(0.42, 0.72, noise(px / 46, py / 30, 91))
            a = min(1.0, (1.0 - m) / 0.34) * min(1.0, far / 0.45) * (0.92 - 0.62 * back)
            q[px, py] = (min(255, int(r * f * 1.12)), min(255, int(g * f)), min(255, int(b * f * 0.86)), int(255 * a))
    im.filter(ImageFilter.GaussianBlur(1.1)).save(T + "skid_trench.png")


def debris():
    """A hull panel torn off in the crash, lying flat."""
    wall = flat("hull_wall_damaged.png").crop((6, 2, 114, 192))
    lx, ly, k = 1.9, 1.1, 2
    w, h = int((lx + ly) * 44 * k), int((lx + ly) * 22 * k)
    im = Image.new("RGBA", (w, h + 8))
    q = im.load()
    for py in range(h + 8):
        for px in range(w):
            for lift in (0, 6):
                sx, sy = px / k - ly * 44, (py - lift) / k
                x, y = (sx / 44 + sy / 22) / 2, (sy / 22 - sx / 44) / 2
                if 0 <= x < lx and 0 <= y < ly:
                    r, g, b, a = wall.getpixel((int(y / ly * 107), int(x / lx * 189)))
                    if a > 100:
                        # The torn edges were painted with a purple fringe
                        if min(r, b) > g:
                            r = b = g
                        f = 1.0 if lift == 0 else 0.35
                        q[px, py] = (int(r * f), int(g * f), int(b * f), 255)
                        break
    im.save(P + "debris_panel.png")


def mix(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def corrode(im, seed, rust=0.5, pits=0.3, streaks=0.0, dust=0.3, scale=1.0, slant=0.0, bite=1.0):
    """A thousand years on a metal sprite: rust blooms, pitting, runs down the face, and settled dust.

    `scale` is sprite pixels per blotch unit, `slant` how far the face drops per pixel across,
    `bite` how large each rusted-out hole is.
    """
    im = im.convert("RGBA")
    src, out = im.load(), im.copy()
    q = out.load()
    w, h = im.size
    for x in range(w):
        col = [y for y in range(h) if src[x, y][3] > 40]
        if not col:
            continue
        first, last = col[0], col[-1]
        run = smooth(0.56, 0.84, noise(x / (5.5 * scale), 3.3, seed + 5))
        pale = noise(x / (21 * scale), 9.1, seed + 6) > 0.55
        reach = 0.35 + 0.65 * noise(x / (8 * scale), 1.7, seed + 7)
        for y in range(first, last + 1):
            r, g, b, a = src[x, y]
            if a == 0:
                continue
            k = 0.35 if a < 200 else 1.0  # glass only gets grimy
            v = y - slant * x
            down = (y - first) / max(1, last - first)
            lum = 0.3 * r + 0.59 * g + 0.11 * b
            c = (r, g, b)
            grain = lattice(x, y, seed + 8)
            bloom = noise(x / (17 * scale), v / (17 * scale), seed)
            m = smooth(0.66 - 0.30 * rust, 0.86 - 0.24 * rust, bloom + 0.10 * (grain - 0.5) + 0.10 * down)
            scab = (lum * 1.08 + 14, lum * 0.70 + 6, lum * 0.47 + 3)
            c = mix(c, tuple(p * (0.82 + 0.32 * grain) for p in scab), 0.86 * m * k)
            if streaks:
                fade = smooth(reach, reach * 0.35, down) if reach > 0 else 0
                tone = (lum * 0.72 + 42, lum * 0.74 + 42, lum * 0.70 + 36) if pale else (lum * 0.78 + 12, lum * 0.50 + 5, lum * 0.34 + 2)
                c = mix(c, tone, streaks * run * fade * k * (0.75 + 0.5 * grain))
            hole = noise(x / (6.5 * scale * bite), v / (5.5 * scale * bite), seed + 2) + 0.16 * (m - 0.5)
            edge = 0.92 - 0.22 * pits if pits else 9
            if k == 1.0 and hole > edge:
                c = (9, 7, 7)
            elif k == 1.0 and hole > edge - 0.035:
                c = mix(c, (118, 62, 32), 0.7)
            film = dust * (0.35 + 0.45 * noise(x / (23 * scale), v / (15 * scale), seed + 3) + 0.55 * smooth(0.72, 1.0, down))
            c = mix(c, (lum * 0.62 + 34, lum * 0.56 + 29, lum * 0.47 + 22), min(0.8, film) * k)
            q[x, y] = (*(max(0, min(255, int(p))) for p in c), a)
    return out


def bury(im, seed, depth):
    """Sinks the foot of a prop into the earth."""
    im = im.copy()
    q = im.load()
    for x in range(im.width):
        col = [y for y in range(im.height) if q[x, y][3] > 40]
        if not col:
            continue
        line = col[-1] - depth * (0.5 + noise(x / 11, 2.2, seed))
        for y in range(im.height):
            r, g, b, a = q[x, y]
            if a and y > line - 5:
                t = smooth(line - 5, line, y)
                f = 0.8 + 0.4 * lattice(x, y, seed)
                q[x, y] = (*(int(p) for p in mix((r, g, b), (62 * f, 52 * f, 40 * f), t)), int(a * (1 - smooth(line + 1, line + 8, y))))
    return im


def worn_lockers():
    """Lockers 04 and 17 with the paint all but gone: a few flecks of each stroke are left."""
    plain = Image.open(P + "prop_locker_plain.png").convert("RGBA")
    out = []
    for name, paint in (("prop_locker", (1.0, 1.0, 1.0)), ("prop_locker_17", (0.86, 1.02, 0.94))):
        im = Image.open(f"{P}{name}.png").convert("RGBA")
        q = im.load()
        for y in range(80, 134):
            for x in range(8, 56):
                bare = plain.getpixel((x, y))
                if bare[3] < 255 or q[x, y][3] < 255:
                    continue
                bare = tuple(min(255, p * f) for p, f in zip(bare, paint))
                left = 0.22 + 0.60 * smooth(0.48, 0.66, noise(x / 5, y / 5, 404))
                q[x, y] = (*(int(p) for p in mix(bare, q[x, y][:3], left)), 255)
        out.append(im)
    return out


def silt():
    """Dust drifted against a wall, for the tile edge running from the top corner to the right corner."""
    for n in range(2):
        im = Image.new("RGBA", (128, 64))
        q = im.load()
        for py in range(64):
            for px in range(128):
                sx, sy = (px + 0.5 - 64) / 64, (py + 0.5) / 32
                x, y = (sx + sy) / 2, (sy - sx) / 2  # along the wall, away from it
                if not (0 <= x < 1 and 0 <= y < 1):
                    continue
                # Same depth at both ends, so neighbouring tiles join up
                mid = math.sin(x * math.pi)
                deep = 0.34 + mid * (0.56 * noise(x * 3.1, 5.0, 600 + n) - 0.12)
                a = smooth(deep, deep * 0.25, y + 0.07 * (noise(px / 5, py / 4, 610 + n) - 0.5))
                f = 0.72 + 0.34 * noise(px / 4, py / 3, 620 + n) + 0.16 * lattice(px, py, 630 + n)
                q[px, py] = (int(104 * f), int(93 * f), int(76 * f), int(235 * a))
        im.save(f"{A}silt_{n}.png")


def aged():
    """Weathered copies of everything aboard except the reactor and the stasis pod, which were built to last."""
    os.makedirs(A, exist_ok=True)

    def prop(name):
        return Image.open(f"{P}{name}.png")

    def save(im, name):
        im.save(f"{A}{name}.png")

    # Back walls drop half a pixel per pixel across
    save(corrode(prop("hull_wall"), 11, 0.55, 0.35, 0.75, 0.30, 1.0, 0.5), "hull_wall_0")
    save(corrode(prop("hull_wall"), 47, 0.72, 0.62, 0.85, 0.30, 1.0, 0.5), "hull_wall_1")
    save(corrode(prop("hull_wall_window"), 23, 0.50, 0.20, 0.70, 0.30, 1.0, 0.5), "hull_wall_window")
    save(corrode(prop("hull_wall_damaged"), 31, 0.80, 0.55, 0.80, 0.30, 1.0, 0.5), "hull_wall_damaged")
    for i, name in enumerate(("front_hull_0", "front_hull_1", "front_hull_torn", "front_hatch", "front_windshield", "wall_stub")):
        save(corrode(prop(name), 60 + i * 9, 0.68, 0.45, 0.70, 0.28, 1.15, 0.5), name)
    save(corrode(prop("boarding_ramp"), 130, 0.60, 0.30, 0.0, 0.40, 2.0), "boarding_ramp")

    l04, l17 = worn_lockers()
    save(corrode(l04, 140, 0.50, 0.30, 0.55, 0.40, 1.3), "prop_locker")
    save(corrode(l17, 151, 0.60, 0.35, 0.60, 0.40, 1.3), "prop_locker_17")
    save(corrode(prop("prop_locker_plain"), 162, 0.66, 0.45, 0.65, 0.40, 1.3), "prop_locker_plain")
    save(corrode(prop("prop_locker_rust"), 173, 0.85, 0.60, 0.60, 0.35, 1.3), "prop_locker_rust")
    save(corrode(prop("prop_crate"), 184, 0.62, 0.30, 0.0, 0.60, 0.8), "prop_crate")
    for i, name in enumerate(("prop_kitchenette", "prop_bathroom", "prop_dining", "prop_desk", "prop_shower")):
        save(corrode(prop(name), 200 + i * 11, 0.48, 0.18, 0.35, 0.58, 0.9), name)

    save(bury(corrode(prop("prop_crate"), 271, 0.80, 0.45, 0.0, 0.55, 0.8), 272, 17), "crate_buried")
    save(bury(corrode(prop("hull_railing_damaged"), 281, 0.90, 0.30, 0.0, 0.35, 0.8), 282, 15), "railing_buried")
    panel = corrode(prop("debris_panel"), 291, 0.90, 0.50, 0.0, 0.50, 1.6)
    q = panel.load()
    for y in range(panel.height):
        for x in range(panel.width):
            r, g, b, a = q[x, y]
            t = smooth(0.50, 0.66, noise(x / 38, y / 20, 292))
            f = 0.8 + 0.4 * lattice(x, y, 293)
            q[x, y] = (*(int(p) for p in mix((r, g, b), (54 * f, 47 * f, 36 * f), 0.9 * t)), int(a * (1 - 0.55 * t)))
    save(panel, "debris_panel")

    # Deck plates; 4 and 5 are 1 and 0 again, eaten right through
    for i, (name, rust, pits) in enumerate((("hull_0", 0.52, 0.0), ("hull_1", 0.50, 0.0), ("hull_2", 0.62, 0.0), ("hull_3", 0.60, 0.0), ("hull_1", 0.90, 1.05), ("hull_0", 0.85, 0.85))):
        save(corrode(Image.open(f"{T}deck_{name}.png"), 300 + i * 13, rust, pits, 0.0, 0.42, 1.25, 0.0, 2.2), f"deck_{i}")
    silt()


def enlarge(name):
    """Redraws a small sprite at three times the size with hard edges, for props shown far above their own size."""
    k = 3
    src = Image.open(f"{P}{name}.png").convert("RGBA")
    # Spread colour out past the outline first, so the cut-out colour cannot bleed back in
    solid = src.copy()
    solid.putalpha(src.getchannel("A").point(lambda a: 255 if a > 200 else 0))
    fill = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for r in (6, 3, 2, 1):
        soft = solid.convert("RGBa").filter(ImageFilter.GaussianBlur(r)).convert("RGBA")
        soft.putalpha(soft.getchannel("A").point(lambda a: 255 if a > 8 else 0))
        fill.alpha_composite(soft)
    fill.alpha_composite(solid)
    size = (src.width * k, src.height * k)
    rgb = fill.convert("RGB")
    big = rgb.resize(size, Image.BICUBIC)
    # Sharpen hard, but never past the lightest and darkest source pixels nearby, which would leave halos
    hi = rgb.filter(ImageFilter.MaxFilter(3)).resize(size, Image.BILINEAR)
    lo = rgb.filter(ImageFilter.MinFilter(3)).resize(size, Image.BILINEAR)
    for radius, percent in ((2.2, 170), (1.3, 130)):
        big = big.filter(ImageFilter.UnsharpMask(radius, percent, 0))
        big = ImageChops.lighter(ImageChops.darker(big, hi), lo)
    alpha = src.getchannel("A").resize(size, Image.BICUBIC)
    big.putalpha(alpha.point(lambda a: max(0, min(255, int((a - 150) * 3.2)))))
    big.save(f"{A}{name}.png")


def cut_out(name, trim=3, speck=120):
    """A full-size render from assets/source with its flat grey backdrop removed.

    `trim` is the edge filter size, `speck` the largest enclosed patch of backdrop colour to keep.
    """
    im = Image.open(f"assets/source/{name}.png").convert("RGB")
    w, h = im.size
    bg = im.getpixel((4, 4))
    diff = ImageChops.difference(im, Image.new("RGB", im.size, bg)).convert("L")
    flat_px = diff.point(lambda d: 255 if d < 16 else 0)
    q, seen = flat_px.load(), bytearray(w * h)
    for start in range(w * h):
        if seen[start] or not q[start % w, start // w]:
            continue
        seen[start] = 1
        stack, blob, border = [start], [], False
        while stack:
            at = stack.pop()
            blob.append(at)
            x, y = at % w, at // w
            border = border or x in (0, w - 1) or y in (0, h - 1)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h and q[nx, ny] and not seen[ny * w + nx]:
                    seen[ny * w + nx] = 1
                    stack.append(ny * w + nx)
        # Backdrop, including what shows through loops of pipe; anything smaller is a highlight
        if border or len(blob) > speck:
            for at in blob:
                q[at % w, at // w] = 128
    solid = flat_px.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(trim))
    im.putalpha(solid)
    return im


def redrawn():
    """Fits the redrawn reactor and console to the scene, three pixels to the point."""
    os.makedirs(A, exist_ok=True)
    core = cut_out("core_reactor")
    core = core.crop(core.getchannel("A").getbbox())
    core.convert("RGBa").resize((444, round(444 * core.height / core.width)), Image.LANCZOS).convert("RGBA").save(A + "core_reactor.png")

    # The console was drawn too shallow. Squeeze and shear it so its length and depth both run 2:1
    # while uprights stay upright. Result is 160 x 156 points with the near bottom corner at (26, 152).
    helm = cut_out("helm_console")
    k, u = 3, 1280 / 768
    a, c, d = 0.209 / u, -0.0385 / u, 0.227 / u
    cx, cy = 138 * u, 418 * u
    size, ss = (160 * k, 156 * k), 2
    s = k * ss
    inv = (1 / (a * s), 0, cx - 26 / a, -c / (a * d * s), 1 / (d * s), cy - 152 / d + 26 * c / (a * d))
    helm = helm.convert("RGBa").transform((size[0] * ss, size[1] * ss), Image.AFFINE, inv, Image.BICUBIC)
    helm.resize(size, Image.LANCZOS).convert("RGBA").save(A + "helm_console.png")

    # The cot gets the same correction. Result is 116 x 88 points with its left foot at (4, 68).
    cot = cut_out("prop_cot", 5, 6)
    u = 1280 / 1024
    a, c, d = 0.144 / u, -0.0118 / u, 0.1562 / u
    cx, cy = 140 * u, 408 * u
    size = (116 * k, 88 * k)
    inv = (1 / (a * s), 0, cx - 4 / a, -c / (a * d * s), 1 / (d * s), cy - 68 / d + 4 * c / (a * d))
    cot = cot.convert("RGBa").transform((size[0] * ss, size[1] * ss), Image.AFFINE, inv, Image.BICUBIC)
    cot.resize(size, Image.LANCZOS).convert("RGBA").save(A + "prop_cot.png")


STEPS = (ground, lockers, front_edges, ramp, earth, debris, aged, redrawn)

if __name__ == "__main__":
    # Name steps to run only those, for example: derive_art.py redrawn
    for step in STEPS:
        if len(sys.argv) < 2 or step.__name__ in sys.argv[1:]:
            step()
    if len(sys.argv) < 2 or "vines" in sys.argv[1:]:
        enlarge("vines_overlay")
