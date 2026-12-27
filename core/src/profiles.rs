//! What is known about each iPod. A new model is a new file in `profiles/`, not new code,
//! as long as it installs the same way (`install` names the procedure).
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)] #[serde(rename_all = "lowercase")]
pub enum Support { Supported, Experimental, Unsupported, Unknown }
#[derive(Clone, Deserialize)] pub struct FirmwareRule { pub model_code: String, pub model_number: u32, pub max_bytes: u64 }
#[derive(Clone, Deserialize)] pub struct SizeRule { pub up_to_bytes: u64, pub support: Support, pub note: String }
#[derive(Clone, Deserialize)]
pub struct Profile {
    pub id: String, pub model: String, pub generation: String, pub usb_ids: Vec<String>, #[serde(default)] pub dfu_ids: Vec<String>,
    #[serde(default)] pub dfu_is_ambiguous: bool, #[serde(default)] pub hardware: Option<String>, #[serde(default)] pub firmware: Option<FirmwareRule>,
    #[serde(default)] pub filesystem: Option<String>, #[serde(default)] pub min_free_bytes: u64, #[serde(default)] pub install: Option<String>,
    #[serde(default)] pub verify: Vec<String>, #[serde(default)] pub sizes: Vec<SizeRule>, #[serde(default)] pub limitations: Vec<String>,
}
#[derive(Serialize)] pub struct ProfileView { id: String, model: String, generation: String, support: Support, note: String }
pub const NO_BUILD: &str = "EMBER has no version for this model.";
pub fn all() -> &'static Vec<Profile> {
    static P: std::sync::OnceLock<Vec<Profile>> = std::sync::OnceLock::new();
    P.get_or_init(|| { let mut v: Vec<Profile> = vec![serde_json::from_str(include_str!("../profiles/nano3g.json")).expect("nano3g.json")]; v.extend(serde_json::from_str::<Vec<Profile>>(include_str!("../profiles/others.json")).expect("others.json")); v })
}
pub fn by_id(id: &str) -> Option<&'static Profile> { all().iter().find(|p| p.id == id) }
pub fn by_usb(pid: &str) -> Option<&'static Profile> { let pid = pid.to_lowercase(); all().iter().find(|p| p.usb_ids.contains(&pid)) }
pub fn by_dfu(pid: &str) -> Option<&'static Profile> { let pid = pid.to_lowercase(); all().iter().find(|p| p.dfu_ids.contains(&pid)) }
impl Profile {
    /// Without a firmware rule nothing is ever installed; an unlisted size is unknown, never "probably fine".
    pub fn support(&self, capacity: Option<u64>) -> (Support, String) {
        if self.firmware.is_none() { return (Support::Unsupported, NO_BUILD.into()); }
        match capacity { None => (Support::Unknown, "Connect it as a drive to see whether EMBER works on it.".into()), Some(c) => self.sizes.iter().find(|s| c <= s.up_to_bytes).map(|s| (s.support, s.note.clone())).unwrap_or((Support::Unknown, "This storage size is not known for this model.".into())) }
    }
}
pub fn views() -> Vec<ProfileView> {
    let mut v = vec![];
    for p in all() { if p.sizes.is_empty() { continue; } let mut low = 0; for s in &p.sizes { let gb = if low == 0 { "4 GB" } else { "8 GB" }; low = s.up_to_bytes; v.push(ProfileView { id: format!("{}-{gb}", p.id), model: p.model.clone(), generation: format!("{}, {gb}", p.generation), support: s.support, note: s.note.clone() }); } }
    v.push(ProfileView { id: "rest".into(), model: "All other iPods".into(), generation: "they are recognised only".into(), support: Support::Unsupported, note: NO_BUILD.into() }); v
}
