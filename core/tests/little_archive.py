"""A small stand-in for archive.org for e2e.py: same addresses, same shape of answers. Invented songs."""
import hashlib, http.server, json, subprocess, urllib.parse
def tone(hz, s=6): return subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"sine=frequency={hz}:duration={s}", "-b:a", "128k", "-f", "mp3", "-"], capture_output=True).stdout
def item(title, who, lic, songs): return dict(title=title, creator=who, licenseurl=lic), {f"{i:02d} {n}.mp3": tone(200 + 11 * sum(map(ord, title)) % 900 + i * 37) for i, n in enumerate(songs, 1)}
CC = "https://creativecommons.org/"
ITEMS = {"small-hours": item("Small Hours", "Mira Vale", CC + "licenses/by/4.0/", ["Paper Lanterns", "Glass Hour", "Tin Roof", "Long Way Down", "Ferry", "Last Bus"]), "copper-rain": item("Copper Rain EP", "The Low Tide", CC + "licenses/by-nc-nd/3.0/", ["Copper Rain", "Slate"]), "winter-line": item("Winter Line", "Oskar Fenn", CC + "publicdomain/mark/1.0/", ["Winter Line"])}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p = urllib.parse.unquote(self.path); b = b""; code = 200
        if p.startswith("/advancedsearch"): b = json.dumps(dict(response=dict(numFound=0 if "zzz" in p else 3, docs=[] if "zzz" in p else [dict(identifier=k, licenseurl=v[0]["licenseurl"]) for k, v in ITEMS.items()]))).encode()
        elif p.startswith("/metadata/"): m, f = ITEMS[p.split("/")[2]]; b = json.dumps(dict(metadata=m, files=[dict(name=n, source="original", format="VBR MP3", title=n[3:-4], track=n[:2], length="6.0", size=str(len(d)), sha1=hashlib.sha1(d).hexdigest()) for n, d in f.items()])).encode()
        elif p.startswith("/download/"): _, _, i, n = p.split("/", 3); b = ITEMS[i][1].get(n, b""); code = 200 if b else 404
        self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
def start(port=8931): import threading; s = http.server.ThreadingHTTPServer(("127.0.0.1", port), H); threading.Thread(target=s.serve_forever, daemon=True).start(); return f"http://127.0.0.1:{port}"
