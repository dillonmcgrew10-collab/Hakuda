//! The workshop: one song at a time, with the real position of the work.
use crate::{activity, audio, engine::Engine, files, free, inbox, library::{self, Added}, link, names, Res, Say}; use serde::Serialize;
use std::{fs, path::{Path, PathBuf}, sync::{atomic::{AtomicBool, Ordering}, Arc, Condvar, Mutex}, time::{Duration, Instant}};
#[derive(Clone)] pub enum What { File(PathBuf), Link(String), Named(PathBuf, link::Info), Inbox(PathBuf), Free(free::Song) }
#[derive(Serialize, Clone)] pub struct Job { pub id: u64, pub name: String, pub kind: &'static str, /** the archive's id, so that a search result can follow its own job */ pub free: Option<String>, pub state: &'static str, pub progress: Option<f64>, pub step: String, pub error: Option<String>, pub track_id: Option<i64>, #[serde(skip)] what: What, #[serde(skip)] stop: Arc<AtomicBool> }
#[derive(Serialize, Clone, Default)] pub struct State { pub paused: bool, pub jobs: Vec<Job>, #[serde(skip)] next: u64 }
#[derive(Default)] pub struct Queue { state: Mutex<State>, wake: Condvar }
const MEDIA: [&str; 4] = ["mp4", "webm", "mka", "mkv"];
pub fn takes(n: &str) -> bool { names::playable(n) || !n.starts_with('.') && MEDIA.contains(&names::extension(n).as_str()) }
impl Queue {
    pub fn get(&self) -> State { self.state.lock().unwrap().clone() }
    fn tell(&self, e: &Engine) { e.emit("queue", &self.get()); }
    pub fn add(&self, e: &Engine, l: Vec<What>) -> usize { let n = l.len(); { let mut s = self.state.lock().unwrap(); for w in l { s.next += 1; let id = s.next; let (name, kind) = match &w { What::File(p) => (p.file_name().unwrap_or_default().to_string_lossy().to_string(), "file"), What::Link(u) => (link::file_name(u), "link"), What::Named(_, i) => (i.title.clone(), "file"), What::Inbox(p) => (p.file_name().unwrap_or_default().to_string_lossy().to_string(), "inbox"), What::Free(f) => (f.title.clone(), "free") }; let free = match &w { What::Free(f) => Some(f.id.clone()), _ => None }; s.jobs.push(Job { id, name, kind, free, state: "waiting", progress: None, step: "Waiting".into(), error: None, track_id: None, what: w, stop: Default::default() }); } } self.wake.notify_all(); self.tell(e); n }
    pub fn act(&self, e: &Engine, a: &str, id: Option<u64>) -> Res<()> { { let mut s = self.state.lock().unwrap(); match a { "pause" => s.paused = true, "resume" => s.paused = false, "clear" => s.jobs.retain(|j| !matches!(j.state, "done" | "cancelled")), "remove" => s.jobs.retain(|j| Some(j.id) != id || j.state == "working"), "retry" | "cancel" => if let Some(j) = s.jobs.iter_mut().find(|j| Some(j.id) == id) { if a == "cancel" { j.stop.store(true, Ordering::Relaxed); if j.state == "waiting" { j.state = "cancelled"; j.step = "Cancelled".into(); } } else if matches!(j.state, "failed" | "cancelled") { j.state = "waiting"; j.error = None; j.progress = None; j.step = "Waiting".into(); j.stop = Default::default(); } }, _ => return Err("Unknown action".into()) } } self.wake.notify_all(); self.tell(e); Ok(()) }
    fn edit(&self, e: &Engine, id: u64, f: impl FnOnce(&mut Job)) { { let mut s = self.state.lock().unwrap(); if let Some(j) = s.jobs.iter_mut().find(|j| j.id == id) { f(j); } } self.tell(e); }
    pub fn idle(&self) -> bool { !self.state.lock().unwrap().jobs.iter().any(|j| matches!(j.state, "waiting" | "working")) }
    /// the worker's loop; ends with the program
    pub fn run(e: Arc<Engine>) { loop {
        let j = { let mut s = e.queue.state.lock().unwrap(); loop { let ready = if s.paused { None } else { s.jobs.iter_mut().find(|j| j.state == "waiting") }; if let Some(j) = ready { j.state = "working"; j.step = "Starting".into(); break j.clone(); } s = e.queue.wake.wait(s).unwrap(); } };
        e.queue.tell(&e); let r = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| work(&e, &j))).unwrap_or_else(|_| Err("Something unexpected went wrong with this file. The log has the details.".into()));
        e.queue.edit(&e, j.id, |x| { x.progress = None; match &r { Ok(Added::New(id)) => { x.state = "done"; x.track_id = Some(*id); x.step = "In your library".into(); } Ok(Added::Same(id)) => { x.state = "done"; x.track_id = Some(*id); x.step = "Already in your library, not added twice".into(); } Err(m) if m == files::STOPPED => { x.state = "cancelled"; x.step = "Cancelled".into(); } Err(m) => { x.state = "failed"; x.step = String::new(); x.error = Some(m.clone()); } } });
        if let What::Inbox(p) = &j.what { inbox::finish(&e, p); }
        match r { Ok(Added::New(_)) => { activity::add(&e.db(), "music", &format!("Added {}", j.name), true); e.emit("library", &()); } Err(m) if m != files::STOPPED => crate::warn!("{}: {m}", j.name), _ => {} }
        if e.queue.idle() { e.queue_done(); }
    } }
}
/// files and folders to what can be added
pub fn collect(paths: &[PathBuf]) -> Vec<What> { fn walk(p: &Path, d: u32, o: &mut Vec<PathBuf>) { if d > 12 || o.len() > 20000 { return; } if let Ok(l) = fs::read_dir(p) { let mut l: Vec<_> = l.flatten().collect(); l.sort_by_key(|e| e.file_name()); for e in l { match e.file_type() { Ok(t) if t.is_dir() => walk(&e.path(), d + 1, o), Ok(t) if t.is_file() && takes(&e.file_name().to_string_lossy()) => o.push(e.path()), _ => {} } } } } let mut o = vec![]; for p in paths { if p.is_dir() { walk(p, 0, &mut o) } else { o.push(p.clone()) } } o.into_iter().map(What::File).collect() }
fn work(e: &Engine, j: &Job) -> Res<Added> {
    let tool = e.tool()?; let dir = e.data.join("workshop"); fs::create_dir_all(&dir).say("The working folder could not be made")?; let stop = &*j.stop; let last = std::cell::Cell::new(Instant::now() - Duration::from_secs(1));
    let at = |step: &str, p: Option<f64>| if last.get().elapsed() > Duration::from_millis(150) || p.is_none() { last.set(Instant::now()); e.queue.edit(e, j.id, |x| { x.step = step.into(); x.progress = p; }) };
    let (tmp_in, out) = (dir.join(format!("in-{}", j.id)), dir.join(format!("out-{}.mp3", j.id))); struct Sweep(Vec<PathBuf>); impl Drop for Sweep { fn drop(&mut self) { for p in &self.0 { let _ = fs::remove_file(p); } } } let mut sweep = Sweep(vec![out.clone()]);
    let (src, name, source) = match &j.what { What::File(p) => (p.clone(), p.file_name().unwrap_or_default().to_string_lossy().to_string(), "file".to_string()), What::Inbox(p) => (p.clone(), p.file_name().unwrap_or_default().to_string_lossy().to_string(), "inbox".to_string()), What::Named(p, i) => (p.clone(), p.file_name().unwrap_or_default().to_string_lossy().to_string(), i.url.clone()),
        What::Free(f) => { let n = f.file.rsplit('/').next().unwrap_or("song.mp3").to_string(); let p = tmp_in.with_extension(names::extension(&n)); sweep.0.push(p.clone()); at("Downloading from the Internet Archive", None); free::fetch(f, &p, stop, |x| at("Downloading from the Internet Archive", x))?; (p, n, free::source(f)) }
        What::Link(u) => { let n = link::file_name(u); let p = tmp_in.with_extension(names::extension(&n)); sweep.0.push(p.clone()); at("Downloading", None); link::download(u, &p, stop, |x| at("Downloading", x))?; (p, n, u.clone()) } };
    if !src.is_file() { return Err("The file is not there any more.".into()); } at("Looking at the file", None); let sh = files::sha_file(&src)?; if let Some(id) = library::known_source(&e.db(), &sh) { return Ok(Added::Same(id)); }
    let mut k = audio::read(&src); let secs = tool.seconds(&src)?; if k.seconds <= 0. { k.seconds = secs; } let mut art = k.art.take();
    if let What::Named(_, i) = &j.what { let s = names::split_name(&i.title); let who = i.author.trim_end_matches(" - Topic").to_string(); k.tags.title = s.title; k.tags.artist = s.artist.unwrap_or(who); if art.is_none() { art = i.thumbnail.as_deref().and_then(link::picture); } }
    if let What::Free(f) = &j.what { k.tags = audio::Tags { title: f.title.clone(), artist: f.artist.clone(), album: f.album.clone(), album_artist: if f.of > 1 { k.tags.album_artist } else { String::new() }, genre: k.tags.genre, year: f.year.or(k.tags.year), track: f.track.or(k.tags.track), licence: f.licence_url.clone() }; if art.is_none() { art = free::picture(f); } }
    audio::complete(&mut k.tags, &name, e.settings().title_from_name); if art.is_none() && !matches!(j.what, What::Link(_) | What::Free(_)) { art = ["cover.jpg", "folder.jpg", "cover.png"].iter().find_map(|n| fs::read(src.with_file_name(n)).ok()); }
    if stop.load(Ordering::Relaxed) { return Err(files::STOPPED.into()); }
    if names::extension(&name) == "mp3" && is_mp3(&src) { at("Checking the sound", None); tool.check(&src, secs, stop, |p| at("Checking the sound", Some(p)))?; fs::copy(&src, &out).say("The file could not be copied")?; }
    else { at("Converting to MP3", None); tool.to_mp3(&src, &out, e.settings().bitrate, secs, stop, |p| at("Converting to MP3", Some(p)))?; }
    at("Adding to your library", None); library::take(e, &out, &k, art, &source, &sh)
}
/// the name says mp3; make sure the inside does too
fn is_mp3(p: &Path) -> bool { lofty::probe::Probe::open(p).and_then(|x| x.guess_file_type().map_err(Into::into)).map(|x| x.file_type() == Some(lofty::file::FileType::Mpeg)).unwrap_or(false) }
