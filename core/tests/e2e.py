"""Drives the real EMBER DESKTOP window (Linux build with --features sim,custom-protocol) through a whole visit.
Needs tauri-driver, WebKitWebDriver, xvfb and selenium. Usage: xvfb-run python3 e2e.py <binary>"""
import json, os, subprocess, sys, time, signal
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.options import ArgOptions
R = "/tmp/e2e"; BIN = os.path.abspath(sys.argv[1]); ok = 0
os.environ.update(EMBER_DESKTOP_SIM=R + "/ipod", EMBER_DESKTOP_DATA=R + "/data", HOME=R + "/home", EMBER_DESKTOP_DOWNLOADS=R + "/dl", XDG_MUSIC_DIR=R + "/home/Music", WEBKIT_DISABLE_DMABUF_RENDERER="1", LIBGL_ALWAYS_SOFTWARE="1")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import little_archive; os.environ["EMBER_DESKTOP_ARCHIVE"] = little_archive.start()
# a stand-in for GitHub: a folder, and a release signed by the real signing tool with a key made for this run
GH = R + "/gh/releases/latest/download"; TOOL = R + "/tool"; os.makedirs(GH); os.makedirs(TOOL + "/Release"); import http.server, threading, functools, shutil
class Hub(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, src, out):
        while b := src.read(60000): out.write(b); time.sleep(.05)
hub = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Hub, directory=R + "/gh")); threading.Thread(target=hub.serve_forever, daemon=True).start(); shutil.copy(os.path.join(os.path.dirname(BIN), "ember-release"), TOOL)
def tool(say): return subprocess.run([TOOL + "/ember-release"], input=say, capture_output=True, text=True, env={**os.environ, "EMBER_KEY_DIR": R + "/key"})
t1 = tool("\n"); assert t1.returncode == 0 and "There is no release to sign" in t1.stdout, t1.stdout
os.environ["EMBER_DESKTOP_UPDATE_KEY"] = open(TOOL + "/EMBER-PUBLIC-KEY.txt").read(); os.environ["EMBER_DESKTOP_UPDATES"] = f"http://127.0.0.1:{hub.server_port}"
drv = subprocess.Popen(["/root/.cargo/bin/tauri-driver"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
def start():
    o = ArgOptions(); o.set_capability("browserName", "wry"); o.set_capability("tauri:options", {"application": BIN}); return webdriver.Remote("http://127.0.0.1:4444", options=o)
def T(name, good, more=""):
    global ok
    print(("ok    " if good else "FAIL  ") + name, more if not good else ""); ok += bool(good)
    if not good: shot("fail"); sys.exit(finish(1))
def finish(c): 
    try: d.quit()
    except Exception: pass
    drv.send_signal(signal.SIGTERM); return c
def text(): return d.execute_script("return document.body.innerText")
def until(f, s=25):
    t = time.time()
    while time.time() - t < s:
        try:
            r = f()
            if r: return r
        except Exception: pass
        time.sleep(.15)
def click(label, scope="//"):
    b = until(lambda: next((x for x in d.find_elements(By.XPATH, f"{scope}button[normalize-space()='{label}' or @title='{label}']") if x.is_displayed() and x.is_enabled()), None), 12)
    if not b: T("button " + label, False, text()[:900])
    d.execute_script("arguments[0].scrollIntoView({block:'center'})", b); b.click(); time.sleep(.35)
def shot(n): assert "not found" not in text() and "went wrong" not in text(), text()[-300:]; time.sleep(.5); d.save_screenshot(f"{R}/{n}.png")
def call(cmd, **a): return d.execute_async_script("const [c,a,done]=arguments;window.__TAURI_INTERNALS__.invoke(c,a).then(x=>done({ok:x}),e=>done({err:e}))", cmd, a)
def pack(v):
    import zipfile, hashlib
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src-tauri/resources/firmware/ember-4.5.zip"); z = zipfile.ZipFile(src); m = bytearray(z.read("EMBER-4.5/files/rockbox.ipod")); i = m.index(b"Version 4.5  for"); m[i:i + 11] = b"Version " + v.encode(); m[:4] = ((sum(m[8:]) + 117) & 0xffffffff).to_bytes(4, "big"); os.makedirs(R + "/dl", exist_ok=True)
    with zipfile.ZipFile(R + f"/dl/EMBER-{v}.zip.part", "w", zipfile.ZIP_DEFLATED) as o:
        for n in z.namelist():
            if "/files/" in n and not n.endswith("/"): o.writestr(n.replace("4.5", v), bytes(m) if n.endswith("rockbox.ipod") else z.read(n))
    os.rename(R + f"/dl/EMBER-{v}.zip.part", R + f"/dl/EMBER-{v}.zip")
d = start(); d.set_window_size(1280, 820); d.set_script_timeout(60)
sp = until(lambda: d.find_elements(By.CSS_SELECTOR, "iframe.splash"), 10); T("the opening plays", sp); time.sleep(3.2); shot("splash"); T("and ends by itself", until(lambda: not d.find_elements(By.CSS_SELECTOR, "iframe.splash"), 12))
T("iPod is found on the dashboard", until(lambda: "FULLY SUPPORTED" in text())); shot("1-dashboard")
click("Synchronization"); T("no sync without EMBER", until(lambda: "no EMBER on this iPod" in text()))
click("Firmware Installer"); T("both versions listed", until(lambda: "EMBER 4.3.2" in text() and "EMBER 4.5" in text() and "CONFIRMED ON THE IPOD" in text())); shot("2-firmware")
d.find_elements(By.XPATH, "//button[normalize-space()='Install']")[-1].click(); time.sleep(.3); b = d.find_element(By.XPATH, "//button[normalize-space()='Install EMBER 4.3.2']"); T("install needs the tick", not b.is_enabled()); d.find_element(By.CSS_SELECTOR, ".modal input").click(); shot("3-install"); click("Install EMBER 4.3.2")
T("install is verified", until(lambda: "45 files were read back and match" in text(), 60)); shot("4-installed"); click("Close"); T("version shown", until(lambda: "EMBER 4.5 can replace 4.3.2" in text()))
pack("4.6"); T("a new version in Downloads is found by itself", until(lambda: "EMBER 4.6 can replace 4.3.2" in text() and "NOT TRIED YET" in text(), 30)); shot("4a-update"); click("Dashboard"); T("the dashboard offers it", until(lambda: "Update to 4.6" in text())); shot("4b-dashboard"); click("Update to 4.6"); click("Update"); T("and warns that nobody tried it", until(lambda: "has not been tried on an iPod" in text())); d.find_element(By.CSS_SELECTOR, ".modal input").click(); click("Install EMBER 4.6"); T("update is verified", until(lambda: "EMBER 4.6 is on the iPod" in text(), 60)); click("Close"); T("the old version is kept", until(lambda: "EMBER 4.3.2 is kept" in text())); T("not yet proven", "NOT TRIED YET" in text())
open(R + "/ipod/disk/.rockbox/ember-report.txt", "w").write("EMBER problem report.\n\nversion:   EMBER 4.6, on Rockbox x\nbattery:   82%, 3900 mV, plugged in\n"); click("Device Manager"); click("Look again"); T("battery from the report", until(lambda: "82 %" in text())); click("Firmware Installer"); T("proven once the iPod says so", until(lambda: "HAS RUN ON YOUR IPOD" in text())); shot("4c-proven"); d.find_elements(By.XPATH, "//button[normalize-space()='Install older']")[-1].click(); T("going older warns", until(lambda: "This is older than EMBER 4.6" in text())); click("Not now"); click("Go back"); click("Swap versions"); T("back to 4.3.2", until(lambda: "EMBER 4.6 can replace 4.3.2" in text()))
click("Check files"); T("check files after going back", until(lambda: "normal after going back" in text()))
T("boot loader tools are off outside Windows", not d.find_element(By.XPATH, "//button[normalize-space()='Open boot loader tools']").is_enabled())
click("Music Studio"); r = call("add_files", paths=[R + "/in"]); T("a folder adds four songs", r.get("ok") == 4, r); T("queue finishes", until(lambda: text().count("DONE") == 4, 60)); shot("5-studio")
f = d.find_element(By.CSS_SELECTOR, "input[aria-label=Link]"); f.send_keys("https://youtube.com/watch?v=bad"); click("Look up"); T("bad link is explained", until(lambda: "does not point to one video" in text()))
click("Music Library"); T("library lists them", until(lambda: "Smoke Signals" in text() and "4 SONGS" in text())); shot("6-library")
s = d.find_element(By.CSS_SELECTOR, "input[aria-label=Search]"); s.send_keys("harb"); T("search", until(lambda: "1 SONG" in text() and "Smoke" not in text())); d.execute_script("arguments[0].select()", s); s.send_keys("\ue003"); until(lambda: "4 SONGS" in text())
click("Edit details of Harbour"); i = until(lambda: d.find_elements(By.CSS_SELECTOR, ".modal input")); T("editor opens", len(i) == 7); i[2].send_keys("Tide & water"); shot("7-edit"); click("Save"); T("tags are saved", until(lambda: "Tide & water" in text() and not d.find_elements(By.CSS_SELECTOR, ".modal")), text()[-300:])
click("Albums"); T("albums", until(lambda: d.find_elements(By.CSS_SELECTOR, ".album"))); shot("8-albums")
click("Synchronization"); T("plan", until(lambda: "Copy 4 songs" in text())); shot("9-sync"); click("Copy 4 songs"); T("sync is verified", until(lambda: "4 copied and read back without a difference" in text(), 60)); shot("10-synced"); click("Close"); T("nothing left to copy", until(lambda: "Everything is on the iPod already" in text())); T("not claimed as recognised yet", "NOT READ YET" in text() and "IN THE LIST" not in text())
d.find_elements(By.CSS_SELECTOR, "input[aria-label^='Remove']")[0].click(); time.sleep(.3); d.find_element(By.XPATH, "//button[.//i and starts-with(normalize-space(),'Copy')]").click(); T("removing asks first", until(lambda: "cannot be brought back" in text())); shot("11-remove"); n = lambda: sum(len(f) for _, _, f in os.walk(R + "/ipod/disk/Music")); T("nothing removed yet", n() == 4); click("Keep them"); T("still all there", n() == 4)
click("Music Studio"); ib = R + "/home/Music/EMBER Inbox"; T("the inbox is there and watched", until(lambda: "WATCHING" in text() and os.path.isdir(ib))); subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=777:duration=9", ib + "/Dusk Orchard - Field Notes.flac"]); T("a song in it is added by itself", until(lambda: "From the inbox. In your library" in text(), 30)); shot("18-inbox")
click("Free music"); T("free music starts empty", until(lambda: "Most chart music is not here" in text())); shot("19-free"); f = d.find_element(By.CSS_SELECTOR, "input[aria-label='Search free music']"); f.send_keys("hours\ue007"); T("songs with their rights", until(lambda: all(x in text() for x in ["Paper Lanterns", "FREE TO SHARE", "FREE FOR YOURSELF", "PUBLIC DOMAIN", "3 RELEASES"]))); T("five songs of a long release", "Last Bus" not in text()); d.find_element(By.XPATH, "//div[contains(@class,'row')][.//b[text()='Winter Line']]//button[normalize-space()='Add']").click(); T("one is added", until(lambda: "IN LIBRARY" in text(), 30)); shot("20-found"); d.find_element(By.XPATH, "//button[@title='About Copper Rain']").click(); T("what you may do is said", until(lambda: "You may not earn money with it" in text() and "CC" not in text() and "BY-NC-ND 3.0" in text())); shot("21-about"); click("Add all 2 songs"); T("a whole release", until(lambda: text().count("IN LIBRARY") == 3, 30)); click("Music Library"); T("they are in the library", until(lambda: "8 SONGS" in text() and "The Low Tide" in text())); click("Music Studio"); click("Clear finished"); click("Free music"); T("the results are still there, also after clearing the queue", until(lambda: "Paper Lanterns" in text() and text().count("IN LIBRARY") == 3)); f = d.find_element(By.CSS_SELECTOR, "input[aria-label='Search free music']"); d.execute_script("arguments[0].select()", f); f.send_keys("zzz\ue007"); T("nothing found is said plainly", until(lambda: "Nothing found for zzz" in text()))
click("Device Manager"); T("details", until(lambda: "Not reported over USB" in text() and "FAT32" in text())); shot("12-device")
click("Settings"); t = [x for x in d.find_elements(By.CSS_SELECTOR, ".toggle") if "Simple mode" in x.text][0]; d.execute_script("arguments[0].scrollIntoView({block:'center'})", t); t.click(); T("simple mode", until(lambda: d.find_elements(By.CSS_SELECTOR, ".app.simple"))); shot("13-simple"); t = [x for x in d.find_elements(By.CSS_SELECTOR, ".toggle") if "Simple mode" in x.text][0]; t.click(); time.sleep(.4); shot("14-settings"); t = [x for x in d.find_elements(By.CSS_SELECTOR, ".toggle") if "Opening animation" in x.text][0]; t.click(); time.sleep(.4)
click("About EMBER"); T("about", until(lambda: "EMBER DESKTOP 1.2.0" in text())); shot("15-about")
click("Device Manager"); os.rename(R + "/ipod/device.json", R + "/ipod/away.json"); T("unplugging is noticed", until(lambda: "Windows does not see an iPod" in text())); shot("16-none"); json.dump({"pid": "1261", "capacity": 80000000000, "filesystem": "FAT32"}, open(R + "/ipod/device.json", "w")); T("iPod classic is unsupported", until(lambda: "UNSUPPORTED" in text() and "iPod classic" in text())); click("Firmware Installer"); T("and nothing can be installed on it", until(lambda: "does not run on this device" in text()) and not any(b.is_enabled() for b in d.find_elements(By.XPATH, "//button[starts-with(normalize-space(),'Install') and not(contains(@class,'nav'))]"))); shot("17-classic")
d.quit(); time.sleep(1); os.replace(R + "/ipod/away.json", R + "/ipod/device.json"); d = start(); T("starts again without the opening, as set", until(lambda: "FULLY SUPPORTED" in text()) and not d.find_elements(By.CSS_SELECTOR, "iframe.splash")); T("library is still there", until(lambda: "8 SONGS" in text()))
click("Settings"); T("settings say nothing newer is out", until(lambda: "Nothing newer is out. Looked today at" in text())); shot("21-settings")
F = "EMBER-DESKTOP-Setup.exe"; open(TOOL + "/Release/" + F, "wb").write(f"#!/bin/sh\necho yes > {R}/ran\nexit 0\n".encode() + "1.3.0".encode("utf-16-le") + b"\n" * 2200000); json.dump(dict(app="EMBER DESKTOP", version="1.3.0", date="2026-12-28", short="Playlists and two repairs", news=["Playlists you can make on the computer", "Two small repairs"], file=F), open(TOOL + "/Release/release.json", "w"))
T("the tool asks before signing", tool("no\n\n").returncode == 1 and not os.path.exists(TOOL + "/Release/EMBER-DESKTOP.update")); j = open(TOOL + "/Release/release.json").read(); open(TOOL + "/Release/release.json", "w").write(j.replace("1.3.0", "1.4.0")); T("and refuses a wrong version", "is not version 1.4.0" in tool("YES\n\n").stdout); open(TOOL + "/Release/release.json", "w").write(j); r = tool("YES\n\n"); T("then signs", r.returncode == 0, r.stdout); key = open(R + "/key/EMBER-SECRET-KEY.txt").read().split()[-1]; T("the secret half is not in anything it hands out", all(key.encode() not in open(os.path.join(p, f), "rb").read() for p, _, l in os.walk(TOOL) for f in l) and key not in t1.stdout + r.stdout)
for f in [F, "EMBER-DESKTOP.update"]: shutil.copy(TOOL + "/Release/" + f, GH)
click("Look now"); T("the new version is found", until(lambda: "1.3 is ready. Looked today" in text())); shot("22-found"); click("Dashboard"); T("the dashboard offers it", until(lambda: "EMBER DESKTOP 1.3 is ready" in text())); shot("23-offer"); click("What is new"); T("the news come first", until(lambda: "You have 1.2. This one brings:" in text() and "Two small repairs" in text())); shot("24-news"); click("Later"); T("later keeps the offer", until(lambda: "This one brings" not in text() and "EMBER DESKTOP 1.3 is ready" in text()))
click("Update", "//*[contains(@class,'offer')]//"); T("the bar moves with the download", until(lambda: 3 < len(d.find_elements(By.CSS_SELECTOR, ".modal .blocks .on")) < 30)); shot("25-updating"); click("Stop"); T("stopping changes nothing", until(lambda: "Stopped. Nothing was changed." in text()) and not os.path.exists(R + "/ran") and not [f for f in os.listdir(R + "/data/update") if f.endswith((".exe", ".part"))])
b = bytearray(open(GH + "/" + F, "rb").read()); b[999] ^= 1; open(GH + "/" + F, "wb").write(b); click("Update", "//*[contains(@class,'offer')]//"); T("a changed download is thrown away", until(lambda: "not what the maker signed" in text()) and not os.path.exists(R + "/ran")); shot("26-refused"); b[999] ^= 1; open(GH + "/" + F, "wb").write(b)
click("What is new"); click("Update and restart"); T("the installer runs", until(lambda: os.path.exists(R + "/ran"))); T("and the window closes", until(lambda: subprocess.run(["pgrep", "-x", os.path.basename(BIN)[:15]], capture_output=True).returncode != 0, 10))
try: d.quit()
except Exception: pass
d = start(); T("a failed update is not called a success", until(lambda: "did not go through. You still have 1.2.0" in text())); shot("27-honest"); print(ok, "checks passed"); sys.exit(finish(0))
