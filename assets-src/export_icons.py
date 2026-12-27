"""Exports EMBER's own painted symbols, icons and eye from the firmware source as
white-on-transparent masks for the desktop app. Run: export_icons.py <EMBER source> <out>"""
import os, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
sys.argv = ["gen", os.path.join(src, "fonts"), "/tmp"]
sys.path.insert(0, os.path.join(src, "tools"))
import gen_assets as g, brush
def save(im, name):
    a = im.convert("L"); w = Image.new("LA", a.size, 255); w.putalpha(a); w.save(f"{out}/{name}.png")
for n in brush.HOME + brush.SIGNS: save(brush.symbol(n, 256), "sy-" + n)
save(g.eye(512), "sy-eye"); save(g.eye(512, True), "sy-shut")
for n in g.ICONS:
    p = g.Pen(n); getattr(g, "i_" + n)(p); save(p.done(96), "ic-" + n)
print(brush.HOME, brush.SIGNS, g.ICONS)
