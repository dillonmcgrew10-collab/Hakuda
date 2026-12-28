//! The boot loader. The images are the ones from the iPod-Boot-Kit that worked on the owner's iPod. mks5lboot.exe is
//! built again since 1.8.1, from mks5lboot-Source.zip: the exact source of the first one was never published.
//! mks5lboot reports that an image was sent, not that it ran: only the iPod's own screen shows that.
use crate::{activity, engine::Engine, files, Res, Say};
use serde::Serialize; use std::{fs, process::{Command, Stdio}, time::{Duration, Instant}};
#[derive(Serialize, Default, PartialEq, Debug)] pub struct State { pub present: bool, pub count: usize }
struct Act { id: &'static str, file: &'static str, sha: &'static str, word: &'static str, after: &'static str }
const TOOL: &str = "8ff07ea1516c8aae107bc06d43f827d45e3b97343621ca53872799e83e4dbeb8";
const ACTS: [Act; 4] = [
    Act { id: "check", file: "check.dfu", sha: "f4f7f623e8d66339cf11506a3a75addb0d3df6fc855cf75c321157479fe8d2ee", word: "", after: "EMBER can run on it only if the line that starts with verdict says OK, validated chip. If Windows offers to format a disk, choose Cancel." },
    Act { id: "try", file: "boot.dfu", sha: "7a5d25fc18adc58ce518f02301a88232c1b52f99e267d55e735153a3a0d9dc03", word: "", after: "The iPod should start EMBER now. After a restart it is as it was." },
    Act { id: "install", file: "install.dfu", sha: "957818853ba0555eee57d6d220635f0be6ed954a202399ba65c655c3806c8b1e", word: "INSTALL", after: "When the iPod says Checks passed, press PLAY on it. Then touch nothing until it says INSTALLED, and press the centre button." },
    Act { id: "remove", file: "remove.dfu", sha: "5fdac4df2ca245df95f1013bac450c08cd67f3e45b3c0ad346f09df426095042", word: "REMOVE", after: "Do not touch the iPod until it beeps and restarts. Apple's software then starts by itself." },
];
/// the stand-in for tests: nothing is sent
fn pretend() -> bool { cfg!(feature = "sim") && std::env::var_os("EMBER_DESKTOP_SIM_DFU").is_some() }
pub fn available(e: &Engine) -> bool { pretend() || cfg!(windows) && e.resources.join("dfu/mks5lboot.exe").is_file() }
pub fn state(e: &Engine) -> State { let n = e.port.scan().iter().filter(|s| s.root.is_none() && crate::profiles::by_id("nano3g").unwrap().dfu_ids.contains(&s.pid.to_lowercase())).count(); State { present: n > 0, count: n } }
pub fn send(e: &Engine, action: &str, confirm: &str, nano3g: bool) -> Res<String> {
    let a = ACTS.iter().find(|a| a.id == action).ok_or("Unknown action")?;
    if !nano3g { return Err("Confirm first that this is an iPod nano 3rd generation.".into()); } if confirm != a.word { return Err(format!("Type {} to go on. Nothing was sent.", a.word)); }
    let _busy = e.begin("firmware")?;
    match state(e).count { 0 => return Err("No iPod in DFU mode was found. Nothing was sent.".into()), 1 => {} _ => return Err("More than one iPod is in DFU mode. Leave only one connected. Nothing was sent.".into()) }
    let dir = e.resources.join("dfu"); for (f, s) in [("mks5lboot.exe", TOOL), (a.file, a.sha)] { if files::sha_file(&dir.join(f)).map_err(|_| "The boot loader tools are missing. Install EMBER DESKTOP again.")? != s { return Err("The boot loader tools are damaged. Nothing was sent.".into()); } }
    if !available(e) { return Err("The boot loader tools only work on Windows for now.".into()); }
    if pretend() { activity::add(&e.db(), "firmware", &format!("Boot loader, {action}: sent to the iPod"), true); return Ok(format!("Sent. That does not prove it worked: only the iPod can show that. {}", a.after)); }
    let logf = e.data.join("last-dfu.log"); let out = fs::File::create(&logf).say("The log could not be written")?; let err = out.try_clone().say("The log could not be written")?;
    let mut c = Command::new(dir.join("mks5lboot.exe")); c.arg("--dfusend").arg(dir.join(a.file)).stdin(Stdio::null()).stdout(out).stderr(err); crate::audio::quiet(&mut c);
    let mut ch = c.spawn().say("The boot loader tool did not start. Nothing was sent")?; let t = Instant::now();
    // never killed while it may be sending
    let st = loop { if let Some(s) = ch.try_wait().say("The boot loader tool was lost")? { break s; } if t.elapsed() > Duration::from_secs(120) { return Err("The boot loader tool does not answer. Look at the iPod's screen before doing anything else.".into()); } std::thread::sleep(Duration::from_millis(150)); };
    let text = fs::read_to_string(&logf).unwrap_or_default(); crate::info!("dfu {action}: {st} {}", text.replace('\n', " | ")); let sent = st.success() && text.contains("sent successfully");
    activity::add(&e.db(), "firmware", &if sent { format!("Boot loader, {action}: sent to the iPod") } else { format!("Boot loader, {action}: not sent") }, sent);
    if sent { Ok(format!("Sent. That does not prove it worked: only the iPod can show that. {}", a.after)) } else { Err(format!("It was not sent. {}", text.lines().rev().find(|l| l.contains("ERR")).unwrap_or("Try another USB port, and DFU mode again."))) }
}
#[cfg(test)] mod tests { use super::*; #[test] fn words() { for a in &ACTS { assert_eq!(a.word.is_empty(), matches!(a.id, "check" | "try")); } } }
