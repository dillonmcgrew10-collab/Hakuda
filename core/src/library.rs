//! The collection on this computer. The files are the truth, the database is the catalogue.
use crate::{audio::{self, Known, Tags}, engine::Engine, files, names, Res, Say};
use rusqlite::{params, Connection, OptionalExtension, Row}; use serde::{Deserialize, Serialize};
use std::{collections::HashMap, fs, path::{Path, PathBuf}, sync::atomic::AtomicBool};
#[derive(Serialize, Clone, Debug)] pub struct Track { pub id: i64, pub title: String, pub artist: String, pub album: String, pub album_artist: String, pub genre: String, pub year: Option<i32>, pub track: Option<u32>, pub seconds: i64, pub bitrate: u32, pub size: u64, pub path: String, pub has_art: bool, pub art_rev: i64, pub added: i64, pub source: String, pub licence: String, pub missing: Vec<&'static str>, pub duplicate: bool, pub broken: Option<String>, #[serde(skip)] pub file_hash: String, #[serde(skip)] pub audio_hash: String }
const COLS: &str = "id,title,artist,album,album_artist,genre,year,track,seconds,bitrate,size,path,has_art,art_rev,added,source,broken,file_hash,audio_hash,licence";
fn row(r: &Row) -> rusqlite::Result<Track> { let mut t = Track { id: r.get(0)?, title: r.get(1)?, artist: r.get(2)?, album: r.get(3)?, album_artist: r.get(4)?, genre: r.get(5)?, year: r.get(6)?, track: r.get(7)?, seconds: r.get(8)?, bitrate: r.get(9)?, size: r.get::<_, i64>(10)? as u64, path: r.get(11)?, has_art: r.get(12)?, art_rev: r.get(13)?, added: r.get(14)?, source: r.get(15)?, broken: r.get(16)?, file_hash: r.get(17)?, audio_hash: r.get(18)?, licence: r.get(19)?, missing: vec![], duplicate: false }; for (v, n) in [(&t.artist, "artist"), (&t.album, "album")] { if v.is_empty() { t.missing.push(n); } } Ok(t) }
pub fn all(c: &Connection) -> Res<Vec<Track>> {
    let mut v: Vec<Track> = c.prepare(&format!("SELECT {COLS} FROM tracks ORDER BY id")).and_then(|mut s| s.query_map([], row)?.collect()).say("The library could not be read")?;
    let mut m: HashMap<(String, String), Vec<usize>> = HashMap::new(); for (i, t) in v.iter().enumerate() { m.entry((names::fold(&t.artist), names::fold(&t.title))).or_default().push(i); }
    for l in m.into_values() { for a in 1..l.len() { if (0..a).any(|b| (v[l[a]].seconds - v[l[b]].seconds).abs() <= 2) { v[l[a]].duplicate = true; } } } Ok(v)
}
pub fn one(c: &Connection, id: i64) -> Res<Track> { c.query_row(&format!("SELECT {COLS} FROM tracks WHERE id=?"), [id], row).map_err(|_| "That song is no longer in the library.".into()) }
fn tags(t: &Track) -> Tags { Tags { title: t.title.clone(), artist: t.artist.clone(), album: t.album.clone(), album_artist: t.album_artist.clone(), genre: t.genre.clone(), year: t.year, track: t.track, licence: t.licence.clone() } }
fn home(dir: &Path, t: &Tags) -> PathBuf { let o = if t.album_artist.is_empty() { &t.artist } else { &t.album_artist }; names::song_path(o, &t.album, &t.title, t.track).split('/').fold(dir.to_path_buf(), |p, x| p.join(x)) }
pub enum Added { New(i64), Same(i64) }
/// a song counts as known only while its file is there: adding a lost song again brings it back
pub fn known_source(c: &Connection, h: &str) -> Option<i64> { c.query_row("SELECT id,path FROM tracks WHERE source_hash=? OR audio_hash=? LIMIT 1", [h, h], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).optional().ok().flatten().filter(|(_, p)| Path::new(p).is_file()).map(|(id, _)| id) }
/// The same song, whose file was lost: puts the file back under its old entry, so playlists and hearts stay.
fn bring_back(e: &Engine, mp3: &Path, t: &Track, art: Option<Vec<u8>>) -> Res<Added> {
    let art = art.and_then(|a| audio::cover(&a, e.settings().art_size).map_err(|x| crate::warn!("cover: {x}")).ok()); let g = tags(t); audio::write(mp3, &g, art.as_deref())?;
    let _one = e.library.lock().unwrap(); let dst = files::free_name(home(&e.settings().music_dir, &g), |p| p.exists()); let hash = files::copy_checked(mp3, &dst, &AtomicBool::new(false), |_| {})?; let size = fs::metadata(&dst).say("The new file is gone")?.len();
    e.db().execute("UPDATE tracks SET path=?,size=?,file_hash=?,has_art=?,art_rev=art_rev+1,broken=NULL WHERE id=?", params![dst.to_string_lossy(), size as i64, hash, art.is_some(), t.id]).say("The library could not be updated")?; Ok(Added::New(t.id))
}
/// Takes a finished MP3 from the workshop into the library. The original is never touched.
pub fn take(e: &Engine, mp3: &Path, k: &Known, art: Option<Vec<u8>>, source: &str, source_hash: &str) -> Res<Added> {
    let ah = audio::sound_hash(mp3)?; let same: Option<i64> = e.db().query_row("SELECT id FROM tracks WHERE audio_hash=?", [&ah], |r| r.get(0)).optional().say("The library could not be read")?;
    if let Some(id) = same { let t = one(&e.db(), id)?; return if Path::new(&t.path).is_file() { Ok(Added::Same(id)) } else { bring_back(e, mp3, &t, art) }; }
    let art = art.and_then(|a| audio::cover(&a, e.settings().art_size).map_err(|x| crate::warn!("cover: {x}")).ok()); audio::write(mp3, &k.tags, art.as_deref())?;
    let m = audio::read(mp3); let _one = e.library.lock().unwrap(); let dst = files::free_name(home(&e.settings().music_dir, &k.tags), |p| p.exists());
    let hash = files::copy_checked(mp3, &dst, &AtomicBool::new(false), |_| {})?; let size = fs::metadata(&dst).say("The new file is gone")?.len(); let t = &k.tags; let c = e.db();
    let r = c.execute("INSERT INTO tracks(title,artist,album,album_artist,genre,year,track,seconds,bitrate,size,path,has_art,added,source,source_hash,audio_hash,file_hash,licence) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", params![t.title, t.artist, t.album, t.album_artist, t.genre, t.year, t.track, m.seconds.round() as i64, m.bitrate, size as i64, dst.to_string_lossy(), art.is_some(), crate::log::now(), source, source_hash, ah, hash, t.licence]);
    if let Err(x) = r { let _ = fs::remove_file(&dst); return Err(format!("The song could not be added to the library ({x})")); } Ok(Added::New(c.last_insert_rowid()))
}
#[derive(Deserialize)] pub struct Edit { title: String, artist: String, album: String, album_artist: String, genre: String, year: Option<i32>, track: Option<u32>, #[serde(default)] art_path: Option<PathBuf>, #[serde(default)] remove_art: bool }
pub fn edit(e: &Engine, ids: &[i64], v: &Edit, only: &[String]) -> Res<()> {
    let has = |k: &str| only.iter().any(|x| x == k); let _one = e.library.lock().unwrap(); let s = e.settings();
    let new_art = match (&v.art_path, has("art")) { (Some(p), true) => { if fs::metadata(p).map(|m| m.len()).unwrap_or(0) > 60 << 20 { return Err("That picture is too large.".into()); } Some(audio::cover(&fs::read(p).say("The picture could not be read")?, s.art_size)?) } _ => None };
    if has("year") && v.year.is_some_and(|y| !(1..10000).contains(&y)) || has("track") && v.track.is_some_and(|n| !(1..256).contains(&n)) { return Err("Year or track number is not possible.".into()); }
    for id in ids { let t = one(&e.db(), *id)?; let f = PathBuf::from(&t.path); if !f.is_file() { return Err(format!("The file of {} is gone.", t.title)); }
        let mut g = tags(&t); let set = |k: &str, d: &mut String, s: &str| if has(k) { *d = s.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(200).collect() };
        set("title", &mut g.title, &v.title); set("artist", &mut g.artist, &v.artist); set("album", &mut g.album, &v.album); set("album_artist", &mut g.album_artist, &v.album_artist); set("genre", &mut g.genre, &v.genre); if has("year") { g.year = v.year; } if has("track") { g.track = v.track; } if g.title.is_empty() { return Err("A song needs a name.".into()); }
        let art = if has("art") { if v.remove_art { None } else { new_art.clone() } } else { audio::read(&f).art };
        // change a copy, then swap: a crash never leaves half a song
        let tmp = f.with_file_name(format!(".{}.edit", id)); let r = fs::copy(&f, &tmp).say("The file could not be changed").and_then(|_| audio::write(&tmp, &g, art.as_deref())).and_then(|_| if audio::sound_hash(&tmp)? == t.audio_hash { Ok(()) } else { Err("The sound would have changed, so nothing was saved.".to_string()) }); if let Err(x) = r { let _ = fs::remove_file(&tmp); return Err(x); }
        let want = home(&s.music_dir, &g); let dst = if s.auto_organise && want != f { files::free_name(want, |p| p.exists() && p != f && !same_file(p, &f)) } else { f.clone() }; if let Some(d) = dst.parent() { fs::create_dir_all(d).say("Could not make a folder")?; }
        fs::rename(&tmp, &dst).say("The file could not be replaced")?; let hash = files::sha_file(&dst)?; let size = fs::metadata(&dst).say("The file is gone")?.len();
        e.db().execute("UPDATE tracks SET title=?,artist=?,album=?,album_artist=?,genre=?,year=?,track=?,path=?,has_art=?,art_rev=art_rev+1,size=?,file_hash=? WHERE id=?", params![g.title, g.artist, g.album, g.album_artist, g.genre, g.year, g.track, dst.to_string_lossy(), art.is_some(), size as i64, hash, id]).say("The library could not be updated")?;
        if dst != f && !same_file(&dst, &f) { let _ = fs::remove_file(&f); tidy(&f, &s.music_dir); } }
    Ok(())
}
/// Windows sees "a.mp3" and "A.mp3" as one file; do not delete what was just written
fn same_file(a: &Path, b: &Path) -> bool { match (fs::canonicalize(a), fs::canonicalize(b)) { (Ok(x), Ok(y)) => x.to_string_lossy().to_lowercase() == y.to_string_lossy().to_lowercase() && (cfg!(windows) || x == y), _ => false } }
/// empty folders that a move left behind, inside the library only
fn tidy(f: &Path, root: &Path) { let mut d = f.parent(); while let Some(x) = d { if x == root || !x.starts_with(root) || fs::remove_dir(x).is_err() { break; } d = x.parent(); } }
pub fn remove(e: &Engine, ids: &[i64]) -> Res<()> { let root = e.settings().music_dir; let _one = e.library.lock().unwrap(); for id in ids { let t = one(&e.db(), *id)?; let f = PathBuf::from(&t.path); if f.is_file() { trash::delete(&f).say("The song could not be moved to the Recycle Bin")?; tidy(&f, &root); } e.db().execute("DELETE FROM tracks WHERE id=?", [id]).say("The library could not be updated")?; } Ok(()) }
#[derive(Serialize, Debug)] pub struct Checked { pub checked: usize, pub broken: usize, pub missing: usize }
pub fn check(e: &Engine) -> Res<Checked> {
    let _busy = e.begin("library")?; let l = all(&e.db())?; let tool = e.tool()?; let mut r = Checked { checked: 0, broken: 0, missing: 0 };
    for (i, t) in l.iter().enumerate() { e.progress("check", &format!("Checking {}", t.title), i as u64, l.len() as u64, "steps"); let f = Path::new(&t.path); let b = if !f.is_file() { r.missing += 1; Some("The file is gone.".to_string()) } else { match tool.check(f, t.seconds as f64, &e.cancel, |_| {}) { Ok(()) => None, Err(x) if x == files::STOPPED => return Err(x), Err(x) => { r.broken += 1; Some(x) } } }; r.checked += 1; e.db().execute("UPDATE tracks SET broken=? WHERE id=?", params![b, t.id]).say("The library could not be updated")?; } Ok(r)
}
pub fn art(e: &Engine, id: i64) -> Option<Vec<u8>> { let t = one(&e.db(), id).ok()?; audio::read(Path::new(&t.path)).art }

/// marks what is already here among the songs of a search
pub fn mark(c: &Connection, l: &mut [crate::free::Song]) { for s in l { s.in_library = c.query_row("SELECT 1 FROM tracks WHERE source=?", [crate::free::source(s)], |_| Ok(())).is_ok(); } }
