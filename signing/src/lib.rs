//! The release list: what EMBER DESKTOP reads to learn about a new version. One small file:
//!   EMBER-UPDATE 1 <signature in hex>\n<JSON>
//! The signature covers every byte of the JSON, and the JSON holds size and SHA-256 of each download.
//! So a changed list or a changed download is noticed, wherever it came from.
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey}; use serde::{Deserialize, Serialize}; use sha2::{Digest, Sha256};
pub const LIST: &str = "EMBER-DESKTOP.update"; pub const APP: &str = "EMBER DESKTOP";
const HEAD: &str = "EMBER-UPDATE 1 "; const COVER: &[u8] = b"EMBER DESKTOP release list 1\n"; const MOST: u64 = 600 << 20;
/// `tag`: the release on GitHub that holds the file; empty means the newest one
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)] #[serde(default)] pub struct Ember { pub version: String, pub short: String, pub news: Vec<String>, pub file: String, pub tag: String, pub size: u64, pub sha256: String }
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)] #[serde(default)] pub struct Release { pub app: String, pub version: String, pub date: String, pub short: String, pub news: Vec<String>, pub file: String, pub tag: String, pub size: u64, pub sha256: String, pub ember: Vec<Ember> }
pub type Key = VerifyingKey;
pub fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
pub fn unhex(s: &str) -> Option<Vec<u8>> { let s = s.trim(); if s.len() % 2 != 0 || !s.bytes().all(|c| c.is_ascii_hexdigit()) { return None; } (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok()).collect() }
pub fn sha(b: &[u8]) -> String { hex(&Sha256::digest(b)) }
/// "1.10" is newer than "1.9", and "1.2" is the same as "1.2.0". Anything but digits and dots is no version.
pub fn number(v: &str) -> Option<Vec<u32>> { if v.len() > 20 { return None; } let mut n = v.split('.').map(|p| if !p.is_empty() && p.bytes().all(|c| c.is_ascii_digit()) { p.parse().ok() } else { None }).collect::<Option<Vec<u32>>>()?; while n.len() > 1 && n.last() == Some(&0) { n.pop(); } Some(n) }
pub fn newer(a: &str, b: &str) -> bool { matches!((number(a), number(b)), (Some(a), Some(b)) if a > b) }
fn plain(s: &str) -> bool { !s.is_empty() && s.len() <= 100 && !s.starts_with('.') && !s.contains("..") && s.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)) }
fn words(s: &str, n: usize) -> bool { s.chars().count() <= n && !s.chars().any(char::is_control) }
fn part(v: &str, short: &str, news: &[String], file: &str, tag: &str, size: u64, sha256: &str, end: &str) -> Result<(), String> {
    if number(v).is_none() { return Err(format!("\"{v}\" is not a version number.")); } if !plain(file) || !file.ends_with(end) { return Err(format!("\"{file}\" is not a usable file name.")); } if !tag.is_empty() && !plain(tag) { return Err(format!("\"{tag}\" is not a usable tag.")); }
    if size == 0 || size > MOST || unhex(sha256).map(|h| h.len()) != Some(32) { return Err(format!("Size or checksum of {file} is missing.")); } if !words(short, 120) || news.len() > 12 || !news.iter().all(|n| words(n, 200)) { return Err("The news is too long.".into()); } Ok(())
}
impl Release { pub fn check(&self) -> Result<(), String> { if self.app != APP { return Err("This list is for another program.".into()); } part(&self.version, &self.short, &self.news, &self.file, &self.tag, self.size, &self.sha256, ".exe")?; if self.ember.len() > 8 { return Err("Too many versions of EMBER.".into()); } for e in &self.ember { part(&e.version, &e.short, &e.news, &e.file, &e.tag, e.size, &e.sha256, ".zip")?; } Ok(()) } }
/// one public key per line; lines that start with # are remarks
pub fn keys(text: &str) -> Vec<VerifyingKey> { text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')).filter_map(|l| VerifyingKey::from_bytes(&unhex(l)?.try_into().ok()?).ok()).filter(|k| !k.is_weak()).collect() }
pub fn new_key() -> Result<SigningKey, String> { let mut b = [0u8; 32]; getrandom::getrandom(&mut b).map_err(|e| e.to_string())?; Ok(SigningKey::from_bytes(&b)) }
pub fn public(k: &SigningKey) -> String { hex(k.verifying_key().as_bytes()) }
fn covered(json: &[u8]) -> Vec<u8> { [COVER, json].concat() }
pub fn seal(r: &Release, k: &SigningKey) -> Result<Vec<u8>, String> { r.check()?; let j = serde_json::to_vec_pretty(r).map_err(|e| e.to_string())?; let s = k.sign(&covered(&j)); Ok([format!("{HEAD}{}\n", hex(&s.to_bytes())).as_bytes(), &j].concat()) }
/// nothing in the list is looked at before the signature was found right
pub fn open(b: &[u8], keys: &[VerifyingKey]) -> Result<Release, String> {
    let bad = || "The release list is damaged.".to_string(); let i = b.iter().position(|c| *c == b'\n').filter(|i| *i < 400).ok_or_else(bad)?; let s = std::str::from_utf8(&b[..i]).ok().and_then(|h| unhex(h.strip_prefix(HEAD)?)).and_then(|s| Signature::from_slice(&s).ok()).ok_or_else(bad)?;
    let j = &b[i + 1..]; let c = covered(j); if !keys.iter().any(|k| k.verify_strict(&c, &s).is_ok()) { return Err("The release list is not signed by the maker of EMBER DESKTOP, so it was not used.".into()); } let r: Release = serde_json::from_slice(j).map_err(|_| bad())?; r.check()?; Ok(r)
}
#[cfg(test)] mod tests { use super::*;
    fn r() -> Release { Release { app: APP.into(), version: "1.2.1".into(), short: "Two repairs".into(), news: vec!["One".into()], file: "EMBER-DESKTOP-Setup.exe".into(), size: 5, sha256: sha(b"hello"), ember: vec![Ember { version: "4.7".into(), file: "EMBER-4.7.zip".into(), size: 5, sha256: sha(b"hello"), ..Default::default() }], ..Default::default() } }
    #[test] fn signed_and_read() { let k = new_key().unwrap(); let b = seal(&r(), &k).unwrap(); let keys = keys(&format!("# mine\n{}\n", public(&k))); assert_eq!(open(&b, &keys).unwrap(), r()); }
    #[test] fn any_change_is_noticed() { let k = new_key().unwrap(); let b = seal(&r(), &k).unwrap(); let v = [k.verifying_key()]; for i in 0..b.len() { let mut c = b.clone(); c[i] ^= 1; assert!(open(&c, &v).is_err(), "byte {i}"); } assert!(open(&b[..b.len() - 1], &v).is_err()); assert!(open(&[&b[..], b" "].concat(), &v).is_err()); assert!(open(b"", &v).is_err()); assert!(open(&b, &[new_key().unwrap().verifying_key()]).is_err()); assert!(open(&b, &[]).is_err()); }
    #[test] fn versions() { assert!(newer("1.10", "1.9.9") && newer("1.2.1", "1.2") && newer("2", "1.99")); for (a, b) in [("1.2", "1.2.0"), ("1.2.0", "1.2"), ("1.1", "1.2"), ("x", "1"), ("1.", "0"), ("-2", "1"), ("", "0"), ("1.3-beta", "1.2")] { assert!(!newer(a, b), "{a} {b}"); } }
    #[test] fn strange_lists_are_refused() { let k = new_key().unwrap(); let t = |f: &dyn Fn(&mut Release)| { let mut x = r(); f(&mut x); assert!(seal(&x, &k).is_err(), "{x:?}"); }; t(&|x| x.app = "Other".into()); for f in ["../a.exe", "a/b.exe", "a\\b.exe", "a b.exe", ".exe", "a.zip", ""] { t(&|x| x.file = f.into()); } t(&|x| x.size = 0); t(&|x| x.sha256 = "00".into()); t(&|x| x.tag = "../x".into()); t(&|x| x.ember[0].file = "x.exe".into()); t(&|x| x.news = vec!["a\nb".into()]); t(&|x| x.version = "1.2b".into()); }
    #[test] fn keys_are_read() { assert!(keys("").is_empty() && keys("# x\nzz\n00").is_empty()); assert!(keys(&"00".repeat(32)).is_empty()); }
}
