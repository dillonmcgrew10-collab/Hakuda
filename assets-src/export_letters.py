"""Packs EMBER's cut-out title letters (gen_assets.cut_letter) into one atlas."""
import json, os, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
sys.argv = ["gen", os.path.join(src, "fonts"), "/tmp"]
sys.path.insert(0, os.path.join(src, "tools"))
import gen_assets as g
S = 84; W = 2048; x = y = rowh = 0
im = Image.new("L", (W, 4096), 0); meta = {}
for c in g.CUT_CODES:
    for v in range(4):
        small, top, adv = g.cut_letter(c, S, v)
        w, h = small.size
        if x + w + 2 > W: x, y, rowh = 0, y + rowh + 2, 0
        im.paste(small, (x, y)); meta.setdefault(chr(c), []).append([x, y, w, h, top, adv])
        x += w + 2; rowh = max(rowh, h)
H = y + rowh
im = im.crop((0, 0, W, H)); la = Image.new("LA", im.size, 255); la.putalpha(im); la.save(out + "/public/art/letters.png")
json.dump({"size": S, "w": W, "h": H, "g": meta}, open(out + "/src/letters.json", "w"), separators=(",", ":"))
print(W, H)
