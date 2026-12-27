//! EMBER DESKTOP's own updates, and new EMBER packages, from the project's page on GitHub.
//! Looking reads one small signed list. Nothing is downloaded or installed before the owner says so, and nothing
//! is started that does not match the size and SHA-256 in a list signed with the maker's key (see `signing/`).
use crate::{activity, engine::{Engine, Notice}, files, firmware, link, log::now, Res, Say}; use ember_signing::{self as sign, Ember, Release}; use serde::{Deserialize, Serialize};
use std::{fs, path::{Path, PathBuf}, sync::{atomic::{AtomicBool, Ordering}, Mutex}, time::Duration};
pub const VERSION: &str = env!("CARGO_PKG_VERSION"); const PAGE: &str = "https://github.com/dillonmcgrew10-collab/Hakuda"; const DAY: i64 = 20 * 3600;
#[derive(Default)] pub struct Keeper { list: Mutex<Option<Release>>, pub stop: AtomicBool, said: Mutex<Option<Notice>>, one: Mutex<()>, looking: Mutex<()> }
#[derive(Serialize, Debug, Clone, PartialEq)] pub struct Offer { pub version: String, pub short: String, pub news: Vec<String>, pub size: u64 }
/// `listed`: the last look found a signed list, so "newest" is known and not just assumed
#[derive(Serialize, Debug)] pub struct State { pub version: &'static str, pub offer: Option<Offer>, pub ember: Option<Offer>, pub looked: Option<i64>, pub listed: bool, /** how the last update ended, once */ pub said: Option<Notice> }
#[derive(Serialize, Deserialize, Default)] #[serde(default)] struct Note { looked: i64, told: String }
#[derive(Serialize)] struct Step { step: &'static str, done: u64, total: u64 }
fn keys() -> Vec<sign::Key> { #[cfg(feature = "sim")] if let Ok(k) = std::env::var("EMBER_DESKTOP_UPDATE_KEY") { return sign::keys(&k); } sign::keys(include_str!("../update.pub")) }
fn page() -> String { #[cfg(feature = "sim")] if let Ok(p) = std::env::var("EMBER_DESKTOP_UPDATES") { return p; } PAGE.into() }
fn at(tag: &str, file: &str) -> String { if tag.is_empty() { format!("{}/releases/latest/download/{file}", page()) } else { format!("{}/releases/download/{tag}/{file}", page()) } }
fn home(h: &str) -> bool { h == "github.com" || h.ends_with(".githubusercontent.com") || cfg!(feature = "sim") && h == "127.0.0.1" }
fn dir(e: &Engine) -> PathBuf { e.data.join("update") }
fn note(e: &Engine) -> Note { fs::read(dir(e).join("note.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default() }
fn keep(e: &Engine, n: &Note) { let _ = fs::create_dir_all(dir(e)); let _ = fs::write(dir(e).join("note.json"), serde_json::to_vec(n).unwrap()); }
/// Remembers the last list, so that an offer is still there after a restart. It is checked again like a new one.
pub fn started(e: &Engine) {
    let d = dir(e); if let Ok(b) = fs::read(d.join(sign::LIST)) { match sign::open(&b, &keys()) { Ok(r) => *e.update.list.lock().unwrap() = Some(r), Err(m) => { crate::warn!("kept release list: {m}"); let _ = fs::remove_file(d.join(sign::LIST)); } } }
    // was an update started before this start? Say how it ended, by the version that runs now
    let f = d.join("expected.txt"); if let Ok(v) = fs::read_to_string(&f) { let _ = fs::remove_file(&f); let good = v == VERSION; let t = if good { format!("EMBER DESKTOP {v} is installed") } else { format!("The update to EMBER DESKTOP {v} did not go through. You still have {VERSION}") }; activity::add(&e.db(), "app", &t, good); *e.update.said.lock().unwrap() = Some(Notice { text: format!("{t}."), bad: !good }); if good { for x in fs::read_dir(&d).into_iter().flatten().flatten() { let n = x.file_name().to_string_lossy().to_string(); if n.ends_with(".exe") || n.ends_with(".part") { let _ = fs::remove_file(x.path()); } } } }
}
/// what the last update came to, told once when the window is there to show it
pub fn said(e: &Engine) -> Option<Notice> { e.update.said.lock().unwrap().take() }
pub fn state(e: &Engine) -> State {
    let n = note(e); let l = e.update.list.lock().unwrap().clone(); let offer = l.as_ref().filter(|r| sign::newer(&r.version, VERSION)).map(|r| Offer { version: r.version.clone(), short: r.short.clone(), news: r.news.clone(), size: r.size });
    let ember = l.as_ref().and_then(|r| best(e, r)).map(|x| Offer { version: x.version, short: x.short, news: x.news, size: x.size }); State { version: VERSION, offer, ember, looked: (n.looked > 0).then_some(n.looked), listed: l.is_some(), said: None }
}
/// the newest EMBER in the list that is newer than all that are here
fn best(e: &Engine, r: &Release) -> Option<Ember> { let have = firmware::newest(e); r.ember.iter().filter(|x| have.as_ref().map_or(true, |h| sign::newer(&x.version, h)) && !firmware::hidden(e, &x.version)).max_by_key(|x| sign::number(&x.version)).cloned() }
pub fn look(e: &Engine) -> Res<()> {
    let _one = e.update.looking.lock().unwrap(); let k = keys(); if k.is_empty() { return Err("This build has no key for updates, so it cannot look for them.".into()); } let url = at("", sign::LIST); let mut n = note(e);
    let b = match link::agent()?.get(&url).call() {
        // no release, or one without a list: nothing newer is out
        Err(ureq::Error::Status(404, _)) => { *e.update.list.lock().unwrap() = None; let _ = fs::remove_file(dir(e).join(sign::LIST)); n.looked = now(); keep(e, &n); e.emit("update", &()); return Ok(()); }
        Err(ureq::Error::Status(c, _)) => return Err(format!("GitHub answered with an error ({c}). Try again later.")), Err(x) => { crate::warn!("update: {x}"); return Err("GitHub could not be reached. Check the internet connection.".into()) }
        Ok(r) => { if !home(&link::parts(r.get_url())?.0) { return Err("The release list led to another site, so it was not used.".into()); } use std::io::Read; let mut b = vec![]; r.into_reader().take(1 << 18).read_to_end(&mut b).map_err(|_| "The release list was cut off. Try again.")?; b } };
    let r = sign::open(&b, &k)?;
    // an old list, played back, must not take away a newer one
    { let mut l = e.update.list.lock().unwrap(); if l.as_ref().is_some_and(|o| sign::newer(&o.version, &r.version)) { crate::warn!("an older release list was ignored"); } else { let _ = fs::create_dir_all(dir(e)); let _ = fs::write(dir(e).join(sign::LIST), &b); *l = Some(r); } }
    n.looked = now(); keep(e, &n); crate::info!("looked for updates"); e.emit("update", &()); Ok(())
}
/// once a day, if the owner left it on. Failing is not worth a message: it tries again an hour later
pub fn watch(e: &Engine) { std::thread::sleep(Duration::from_secs(if cfg!(feature = "sim") { 1 } else { 8 })); loop { let n = note(e); if e.settings().look_for_updates && !(0..DAY).contains(&(now() - n.looked)) { match look(e) { Ok(()) => tell(e), Err(m) => crate::warn!("looking for updates: {m}") } } std::thread::sleep(Duration::from_secs(3600)); } }
/// one message per new version, not one per day
fn tell(e: &Engine) { let s = state(e); let mut n = note(e); let mut t = vec![]; if let Some(o) = &s.offer { t.push(format!("EMBER DESKTOP {}", o.version)); } if let Some(o) = &s.ember { t.push(format!("EMBER {}", o.version)); } let t = t.join(" and "); if t.is_empty() || t == n.told { return; } e.emit("notice", &Notice { text: format!("{t} {} ready to download.", if t.contains(" and ") { "are" } else { "is" }), bad: false }); n.told = t; keep(e, &n); }
fn right(f: &Path, size: u64, sha: &str) -> bool { fs::metadata(f).is_ok_and(|m| m.len() == size) && files::sha_file(f).is_ok_and(|h| h == sha) }
/// to a name of its own, which it only gets after size and checksum matched the signed list
fn fetch(e: &Engine, tag: &str, file: &str, size: u64, sha: &str) -> Res<PathBuf> {
    let d = dir(e); fs::create_dir_all(&d).say("The update folder could not be made")?; let to = d.join(file); let say = |step, done| e.emit("updating", &Step { step, done, total: size }); say("Downloading", 0); if right(&to, size, sha) { return Ok(to); } let _ = fs::remove_file(&to);
    let part = d.join(format!("{file}.part")); let mut last = 0; let r = link::download_from(&at(tag, file), &part, &e.update.stop, |p| { let n = (p.unwrap_or(0.) * size as f64) as u64; if n >= last + (1 << 18) || n >= size { last = n; say("Downloading", n); } }, &|h| home(h));
    if let Err(m) = r { let _ = fs::remove_file(&part); return Err(m); } say("Checking", size); if !right(&part, size, sha) { let _ = fs::remove_file(&part); return Err("The download is not what the maker signed, so it was thrown away. Try again.".into()); }
    if e.update.stop.load(Ordering::Relaxed) { let _ = fs::remove_file(&part); return Err(files::STOPPED.into()); } fs::rename(&part, &to).say("The download could not get its final name")?; Ok(to)
}
fn free(e: &Engine) -> Res<()> { if e.is_busy() { return Err("The iPod is still being worked on. Update when that is finished.".into()); } if !e.queue.idle() { return Err("Music Studio still has songs in its queue. Update when they are finished.".into()); } Ok(()) }
/// Returns once the installer runs. The caller then has to end the program.
pub fn run(e: &Engine) -> Res<()> {
    let _one = e.update.one.try_lock().map_err(|_| "An update is already running.")?; e.update.stop.store(false, Ordering::Relaxed); let r = e.update.list.lock().unwrap().clone().filter(|r| sign::newer(&r.version, VERSION)).ok_or("You have the newest version.")?; free(e)?; let here = place()?;
    let f = fetch(e, &r.tag, &r.file, r.size, &r.sha256)?; free(e)?; let busy = e.begin("update")?; if !right(&f, r.size, &r.sha256) { return Err("The download changed after it was checked, so it was not started.".into()); }
    e.emit("updating", &Step { step: "Restarting", done: r.size, total: r.size }); let x = dir(e).join("expected.txt"); fs::write(&x, &r.version).say("The update could not be noted")?; crate::info!("starting the installer of {}", r.version); if let Err(m) = start(&f, &here) { let _ = fs::remove_file(&x); return Err(m); } std::mem::forget(busy); Ok(())
}
/// the folder this program was installed in
#[cfg(windows)] fn place() -> Res<PathBuf> { let d = std::env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf)).ok_or("The program's folder was not found.")?; if d.join("Uninstall.exe").is_file() { Ok(d) } else { Err("This copy was not put here by the installer, so it cannot replace itself. Run the newest installer once.".into()) } }
#[cfg(not(windows))] fn place() -> Res<PathBuf> { if cfg!(feature = "sim") { Ok(PathBuf::new()) } else { Err("Updating is only built for Windows.".into()) } }
/// /S: no questions. /UPDATE: wait for this program to end, start the new one. /D has to be last and without quotes
#[cfg(windows)] fn start(f: &Path, d: &Path) -> Res<()> { use std::os::windows::process::CommandExt; std::process::Command::new(f).raw_arg(format!("/S /UPDATE /D={}", d.display())).spawn().map(|_| ()).say("The installer could not be started") }
#[cfg(not(windows))] fn start(f: &Path, _: &Path) -> Res<()> { std::process::Command::new("sh").arg(f).spawn().map(|_| ()).say("The installer could not be started") }
/// Downloads a new EMBER into the app's own list. Putting it on the iPod stays a separate step.
pub fn ember(e: &Engine, version: &str) -> Res<firmware::Package> {
    let _one = e.update.one.try_lock().map_err(|_| "An update is already running.")?; e.update.stop.store(false, Ordering::Relaxed); let x = e.update.list.lock().unwrap().as_ref().and_then(|r| r.ember.iter().find(|x| x.version == version).cloned()).ok_or("That version is no longer offered. Look again.")?;
    let f = fetch(e, &x.tag, &x.file, x.size, &x.sha256)?; let r = firmware::import(e, &f); let _ = fs::remove_file(&f); let p = r?; if p.version != x.version { crate::warn!("the list said EMBER {}, the package is {}", x.version, p.version); } e.emit("packages", &()); e.emit("update", &()); Ok(p)
}
#[cfg(all(test, windows))] mod tests { use super::*; use std::os::windows::fs::OpenOptionsExt;
    /// needs a finished installer: EMBER_SETUP=<Setup.exe> EMBER_TO=<folder of an older, installed version>
    #[test] fn replaces_a_program_that_is_still_open() {
        let (Some(s), Some(d)) = (std::env::var_os("EMBER_SETUP").map(PathBuf::from), std::env::var_os("EMBER_TO").map(PathBuf::from)) else { return }; let x = d.join("EMBER DESKTOP.exe"); let old = files::sha_file(&x).unwrap(); let shut = |p: &Path| fs::OpenOptions::new().read(true).share_mode(0).open(p).unwrap(); let wait = |n: u32, f: &dyn Fn() -> bool| { for _ in 0..n { if f() { return true; } std::thread::sleep(Duration::from_millis(500)); } false };
        // a file in use that is not the program: nothing may be left half replaced
        let end = || { let _ = std::process::Command::new("taskkill").args(["/f", "/im", "EMBER DESKTOP.exe"]).output(); std::thread::sleep(Duration::from_secs(1)); }; let list = d.join("resources/firmware/packages.json"); let was = files::sha_file(&list).unwrap(); let t = d.join("WebView2Loader.dll"); let h = shut(&t); start(&s, &d).unwrap(); std::thread::sleep(Duration::from_secs(25)); drop(h); assert_eq!(files::sha_file(&x).unwrap(), old, "the old program is back"); assert_eq!(files::sha_file(&list).unwrap(), was); assert!(t.is_file() && !d.join("new").exists() && !d.join("old").exists()); println!("rolled back"); end();
        let h = shut(&x); start(&s, &d).unwrap(); std::thread::sleep(Duration::from_secs(5)); drop(h); assert_eq!(files::sha_file(&x).unwrap(), old, "it waited"); println!("waited"); assert!(wait(120, &|| files::sha_file(&x).is_ok_and(|n| n != old)), "replaced"); assert!(wait(20, &|| !d.join("new").exists() && !d.join("old").exists())); std::thread::sleep(Duration::from_secs(4)); end();
    }
}
