use crate::{Res, Say};
use rusqlite::Connection;
use std::path::Path;
pub fn open(file: &Path) -> Res<Connection> {
    let c = Connection::open(file).say("The library database could not be opened")?;
    c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS tracks(id INTEGER PRIMARY KEY, title TEXT NOT NULL, artist TEXT NOT NULL, album TEXT NOT NULL, album_artist TEXT NOT NULL, genre TEXT NOT NULL, year INTEGER, track INTEGER,
        seconds INTEGER NOT NULL, bitrate INTEGER NOT NULL, size INTEGER NOT NULL, path TEXT NOT NULL UNIQUE, has_art INTEGER NOT NULL, art_rev INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL,
        source TEXT NOT NULL, licence TEXT NOT NULL DEFAULT '', source_hash TEXT NOT NULL, audio_hash TEXT NOT NULL, file_hash TEXT NOT NULL, broken TEXT);
      CREATE INDEX IF NOT EXISTS t_audio ON tracks(audio_hash); CREATE INDEX IF NOT EXISTS t_source ON tracks(source_hash);
      CREATE TABLE IF NOT EXISTS copies(device TEXT NOT NULL, path TEXT NOT NULL, track_id INTEGER, file_hash TEXT NOT NULL, size INTEGER NOT NULL, at INTEGER NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(device, path));
      CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, ok INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ran(sha256 TEXT PRIMARY KEY, version TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS inbox(path TEXT PRIMARY KEY, size INTEGER NOT NULL, mtime INTEGER NOT NULL);").say("The library database could not be prepared")?;
    // libraries made by 1.0 have no licence column
    if c.prepare("SELECT licence FROM tracks LIMIT 0").is_err() { c.execute("ALTER TABLE tracks ADD COLUMN licence TEXT NOT NULL DEFAULT ''", []).say("The library database could not be brought up to date")?; }
    crate::music::prepare(&c)?; crate::lists::prepare(&c)?; crate::listen::prepare(&c)?;
    c.execute_batch("PRAGMA user_version=5;").say("The library database could not be prepared")?;
    Ok(c)
}
