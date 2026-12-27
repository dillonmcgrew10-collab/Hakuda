//! Free music from the Internet Archive (archive.org): its public search and item information.
//! Only releases with a Creative Commons licence or in the public domain are shown, and only files the
//! archive hands out openly. The window names a song by its id; addresses never come from the window.
use crate::{link, Res}; use serde::Serialize; use serde_json::Value;
use std::{collections::HashMap, path::Path, sync::{atomic::AtomicBool, Mutex}};
#[derive(Serialize, Clone, Copy, PartialEq, Debug)] #[serde(rename_all = "lowercase")] pub enum Use { Public, Share, Personal }
#[derive(Serialize, Clone, Debug)] pub struct Song { pub id: String, pub title: String, pub artist: String, pub album: String, pub release: String, pub seconds: Option<f64>, pub track: Option<u32>, pub year: Option<i32>, pub size: u64, pub right: Use, pub licence: String, pub licence_url: String, pub says: &'static str, pub page: String, pub in_library: bool, pub of: usize, #[serde(skip)] pub file: String, #[serde(skip)] pub sha1: String, #[serde(skip)] pub cover: Option<String> }
#[derive(Serialize, Debug)] pub struct Found { pub songs: Vec<Song>, pub releases: u64, pub page: u32, pub more: bool, pub unread: usize }
const PAGE: u32 = 12; const EACH: usize = 5;
/// what the window has been shown, by id
#[derive(Default)] pub struct Shown(Mutex<HashMap<String, Song>>);
impl Shown { pub fn get(&self, id: &str) -> Option<Song> { self.0.lock().unwrap().get(id).cloned() } pub fn release(&self, r: &str) -> Vec<Song> { let mut v: Vec<Song> = self.0.lock().unwrap().values().filter(|s| s.release == r).cloned().collect(); v.sort_by(|a, b| (a.track.unwrap_or(999), &a.file).cmp(&(b.track.unwrap_or(999), &b.file))); v } }
fn base() -> String { #[cfg(feature = "sim")] if let Ok(b) = std::env::var("EMBER_DESKTOP_ARCHIVE") { return b; } "https://archive.org".into() }
/// Creative Commons addresses only. Unknown or home-made licences are left out: no guessing about rights.
pub fn licence(url: &str) -> Option<(Use, String, &'static str)> {
    let r = url.trim().strip_prefix("https://").or(url.trim().strip_prefix("http://"))?; let r = r.strip_prefix("www.").unwrap_or(r).strip_prefix("creativecommons.org/")?; let mut p = r.split('/'); let (kind, code, ver) = (p.next()?, p.next()?.to_lowercase(), p.next().unwrap_or(""));
    if kind == "publicdomain" { return matches!(code.as_str(), "zero" | "mark").then(|| (Use::Public, if code == "zero" { "CC0".into() } else { "Public Domain Mark".into() }, "Nobody holds rights to it. You may do anything with it.")); }
    if kind != "licenses" { return None; } if code == "publicdomain" { return Some((Use::Public, "Public domain".into(), "Nobody holds rights to it. You may do anything with it.")); }
    let (u, says) = match code.as_str() {
        "by" => (Use::Share, "You may keep, play, share and change it, as long as you name the maker."),
        "by-sa" => (Use::Share, "You may keep, play, share and change it, as long as you name the maker and pass it on under the same terms."),
        "by-nd" => (Use::Share, "You may keep, play and share it unchanged, as long as you name the maker."),
        "by-nc" => (Use::Personal, "You may keep, play, share and change it, and have to name the maker. You may not earn money with it."),
        "by-nc-sa" => (Use::Personal, "You may keep, play, share and change it under the same terms, and have to name the maker. You may not earn money with it."),
        "by-nc-nd" => (Use::Personal, "You may keep, play and share it unchanged, and have to name the maker. You may not earn money with it."), _ => return None };
    let ver = if ver.bytes().all(|c| c.is_ascii_digit() || c == b'.') { ver } else { "" }; Some((u, format!("Creative Commons {} {ver}", code.to_uppercase()).trim().into(), says))
}
fn text(v: &Value) -> String { match v { Value::String(s) => s.split_whitespace().collect::<Vec<_>>().join(" "), Value::Array(a) => a.iter().map(text).filter(|s| !s.is_empty()).take(3).collect::<Vec<_>>().join(", "), Value::Number(n) => n.to_string(), _ => String::new() } }
/// "214.3" or "3:34" or "1:02:03"
fn length(s: &str) -> Option<f64> { let mut t = 0.; for p in s.split(':') { t = t * 60. + p.trim().parse::<f64>().ok()?; } (t > 0. && t < 86400.).then_some(t) }
/// for a web address: everything but plain letters, digits and a few signs is written out
pub fn escape(s: &str) -> String { s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~/".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect() }
fn good_id(s: &str) -> bool { !s.is_empty() && s.len() <= 120 && s.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)) }
/// words only: signs would be commands to the search
pub fn words(q: &str) -> String { q.split(|c: char| !(c.is_alphanumeric() || c == '\'')).map(|w| w.trim_matches('\'')).filter(|w| !w.is_empty() && !matches!(*w, "AND" | "OR" | "NOT" | "TO")).take(10).map(|w| w.chars().take(40).collect::<String>()).collect::<Vec<_>>().join(" AND ") }
/// all songs of one release, from the archive's information about it
pub fn songs(id: &str, v: &Value) -> Vec<Song> {
    let m = &v["metadata"]; let Some((right, licence, says)) = licence(&text(&m["licenseurl"])) else { return vec![] };
    if v["is_dark"] == true || text(&m["access-restricted-item"]) == "true" || !good_id(id) { return vec![]; } let coll = text(&m["collection"]); if coll.contains("stream_only") { return vec![]; }
    let files = v["files"].as_array().cloned().unwrap_or_default(); let owner = { let c = text(&m["creator"]); if c.is_empty() { text(&m["artist"]) } else { c } }; let album = text(&m["title"]);
    let year = text(&m["year"]).parse().ok().or_else(|| text(&m["date"]).get(..4).and_then(|y| y.parse().ok())).filter(|y| (1850..2100).contains(y));
    // a picture somebody added. The archive's own waveforms and spectrograms are not covers
    let mut pics: Vec<(u32, String)> = files.iter().filter(|f| text(&f["source"]) == "original" && text(&f["private"]) != "true").filter_map(|f| { let n = text(&f["name"]); let l = n.to_lowercase(); let s: u64 = text(&f["size"]).parse().unwrap_or(0); let pic = l.ends_with(".jpg") || l.ends_with(".jpeg") || l.ends_with(".png"); (pic && !l.starts_with("__") && !l.contains("thumb") && !l.contains("spectrogram") && (2000..8_000_000).contains(&s)).then(|| (if ["cover", "front", "folder", "art"].iter().any(|k| l.contains(k)) { 0 } else if l.contains("back") || l.contains("inlay") { 2 } else { 1 }, n)) }).collect(); pics.sort(); let cover = pics.into_iter().next().map(|p| p.1);
    // several files can be the same song: take the MP3, else the best other one
    let rank = |f: &Value| -> Option<u32> { let (n, fm) = (text(&f["name"]).to_lowercase(), text(&f["format"]).to_lowercase()); let own = text(&f["source"]) == "original"; Some(if n.ends_with(".mp3") { if fm.contains("64kb") || fm.contains("sample") || n.contains("_64kb") || n.contains("_sample") { return None } else if own { 0 } else { 1 } } else if n.ends_with(".flac") { 2 } else if n.ends_with(".wav") || n.ends_with(".aif") || n.ends_with(".aiff") { 3 } else if n.ends_with(".ogg") || n.ends_with(".m4a") || n.ends_with(".opus") { 4 } else { return None }) };
    let mut best: HashMap<String, (u32, &Value)> = HashMap::new(); for f in &files { if text(&f["private"]) == "true" { continue; } let Some(r) = rank(f) else { continue }; let root = { let o = text(&f["original"]); let o = if o.is_empty() { text(&f["name"]) } else { o }; o.rsplit_once('.').map(|x| x.0.to_string()).unwrap_or(o) }; if best.get(&root).map_or(true, |b| r < b.0) { best.insert(root, (r, f)); } }
    let by_name: HashMap<String, &Value> = files.iter().map(|f| (text(&f["name"]), f)).collect();
    let mut out: Vec<Song> = best.into_values().filter_map(|(_, f)| {
        let name = f["name"].as_str()?.to_string(); let (sha1, size) = (text(&f["sha1"]).to_lowercase(), text(&f["size"]).parse::<u64>().ok()?); if sha1.len() != 40 || size == 0 || size > 700 << 20 || name.split('/').any(|p| p == ".." || p.is_empty()) || name.chars().any(char::is_control) { return None; }
        let o = by_name.get(&text(&f["original"])).copied(); let get = |k: &str| { let a = text(&f[k]); if a.is_empty() { o.map(|o| text(&o[k])).unwrap_or_default() } else { a } };
        let mut artist = get("artist"); if artist.is_empty() { artist = get("creator"); } if artist.is_empty() { artist = owner.clone(); } let mut title = get("title"); let mut track = get("track").split('/').next().and_then(|t| t.trim().parse().ok()).filter(|n| (1..256).contains(n));
        if title.is_empty() { let s = crate::names::split_name(name.rsplit('/').next()?.rsplit_once('.')?.0); track = track.or(s.number); title = s.title; if let Some((d, r)) = title.split_once(' ') { if track.is_some() && d.parse::<u32>().ok() == track && !r.trim().is_empty() { title = r.trim().into(); } } } let al = { let a = get("album"); if a.is_empty() { album.clone() } else { a } };
        Some(Song { id: format!("{id}/{name}"), page: format!("https://archive.org/details/{id}"), title, artist, album: al, release: id.into(), seconds: length(&get("length")), track, year, size, right, licence: licence.clone(), licence_url: text(&m["licenseurl"]), says, in_library: false, of: 0, file: name, sha1, cover: cover.clone() }) }).collect();
    out.sort_by(|a, b| (a.track.unwrap_or(999), &a.file).cmp(&(b.track.unwrap_or(999), &b.file))); let n = out.len(); for s in &mut out { s.of = n; } out
}
fn json(url: &str) -> Res<Value> { let mut b = vec![]; use std::io::Read; link::agent()?.get(url).call().map_err(|e| match e { ureq::Error::Status(400, _) => "The Internet Archive could not search for that. Try other words.".into(), ureq::Error::Status(429 | 503, _) => "The Internet Archive is busy. Wait a moment and try again.".to_string(), e => link::net(e) })?.into_reader().take(12 << 20).read_to_end(&mut b).map_err(|_| "The Internet Archive's answer was cut off. Try again.")?; serde_json::from_slice(&b).map_err(|_| "The Internet Archive's answer could not be read. Try again later.".into()) }
fn question(w: &str) -> String { format!("{w} AND mediatype:audio AND licenseurl:*creativecommons* AND collection:netlabels") }
pub fn search(shown: &Shown, q: &str, page: u32) -> Res<Found> {
    let w = words(q); if w.is_empty() { return Err("Type an artist, a song or a style.".into()); } let page = page.clamp(1, 200);
    // The "netlabels" collection is music throughout. Keep this plain form: it was tried on the real archive on
    // 27 December 2026, and a longer one with nested brackets was refused.
    let ask = question(&w);
    let v = json(&format!("{}/advancedsearch.php?q={}&fl%5B%5D=identifier&fl%5B%5D=licenseurl&rows={PAGE}&page={page}&output=json", base(), escape(&ask).replace('/', "%2F")))?;
    let total = v["response"]["numFound"].as_u64().ok_or("The Internet Archive could not search for that. Try other words.")?; let ids: Vec<String> = v["response"]["docs"].as_array().into_iter().flatten().filter(|d| licence(&text(&d["licenseurl"])).is_some()).map(|d| text(&d["identifier"])).filter(|i| good_id(i)).collect();
    // four at a time, in the order the archive ranked them
    let mut got: Vec<Option<Vec<Song>>> = vec![]; for part in ids.chunks(4) { let r: Vec<_> = std::thread::scope(|s| part.iter().map(|id| s.spawn(move || json(&format!("{}/metadata/{id}", base())).ok().map(|v| songs(id, &v)))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap_or(None)).collect()); got.extend(r); }
    let unread = got.iter().filter(|g| g.is_none()).count(); if unread > 0 && unread == ids.len() { return Err("The Internet Archive found music, but does not answer right now. Try again in a moment.".into()); }
    let wants: Vec<String> = w.split(" AND ").map(|x| x.to_lowercase()).collect(); let mut out = vec![]; let mut all = shown.0.lock().unwrap(); if page == 1 { all.clear(); }
    for l in got.into_iter().flatten() { for s in &l { all.insert(s.id.clone(), s.clone()); } let hit = |s: &Song| { let t = s.title.to_lowercase(); wants.iter().filter(|w| t.contains(*w)).count() }; let mut pick: Vec<(usize, Song)> = l.into_iter().enumerate().collect(); pick.sort_by_key(|(i, s)| (std::cmp::Reverse(hit(s)), *i)); pick.truncate(EACH); pick.sort_by_key(|p| p.0); out.extend(pick.into_iter().map(|p| p.1)); }
    Ok(Found { songs: out, releases: total, page, more: (page as u64) * (PAGE as u64) < total, unread })
}
fn at(s: &Song, file: &str) -> String { format!("{}/download/{}/{}", base(), s.release, escape(file)) }
/// the finished file has to match the archive's own checksum
pub fn fetch(s: &Song, to: &Path, cancel: &AtomicBool, p: impl FnMut(Option<f64>)) -> Res<()> { link::download_from(&at(s, &s.file), to, cancel, p, &|h| home(h))?; use sha1::{Digest, Sha1}; let mut h = Sha1::new(); let mut f = std::fs::File::open(to).map_err(|e| e.to_string())?; std::io::copy(&mut f, &mut h).map_err(|e| e.to_string())?; if crate::files::hex(&h.finalize()) != s.sha1 { return Err("The download does not match the archive's checksum. Try again.".into()); } Ok(()) }
pub fn picture(s: &Song) -> Option<Vec<u8>> { let u = at(s, s.cover.as_ref()?); let r = link::agent().ok()?.get(&u).call().ok()?; if !home(&link::parts(r.get_url()).ok()?.0) { return None; } let mut v = vec![]; use std::io::Read; r.into_reader().take(9 << 20).read_to_end(&mut v).ok()?; Some(v) }
fn home(h: &str) -> bool { h == "archive.org" || h.ends_with(".archive.org") || cfg!(feature = "sim") && h == "127.0.0.1" }
pub fn source(s: &Song) -> String { format!("{}#{}", s.page, s.file) }
#[cfg(test)] mod tests { use super::*;
    #[test] fn licences() { let l = |u: &str| licence(u).map(|x| (x.0, x.1)); assert_eq!(l("http://creativecommons.org/licenses/by-nc-nd/3.0/us/"), Some((Use::Personal, "Creative Commons BY-NC-ND 3.0".into()))); assert_eq!(l("https://creativecommons.org/licenses/by/4.0/").unwrap().0, Use::Share); assert_eq!(l("http://creativecommons.org/publicdomain/mark/1.0/").unwrap().0, Use::Public); assert_eq!(l("http://creativecommons.org/licenses/publicdomain/").unwrap().0, Use::Public); for u in ["", "all rights reserved", "https://evil.com/creativecommons.org/licenses/by/4.0/", "https://creativecommons.org.evil.com/licenses/by/4.0/", "http://creativecommons.org/licenses/sampling+/1.0/", "http://creativecommons.org/", "ftp://creativecommons.org/licenses/by/4.0"] { assert!(l(u).is_none(), "{u}"); } }
    #[test] fn questions() { assert_eq!(words("ambient  guitar"), "ambient AND guitar"); assert_eq!(words("a) OR collection:(x \"y\" *"), "a AND collection AND x AND y"); assert_eq!(words("  ()*: "), ""); assert_eq!(words("Кино don't"), "Кино AND don't"); assert_eq!(escape("a b/ü#?.mp3"), "a%20b/%C3%BC%23%3F.mp3"); assert_eq!((length("216.03"), length("3:34"), length("x"), length("")), (Some(216.03), Some(214.), None, None)); }
    #[test] fn the_question_that_works() { assert_eq!(question(&words("ambient guitar")), "ambient AND guitar AND mediatype:audio AND licenseurl:*creativecommons* AND collection:netlabels"); }
    #[test] fn a_real_release() { let v: Value = serde_json::from_str(include_str!("../tests/archive_item.json")).unwrap(); let s = songs("Abstraction22610", &v); assert_eq!(s.len(), 1, "MP3, OGG and pictures are one song"); let s = &s[0]; assert_eq!((s.title.as_str(), s.artist.as_str(), s.file.as_str(), s.size, s.right), ("abstraction 22610", "Peter Nester and Brian Ruskin", "Abstraction22610.mp3", 6913045, Use::Personal)); assert_eq!(s.cover, None, "waveforms are not covers"); assert_eq!(s.seconds, Some(216.03));
        for (k, x) in [("licenseurl", "https://example.com/mine"), ("licenseurl", ""), ("access-restricted-item", "true"), ("collection", "stream_only")] { let mut v = v.clone(); v["metadata"][k] = x.into(); assert!(songs("Abstraction22610", &v).is_empty(), "{k} {x}"); } let mut d = v.clone(); d["is_dark"] = true.into(); assert!(songs("Abstraction22610", &d).is_empty()); assert!(songs("Abstraction22610", &serde_json::json!([])).is_empty()); assert!(songs("../x", &v).is_empty()); }
}
