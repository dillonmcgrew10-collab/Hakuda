//! The music inbox: a folder whose songs are added by themselves. The files in it are only read.
use crate::{engine::Engine, queue::{self, What}};
use std::{collections::HashMap, fs, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};
type Stamp = (u64, i64);
/// `seen`: how each file looked last time. `given`: what was handed to the queue since the start.
#[derive(Default)] pub struct Inbox { seen: HashMap<PathBuf, Stamp>, given: HashMap<PathBuf, Stamp> }
fn stamp(p: &Path) -> Option<Stamp> { let m = fs::metadata(p).ok()?; Some((m.len(), m.modified().unwrap_or(SystemTime::UNIX_EPOCH).duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0))) }
fn finished(e: &Engine, p: &Path, s: Stamp) -> bool { e.db().query_row("SELECT 1 FROM inbox WHERE path=? AND size=? AND mtime=?", rusqlite::params![p.to_string_lossy(), s.0 as i64, s.1], |_| Ok(())).is_ok() }
/// One look. A file is taken when it looks the same twice in a row, so nothing half-copied is read.
/// What was finished before is remembered, so a song you removed from the library does not come back.
pub fn look(e: &Engine) -> usize {
    let s = e.settings(); if !s.inbox_on { return 0; } if !s.inbox_dir.is_dir() && fs::create_dir_all(&s.inbox_dir).is_err() { return 0; }
    let mut now = HashMap::new(); let mut take = vec![];
    { let mut b = e.inbox.lock().unwrap(); for w in queue::collect(&[s.inbox_dir.clone()]) { let What::File(p) = w else { continue }; let Some(st) = stamp(&p) else { continue }; let still = b.seen.get(&p) == Some(&st); now.insert(p.clone(), st); if still && st.0 > 0 && b.given.get(&p) != Some(&st) { if !finished(e, &p, st) { take.push(What::Inbox(p.clone())); } b.given.insert(p, st); } } b.seen = now; }
    if take.is_empty() { 0 } else { crate::info!("inbox: {} new", take.len()); e.queue.add(e, take) }
}
/// done, not readable or cancelled: either way it is not tried again until the file changes
pub fn finish(e: &Engine, p: &Path) { if let Some(s) = stamp(p) { let _ = e.db().execute("INSERT OR REPLACE INTO inbox(path,size,mtime) VALUES(?,?,?)", rusqlite::params![p.to_string_lossy(), s.0 as i64, s.1]); } }
