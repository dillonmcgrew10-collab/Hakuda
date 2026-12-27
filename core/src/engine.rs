//! Ties the parts together. The window only talks to this.
use crate::{activity, audio, db, device::{self, Device, Port}, firmware, queue::Queue, settings::Settings, sync, Res};
use rusqlite::Connection; use serde::Serialize;
use std::{fs, path::PathBuf, sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex, MutexGuard}, time::Duration};
pub type Emit = Box<dyn Fn(&str, serde_json::Value) + Send + Sync>;
#[derive(Serialize, Clone)] pub struct Progress<'a> { pub task: &'a str, pub step: &'a str, pub done: u64, pub total: u64, pub unit: &'a str }
#[derive(Serialize, Clone, Debug)] pub struct Notice { pub text: String, pub bad: bool }
pub struct Engine { pub data: PathBuf, pub resources: PathBuf, pub downloads: PathBuf, pub looked: Mutex<std::collections::HashSet<(PathBuf, u64, Option<std::time::SystemTime>)>>, settings: Mutex<Settings>, db: Mutex<Connection>, pub library: Mutex<()>, pub port: Box<dyn Port>, devices: Mutex<Vec<Device>>, pub queue: Queue, pub inbox: Mutex<crate::inbox::Inbox>, pub shown: crate::free::Shown, pub update: crate::update::Keeper, busy: Mutex<Option<&'static str>>, pub cancel: AtomicBool, emit: Emit }
/// one piece of work on the iPod at a time
pub struct Busy<'a>(&'a Engine); impl Drop for Busy<'_> { fn drop(&mut self) { *self.0.busy.lock().unwrap() = None; self.0.emit("progress", &()); } }
impl Engine {
    pub fn new(data: PathBuf, resources: PathBuf, music: PathBuf, downloads: PathBuf, port: Box<dyn Port>, emit: Emit) -> Res<Arc<Engine>> { fs::create_dir_all(&data).map_err(|e| format!("The data folder could not be made ({e})"))?; crate::log::start(&data.join("logs")); crate::info!("EMBER DESKTOP {} starts", env!("CARGO_PKG_VERSION")); let _ = fs::remove_dir_all(data.join("workshop")); let s = Settings::load(&data.join("settings.json"), &data, &music); Ok(Arc::new(Engine { db: Mutex::new(db::open(&data.join("library.db"))?), settings: Mutex::new(s), data, resources, downloads, looked: Default::default(), library: Mutex::new(()), port, devices: Mutex::new(vec![]), queue: Queue::default(), inbox: Default::default(), shown: Default::default(), update: Default::default(), busy: Mutex::new(None), cancel: AtomicBool::new(false), emit })) }
    pub fn start(self: &Arc<Self>) { crate::update::started(self); let e = self.clone(); std::thread::spawn(move || crate::update::watch(&e)); let e = self.clone(); std::thread::spawn(move || Queue::run(e)); let e = self.clone(); std::thread::spawn(move || { let mut seen = None; let mut n = 0u32; loop { if n % 4 == 0 { e.look_for_packages(); } if n % 2 == 0 { crate::inbox::look(&e); } n = n.wrapping_add(1); let p = e.port.pulse(); if seen != Some(p) { if seen.is_some() { std::thread::sleep(Duration::from_millis(900)); } seen = Some(e.port.pulse()); let had = !e.devices().is_empty(); e.rescan(); if !had { e.arrived(); } } std::thread::sleep(Duration::from_millis(1500)); } }); }
    pub fn db(&self) -> MutexGuard<'_, Connection> { self.db.lock().unwrap_or_else(|p| p.into_inner()) }
    pub fn settings(&self) -> Settings { self.settings.lock().unwrap().clone() }
    pub fn set_settings(&self, s: Settings) -> Res<Settings> { s.check()?; s.save(&self.data.join("settings.json"))?; *self.settings.lock().unwrap() = s.clone(); Ok(s) }
    pub fn emit(&self, ev: &str, v: &impl Serialize) { (self.emit)(ev, serde_json::to_value(v).unwrap_or_default()); }
    pub fn progress(&self, task: &str, step: &str, done: u64, total: u64, unit: &str) { self.emit("progress", &Progress { task, step, done, total, unit }); }
    pub fn tool(&self) -> Res<audio::Tool> { audio::Tool::find(&self.resources).ok_or("FFmpeg is missing, so music cannot be converted. Install EMBER DESKTOP again.".into()) }
    pub fn begin(&self, what: &'static str) -> Res<Busy<'_>> { let mut b = self.busy.lock().unwrap(); if b.is_some() { return Err("Something else is still running. Wait until it is finished.".into()); } *b = Some(what); self.cancel.store(false, Ordering::Relaxed); Ok(Busy(self)) }
    pub fn is_busy(&self) -> bool { self.busy.lock().unwrap().is_some() }
    pub fn devices(&self) -> Vec<Device> { self.devices.lock().unwrap().clone() }
    pub fn rescan(&self) -> Vec<Device> { let v: Vec<Device> = self.port.scan().iter().map(device::understand).collect(); let changed = { let mut d = self.devices.lock().unwrap(); let c = *d != v; *d = v.clone(); c }; if changed { for d in &v { crate::info!("device {} {} {} {:?} {:?}", d.usb_id, d.mode, d.model, d.support, d.firmware.as_ref().and_then(|f| f.version.clone())); } self.emit("devices", &v); } for d in &v { firmware::note_run(self, d); } v }
    pub fn look_for_packages(&self) { let l = firmware::look(self); if let Some(p) = l.first() { self.emit("packages", &()); self.emit("library", &()); self.emit("notice", &Notice { text: format!("EMBER {} was found in Downloads. It is ready in Firmware Installer.", p.version), bad: false }); } }
    /// looks again right before acting: the drive letter may belong to something else by now
    pub fn fresh(&self, key: &str) -> Res<Device> { self.rescan().into_iter().find(|d| d.key == key).ok_or("The iPod is not connected any more.".into()) }
    pub fn eject(&self, key: &str) -> Res<()> { let _b = self.begin("eject")?; let d = self.fresh(key)?; if d.mode != "disk" { return Err("There is no drive to eject.".into()); } self.port.eject(&d.root)?; activity::add(&self.db(), "device", "iPod ejected", true); std::thread::sleep(Duration::from_millis(300)); self.rescan(); Ok(()) }
    fn arrived(&self) { for d in self.devices().iter().filter(|d| d.mode == "disk") { if let Ok(c) = sync::check(self, d) { if c.found && !c.waiting.is_empty() { crate::info!("{} copied songs are not in the list yet", c.waiting.len()); } } } self.auto_sync(); }
    pub fn queue_done(&self) { self.emit("notice", &Notice { text: "The queue is finished.".into(), bad: false }); self.auto_sync(); }
    /// only ever adds
    fn auto_sync(&self) { if !self.settings().auto_sync || !self.queue.idle() || self.is_busy() { return; } let l: Vec<_> = self.devices().into_iter().filter(|d| d.mode == "disk" && d.support == crate::profiles::Support::Supported && d.firmware.as_ref().map(|f| f.kind) == Some("ember")).collect(); if l.len() != 1 { return; }
        let r = sync::plan(self, &l[0]).and_then(|p| { if p.add.is_empty() { return Ok(None); } let ids: Vec<i64> = p.add.iter().map(|x| x.track_id).collect(); sync::run(self, &l[0].key, &ids, &[], false).map(Some) });
        match r { Ok(None) => {} Ok(Some(r)) => { self.emit("library", &()); self.emit("notice", &Notice { text: format!("{} new songs copied to the iPod. Eject it so EMBER can read them.", r.copied), bad: !r.failed.is_empty() }) } Err(m) => self.emit("notice", &Notice { text: format!("Automatic synchronization did not run. {m}"), bad: true }) } }
}
