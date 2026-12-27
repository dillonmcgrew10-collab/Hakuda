//! EMBER RELEASE: makes the key once, then signs releases. Runs on the owner's computer only.
//! The secret half never leaves the folder it is made in. Nothing here uses the internet.
use ember_signing::*; use std::{env, fs, io::{self, Write}, path::{Path, PathBuf}};
type Res<T> = Result<T, String>;
fn ask(q: &str) -> String { print!("{q}"); let _ = io::stdout().flush(); let mut s = String::new(); let _ = io::stdin().read_line(&mut s); s.trim().to_string() }
fn key_file() -> Res<PathBuf> { if let Some(d) = env::var_os("EMBER_KEY_DIR") { return Ok(PathBuf::from(d).join("EMBER-SECRET-KEY.txt")); } env::var_os("USERPROFILE").or(env::var_os("HOME")).map(|h| PathBuf::from(h).join("EMBER-KEY").join("EMBER-SECRET-KEY.txt")).ok_or("Your user folder was not found.".into()) }
fn read_key(f: &Path) -> Res<ed25519_dalek::SigningKey> { let t = fs::read_to_string(f).map_err(|e| format!("The key could not be read ({e})."))?; let b: [u8; 32] = t.lines().map(str::trim).filter(|l| !l.starts_with('#')).find_map(unhex).and_then(|b| b.try_into().ok()).ok_or("The key file is damaged. Put your copy of it back.")?; Ok(ed25519_dalek::SigningKey::from_bytes(&b)) }
fn make(f: &Path) -> Res<()> {
    let k = new_key()?; fs::create_dir_all(f.parent().unwrap()).map_err(|e| e.to_string())?; use std::fs::OpenOptions; let mut o = OpenOptions::new(); o.write(true).create_new(true); #[cfg(unix)] { use std::os::unix::fs::OpenOptionsExt; o.mode(0o600); }
    let mut h = o.open(f).map_err(|e| format!("The key could not be saved ({e})."))?; write!(h, "# The secret key of EMBER DESKTOP. Whoever has it can send updates to everyone who uses the app.\r\n# Never send it to anyone, never put it on GitHub or in the vault. Keep a copy on a USB stick.\r\n{}\r\n", hex(&k.to_bytes())).and_then(|_| h.sync_all()).map_err(|e| e.to_string())?; drop(h);
    if public(&read_key(f)?) != public(&k) { return Err("The key did not read back right.".into()); } Ok(())
}
fn sign(dir: &Path, k: &ed25519_dalek::SigningKey) -> Res<()> {
    let mut r: Release = serde_json::from_slice(&fs::read(dir.join("release.json")).map_err(|e| e.to_string())?).map_err(|e| format!("release.json could not be read ({e})."))?;
    let get = |f: &str| -> Res<(u64, String, Vec<u8>)> { if f.contains(['/', '\\', ':']) { return Err("A file name in release.json is not usable.".into()); } let b = fs::read(dir.join(f)).map_err(|_| format!("{f} is not in the Release folder."))?; Ok((b.len() as u64, sha(&b), b)) };
    let (n, h, b) = get(&r.file)?; let wide: Vec<u8> = r.version.encode_utf16().flat_map(u16::to_le_bytes).collect(); if !b.windows(wide.len()).any(|w| w == wide) { return Err(format!("{} is not version {}.", r.file, r.version)); } r.size = n; r.sha256 = h;
    for e in &mut r.ember { let (n, h, _) = get(&e.file)?; e.size = n; e.sha256 = h; } let out = seal(&r, k)?;
    println!("  EMBER DESKTOP {}\n  {}  {:.1} MB\n  {}", r.version, r.file, r.size as f64 / 1e6, r.sha256); for x in &r.news { println!("   - {x}"); } for e in &r.ember { println!("  EMBER {}  {}", e.version, e.file); }
    println!("\nEveryone who uses the app is offered this once it is on GitHub."); if ask("Type YES to sign it: ") != "YES" { return Err("Not signed.".into()); }
    open(&out, &[k.verifying_key()])?; fs::write(dir.join(LIST), &out).map_err(|e| e.to_string())?; println!("\nSigned. {LIST} is in the Release folder now."); Ok(())
}
fn run() -> Res<()> {
    println!("EMBER RELEASE\n"); let here = env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf)).ok_or("This folder was not found.")?; let f = key_file()?;
    if !f.exists() { println!("This makes your signing key. Only updates signed with it are accepted by EMBER DESKTOP.\n"); if here.join("EMBER-PUBLIC-KEY.txt").exists() { println!("CAREFUL: there was a key before. If you still have a copy of it, close this window and put\nit back at {}\nThe app does not accept a new key.\n", f.display()); if ask("Type NEW to make another one anyway: ") != "NEW" { return Err("Nothing was changed.".into()); } } make(&f)?; println!("Made. The secret half is here, and nowhere else:\n  {}\n\nCopy that file to a USB stick. If it is lost, the app cannot be updated any more.\nNever send it to anyone, also not to Claude.\n", f.display()); }
    let k = read_key(&f)?; let p = here.join("EMBER-PUBLIC-KEY.txt"); let line = format!("# The public half of the key. This one may be seen by everybody.\r\n{}\r\n", public(&k)); if fs::read_to_string(&p).ok().as_deref() != Some(&line) { fs::write(&p, line).map_err(|e| format!("The public key could not be written ({e})."))?; println!("The public half is in EMBER-PUBLIC-KEY.txt, beside this program."); }
    let d = here.join("Release"); if d.join("release.json").is_file() { println!("Ready to sign:"); sign(&d, &k)? } else { println!("\nThere is no release to sign right now."); } Ok(())
}
fn main() { let r = run(); if let Err(e) = &r { println!("\n{e}"); } ask("\nPress Enter to close."); if r.is_err() { std::process::exit(1) } }
