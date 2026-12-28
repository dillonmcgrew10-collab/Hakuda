//! Listening: playlists, loved songs, what was played, and where the player was. Songs are only ever referred to by their number in the library, never copied.
use crate::{audio, engine::Engine, log::now, Res, Say};
use rusqlite::{params, Connection, OptionalExtension}; use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
#[derive(Serialize, Clone, Debug, PartialEq)] pub struct Playlist { pub id: i64, pub name: String, pub about: String, /** "#rrggbb", or empty for plain paper */ pub accent: String, /** which drawn cover, or "own" for a picture */ pub look: String, /** how the player behaves while it plays */ pub theme: String, pub rev: i64, pub created: i64, pub changed: i64, pub played: i64, pub tracks: Vec<i64> }
#[derive(Serialize)] pub struct Play { pub track: i64, pub at: i64, pub times: i64 }
#[derive(Serialize)] pub struct State { pub playlists: Vec<Playlist>, pub loved: Vec<i64>, pub plays: Vec<Play>, pub player: Option<serde_json::Value>, pub searches: Vec<String> }
#[derive(Deserialize, Default)] #[serde(default)] pub struct Change { pub name: Option<String>, pub about: Option<String>, pub accent: Option<String>, pub look: Option<String>, pub theme: Option<String>, pub picture: Option<PathBuf> }
pub const LOOKS: [&str; 6] = ["tide", "drops", "dots", "rings", "letter", "own"]; pub const THEMES: [&str; 3] = ["", "calm", "wild"];
pub fn prepare(c: &Connection) -> Res<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS playlists(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', accent TEXT NOT NULL DEFAULT '', look TEXT NOT NULL DEFAULT 'tide', theme TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, changed INTEGER NOT NULL, played INTEGER NOT NULL DEFAULT 0, gone INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS playlist_tracks(playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE, pos INTEGER NOT NULL, track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, PRIMARY KEY(playlist_id, pos)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS pt_track ON playlist_tracks(track_id);
      CREATE TABLE IF NOT EXISTS loved(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS plays(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, at INTEGER NOT NULL, times INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS kept(key TEXT PRIMARY KEY, value TEXT NOT NULL);
      DELETE FROM playlists WHERE gone=1;").say("The playlists could not be prepared")
}
const BAD: &str = "The playlists could not be saved"; const GONE: &str = "That playlist is no longer there.";
fn read(c: &Connection, only: Option<i64>) -> rusqlite::Result<Vec<Playlist>> {
    let mut v: Vec<Playlist> = c.prepare("SELECT id,name,about,accent,look,theme,rev,created,changed,played FROM playlists WHERE gone=0 AND (?1 IS NULL OR id=?1) ORDER BY id")?.query_map([only], |r| Ok(Playlist { id: r.get(0)?, name: r.get(1)?, about: r.get(2)?, accent: r.get(3)?, look: r.get(4)?, theme: r.get(5)?, rev: r.get(6)?, created: r.get(7)?, changed: r.get(8)?, played: r.get(9)?, tracks: vec![] }))?.collect::<Result<_, _>>()?;
    let mut s = c.prepare("SELECT track_id FROM playlist_tracks WHERE playlist_id=? ORDER BY pos")?; for p in &mut v { p.tracks = s.query_map([p.id], |r| r.get(0))?.collect::<Result<_, _>>()?; } Ok(v)
}
pub fn all(c: &Connection) -> Res<Vec<Playlist>> { read(c, None).say("The playlists could not be read") }
pub fn loved(c: &Connection) -> Res<Vec<i64>> { c.prepare("SELECT track_id FROM loved ORDER BY at DESC, track_id DESC").and_then(|mut s| s.query_map([], |r| r.get(0))?.collect()).say("The loved songs could not be read") }
pub fn one(c: &Connection, id: i64) -> Res<Playlist> { read(c, Some(id)).say(BAD)?.pop().ok_or(GONE.into()) }
pub fn kept(c: &Connection, k: &str) -> Option<String> { c.query_row("SELECT value FROM kept WHERE key=?", [k], |r| r.get(0)).optional().ok().flatten() }
pub fn state(c: &Connection) -> Res<State> {
    let bad = "The playlists could not be read"; let ids = |q: &str| -> rusqlite::Result<Vec<i64>> { c.prepare(q)?.query_map([], |r| r.get(0))?.collect() };
    // a damaged note about where the player was must never keep the rest from opening
    Ok(State { playlists: read(c, None).say(bad)?, loved: ids("SELECT track_id FROM loved ORDER BY at DESC, track_id DESC").say(bad)?, plays: c.prepare("SELECT track_id,at,times FROM plays ORDER BY at DESC").and_then(|mut s| s.query_map([], |r| Ok(Play { track: r.get(0)?, at: r.get(1)?, times: r.get(2)? }))?.collect()).say(bad)?, player: kept(c, "player").and_then(|x| serde_json::from_str(&x).ok()), searches: kept(c, "searches").and_then(|x| serde_json::from_str(&x).ok()).unwrap_or_default() })
}
fn line(s: &str, max: usize) -> String { s.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(max).collect() }
fn picture(e: &Engine, id: i64, rev: i64) -> PathBuf { e.data.join("covers").join(format!("{id}-{rev}.jpg")) }
pub fn cover(e: &Engine, id: i64, rev: i64) -> Option<Vec<u8>> { fs::read(picture(e, id, rev)).ok() }
/// makes a new one without `id`. Only what is given is changed
pub fn save(e: &Engine, id: Option<i64>, v: &Change, tracks: &[i64]) -> Res<Playlist> {
    if let Some(a) = &v.accent { if !a.is_empty() && !(a.len() == 7 && a.starts_with('#') && a[1..].bytes().all(|b| b.is_ascii_hexdigit())) { return Err("That is not a colour.".into()); } }
    if v.look.as_deref().is_some_and(|l| !LOOKS.contains(&l)) || v.theme.as_deref().is_some_and(|l| !THEMES.contains(&l)) { return Err("That look does not exist.".into()); }
    let art = match &v.picture { Some(p) => { if fs::metadata(p).map(|m| m.len()).unwrap_or(0) > 60 << 20 { return Err("That picture is too large.".into()); } Some(audio::cover(&fs::read(p).say("The picture could not be read")?, 640)?) } None => None };
    let name = v.name.as_deref().map(|n| line(n, 80)); if name.as_deref() == Some("") || id.is_none() && name.is_none() { return Err("A playlist needs a name.".into()); }
    let mut db = e.db(); let c = db.transaction().say(BAD)?; let t = now();
    let id = match id { Some(i) => { one(&c, i)?; i } None => { c.execute("INSERT INTO playlists(name,created,changed) VALUES('',?,?)", [t, t]).say(BAD)?; c.last_insert_rowid() } };
    for (col, x) in [("name", name), ("about", v.about.as_ref().map(|a| a.trim().chars().take(500).collect())), ("accent", v.accent.as_ref().map(|a| a.to_lowercase())), ("look", v.look.clone()), ("theme", v.theme.clone())] { if let Some(x) = x { c.execute(&format!("UPDATE playlists SET {col}=?, changed=? WHERE id=?"), params![x, t, id]).say(BAD)?; } }
    if !tracks.is_empty() { fill(&c, id, tracks)?; }
    let mut old = None; if let Some(a) = art { let p = one(&c, id)?; let f = picture(e, id, p.rev + 1); fs::create_dir_all(f.parent().unwrap()).say("The picture could not be saved")?; fs::write(&f, a).say("The picture could not be saved")?; c.execute("UPDATE playlists SET rev=rev+1, look='own' WHERE id=?", [id]).say(BAD)?; old = Some(picture(e, id, p.rev)); }
    let p = one(&c, id)?; if p.look == "own" && !picture(e, id, p.rev).is_file() { return Err("Choose a picture first.".into()); } c.commit().say(BAD)?; if let Some(f) = old { let _ = fs::remove_file(f); } Ok(p)
}
pub fn fill(c: &Connection, id: i64, tracks: &[i64]) -> Res<()> {
    c.execute("DELETE FROM playlist_tracks WHERE playlist_id=?", [id]).say(BAD)?; let mut has = c.prepare("SELECT 1 FROM tracks WHERE id=?").say(BAD)?; let mut put = c.prepare("INSERT INTO playlist_tracks(playlist_id,pos,track_id) VALUES(?,?,?)").say(BAD)?; let mut n = 0i64;
    for t in tracks { if has.exists([t]).say(BAD)? { put.execute([id, n, *t]).say(BAD)?; n += 1; } } c.execute("UPDATE playlists SET changed=? WHERE id=?", [now(), id]).say(BAD)?; Ok(())
}
/// the whole order at once: adding, taking out and moving are all this
pub fn arrange(e: &Engine, id: i64, tracks: &[i64]) -> Res<Playlist> { let mut db = e.db(); let c = db.transaction().say(BAD)?; one(&c, id)?; fill(&c, id, tracks)?; let p = one(&c, id)?; c.commit().say(BAD)?; Ok(p) }
pub fn copy(e: &Engine, id: i64) -> Res<Playlist> {
    let p = one(&e.db(), id)?; let names: Vec<String> = read(&e.db(), None).say(BAD)?.into_iter().map(|p| p.name).collect(); let base = p.name.chars().take(70).collect::<String>(); let name = (2..).map(|n| format!("{base} {n}")).find(|n| !names.contains(n)).unwrap();
    let own = p.look == "own"; save(e, None, &Change { name: Some(name), about: Some(p.about), accent: Some(p.accent), look: Some(if own { "tide".into() } else { p.look }), theme: Some(p.theme), picture: own.then(|| picture(e, id, p.rev)) }, &p.tracks)
}
/// taken away, but kept until the program starts again, so that it can be brought back
pub fn put_away(e: &Engine, id: i64, away: bool) -> Res<()> { if e.db().execute("UPDATE playlists SET gone=? WHERE id=?", params![away, id]).say(BAD)? == 0 { return Err(GONE.into()); } Ok(()) }
pub fn love(c: &Connection, id: i64, on: bool) -> Res<()> { if on { c.execute("INSERT OR IGNORE INTO loved SELECT id, ? FROM tracks WHERE id=?", params![now(), id]) } else { c.execute("DELETE FROM loved WHERE track_id=?", [id]) }.say("That could not be saved")?; Ok(()) }
pub fn played(c: &Connection, id: i64, list: Option<i64>) -> Res<()> { c.execute("INSERT INTO plays SELECT id, ?, 1 FROM tracks WHERE id=? ON CONFLICT(track_id) DO UPDATE SET at=excluded.at, times=times+1", params![now(), id]).say("That could not be saved")?; if let Some(l) = list { let _ = c.execute("UPDATE playlists SET played=? WHERE id=?", [now(), l]); } Ok(()) }
pub fn keep(c: &Connection, key: &str, v: &serde_json::Value) -> Res<()> { if !["player", "searches", "sumi"].contains(&key) { return Err("Unknown".into()); } let s = v.to_string(); if s.len() > 4 << 20 { return Err("Too much to remember.".into()); } c.execute("INSERT OR REPLACE INTO kept VALUES(?,?)", [key, &s]).say("That could not be saved")?; Ok(()) }
/// pictures of playlists that are gone for good
pub fn sweep(e: &Engine) { let Ok(d) = fs::read_dir(e.data.join("covers")) else { return }; let l = read(&e.db(), None).unwrap_or_default(); for f in d.flatten() { let n = f.file_name().to_string_lossy().to_string(); if !l.iter().any(|p| p.look == "own" && n == format!("{}-{}.jpg", p.id, p.rev)) { let _ = fs::remove_file(f.path()); } } }
