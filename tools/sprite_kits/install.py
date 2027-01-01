"""Put the sprites the game draws into assets/kit and rewrite pkg/native/kits.blood. Run build.sh first.

A sprite is installed when the game code names its constant: K_ plus its file name, so
bed_aged_broken_v0.png is K_BED_AGED_BROKEN_0. To show another state, use its constant and run this again.
"""
import glob, json, os, re, shutil, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
KIT, NATIVE = ROOT + "/assets/kit", ROOT + "/pkg/native"
PT = 88 / 64    # points per art pixel: a tile is 88 points and 64 pixels wide
SCALE = 4       # enlarged so the game's smoothing keeps hard pixel edges

have = {}
for table in glob.glob(HERE + "/out/*.json"):
    for s in json.load(open(table))["sprites"]:
        have["K_" + re.sub(r"_V(\d)$", r"_\1", s["file"][:-4].upper().replace("-", "_"))] = s
code = "".join(open(f).read() for f in glob.glob(NATIVE + "/*.blood") if not f.endswith("/kits.blood"))
used = sorted(set(re.findall(r"\bK_[A-Z0-9_]+\b", code)))
missing = [c for c in used if c not in have]
if missing:
    sys.exit("no built sprite for " + ", ".join(missing))

shutil.rmtree(KIT, ignore_errors=True)    # holds only files written by this script
os.makedirs(KIT)
subprocess.run([sys.executable, HERE + "/repixel.py", ROOT + "/assets", KIT, HERE + "/kits/style.json"], check=True)
rows = []
for c in used:
    s = have[c]
    im = Image.open(HERE + "/out/" + s["file"]).convert("RGBA")
    im.resize((im.width * SCALE, im.height * SCALE), Image.NEAREST).save(KIT + "/" + s["file"])
    nums = ", ".join("%.3f" % (v * PT) for v in s["size"] + s["anchor"])
    rows.append('    v.push(spr(host, "assets/kit/%s", %s))' % (s["file"], nums))
with open(NATIVE + "/kits.blood", "w") as f:
    f.write("namespace munacra_native\n\n// Written by tools/sprite_kits/install.py: sizes and anchors in points. Do not edit.\n"
            + "".join("const %s: u64 = %d\n" % (c, i) for i, c in enumerate(used))
            + "\nfn load_kits(host: u64) -> Vec<Spr> needs { ui.WindowHost, std.os.Libc } {\n    let v: Vec<Spr> = Vec.new()\n"
            + "\n".join(rows) + "\n    v\n}\n")
print(len(used), "sprites installed")
