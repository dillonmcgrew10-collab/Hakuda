#!/usr/bin/env python3
"""Puts a new EMBER into EMBER DESKTOP itself, so that it comes with the next installer.

usage: tools/add-ember.py EMBER-4.6.zip [confirmed|simulator] ["one sentence about it"]

Not needed for using a new version: EMBER DESKTOP finds EMBER-4.6.zip in Downloads by itself.
Keeps the newest confirmed version and the ones given here; see firmware/packages.json.
Say "confirmed" only after that very version ran on a real iPod.
"""
import hashlib, json, os, re, shutil, sys, zipfile
if len(sys.argv) < 2: sys.exit(__doc__)
src = sys.argv[1]; status = sys.argv[2] if len(sys.argv) > 2 else "simulator"
if status not in ("confirmed", "simulator"): sys.exit("The second word is confirmed or simulator.")
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src-tauri", "resources", "firmware")
sha = lambda b: hashlib.sha256(b).hexdigest()
z = zipfile.ZipFile(src); main = min((n for n in z.namelist() if n.endswith("rockbox.ipod")), key=lambda n: n.count("/"), default=None)
if not main: sys.exit("There is no rockbox.ipod in it.")
b = z.read(main); m = re.search(rb"Version (\d[\d.]*\d)  for  %s", b)
if not m or b[4:8] != b"nn3g" or (int.from_bytes(b[:4], "big") - sum(b[8:])) & 0xFFFFFFFF != 117: sys.exit("This is not an undamaged EMBER for the iPod nano 3G.")
version = m[1].decode(); base = main[: -len("rockbox.ipod")]
if sum(n.startswith(base + "codecs/") and n.endswith(".codec") for n in z.namelist()) < 40: sys.exit("Sound decoders are missing.")
said = sys.argv[3] if len(sys.argv) > 3 else {"confirmed": "Confirmed working on the iPod.", "simulator": "Tested in the simulator only, not on an iPod yet."}[status]
path = os.path.join(here, "packages.json"); old = json.load(open(path)) if os.path.exists(path) else []
file = f"ember-{version}.zip"; shutil.copyfile(src, os.path.join(here, file))
new = [dict(version=version, status=status, summary=said, profile="nano3g", file=file, zip_sha256=sha(open(src, "rb").read()), sha256=sha(b))] + [p for p in old if p["version"] != version]
new.sort(key=lambda p: [int(x) for x in p["version"].split(".")], reverse=True); json.dump(new, open(path, "w"), indent=1)
print("EMBER", version, status, "is in. Run the tests, raise the version of EMBER DESKTOP, then ./build-windows.sh")
