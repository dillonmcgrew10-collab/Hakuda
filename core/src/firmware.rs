//! EMBER packages: checking them, putting them on the iPod, going back.
//! The steps are those of "Put EMBER 4.4 on the iPod.bat", plus checks before and after each one.
use crate::{activity, device::{self, Device}, engine::Engine, files, profiles::{self, Support}, Res, Say};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, fs, io::Read, path::{Path, PathBuf}, sync::atomic::AtomicBool};
pub const MARK: &str = "ember-desktop-install.txt";
#[derive(Clone, Debug, PartialEq)] pub struct Seen { pub ember: bool, pub version: Option<String>, pub sha256: String, /** header, checksum and model code agree */ pub sound: bool, pub model: Option<String> }
/// Rockbox's .ipod file: sum of all bytes plus the model number, the model code, then the program.
pub fn header(b: &[u8]) -> Option<(u32, String, u32)> { if b.len() < 1024 { return None; } let sum = b[8..].iter().fold(0u32, |a, x| a.wrapping_add(*x as u32)); Some((u32::from_be_bytes(b[..4].try_into().unwrap()).wrapping_sub(sum), String::from_utf8_lossy(&b[4..8]).to_string(), sum)) }
fn find_version(b: &[u8]) -> Option<String> { let k = b"Version "; b.windows(k.len()).enumerate().filter(|(_, w)| w == k).find_map(|(i, _)| { let t: String = b[i + k.len()..].iter().take(12).take_while(|c| c.is_ascii_digit() || **c == b'.').map(|c| *c as char).collect(); (b[i + k.len() + t.len()..].starts_with(b"  for  %s") && t.contains('.')).then_some(t) }) }
pub fn inspect(b: &[u8]) -> Seen { let h = header(b); let model = h.as_ref().map(|x| x.1.clone()); let sound = h.map(|(n, m, _)| profiles::all().iter().filter_map(|p| p.firmware.as_ref()).any(|f| f.model_code == m && f.model_number == n)).unwrap_or(false); let version = find_version(b); let ember = version.is_some() && b.windows(10).any(|w| w == b"/ember.idx") || b.windows(6).any(|w| w == b"EMBER "); Seen { ember, version, sha256: files::sha(b), sound, model } }
/// refuses anything that is not exactly made for this iPod
pub fn check(b: &[u8], p: &profiles::Profile) -> Res<String> {
    let f = p.firmware.as_ref().ok_or("There is no EMBER for this iPod.")?;
    if b.len() as u64 > f.max_bytes { return Err("The firmware file is too large for this iPod.".into()); }
    let (n, m, _) = header(b).ok_or("The firmware file is incomplete.")?;
    if m != f.model_code { return Err(format!("This firmware is made for another player (code {}).", m.escape_default())); }
    if n != f.model_number { return Err("The firmware file is damaged: its checksum does not match.".into()); }
    let s = inspect(b); if !s.ember { return Err("This is not EMBER.".into()); } s.version.ok_or("The version of this EMBER file cannot be read.".into())
}
#[derive(Clone, Serialize, Deserialize)] pub struct Listed { pub version: String, pub status: String, pub summary: String, pub profile: String, pub file: String, pub zip_sha256: String, pub sha256: String, #[serde(default)] pub added: i64, #[serde(default)] pub from: String }
/// `ran`: the iPod itself reported that it started this version. That counts for more than any label.
#[derive(Serialize, Clone)] pub struct Package { pub id: String, pub from: String, pub ran: bool, pub removable: bool, pub version: String, pub status: String, summary: String, profile: String, sha256: String, size: u64, codecs: usize, pub ok: bool, pub problem: Option<String> }
pub struct Open { pub version: String, pub main: Vec<u8>, pub codecs: Vec<(String, Vec<u8>)> }
/// "4.10" is newer than "4.9"
pub fn order(v: &str) -> Vec<u32> { v.split('.').map(|x| x.parse().unwrap_or(0)).collect() }
/// Unpacks into memory and looks at every part; nothing in the file name is trusted. The folder layout does not
/// matter: rockbox.ipod may lie anywhere, with `codecs` beside it. That way every EMBER package so far fits, and
/// so will the next ones. If the package brings SHA256SUMS.txt (release.py writes it), that has to agree too.
pub fn open(zip: &Path, p: &profiles::Profile, listed: Option<&Listed>) -> Res<Open> {
    if fs::metadata(zip).say("The package could not be read")?.len() > MAX_ZIP { return Err("That file is far too large for an EMBER package.".into()); } let raw = fs::read(zip).say("The package could not be read")?;
    if let Some(l) = listed { if files::sha(&raw) != l.zip_sha256 { return Err("The package is damaged or was changed. Add it again.".into()); } }
    let mut z = zip::ZipArchive::new(std::io::Cursor::new(raw)).say("This is not a package EMBER DESKTOP can open")?;
    let names: Vec<(usize, String)> = (0..z.len()).filter_map(|i| z.by_index(i).ok().filter(|e| !e.is_dir()).map(|e| (i, e.name().replace('\\', "/")))).collect();
    let at = names.iter().filter(|(_, n)| n == "rockbox.ipod" || n.ends_with("/rockbox.ipod")).min_by_key(|(_, n)| n.matches('/').count()).map(|(_, n)| n[..n.len() - "rockbox.ipod".len()].to_string()).ok_or("There is no EMBER in this file. Choose the package called EMBER-, a version number, .zip.")?;
    let mut total = 0u64; let mut get = |i: usize| -> Res<Vec<u8>> { let mut b = vec![]; z.by_index(i).say("The package is damaged")?.take(9 << 20).read_to_end(&mut b).say("The package is damaged")?; total += b.len() as u64; if total > 30 << 20 { return Err("That package is far too large.".into()); } Ok(b) };
    let sums: HashMap<String, String> = match names.iter().filter(|(_, n)| n.rsplit('/').next() == Some("SHA256SUMS.txt")).find(|(_, n)| at.starts_with(&n[..n.len() - 14])) { Some((i, n)) => { let root = n[..n.len() - 14].to_string(); String::from_utf8_lossy(&get(*i)?).lines().filter_map(|l| l.split_once("  ").map(|(h, f)| (format!("{root}{}", f.trim().replace('\\', "/")), h.trim().to_lowercase()))).collect() } None => HashMap::new() };
    let (mut main, mut codecs) = (None, vec![]);
    for (i, n) in &names { let Some(rel) = n.strip_prefix(&at) else { continue }; let codec = rel.strip_prefix("codecs/").filter(|n| n.ends_with(".codec") && n.len() < 40 && n.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'.')).map(str::to_string); if rel != "rockbox.ipod" && codec.is_none() { continue; }
        let b = get(*i)?; if sums.get(n).is_some_and(|h| *h != files::sha(&b)) { return Err(format!("The package is damaged: {rel} does not match its own checksum.")); } match codec { Some(c) => codecs.push((c, b)), None => main = Some(b) } }
    let main = main.ok_or("There is no EMBER in this file.")?; if codecs.is_empty() { return Err("The sound decoders are missing from this package.".into()); }
    let version = check(&main, p)?; if let Some(l) = listed { if files::sha(&main) != l.sha256 || version != l.version { return Err("The package does not hold the version it says.".into()); } }
    codecs.sort_by(|a, b| a.0.cmp(&b.0)); Ok(Open { version, main, codecs })
}
pub const MAX_ZIP: u64 = 40 << 20;
fn read_list(d: &Path) -> Vec<Listed> { match fs::read(d.join("packages.json")).map(|b| serde_json::from_slice(&b)) { Ok(Ok(l)) => l, Ok(Err(e)) => { crate::warn!("package list {d:?}: {e}"); vec![] } Err(_) => vec![] } }
fn write_list(d: &Path, l: &[Listed]) -> Res<()> { let t = d.join("packages.tmp"); fs::write(&t, serde_json::to_vec_pretty(l).unwrap()).say("The package list could not be saved")?; fs::rename(t, d.join("packages.json")).say("The package list could not be saved") }
/// newest first; the ones that came with the program, then the ones added since
fn listed(e: &Engine) -> Vec<(Listed, PathBuf, bool)> {
    let mut v: Vec<(Listed, PathBuf, bool)> = vec![]; for (d, own) in [(e.resources.join("firmware"), false), (e.settings().firmware_dir, true)] { for x in read_list(&d) { if x.status != "hidden" && !x.file.contains(['/', '\\', ':']) && !v.iter().any(|(y, ..)| y.sha256 == x.sha256) { let f = d.join(&x.file); v.push((x, f, own)); } } }
    v.sort_by(|a, b| (order(&b.0.version), b.0.added).cmp(&(order(&a.0.version), a.0.added))); v
}
pub fn newest(e: &Engine) -> Option<String> { listed(e).first().map(|x| x.0.version.clone()) }
/// taken out of the list by the owner
pub fn hidden(e: &Engine, version: &str) -> bool { read_list(&e.settings().firmware_dir).iter().any(|x| x.status == "hidden" && x.version == version) }
fn view(e: &Engine, l: Listed, f: &Path, own: bool) -> Package { let r = profiles::by_id(&l.profile).ok_or("Unknown iPod model".to_string()).and_then(|p| open(f, p, Some(&l))); let (size, codecs, problem) = match &r { Ok(o) => (o.main.len() as u64, o.codecs.len(), None), Err(x) => (0, 0, Some(x.clone())) }; let ran = has_run(&e.db(), &l.sha256); Package { id: l.sha256.clone(), from: l.from, ran, removable: own, version: l.version, status: l.status, summary: l.summary, profile: l.profile, sha256: l.sha256, size, codecs, ok: problem.is_none(), problem } }
pub fn packages(e: &Engine) -> Vec<Package> { let s = e.settings(); listed(e).into_iter().filter(|(l, ..)| l.status != "simulator" || s.offer_simulator_builds).map(|(l, f, own)| view(e, l, &f, own)).collect() }
pub fn import(e: &Engine, zip: &Path) -> Res<Package> {
    let p = profiles::by_id("nano3g").unwrap(); let o = open(zip, p, None)?; let sha256 = files::sha(&o.main); if let Some((l, f, own)) = listed(e).into_iter().find(|(l, ..)| l.sha256 == sha256) { let v = view(e, l, &f, own); if v.ok { return Err(format!("EMBER {} is already here.", o.version)); } }
    let _one = PACKS.lock().unwrap(); let dir = e.settings().firmware_dir; fs::create_dir_all(&dir).say("The package folder could not be made")?; let raw = fs::read(zip).say("The package could not be read")?; let file = format!("ember-{}-{}.zip", o.version, &sha256[..8]); fs::write(dir.join(&file), &raw).say("The package could not be saved")?;
    let l = Listed { version: o.version.clone(), status: "imported".into(), summary: "Made for this iPod and undamaged. EMBER DESKTOP cannot say how well it was tested: that shows once it has run on your iPod.".into(), profile: p.id.clone(), file, zip_sha256: files::sha(&raw), sha256: sha256.clone(), added: crate::log::now(), from: zip.file_name().unwrap_or_default().to_string_lossy().into() };
    // built again under the same number: the new one takes the old one's place
    let mut v = read_list(&dir); v.retain(|x| { let same = x.version == l.version || x.sha256 == l.sha256; if same && x.file != l.file && !x.file.is_empty() && !x.file.contains(['/', '\\', ':']) { let _ = fs::remove_file(dir.join(&x.file)); } !same }); v.push(l.clone()); write_list(&dir, &v)?; activity::add(&e.db(), "firmware", &format!("EMBER {} is ready to install", l.version), true); let f = dir.join(&l.file); Ok(view(e, l, &f, true))
}
/// takes an added version out of the list, and remembers not to find it again
pub fn forget(e: &Engine, id: &str) -> Res<()> { let _one = PACKS.lock().unwrap(); let dir = e.settings().firmware_dir; let mut v = read_list(&dir); let x = v.iter_mut().find(|x| x.sha256 == id).ok_or("That version came with EMBER DESKTOP and stays.")?; if !x.file.is_empty() && !x.file.contains(['/', '\\', ':']) { let _ = fs::remove_file(dir.join(&x.file)); } x.status = "hidden".into(); x.file = String::new(); write_list(&dir, &v) }
static PACKS: std::sync::Mutex<()> = std::sync::Mutex::new(());
/// Looks in Downloads for an EMBER package that is new here. Only files called EMBER...zip, and only versions at least as
/// new as the newest one known. Each file is opened once, and again when it changes (it may still have been copying).
pub fn look(e: &Engine) -> Vec<Package> {
    if !e.settings().find_packages { return vec![]; } let Ok(d) = fs::read_dir(&e.downloads) else { return vec![] }; let p = profiles::by_id("nano3g").unwrap(); let mut out = vec![];
    let mut l: Vec<PathBuf> = d.flatten().filter(|f| { let n = f.file_name().to_string_lossy().to_lowercase(); n.starts_with("ember") && n.ends_with(".zip") }).map(|f| f.path()).collect(); l.sort();
    for f in l { let Ok(m) = fs::metadata(&f) else { continue }; if !m.is_file() || m.len() > MAX_ZIP { continue; } { let mut s = e.looked.lock().unwrap(); if !s.insert((f.clone(), m.len(), m.modified().ok())) { continue; } }
        let Ok(o) = open(&f, p, None) else { continue }; let sha = files::sha(&o.main); let known = listed(e); let hidden = read_list(&e.settings().firmware_dir).iter().any(|x| x.status == "hidden" && x.sha256 == sha); if hidden || known.iter().any(|(x, ..)| x.sha256 == sha) || known.first().is_some_and(|(x, ..)| order(&o.version) < order(&x.version)) { continue; }
        match import(e, &f) { Ok(k) => { crate::info!("found EMBER {} in {f:?}", k.version); out.push(k) } Err(x) => crate::warn!("{f:?}: {x}") } }
    out.sort_by_key(|p| std::cmp::Reverse(order(&p.version))); out         // the newest is the one to talk about
}
pub fn has_run(c: &rusqlite::Connection, sha: &str) -> bool { c.query_row("SELECT 1 FROM ran WHERE sha256=?", [sha], |_| Ok(())).is_ok() }
/// the iPod says it runs the version that lies on it
pub fn note_run(e: &Engine, d: &Device) { if let Some(f) = &d.firmware { if let (Some(v), Some(r), Some(s)) = (&f.version, &f.last_run, &f.sha256) { if v == r && f.known && !has_run(&e.db(), s) { let _ = e.db().execute("INSERT OR IGNORE INTO ran(sha256,version,at) VALUES(?,?,?)", rusqlite::params![s, v, crate::log::now()]); activity::add(&e.db(), "firmware", &format!("EMBER {v} has started on this iPod"), true); e.emit("packages", &()); } } } }
/// EMBER writes these again at the next connection. Set aside after a change, so that an old report never vouches for a new version.
fn reports_aside(rb: &Path) { for (a, b) in [("ember-report.txt", "ember-report-before.txt"), ("ember-speed.txt", "ember-speed-before.txt")] { if rb.join(a).is_file() { let _ = fs::rename(rb.join(a), rb.join(b)); } } }
#[derive(Serialize, Debug)] pub struct Report { pub version: String, pub replaced: Option<String>, pub verified_files: usize, pub backup: Option<String>, pub bootloader_seen: bool }
fn ready(d: &Device) -> Res<&'static profiles::Profile> {
    if d.mode != "disk" { return Err("The iPod has to show up as a drive for this.".into()); } let p = d.profile.as_deref().and_then(profiles::by_id).ok_or("This device is not recognised, so nothing is written to it.")?;
    if !matches!(d.support, Support::Supported | Support::Experimental) || p.install.as_deref() != Some("rockbox-folder") { return Err("EMBER does not run on this device. Nothing was changed.".into()); }
    if let Some(x) = d.problems.first() { return Err(x.clone()); } Ok(p)
}
fn backup(e: &Engine, d: &Device) -> Res<PathBuf> {
    let to = e.settings().backup_dir.join(format!("{}-{}", crate::log::stamp(), &d.key[..6])); let rb = d.root.join(".rockbox"); let no = AtomicBool::new(false);
    let mut n = 0; for f in ["rockbox.ipod", "ember-previous.ipod", "config.cfg", "ember.cfg", "ember.idx", "ember-speed.txt", "ember-report.txt", "ember-skip.txt", ".resume.cfg", ".playlist_control"] { let s = rb.join(f); if s.is_file() { files::copy_checked(&s, &to.join(".rockbox").join(f), &no, |_| {}).map_err(|x| format!("The backup failed, so nothing was changed. {x}"))?; n += 1; } }
    if let Ok(l) = fs::read_dir(d.root.join("Playlists")) { for f in l.flatten() { if f.path().is_file() { files::copy_checked(&f.path(), &to.join("Playlists").join(f.file_name()), &no, |_| {}).map_err(|x| format!("The backup failed, so nothing was changed. {x}"))?; n += 1; } } }
    crate::info!("backup of {n} files in {to:?}"); Ok(to)
}
/// writes bytes under a temporary name, reads them back from the storage, then gives them their name
fn put(b: &[u8], dst: &Path) -> Res<()> { let t = files::part_of(dst); let r = (|| { { use std::io::Write; let mut f = fs::File::create(&t).say("Could not write to the iPod")?; f.write_all(b).say("Writing to the iPod stopped")?; f.sync_all().say("Writing to the iPod stopped")?; } if files::sha_stored(&t)? != files::sha(b) { return Err("What was written reads back differently.".to_string()); } fs::rename(&t, dst).say("A file on the iPod could not be replaced") })(); if r.is_err() { let _ = fs::remove_file(&t); } r }
/// `which`: the package id, or a version number
pub fn install(e: &Engine, key: &str, which: &str) -> Res<Report> {
    let _busy = e.begin("firmware")?; let d = e.fresh(key)?; let p = ready(&d)?;
    let (l, f, _) = listed(e).into_iter().find(|(l, ..)| (l.sha256 == which || l.version == which) && Some(&l.profile) == d.profile.as_ref()).ok_or("That version is not here.")?; let version = l.version.as_str();
    e.progress("install", "Checking the package", 0, 1, "steps"); let o = open(&f, p, Some(&l))?;
    let need = o.main.len() as u64 * 2 + o.codecs.iter().map(|c| c.1.len() as u64).sum::<u64>() + (1 << 20); let free = d.free.unwrap_or(0); if free < need.max(p.min_free_bytes) { return Err(format!("The iPod is too full: {} MB free, {} MB needed. Nothing was changed.", free >> 20, (need.max(p.min_free_bytes) >> 20) + 1)); }
    let total = o.codecs.len() as u64 + 4; let mut done = 1; let mut step = |t: &str| { e.progress("install", t, done, total, "steps"); done += 1; };
    let bak = if e.settings().backup_settings && d.root.join(".rockbox").is_dir() { step("Backing up"); Some(backup(e, &d)?) } else { None };
    let r = (|| -> Res<usize> {
        let rb = d.root.join(".rockbox"); fs::create_dir_all(rb.join("codecs")).say("The EMBER folder could not be made")?; let main = rb.join("rockbox.ipod"); let no = AtomicBool::new(false);
        fs::write(rb.join(MARK), format!("EMBER {version} is being installed by EMBER DESKTOP. If this file is still here, the install was cut off: install again.\r\n")).say("Could not write to the iPod")?;
        // the version there now stays as the way back, unless it is this one already
        if main.is_file() { step("Keeping the version that is there"); if files::sha_file(&main)? != l.sha256 { files::copy_checked(&main, &rb.join("ember-previous.ipod"), &no, |_| {})?; } }
        for (n, b) in &o.codecs { step("Copying the sound decoders"); let t = rb.join("codecs").join(n); if t.is_file() && files::sha_file(&t)? == files::sha(b) { continue; } put(b, &t)?; }
        step("Copying EMBER"); put(&o.main, &main)?;
        step("Checking every file"); device::forget(); let bad: Vec<_> = o.codecs.iter().filter(|(n, b)| files::sha_stored(&rb.join("codecs").join(n)).ok() != Some(files::sha(b))).map(|x| x.0.clone()).collect();
        if !bad.is_empty() || files::sha_stored(&main)? != l.sha256 { return Err("Some files on the iPod do not match.".into()); }
        reports_aside(&rb); fs::remove_file(rb.join(MARK)).say("The install could not be finished")?; Ok(o.codecs.len() + 1)
    })();
    match r {
        Ok(n) => { activity::add(&e.db(), "firmware", &format!("EMBER {version} installed and checked"), true); e.rescan(); Ok(Report { version: version.into(), replaced: d.firmware.and_then(|f| f.version), verified_files: n, backup: bak.map(|b| b.to_string_lossy().into()), bootloader_seen: d.has_run }) }
        Err(x) => { activity::add(&e.db(), "firmware", &format!("Installing EMBER {version} did not finish"), false); crate::warn!("install: {x}"); e.rescan(); Err(format!("{x} The install is not finished. Do not restart the iPod: install again, or use Go back.")) }
    }
}
pub fn rollback(e: &Engine, key: &str) -> Res<String> {
    let _busy = e.begin("firmware")?; let d = e.fresh(key)?; let p = ready(&d)?; let rb = d.root.join(".rockbox"); let (main, prev, swap) = (rb.join("rockbox.ipod"), rb.join("ember-previous.ipod"), rb.join("ember-swap.ipod"));
    let old = fs::read(&prev).map_err(|_| "There is no previous version on the iPod.")?; let v = check(&old, p).map_err(|x| format!("The kept version cannot be used. {x} Nothing was changed."))?; let no = AtomicBool::new(false);
    e.progress("rollback", "Swapping versions", 0, 1, "steps");
    if main.is_file() { files::copy_checked(&main, &swap, &no, |_| {})?; } put(&old, &main).map_err(|x| format!("{x} Try again before restarting the iPod."))?; if swap.is_file() { fs::rename(&swap, &prev).say("EMBER was swapped, but the other version could not be kept")?; }
    reports_aside(&rb); let _ = fs::remove_file(rb.join(MARK)); device::forget(); if files::sha_stored(&main)? != files::sha(&old) { return Err("The swapped file does not match. Try again before restarting the iPod.".into()); }
    activity::add(&e.db(), "firmware", &format!("Went back to EMBER {v}"), true); e.rescan(); Ok(format!("EMBER {v} is back. Eject the iPod, then hold MENU and the centre button until the screen goes black."))
}
pub fn verify(e: &Engine, key: &str) -> Res<String> {
    let _busy = e.begin("firmware")?; let d = e.fresh(key)?; let p = ready(&d)?; let rb = d.root.join(".rockbox"); let b = fs::read(rb.join("rockbox.ipod")).map_err(|_| "There is no EMBER on this iPod.")?; let v = check(&b, p)?; let sum = files::sha(&b);
    let Some((l, f, _)) = listed(e).into_iter().find(|(l, ..)| l.sha256 == sum) else { return Ok(format!("EMBER {v} is undamaged. EMBER DESKTOP has no package of this exact file, so the sound decoders could not be compared.")) };
    let o = open(&f, p, Some(&l))?; let wrong = |o: &Open| o.codecs.iter().filter(|(n, b)| files::sha_stored(&rb.join("codecs").join(n)).ok() != Some(files::sha(b))).count(); let bad = wrong(&o);
    if bad > 0 {
        // going back swaps EMBER only, here and in EMBER's own installer: the decoders of the other version stay
        if let Some((x, ..)) = listed(e).into_iter().find(|(x, f, _)| x.sha256 != sum && open(f, p, Some(x)).is_ok_and(|o| wrong(&o) == 0)) { return Ok(format!("EMBER {v} is undamaged. The sound decoders are those of EMBER {}, also undamaged. That is normal after going back.", x.version)); }
        return Err(format!("EMBER {v} is fine, but {bad} sound decoders are missing or different. Install it again."));
    }
    Ok(format!("EMBER {v}: all {} files match.{}", o.codecs.len() + 1, match d.firmware.and_then(|f| f.last_run) { Some(r) if r == v => " It has started on this iPod.", _ => "" }))
}
