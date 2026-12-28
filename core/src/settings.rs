use crate::{Res, Say};
use serde::{Deserialize, Serialize};
use std::{fs, path::{Path, PathBuf}};
#[derive(Clone, Serialize, Deserialize, PartialEq, Debug)] #[serde(default)]
pub struct Settings {
    pub startup_animation: bool, pub simple_mode: bool, pub companion: bool, pub companion_voice: bool, pub companion_roams: bool, pub companion_talk: String, pub companion_memory: bool, pub music_visuals: String, pub crossfade: u32, pub notifications: bool, pub start_section: String,
    pub music_dir: PathBuf, pub inbox_dir: PathBuf, pub inbox_on: bool, pub bitrate: u32, pub art_size: u32, pub title_from_name: bool, pub auto_organise: bool,
    pub auto_sync: bool, pub duplicates: String, pub reserve_mb: u64, pub device_folder: String,
    pub firmware_dir: PathBuf, pub backup_dir: PathBuf, pub offer_simulator_builds: bool, pub find_packages: bool, pub look_for_updates: bool, pub backup_settings: bool,
}
impl Default for Settings { fn default() -> Self { Settings { startup_animation: true, simple_mode: false, companion: true, companion_voice: true, companion_roams: true, companion_talk: "some".into(), companion_memory: true, music_visuals: "full".into(), crossfade: 0, notifications: true, start_section: "dashboard".into(), music_dir: PathBuf::new(), inbox_dir: PathBuf::new(), inbox_on: true, bitrate: 256, art_size: 320, title_from_name: true, auto_organise: true, auto_sync: false, duplicates: "skip".into(), reserve_mb: 100, device_folder: "Music".into(), firmware_dir: PathBuf::new(), backup_dir: PathBuf::new(), offer_simulator_builds: true, find_packages: true, look_for_updates: true, backup_settings: true } } }
impl Settings {
    pub fn load(file: &Path, data: &Path, music: &Path) -> Settings {
        let mut s: Settings = fs::read(file).ok().and_then(|b| match serde_json::from_slice(&b) { Ok(s) => Some(s), Err(e) => { crate::warn!("settings could not be read, defaults used: {e}"); let _ = fs::rename(file, file.with_extension("damaged.json")); None } }).unwrap_or_default();
        for (p, d) in [(&mut s.music_dir, music.join("EMBER")), (&mut s.inbox_dir, music.join("EMBER Inbox")), (&mut s.firmware_dir, data.join("firmware")), (&mut s.backup_dir, data.join("backups"))] { if p.as_os_str().is_empty() { *p = d; } }
        s.check().map(|_| s.clone()).unwrap_or_else(|_| Settings { music_dir: s.music_dir.clone(), inbox_dir: s.inbox_dir.clone(), firmware_dir: s.firmware_dir.clone(), backup_dir: s.backup_dir.clone(), ..Default::default() })
    }
    pub fn check(&self) -> Res<()> {
        if !(64..=320).contains(&self.bitrate) { return Err("The MP3 quality has to be between 64 and 320 kbps.".into()); }
        if !(100..=1000).contains(&self.art_size) { return Err("The cover size has to be between 100 and 1000 pixels.".into()); }
        if self.crossfade > 12 || !["off", "calm", "full"].contains(&self.music_visuals.as_str()) { return Err("That is not a possible setting for the player.".into()); }
        if !["quiet", "some", "lots"].contains(&self.companion_talk.as_str()) { return Err("That is not a possible setting for Sumi.".into()); }
        if self.reserve_mb > 2000 { return Err("That is more free space than an iPod can spare.".into()); }
        let f = self.device_folder.trim(); if f.is_empty() || f != crate::names::part(f, 40) || ["ipod_control", "playlists", "system volume information"].contains(&f.to_lowercase().as_str()) { return Err("Choose a plain folder name for the iPod, such as Music.".into()); }
        if self.inbox_dir.starts_with(&self.music_dir) || self.music_dir.starts_with(&self.inbox_dir) { return Err("The inbox and the library need folders of their own, not one inside the other.".into()); }
        for d in [&self.music_dir, &self.inbox_dir, &self.firmware_dir, &self.backup_dir] { if !d.is_absolute() { return Err("Choose a full folder path.".into()); } }
        Ok(())
    }
    pub fn save(&self, file: &Path) -> Res<()> { let t = file.with_extension("tmp"); fs::write(&t, serde_json::to_vec_pretty(self).unwrap()).say("Settings could not be saved")?; fs::rename(&t, file).say("Settings could not be saved") }
}
