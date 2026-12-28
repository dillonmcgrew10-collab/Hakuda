//! Playlists on the iPod. EMBER keeps each one as a text file, `/Playlists/<name>.m3u8`, with one path to a line, and changes them
//! itself: it makes them, adds songs at the end, takes songs out and deletes them. So both sides may have moved on since they last met.
//! `base` in the table `on_ipod` is what the file said then. What differs from it on the iPod was done there, and is done here too.
//! What is certain never gets lost: a file that is replaced or removed with changes nobody asked to drop is put into the backups first.
use crate::{device::Device, engine::Engine, files, index::key, log::now, music::{self, Playlist}, names, Res, Say};
use rusqlite::{params, Connection}; use serde::{Deserialize, Serialize};
use std::{collections::{HashMap, HashSet}, fs, path::PathBuf};
/// EMBER's own limits, from ember.h and ui.c
pub const NAME: usize = 46; pub const LISTS: usize = 64; pub const SONGS: usize = 2000;
/// the loved songs, which are no playlist in the database
pub const LOVED: i64 = 0;
const DIR: &str = "Playlists"; const BAD: &str = "The playlists for the iPod could not be saved";
pub fn prepare(c: &Connection) -> Res<()> { c.execute_batch("CREATE TABLE IF NOT EXISTS on_ipod(device TEXT NOT NULL, playlist INTEGER NOT NULL, wanted INTEGER NOT NULL DEFAULT 1, name TEXT NOT NULL DEFAULT '', file TEXT NOT NULL DEFAULT '', hash TEXT NOT NULL DEFAULT '', base TEXT NOT NULL DEFAULT '[]', PRIMARY KEY(device, playlist)) WITHOUT ROWID;").say("The playlists could not be prepared") }

/// one line of a playlist: a path on the iPod, and the song of the library it stood for
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)] pub struct Line(pub String, pub Option<i64>);
#[derive(Clone, Debug, Default)] struct Link { id: i64, wanted: bool, name: String, file: String, hash: String, base: Vec<Line> }
fn links(c: &Connection, dev: &str) -> Res<Vec<Link>> { c.prepare("SELECT playlist,wanted,name,file,hash,base FROM on_ipod WHERE device=? ORDER BY playlist").and_then(|mut s| s.query_map([dev], |r| Ok(Link { id: r.get(0)?, wanted: r.get(1)?, name: r.get(2)?, file: r.get(3)?, hash: r.get(4)?, base: serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or_default() }))?.collect()).say("The playlists of the iPod could not be read") }
fn note(c: &Connection, dev: &str, l: &Link) -> Res<()> { c.execute("INSERT OR REPLACE INTO on_ipod(device,playlist,wanted,name,file,hash,base) VALUES(?,?,?,?,?,?,?)", params![dev, l.id, l.wanted, l.name, l.file, l.hash, serde_json::to_string(&l.base).unwrap()]).say(BAD)?; Ok(()) }
/// Whether a playlist belongs on this iPod. All do until told otherwise; the loved songs only when asked for
pub fn want(e: &Engine, dev: &str, id: i64, on: bool) -> Res<()> { let c = e.db(); if id != LOVED { music::one(&c, id)?; } c.execute("INSERT INTO on_ipod(device,playlist,wanted) VALUES(?1,?2,?3) ON CONFLICT(device,playlist) DO UPDATE SET wanted=?3", params![dev, id, on]).say(BAD)?; Ok(()) }

/// where every song of the library is on the iPod, and which song every file is
#[derive(Default, Clone, Debug)] pub struct Places { pub of: HashMap<i64, String>, pub at: HashMap<String, i64>, pub files: HashSet<String> }
impl Places { pub fn put(&mut self, id: i64, path: &str) { self.of.insert(id, path.into()); self.at.entry(key(path)).or_insert(id); self.files.insert(key(path)); } pub fn drop(&mut self, path: &str) { let k = key(path); self.files.remove(&k); self.at.remove(&k); self.of.retain(|_, p| key(p) != k); } }

/// as EMBER's `resolve` and `to_utf8` in player.c read it
pub fn parse(b: &[u8]) -> Vec<String> {
    b.split(|c| *c == b'\n').filter_map(|l| {
        let l = l.strip_prefix(b"\xef\xbb\xbf").unwrap_or(l); let s = match std::str::from_utf8(l) { Ok(s) => s.to_string(), Err(_) => l.iter().map(|c| *c as char).collect() };
        if s.is_empty() || s.starts_with('#') { return None; } let s = if s.as_bytes().get(1) == Some(&b':') { &s[2..] } else { &s[..] }; let s = s.trim_end_matches(['\r', ' ']).replace('\\', "/"); if s.is_empty() { return None; }
        if s.starts_with('/') { return Some(s); } let mut p = &s[..]; while let Some(x) = p.strip_prefix("./") { p = x; } let mut root = format!("/{DIR}/"); while let Some(x) = p.strip_prefix("../") { p = x; root = "/".into(); } Some(root + p)
    }).collect()
}
struct There { file: String, stem: String, hash: String, lines: Vec<String> }
/// None: the folder is not there at all, as on a freshly set up iPod
fn there(d: &Device) -> Res<Option<Vec<There>>> {
    let dir = d.root.join(DIR); let l = match fs::read_dir(&dir) { Ok(l) => l, Err(_) if !dir.exists() && d.root.is_dir() => return Ok(None), Err(x) => return Err(format!("The playlists on the iPod could not be read ({x})")) }; let mut v = vec![];
    for f in l { let f = f.say("The playlists on the iPod could not be read")?; let n = f.file_name().to_string_lossy().to_string(); let Some((stem, ext)) = n.rsplit_once('.') else { continue }; if stem.is_empty() || n.starts_with('.') || !["m3u", "m3u8"].contains(&ext.to_ascii_lowercase().as_str()) || !f.path().is_file() { continue; }
        if f.metadata().map(|m| m.len()).unwrap_or(0) > 4 << 20 { continue; } let b = fs::read(f.path()).say("A playlist on the iPod could not be read")?; v.push(There { stem: stem.into(), hash: files::sha(&b), lines: parse(&b), file: n }); }
    v.sort_by_key(|t| t.file.to_lowercase()); Ok(Some(v))
}
/// what happened to a file since they last met
#[derive(Debug, Default, PartialEq)] struct News { added: Vec<Line>, gone: Vec<Line> }
fn news(base: &[Line], now: &[String], at: &HashMap<String, i64>) -> News {
    let mut left: HashMap<String, Vec<&Line>> = HashMap::new(); for l in base { left.entry(key(&l.0)).or_default().push(l); } let mut n = News::default();
    for p in now { let id = at.get(&key(p)).copied(); match left.get_mut(&key(p)).and_then(|v| if v.is_empty() { None } else { Some(v.remove(0)) }) { Some(l) => if l.1.is_none() && id.is_some() { n.added.push(Line(p.clone(), id)) }, None => n.added.push(Line(p.clone(), id)) } }
    for l in base { if left.get_mut(&key(&l.0)).is_some_and(|v| v.iter().position(|x| std::ptr::eq(*x, l)).map(|i| v.remove(i)).is_some()) { n.gone.push(l.clone()); } } n
}
/// the songs here, after what was done on the iPod was done here too
fn merged(here: &[i64], n: &News, fresh: bool, of: &HashMap<i64, String>) -> Vec<i64> {
    let mut v = here.to_vec(); for l in &n.gone { let k = key(&l.0); if let Some(i) = v.iter().rposition(|t| Some(*t) == l.1 || of.get(t).is_some_and(|p| key(p) == k)) { v.remove(i); } }
    // when they meet for the first time, a song that both have is one song. Later, a second one was put there on purpose
    for l in &n.added { if let Some(t) = l.1 { let k = key(&l.0); if fresh && here.iter().any(|x| *x == t || of.get(x).is_some_and(|p| key(p) == k)) { continue; } v.push(t); } } v
}
/// the lines to write. Songs that only the iPod has stay behind the song they followed
fn lines(songs: &[i64], old: &[String], p: &Places) -> Vec<Line> {
    let mut v: Vec<Line> = songs.iter().filter_map(|t| p.of.get(t).map(|x| Line(x.clone(), Some(*t)))).collect(); let mut before: Option<String> = None; let mut end = 0;
    for l in old { let k = key(l); if !p.at.contains_key(&k) { if !p.files.contains(&k) { continue; } let i = match &before { None => end, Some(b) => v.iter().rposition(|x| key(&x.0) == *b).map(|i| i + 1).unwrap_or(v.len()) }; v.insert(i, Line(l.clone(), None)); if before.is_none() { end = i + 1; } } if p.files.contains(&k) { before = Some(k); } } v
}
fn text(l: &[Line]) -> String { l.iter().map(|x| format!("{}\n", x.0)).collect() }
fn songs_of(c: &Connection, id: i64, all: &[Playlist]) -> Res<Vec<i64>> { if id == LOVED { return music::loved(c); } Ok(all.iter().find(|p| p.id == id).map(|p| p.tracks.clone()).unwrap_or_default()) }

#[derive(Serialize, Clone, Debug, PartialEq, Default)] pub struct Item { /** None: only on the iPod so far */ pub id: Option<i64>, pub name: String, pub wanted: bool, pub songs: usize, /** its songs that are not on the iPod */ pub needs: Vec<i64>, /** songs in it that only the iPod has */ pub only_there: Vec<String>, pub added: usize, pub taken: usize, /** would its file change? */ pub write: bool, /** new, from_ipod, deleted_there, remove, same, changed, off */ pub state: &'static str }
#[derive(Serialize, Clone, Debug, Default)] pub struct Plan { pub items: Vec<Item>, pub waiting: bool, pub too_many: bool }
#[derive(Serialize, Clone, Debug, Default, PartialEq)] pub struct Report { pub written: usize, pub removed: usize, pub from_ipod: Vec<String>, pub notes: Vec<String>, pub failed: Vec<String> }

enum Do { Keep { link: Link, old: Option<usize>, fresh: bool }, Take(usize), Away { link: Link, old: usize }, Forget(i64), Lost(Link) }
struct Work { all: Vec<Playlist>, on: Vec<There>, todo: Vec<Do> }
/// Looks at both sides. Changes nothing
fn look(e: &Engine, d: &Device) -> Res<Work> {
    let found = there(d)?; let fresh_ipod = found.is_none(); let on = found.unwrap_or_default(); let c = e.db(); let all = music::all(&c)?; let known = links(&c, &d.key)?; drop(c); let mut used = HashSet::new(); let mut todo = vec![]; let find = |n: &str| on.iter().position(|t| t.file.eq_ignore_ascii_case(n));
    // deleted here. If somebody went on with it over there, it is a playlist of the iPod now
    for l in known.iter().filter(|l| l.id != LOVED && !all.iter().any(|p| p.id == l.id)) { match find(&l.file).filter(|_| !l.file.is_empty()) { Some(i) if on[i].lines.iter().map(|x| key(x)).eq(l.base.iter().map(|x| key(&x.0))) => { used.insert(i); todo.push(Do::Away { link: l.clone(), old: i }); } _ => todo.push(Do::Forget(l.id)) } }
    let mut rest = vec![]; for id in all.iter().map(|p| p.id).chain([LOVED]) { let l = known.iter().find(|l| l.id == id).cloned().unwrap_or(Link { id, wanted: id != LOVED, ..Default::default() }); if l.file.is_empty() { rest.push(l); continue; } match find(&l.file) { Some(i) => { used.insert(i); todo.push(Do::Keep { link: l, old: Some(i), fresh: false }) } None if fresh_ipod || !l.wanted => todo.push(Do::Keep { link: Link { file: String::new(), base: vec![], ..l }, old: None, fresh: true }), None => todo.push(Do::Lost(l)) } }
    // never met before: the same name is the same playlist
    for l in rest { let n = if l.id == LOVED { "Loved".to_string() } else { all.iter().find(|p| p.id == l.id).map(|p| p.name.clone()).unwrap_or_default() }; let i = if !l.wanted { None } else { on.iter().enumerate().position(|(i, t)| !used.contains(&i) && (t.stem.to_lowercase() == n.trim().to_lowercase() || t.stem.to_lowercase() == names::part(&n, NAME).to_lowercase())) }; if let Some(i) = i { used.insert(i); } todo.push(Do::Keep { link: l, old: i, fresh: true }); }
    for i in 0..on.len() { if !used.contains(&i) { todo.push(Do::Take(i)); } } Ok(Work { all, on, todo })
}
fn called(w: &Work, id: i64) -> String { if id == LOVED { "Loved".into() } else { w.all.iter().find(|p| p.id == id).map(|p| p.name.clone()).unwrap_or_default() } }
pub fn plan(e: &Engine, d: &Device, p: &Places) -> Res<Plan> {
    let w = look(e, d)?; let mut out = Plan::default(); let mut files_after = 0;
    for x in &w.todo { let i = match x {
        Do::Keep { link, old, fresh } => { let name = called(&w, link.id); let here = songs_of(&e.db(), link.id, &w.all)?; let empty = vec![]; let was = old.map(|i| &w.on[i].lines).unwrap_or(&empty); let n = news(&link.base, was, &p.at); let to = merged(&here, &n, *fresh, &p.of); let l = lines(&to, was, p); let write = if link.wanted { old.map(|i| w.on[i].hash != files::sha(text(&l).as_bytes())).unwrap_or(true) || link.name != name && !*fresh } else { old.is_some() }; if link.wanted { files_after += 1; }
            Item { id: Some(link.id), name, wanted: link.wanted, songs: to.len(), needs: to.iter().filter(|t| !p.of.contains_key(t)).copied().collect(), only_there: l.iter().filter(|x| x.1.is_none()).map(|x| x.0.clone()).collect(), added: if *fresh { to.len() - here.len() } else { n.added.iter().filter(|a| a.1.is_some()).count() }, taken: n.gone.iter().filter(|g| g.1.is_some()).count(), write, state: if !link.wanted { if old.is_some() { "remove" } else { "off" } } else if old.is_none() { "new" } else if write || to != here { "changed" } else { "same" } } }
        Do::Take(i) => { files_after += 1; let t = &w.on[*i]; let ids: Vec<i64> = t.lines.iter().filter_map(|l| p.at.get(&key(l)).copied()).collect(); Item { id: None, name: t.stem.clone(), wanted: true, songs: ids.len(), needs: vec![], only_there: t.lines.iter().filter(|l| !p.at.contains_key(&key(l)) && p.files.contains(&key(l))).cloned().collect(), added: ids.len(), taken: 0, write: false, state: "from_ipod" } }
        Do::Away { link, .. } => Item { id: Some(link.id), name: link.name.clone(), wanted: false, state: "remove", write: true, ..Default::default() },
        Do::Lost(l) => Item { id: Some(l.id), name: called(&w, l.id), wanted: false, songs: songs_of(&e.db(), l.id, &w.all)?.len(), state: "deleted_there", ..Default::default() },
        Do::Forget(_) => continue }; out.items.push(i); }
    out.waiting = out.items.iter().any(|i| !["same", "off"].contains(&i.state)); out.too_many = files_after > LISTS; Ok(out)
}
fn save_away(e: &Engine, d: &Device, t: &There) -> Res<()> { let to = e.settings().backup_dir.join("Playlists").join(format!("{}-{}", now(), &d.key[..8.min(d.key.len())])); fs::create_dir_all(&to).say("The old playlist could not be kept")?; fs::copy(d.root.join(DIR).join(&t.file), to.join(&t.file)).say("The old playlist could not be kept")?; crate::info!("kept the old {} in the backups", t.file); Ok(()) }
fn file_for(name: &str, taken: &HashSet<String>) -> String { let full = names::part(name, NAME); let mut n = 1; loop { let s = if n == 1 { full.clone() } else { let end = format!(" {n}"); format!("{}{end}", names::part(&full, NAME - end.len())) }; let f = format!("{s}.m3u8"); if !taken.contains(&f.to_lowercase()) { return f; } n += 1; } }
/// Does what `plan` showed, with the songs that are on the iPod by now
pub fn run(e: &Engine, d: &Device, p: &Places) -> Res<Report> {
    let w = look(e, d)?; let mut r = Report::default(); let mut names_there: HashSet<String> = w.on.iter().map(|t| t.file.to_lowercase()).collect(); let dir = d.root.join(DIR); if w.todo.is_empty() { return Ok(r); } files::sweep_parts(&dir, 8);
    for x in &w.todo { let name = match x { Do::Keep { link, .. } => called(&w, link.id), Do::Take(i) => w.on[*i].stem.clone(), Do::Away { link, .. } | Do::Lost(link) => link.name.clone(), Do::Forget(_) => String::new() };
        let res = (|| -> Res<()> { match x {
            Do::Forget(id) => { e.db().execute("DELETE FROM on_ipod WHERE device=? AND playlist=?", params![d.key, id]).say(BAD)?; }
            Do::Lost(l) => { let name = called(&w, l.id); note(&e.db(), &d.key, &Link { id: l.id, wanted: false, name: name.clone(), ..Default::default() })?; r.notes.push(format!("{name} was deleted on the iPod. It is still here, and stays off the iPod until you tick it.")); }
            Do::Away { link, old } => { let t = &w.on[*old]; fs::remove_file(dir.join(&t.file)).say("It could not be removed")?; names_there.remove(&t.file.to_lowercase()); e.db().execute("DELETE FROM on_ipod WHERE device=? AND playlist=?", params![d.key, link.id]).say(BAD)?; r.removed += 1; }
            Do::Take(i) => { let t = &w.on[*i]; let ids: Vec<i64> = t.lines.iter().filter_map(|l| p.at.get(&key(l)).copied()).collect(); let n = w.all.len() + r.from_ipod.len(); let made = music::save(e, None, &music::Change { name: Some(t.stem.clone()), look: Some(music::LOOKS[n % 5].into()), ..Default::default() }, &ids)?; note(&e.db(), &d.key, &Link { id: made.id, wanted: true, name: made.name.clone(), file: t.file.clone(), hash: t.hash.clone(), base: t.lines.iter().map(|l| Line(l.clone(), p.at.get(&key(l)).copied())).collect() })?; r.from_ipod.push(made.name); }
            Do::Keep { link, old, fresh } => {
                let name = called(&w, link.id); let t = old.map(|i| &w.on[i]); let empty = vec![]; let was = t.map(|t| &t.lines).unwrap_or(&empty); let n = news(&link.base, was, &p.at);
                // first here, together with the note that it was done, so that being cut off now does not do it twice
                let songs = { let mut db = e.db(); let c = db.transaction().say(BAD)?; let here = songs_of(&c, link.id, &w.all)?; let to = merged(&here, &n, *fresh, &p.of); if to != here { if link.id == LOVED { for x in &to { if !here.contains(x) { music::love(&c, *x, true)?; } } for x in &here { if !to.contains(x) { music::love(&c, *x, false)?; } } } else { music::fill(&c, link.id, &to)?; } r.from_ipod.push(name.clone()); }
                    if let Some(t) = t { note(&c, &d.key, &Link { file: t.file.clone(), base: was.iter().map(|l| Line(l.clone(), p.at.get(&key(l)).copied())).collect(), name: if link.name.is_empty() { name.clone() } else { link.name.clone() }, ..link.clone() })?; } c.commit().say(BAD)?; to };
                if !link.wanted { if let Some(t) = t { if t.hash != link.hash { save_away(e, d, t)?; } fs::remove_file(dir.join(&t.file)).say("It could not be taken off")?; names_there.remove(&t.file.to_lowercase()); r.removed += 1; } return note(&e.db(), &d.key, &Link { id: link.id, wanted: false, name, ..Default::default() }); }
                let l = lines(&songs, was, p); let b = text(&l); let hash = files::sha(b.as_bytes()); let renamed = !*fresh && link.name != name || t.is_some_and(|t| !t.file.to_lowercase().ends_with(".m3u8")); if l.len() > SONGS { r.notes.push(format!("{name} has {} songs. EMBER plays the first {SONGS} of a playlist.", l.len())); }
                let file = match t { Some(t) if !renamed => t.file.clone(), t => { if let Some(t) = t { names_there.remove(&t.file.to_lowercase()); } file_for(&name, &names_there) } }; names_there.insert(file.to_lowercase());
                if t.map(|t| t.hash != hash || t.file != file).unwrap_or(true) {
                    if let Some(t) = t { if t.hash != link.hash { save_away(e, d, t)?; } } files::write_checked(b.as_bytes(), &dir.join(&file))?; r.written += 1;
                    if let Some(t) = t { if !t.file.eq_ignore_ascii_case(&file) { fs::remove_file(dir.join(&t.file)).say("The old name could not be removed")?; } } }
                note(&e.db(), &d.key, &Link { id: link.id, wanted: true, name, file, hash, base: l })?;
            } } Ok(()) })();
        if let Err(m) = res { crate::warn!("playlist {name}: {m}"); r.failed.push(format!("{name}: {m}")); if !d.root.is_dir() { break; } } }
    if names_there.len() > LISTS { r.notes.push(format!("There are {} playlists on the iPod. EMBER shows {LISTS}.", names_there.len())); }
    if !r.from_ipod.is_empty() { e.emit("music", &()); } Ok(r)
}
pub fn folder(d: &Device) -> PathBuf { d.root.join(DIR) }
#[cfg(test)] mod tests { use super::*;
    fn s(v: &[&str]) -> Vec<String> { v.iter().map(|x| x.to_string()).collect() }
    fn places() -> Places { let mut p = Places::default(); for (i, n) in ["/a", "/b", "/c", "/d"].iter().enumerate() { p.put(i as i64 + 1, n); } p.files.insert("/x".into()); p.files.insert("/y".into()); p }
    fn base(v: &[(&str, Option<i64>)]) -> Vec<Line> { v.iter().map(|x| Line(x.0.into(), x.1)).collect() }
    #[test] fn lines_like_ember() { assert_eq!(parse(b"\xef\xbb\xbf/Music/a.mp3\r\n#EXTM3U\n\nD:\\Music\\b.mp3 \n../Music/c.mp3\n./d.mp3\ne.mp3\n/caf\xe9.mp3\n/caf\xc3\xa9.mp3"), s(&["/Music/a.mp3", "/Music/b.mp3", "/Music/c.mp3", "/Playlists/d.mp3", "/Playlists/e.mp3", "/café.mp3", "/café.mp3"])); }
    #[test] fn both_sides_moved_on() { let p = places(); let b = base(&[("/a", Some(1)), ("/b", Some(2)), ("/c", Some(3))]);
        // there: b taken out, d added. Here: turned around, and a taken out
        let n = news(&b, &s(&["/A", "/c", "/d"]), &p.at); assert_eq!(merged(&[3, 2], &n, false, &p.of), vec![3, 4]); assert_eq!(news(&b, &s(&["/a", "/b", "/c"]), &p.at), News::default()); }
    #[test] fn twice_the_same_song() { let p = places(); let b = base(&[("/a", Some(1)), ("/b", Some(2)), ("/a", Some(1))]); let n = news(&b, &s(&["/a", "/b"]), &p.at); assert_eq!(merged(&[1, 2, 1], &n, false, &p.of), vec![1, 2]); let n = news(&b, &s(&["/a", "/b", "/a", "/b"]), &p.at); assert_eq!(merged(&[1, 2, 1], &n, false, &p.of), vec![1, 2, 1, 2]); assert_eq!(merged(&[1, 2], &news(&[], &s(&["/b", "/c"]), &p.at), true, &p.of), vec![1, 2, 3]); }
    #[test] fn songs_only_the_ipod_has() { let p = places(); let old = s(&["/x", "/a", "/y", "/b", "/gone"]); let t = |v: &[i64]| lines(v, &old, &p).into_iter().map(|l| l.0).collect::<Vec<_>>(); assert_eq!(t(&[1, 2]), s(&["/x", "/a", "/y", "/b"])); assert_eq!(t(&[2, 1, 3]), s(&["/x", "/b", "/a", "/y", "/c"])); assert_eq!(t(&[]), s(&["/x", "/y"]));
        // it came into the library later: now it counts here too
        let mut q = p.clone(); q.put(9, "/x"); let n = news(&base(&[("/x", None), ("/a", Some(1))]), &s(&["/x", "/a"]), &q.at); assert_eq!(merged(&[1], &n, false, &q.of), vec![1, 9]); }
    #[test] fn names_ember_can_open() { let none = HashSet::new(); assert_eq!(file_for("AC/DC: live?", &none), "AC_DC_ live_.m3u8"); let long = file_for(&"é".repeat(60), &none); assert!(long.len() - 5 <= NAME); let has: HashSet<String> = [long.to_lowercase()].into(); let two = file_for(&"é".repeat(60), &has); assert!(two != long && two.len() - 5 <= NAME && two.ends_with(" 2.m3u8")); }
}
