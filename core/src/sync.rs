//! Library to iPod. Songs are plain files in a folder; EMBER finds them itself after the iPod is ejected
//! and writes them into its own list, which is read here afterwards as proof (index.rs).
use crate::{activity, audio, device::{self, Device, Found}, engine::Engine, files, index, library::{self, Track}, lists, names, profiles::Support, Res, Say};
use rusqlite::{params, Connection}; use serde::Serialize;
use std::{collections::{HashMap, HashSet}, fs, path::{Path, PathBuf}, sync::atomic::Ordering};
#[derive(Serialize, Clone, Debug)] pub struct Item { pub track_id: i64, pub title: String, pub artist: String, pub size: u64, pub dest: String, pub why: &'static str, #[serde(skip)] pub src: PathBuf, #[serde(skip)] pub hash: String }
#[derive(Serialize, Debug)] pub struct Song { pub path: String, pub title: String, pub artist: String, pub size: u64, pub in_library: bool, pub indexed: bool }
#[derive(Serialize, Debug)] pub struct Plan { pub add: Vec<Item>, pub update: Vec<Item>, pub present: usize, pub device_songs: Vec<Song>, pub need: u64, pub free: u64, pub reserve: u64, pub fits: bool, pub pending_check: usize, pub lists: lists::Plan, #[serde(skip)] pub places: lists::Places }
#[derive(Serialize, Debug)] pub struct Failed { pub title: String, pub error: String }
#[derive(Serialize, Debug, Default)] pub struct Report { pub copied: usize, pub removed: usize, pub failed: Vec<Failed>, pub bytes: u64, pub cancelled: bool, pub state: String, pub lists: lists::Report }
#[derive(Serialize, Debug, PartialEq)] pub struct Waiting { pub title: String, pub path: String }
#[derive(Serialize, Debug)] pub struct Check { pub found: bool, pub reason: Option<String>, pub tracks: usize, pub recognised: usize, pub waiting: Vec<Waiting> }
struct Copy { path: String, track: Option<i64>, hash: String }
fn copies(c: &Connection, key: &str) -> Res<Vec<Copy>> { c.prepare("SELECT path,track_id,file_hash FROM copies WHERE device=?").and_then(|mut s| s.query_map([key], |r| Ok(Copy { path: r.get(0)?, track: r.get(1)?, hash: r.get(2)? }))?.collect()).say("The list of copied songs could not be read") }
pub fn at(root: &Path, p: &str) -> PathBuf { p.split('/').filter(|x| !x.is_empty()).fold(root.to_path_buf(), |a, x| a.join(x)) }
/// Any iPod whose drive EMBER knows about; music is never written anywhere else.
fn ready(d: &Device) -> Res<()> { if d.mode != "disk" { return Err("The iPod has to show up as a drive. On EMBER: Settings, USB cable, Copy music.".into()); } if !matches!(d.support, Support::Supported | Support::Experimental) { return Err("Only iPods that run EMBER can be synchronized. This one uses Apple's own music list, which EMBER DESKTOP does not write.".into()); } if d.firmware.as_ref().map(|f| f.kind) != Some("ember") { return Err("There is no EMBER on this iPod yet. Apple's software would not find the songs. Install EMBER first.".into()); } if let Some(p) = d.problems.first() { return Err(p.clone()); } Ok(()) }
type Known = (String, String, i64);
/// name, artist and length of a song on the iPod: from EMBER's list, or from the file when it is not listed yet
fn who(root: &Path, f: &Found, ix: &HashMap<String, index::Song>) -> (Known, bool) { if let Some(s) = ix.get(&index::key(&f.path)) { return ((s.title.clone(), s.artist.clone(), s.seconds as i64), s.size as u64 == f.size); } let k = audio::read(&at(root, &f.path)); let mut t = k.tags; audio::complete(&mut t, f.path.rsplit('/').next().unwrap_or(""), true); let a = if t.artist.is_empty() { t.album_artist } else { t.artist }; ((t.title, a, k.seconds.round() as i64), false) }
pub fn plan(e: &Engine, d: &Device) -> Res<Plan> {
    ready(d)?; let s = e.settings(); let on = device::songs(&d.root)?; let ix: HashMap<String, index::Song> = index::read(&d.root).map(|i| i.songs.into_iter().map(|s| (index::key(&s.path), s)).collect()).unwrap_or_default();
    let (lib, cp) = { let c = e.db(); (library::all(&c)?, copies(&c, &d.key)?) }; let there: HashMap<String, &Found> = on.iter().map(|f| (index::key(&f.path), f)).collect();
    let mut by_name: HashMap<(String, String), Vec<(i64, usize)>> = HashMap::new(); let mut songs = vec![]; for (i, f) in on.iter().enumerate() { let ((t, a, sec), indexed) = who(&d.root, f, &ix); by_name.entry((names::fold(&a), names::fold(&t))).or_default().push((sec, i)); songs.push(Song { path: f.path.clone(), title: t, artist: a, size: f.size, in_library: false, indexed }); }
    let mut taken: HashSet<String> = there.keys().cloned().collect(); let (mut add, mut update, mut present) = (vec![], vec![], 0); let mut places = lists::Places { files: taken.clone(), ..Default::default() };
    for t in lib { let ours = cp.iter().find(|c| c.track == Some(t.id) && there.contains_key(&index::key(&c.path))); if let Some(c) = ours { places.put(t.id, &c.path); } if t.broken.is_some() || !Path::new(&t.path).is_file() { continue; }
        // our own copy of exactly this song
        if let Some(c) = ours { if let Some(x) = songs.iter_mut().find(|x| index::key(&x.path) == index::key(&c.path)) { x.in_library = true; } if c.hash == t.file_hash { present += 1; if s.duplicates == "ask" { continue; } } else { update.push(item(&t, c.path.clone(), "Changed")); } continue; }
        // the same song from somewhere else
        if let Some(l) = by_name.get(&(names::fold(&t.artist), names::fold(&t.title))) { if let Some((_, i)) = l.iter().find(|(sec, _)| *sec == 0 || (*sec - t.seconds).abs() <= 3) { songs[*i].in_library = true; places.put(t.id, &on[*i].path); if s.duplicates != "ask" { present += 1; continue; } } }
        let o = if t.album_artist.is_empty() { &t.artist } else { &t.album_artist }; let mut p = format!("/{}/{}", s.device_folder, names::song_path(o, &t.album, &t.title, t.track)); let base = p.trim_end_matches(".mp3").to_string(); let mut n = 2; while !taken.insert(index::key(&p)) { p = format!("{base} ({n}).mp3"); n += 1; } add.push(item(&t, p, "New")); }
    let need = add.iter().chain(&update).map(|x| room(x.size)).sum(); let (free, reserve) = (d.free.unwrap_or(0), s.reserve_mb << 20); let pending_check = cp.iter().filter(|c| there.contains_key(&index::key(&c.path)) && !ix.contains_key(&index::key(&c.path))).count();
    songs.sort_by_key(|s| (names::fold(&s.artist), names::fold(&s.title))); let lists = lists::plan(e, d, &places)?; Ok(Plan { add, update, present, device_songs: songs, need, free, reserve, fits: need + reserve <= free, pending_check, lists, places })
}
fn item(t: &Track, dest: String, why: &'static str) -> Item { Item { track_id: t.id, title: t.title.clone(), artist: t.artist.clone(), size: t.size, dest, why, src: t.path.clone().into(), hash: t.file_hash.clone() } }
/// FAT32 gives out whole blocks; 32 KB is the largest
fn room(n: u64) -> u64 { (n + 32767) / 32768 * 32768 }
pub fn run(e: &Engine, key: &str, add: &[i64], remove: &[String], confirm_remove: bool) -> Res<Report> {
    if !remove.is_empty() && !confirm_remove { return Err("Songs are only removed after you confirm it.".into()); }
    let _busy = e.begin("sync")?; let d = e.fresh(key)?; e.progress("sync", "Comparing", 0, 0, "bytes"); files::sweep_parts(&d.root, 0); let p = plan(e, &d)?; let want: HashSet<i64> = add.iter().copied().collect(); let items: Vec<Item> = p.add.into_iter().chain(p.update).filter(|x| want.contains(&x.track_id)).collect();
    let gone: Vec<&Song> = remove.iter().map(|r| p.device_songs.iter().find(|s| s.path == *r).ok_or_else(|| format!("{r} is not a song on this iPod. Nothing was changed."))).collect::<Res<_>>()?;
    let need: u64 = items.iter().map(|x| room(x.size)).sum(); if need + p.reserve > p.free + gone.iter().map(|g| g.size).sum::<u64>() { return Err(format!("Not enough room: {} MB are needed and {} MB always stay free. Nothing was changed.", (need >> 20) + 1, p.reserve >> 20)); }
    let mut places = p.places; let mut r = Report::default(); let total: u64 = items.iter().map(|x| x.size).sum(); let mut moved = 0u64;
    for g in gone { match fs::remove_file(at(&d.root, &g.path)) { Ok(()) => { r.removed += 1; places.drop(&g.path); crate::info!("removed {}", g.path); let _ = e.db().execute("DELETE FROM copies WHERE device=? AND path=?", params![key, g.path]); let mut x = at(&d.root, &g.path); while x.pop() && x != d.root && x.file_name().map(|n| !n.to_string_lossy().eq_ignore_ascii_case(&e.settings().device_folder)).unwrap_or(false) && fs::remove_dir(&x).is_ok() {} } Err(x) => r.failed.push(Failed { title: g.title.clone(), error: format!("It could not be removed ({x})") }) } }
    for (n, x) in items.iter().enumerate() {
        if e.cancel.load(Ordering::Relaxed) { r.cancelled = true; break; } let start = moved; let label = format!("Copying {} of {}: {}", n + 1, items.len(), x.title); let mut last = std::time::Instant::now(); e.progress("sync", &label, moved, total, "bytes");
        let res = (|| { if files::sha_file(&x.src)? != x.hash { return Err("The file in your library was changed by another program. Use Check files in Music Library.".into()); } files::copy_checked(&x.src, &at(&d.root, &x.dest), &e.cancel, |k| { moved += k; if last.elapsed().as_millis() > 150 { last = std::time::Instant::now(); e.progress("sync", &label, moved, total, "bytes"); } }) })();
        match res { Ok(h) => { r.copied += 1; r.bytes += x.size; e.db().execute("INSERT OR REPLACE INTO copies(device,path,track_id,file_hash,size,at,confirmed) VALUES(?,?,?,?,?,?,0)", params![key, x.dest, x.track_id, h, x.size as i64, crate::log::now()]).say("The copy could not be noted")?; places.put(x.track_id, &x.dest); }
            Err(m) if m == files::STOPPED => { r.cancelled = true; break; }
            Err(m) => { moved = start + x.size; r.failed.push(Failed { title: x.title.clone(), error: m }); if !d.root.is_dir() || fs::read_dir(&d.root).is_err() { r.failed.push(Failed { title: "The iPod".into(), error: "It was disconnected. What was copied before is fine. Connect it and synchronize again.".into() }); break; } } }
    }
    // the playlists last, so that they only name songs that arrived
    if d.root.is_dir() { e.progress("sync", "Playlists", total, total, "bytes"); match lists::run(e, &d, &places) { Ok(l) => { for f in &l.failed { r.failed.push(Failed { title: "Playlist".into(), error: f.clone() }); } r.lists = l; } Err(m) => r.failed.push(Failed { title: "Playlists".into(), error: m }) } }
    if r.copied + r.removed > 0 && d.root.is_dir() { wake_library(e, &d); }
    r.state = if r.copied > 0 { "Eject the iPod now. EMBER then reads the new songs into its own list. The next time it connects, EMBER DESKTOP checks that every song is really there.".into() } else if r.lists.written + r.lists.removed > 0 { "Eject the iPod now. The playlists are on it.".into() } else if !r.lists.from_ipod.is_empty() { "Songs and playlists are the same on both.".into() } else { "Nothing new was copied.".into() }; let of_lists = r.lists.written + r.lists.removed + r.lists.from_ipod.len();
    activity::add(&e.db(), "sync", &format!("{} songs copied and checked{}{}{}{}", r.copied, if of_lists > 0 { format!(", {of_lists} {} brought in step", if of_lists == 1 { "playlist" } else { "playlists" }) } else { String::new() }, if r.removed > 0 { format!(", {} removed", r.removed) } else { String::new() }, if r.failed.is_empty() { String::new() } else { format!(", {} failed", r.failed.len()) }, if r.cancelled { ", stopped" } else { "" }), r.failed.is_empty() && !r.cancelled); e.rescan(); Ok(r)
}
/// EMBER looks for new songs only when its free space moved by 256 KB. After a tiny change its list is taken
/// away, which makes it build a new one from the files. It holds nothing that is not in the songs.
fn wake_library(e: &Engine, d: &Device) { let free = e.port.scan().into_iter().find(|s| s.root.as_deref() == Some(&*d.root)).and_then(|s| s.free); if let (Ok(ix), Some(free)) = (index::read(&d.root), free) { if !index::will_rescan(&ix, free) { crate::info!("small change: the song list will be built again"); let _ = fs::remove_file(d.root.join(".rockbox/ember.idx")); } } }
/// Are the songs that were copied in EMBER's own list?
pub fn check(e: &Engine, d: &Device) -> Res<Check> {
    if d.mode != "disk" { return Err("The iPod has to show up as a drive.".into()); } let ix = match index::read(&d.root) { Ok(i) => i, Err(m) => return Ok(Check { found: false, reason: Some(m.into()), tracks: 0, recognised: 0, waiting: vec![] }) };
    let m: HashMap<String, &index::Song> = ix.songs.iter().map(|s| (index::key(&s.path), s)).collect(); let c = e.db(); let (mut ok, mut waiting) = (0, vec![]);
    for x in copies(&c, &d.key)? { let Ok(meta) = fs::metadata(at(&d.root, &x.path)) else { let _ = c.execute("DELETE FROM copies WHERE device=? AND path=?", params![d.key, x.path]); continue }; match m.get(&index::key(&x.path)) { Some(s) if s.size as u64 == meta.len() => { ok += 1; let _ = c.execute("UPDATE copies SET confirmed=1 WHERE device=? AND path=?", params![d.key, x.path]); } _ => { let t = x.track.and_then(|i| library::one(&c, i).ok()).map(|t| t.title).unwrap_or(x.path.clone()); waiting.push(Waiting { title: t, path: x.path }) } } }
    Ok(Check { found: true, reason: None, tracks: ix.songs.len(), recognised: ok, waiting })
}
/// Songs that only the iPod has, into the library. They are read from the iPod and stay there too
pub fn fetch(e: &Engine, key: &str, paths: &[String]) -> Res<usize> {
    let d = e.fresh(key)?; ready(&d)?; let on: HashSet<String> = device::songs(&d.root)?.into_iter().map(|f| f.path).collect(); let v: Vec<PathBuf> = paths.iter().filter(|p| on.contains(*p)).map(|p| at(&d.root, p)).collect(); if v.is_empty() { return Err("Those songs are not on the iPod any more.".into()); }
    Ok(e.queue.add(e, crate::queue::collect(&v)))
}
