//! Finding iPods. The operating system part only reports USB devices and drives (`Seen`);
//! what they mean is decided here, from the profiles.
use crate::{files, firmware, index, names, profiles::{self, Support}, Res};
use serde::Serialize;
use std::{collections::HashMap, fs, path::{Path, PathBuf}, sync::Mutex, time::SystemTime};
#[cfg(windows)] mod windows;
#[cfg(feature = "sim")] pub mod sim;
/// what the system sees, before any interpretation
#[derive(Clone, Debug, PartialEq)] pub struct Seen { pub pid: String, pub serial: String, pub root: Option<PathBuf>, pub capacity: Option<u64>, pub free: Option<u64>, pub filesystem: Option<String>, pub simulated: bool }
#[derive(Clone, Serialize, PartialEq, Debug)] pub struct FirmwareState { pub kind: &'static str, pub version: Option<String>, pub sha256: Option<String>, pub known: bool, pub previous: Option<String>, pub last_run: Option<String> }
#[derive(Clone, Serialize, PartialEq, Debug)]
pub struct Device { pub key: String, pub mode: &'static str, pub drive: Option<String>, pub profile: Option<String>, pub model: String, pub generation: String, pub support: Support, pub note: String, pub hardware: Option<String>, pub usb_id: String, pub capacity: Option<u64>, pub free: Option<u64>, pub filesystem: Option<String>, pub firmware: Option<FirmwareState>, pub songs: Option<usize>, pub battery: Option<String>, pub simulated: bool, pub problems: Vec<String>, #[serde(skip)] pub root: PathBuf, #[serde(skip)] pub has_run: bool, pub interrupted: bool }
pub trait Port: Send + Sync { fn scan(&self) -> Vec<Seen>; fn eject(&self, root: &Path) -> Res<()>; /** cheap value that changes when something is plugged in or out */ fn pulse(&self) -> u64; }
pub fn port() -> Box<dyn Port> {
    #[cfg(feature = "sim")] if let Some(d) = std::env::var_os("EMBER_DESKTOP_SIM") { return Box::new(sim::Sim(d.into())); }
    #[cfg(windows)] { Box::new(windows::Windows) }
    #[cfg(not(windows))] { Box::new(Nothing) }
}
/// macOS and Linux do not have detection yet. The rest of the app works there.
pub struct Nothing; impl Port for Nothing { fn scan(&self) -> Vec<Seen> { vec![] } fn eject(&self, _: &Path) -> Res<()> { Err("Ejecting is not built for this system yet.".into()) } fn pulse(&self) -> u64 { 0 } }

type Stamp = (u64, Option<SystemTime>);
static KNOWN: Mutex<Option<HashMap<PathBuf, (Stamp, firmware::Seen)>>> = Mutex::new(None);
fn look(p: &Path) -> Option<firmware::Seen> { let m = fs::metadata(p).ok()?; let st = (m.len(), m.modified().ok()); let mut g = KNOWN.lock().unwrap(); let c = g.get_or_insert_with(HashMap::new); if let Some((s, v)) = c.get(p) { if *s == st { return Some(v.clone()); } } let v = firmware::inspect(&fs::read(p).ok()?); c.insert(p.into(), (st, v.clone())); Some(v) }
pub fn forget() { *KNOWN.lock().unwrap() = None; }
/// What EMBER wrote when it last connected: `ember-report.txt` from 4.5, `ember-speed.txt` before that.
/// Only "word: value" lines are read and unknown ones ignored, so later versions may add to it.
#[derive(Default, Debug, PartialEq)] pub struct Report { pub version: Option<String>, pub battery: Option<String> }
fn number(s: &str) -> Option<String> { let v = s.trim().strip_prefix("EMBER ")?.split([',', ' ']).next()?.to_string(); (!v.is_empty() && v.chars().all(|c| c.is_ascii_digit() || c == '.')).then_some(v) }
pub fn parse_report(t: &str) -> Report { let line = |k: &str| t.lines().take(40).find_map(|l| l.strip_prefix(k)).map(str::trim); Report { version: line("version:").and_then(number), battery: line("battery:").and_then(|b| { let p: u32 = b.split('%').next()?.trim().parse().ok()?; (p <= 100).then(|| format!("{p} %{}", if b.contains("not plugged") { "" } else if b.contains("plugged in") { ", plugged in" } else { "" })) }) } }
fn report(root: &Path) -> Report { let get = |n: &str| fs::read(root.join(".rockbox").join(n)).ok().map(|b| String::from_utf8_lossy(&b[..b.len().min(8000)]).to_string()); if let Some(t) = get("ember-report.txt") { return parse_report(&t); } Report { version: get("ember-speed.txt").and_then(|t| number(&t)), battery: None } }
pub fn understand(s: &Seen) -> Device {
    let (p, dfu) = match profiles::by_usb(&s.pid) { Some(p) => (Some(p), false), None => (profiles::by_dfu(&s.pid), profiles::by_dfu(&s.pid).is_some()) };
    let mode = if dfu { "dfu" } else if s.root.is_some() { "disk" } else { "usb" };
    let (mut support, mut note) = p.map(|p| p.support(s.capacity)).unwrap_or((Support::Unknown, "EMBER DESKTOP does not know this Apple device, so it leaves it alone.".into()));
    if dfu && p.map(|p| p.dfu_is_ambiguous).unwrap_or(false) { support = Support::Unknown; note = "In DFU mode a nano 3rd generation looks the same as an iPod classic. Use the boot loader tools in Firmware Installer.".into(); }
    let mut d = Device { key: files::sha(format!("{}|{}", s.pid.to_lowercase(), s.serial).as_bytes())[..16].into(), mode, drive: s.root.as_ref().map(|r| r.to_string_lossy().trim_end_matches('\\').to_string()), profile: p.map(|p| p.id.clone()), model: p.map(|p| p.model.clone()).unwrap_or("Apple device".into()), generation: p.map(|p| p.generation.clone()).unwrap_or("not recognised".into()), support, note, hardware: p.and_then(|p| p.hardware.clone()), usb_id: format!("05AC:{}", s.pid.to_uppercase()), capacity: s.capacity, free: s.free, filesystem: s.filesystem.clone(), firmware: None, songs: None, battery: None, simulated: s.simulated, problems: vec![], root: s.root.clone().unwrap_or_default(), has_run: false, interrupted: false };
    if dfu && p.map(|p| p.dfu_is_ambiguous).unwrap_or(false) { d.model = "iPod nano or classic".into(); d.generation = "DFU mode".into(); d.hardware = None; }
    if mode != "disk" { return d; }
    let r = d.root.clone(); let rb = r.join(".rockbox");
    if let Some(want) = p.and_then(|p| p.filesystem.as_ref()) { match &s.filesystem { Some(f) if f.eq_ignore_ascii_case(want) => {} Some(f) => d.problems.push(format!("The iPod is formatted as {f}. EMBER needs {want}. Restoring it once in iTunes for Windows changes that, and erases the music.")), None => d.problems.push("Windows cannot read the iPod's storage right now.".into()) } }
    let said = report(&r); d.battery = said.battery; let fw = look(&rb.join("rockbox.ipod"));
    d.firmware = Some(match fw { None => FirmwareState { kind: "none", version: None, sha256: None, known: false, previous: None, last_run: None }, Some(f) => FirmwareState { kind: if f.ember { "ember" } else { "other" }, version: f.version, sha256: Some(f.sha256), known: f.sound, previous: look(&rb.join("ember-previous.ipod")).and_then(|x| x.version), last_run: said.version } });
    d.has_run = rb.join("ember-speed.txt").exists() || rb.join("ember-report.txt").exists() || rb.join("ember.cfg").exists() || rb.join("ember.idx").exists();
    d.interrupted = rb.join(firmware::MARK).exists();
    if d.interrupted { d.note = "An install was cut off here. Install EMBER again before restarting the iPod.".into(); }
    d.songs = index::read(&r).ok().map(|i| i.songs.len()); d
}
#[derive(Clone, Debug)] pub struct Found { pub path: String, pub size: u64 }
/// every song EMBER would find: same folders, same endings, same depth as library.c
pub fn songs(root: &Path) -> Res<Vec<Found>> {
    fn walk(dir: &Path, rel: &str, depth: u32, out: &mut Vec<Found>) -> std::io::Result<()> { for e in fs::read_dir(dir)? { let e = e?; let n = e.file_name().to_string_lossy().to_string(); if n.starts_with('.') || rel.len() + n.len() + 2 > 260 { continue; } let p = format!("{rel}/{n}"); let t = e.file_type()?; if t.is_dir() { if depth < 8 && !n.eq_ignore_ascii_case("System Volume Information") { walk(&e.path(), &p, depth + 1, out)?; } } else if t.is_file() && names::playable(&n) { out.push(Found { path: p, size: e.metadata()?.len() }); } } Ok(()) }
    let mut v = vec![]; walk(root, "", 0, &mut v).map_err(|e| format!("The iPod could not be read ({e})"))?; Ok(v)
}

#[cfg(test)] mod tests { use super::*;
    #[test] fn reports() { let r = parse_report("EMBER problem report. Send this file along when you ask for help.\n\nversion:   EMBER 4.5, on Rockbox e155\nsomething new: 7\nbattery:   82%, 3912 mV, plugged in\n"); assert_eq!((r.version.as_deref(), r.battery.as_deref()), (Some("4.5"), Some("82 %, plugged in"))); assert_eq!(parse_report("battery:   7%, 3 mV, not plugged in").battery.as_deref(), Some("7 %")); for t in ["", "version: EMBER ", "version:   EMBER x.y", "battery: 900%, x", "battery: ?"] { assert_eq!(parse_report(t), Report::default(), "{t}"); } }
}
