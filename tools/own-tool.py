#!/usr/bin/env python3
"""Puts the mks5lboot.exe of resources/dfu into the EMBER packages that come with the installer.

usage: tools/own-tool.py        after tools/add-ember.py, before ./build-windows.sh

EMBER packages bring an mks5lboot.exe whose exact source was never published. The one here can be built
again from mks5lboot-Source.zip, so only that one is passed on. EMBER itself is not touched.
"""
import hashlib, json, os, zipfile
res = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src-tauri", "resources"); sha = lambda b: hashlib.sha256(b).hexdigest()
tool = open(os.path.join(res, "dfu", "mks5lboot.exe"), "rb").read(); lst = os.path.join(res, "firmware", "packages.json"); packs = json.load(open(lst))
for p in packs:
    f = os.path.join(res, "firmware", p["file"]); src = zipfile.ZipFile(f); old = next((src.read(n) for n in src.namelist() if n.endswith("tools/mks5lboot.exe")), None)
    if old in (None, tool): print("EMBER", p["version"], "is right already"); continue
    with zipfile.ZipFile(f + ".new", "w") as z:
        for i in src.infolist():
            b = src.read(i)
            if i.filename.endswith("tools/mks5lboot.exe"): b = tool
            if i.filename.endswith("SHA256SUMS.txt"): assert sha(old).encode() in b; b = b.replace(sha(old).encode(), sha(tool).encode())
            z.writestr(i, b, compress_type=i.compress_type, compresslevel=9)
    src.close(); os.replace(f + ".new", f); p["zip_sha256"] = sha(open(f, "rb").read()); print("EMBER", p["version"], "has the tool that can be built again")
json.dump(packs, open(lst, "w"), indent=1)
