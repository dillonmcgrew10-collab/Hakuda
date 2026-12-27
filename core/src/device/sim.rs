//! A folder that plays the part of an iPod. `device.json` says what it is, `disk/` is its drive.
use super::*;
#[derive(serde::Deserialize)] struct J { pid: String, #[serde(default)] serial: String, #[serde(default)] capacity: Option<u64>, #[serde(default)] free: Option<u64>, #[serde(default)] filesystem: Option<String> }
pub struct Sim(pub PathBuf);
impl Port for Sim {
    fn scan(&self) -> Vec<Seen> { let Ok(b) = fs::read(self.0.join("device.json")) else { return vec![] }; let Ok(j) = serde_json::from_slice::<J>(&b) else { return vec![] }; let r = self.0.join("disk"); let used = j.capacity.map(|c| c.saturating_sub(size(&r))); vec![Seen { pid: j.pid, serial: j.serial, root: r.is_dir().then_some(r), capacity: j.capacity, free: j.free.or(used), filesystem: j.filesystem, simulated: true }] }
    fn eject(&self, _: &Path) -> Res<()> { fs::rename(self.0.join("device.json"), self.0.join("ejected.json")).map_err(|e| e.to_string()) }
    fn pulse(&self) -> u64 { fs::read(self.0.join("device.json")).map(|b| index::crc(&b, 1) as u64).unwrap_or(0) }
}
fn size(p: &Path) -> u64 { fs::read_dir(p).map(|d| d.flatten().map(|e| match e.metadata() { Ok(m) if m.is_dir() => 4096 + size(&e.path()), Ok(m) => (m.len() + 4095) / 4096 * 4096, _ => 0 }).sum()).unwrap_or(0) }
