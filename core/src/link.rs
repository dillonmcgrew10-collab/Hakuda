//! Links. YouTube: only its public oEmbed information (name, channel, picture). Its terms do not allow
//! taking the sound out, so that is not built. Other links: plain sound files the owner may download.
use crate::{names, Res}; use serde::{Deserialize, Serialize}; use std::{io::{Read, Write}, path::Path, sync::{atomic::{AtomicBool, Ordering}, Arc}, time::Duration};
#[derive(Serialize, Deserialize, Clone, Debug)] pub struct Info { pub kind: String, pub url: String, pub title: String, pub author: String, pub thumbnail: Option<String>, pub seconds: Option<f64>, pub size: Option<u64>, pub allowed: bool, pub reason: String }
const MAX: u64 = 700 << 20;
pub fn agent() -> Res<ureq::Agent> { Ok(ureq::AgentBuilder::new().tls_connector(Arc::new(native_tls::TlsConnector::new().map_err(|e| e.to_string())?)).timeout_connect(Duration::from_secs(12)).timeout_read(Duration::from_secs(30)).redirects(5).user_agent("EMBER-DESKTOP/1.0").build()) }
pub fn parts(url: &str) -> Res<(String, String)> { let r = url.strip_prefix("https://").or(url.strip_prefix("http://")).ok_or("That is not a web link. It has to start with https://")?; let (h, p) = r.split_once('/').unwrap_or((r, "")); let h = h.split(['?', '#']).next().unwrap().to_lowercase(); if h.contains('@') || h.is_empty() || !h.contains('.') || url.chars().any(|c| c.is_whitespace() || c.is_control()) { return Err("That link is not complete.".into()); } Ok((h.split(':').next().unwrap().trim_start_matches("www.").to_string(), p.to_string())) }
fn is_youtube(h: &str) -> bool { ["youtube.com", "youtu.be", "youtube-nocookie.com"].iter().any(|d| h == *d || h.ends_with(&format!(".{d}"))) || h.ends_with("googlevideo.com") }
/// the eleven characters that name a video
pub fn video(url: &str) -> Res<Option<String>> {
    let (h, p) = parts(url)?; if !is_youtube(&h) { return Ok(None); }
    let id = if h == "youtu.be" { p.as_str() } else if let Some(q) = p.strip_prefix("watch?") { q.split('&').find_map(|x| x.strip_prefix("v=")).unwrap_or("") } else { ["shorts/", "live/", "embed/", "v/"].iter().find_map(|s| p.strip_prefix(s)).unwrap_or("") };
    let id = id.split(['?', '&', '#', '/']).next().unwrap(); if id.len() == 11 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_') { Ok(Some(id.into())) } else { Err("That YouTube link does not point to one video.".into()) }
}
pub fn net(e: ureq::Error) -> String { match e { ureq::Error::Status(401 | 403, _) => "The site does not give this out without permission.".into(), ureq::Error::Status(404 | 400, _) => "Nothing was found at that link.".into(), ureq::Error::Status(c, _) => format!("The site answered with an error ({c})."), ureq::Error::Transport(t) => { crate::warn!("net: {t}"); "The site could not be reached. Check the internet connection.".into() } } }
pub fn info(url: &str) -> Res<Info> {
    if let Some(id) = video(url)? {
        let page = format!("https://www.youtube.com/watch?v={id}"); let r = agent()?.get("https://www.youtube.com/oembed").query("url", &page).query("format", "json").call().map_err(|e| match e { ureq::Error::Status(400 | 404, _) => "There is no video at that link.".to_string(), ureq::Error::Status(401 | 403, _) => "That video is private or does not allow this.".into(), e => net(e) })?;
        #[derive(Deserialize)] struct O { title: String, author_name: String, thumbnail_url: Option<String> } let o: O = r.into_json().map_err(|_| "YouTube's answer could not be read.")?;
        return Ok(Info { kind: "youtube".into(), url: page, title: o.title, author: o.author_name, thumbnail: o.thumbnail_url.filter(|t| t.starts_with("https://i.ytimg.com/")), seconds: None, size: None, allowed: false, reason: "YouTube does not let programs take the sound out of its videos. If you have this song as a file, for example bought or your own upload, choose it here and EMBER DESKTOP fills in the name and picture.".into() });
    }
    let r = agent()?.get(url).call().map_err(net)?; let (h, _) = parts(r.get_url())?; if is_youtube(&h) { return Err("That link leads to YouTube. Paste the YouTube link itself.".into()); }
    let name = file_name(r.get_url()); let ty = r.content_type().to_lowercase(); let ext = names::extension(&name); let sound = ty.starts_with("audio/") || ty == "application/ogg" || (["application/octet-stream", "binary/octet-stream", "application/x-download"].contains(&ty.as_str()) && names::PLAYABLE.contains(&ext.as_str()));
    if !sound || ty.contains("mpegurl") || ty.contains("scpls") { return Err("That link is a web page or a stream, not a sound file. Use the link of the download itself.".into()); }
    let size = r.header("content-length").and_then(|x| x.parse().ok()); if size.is_some_and(|s| s > MAX) { return Err("That file is too large.".into()); }
    Ok(Info { kind: "direct".into(), title: name, author: h.clone(), url: r.get_url().into(), thumbnail: None, seconds: None, size, allowed: true, reason: format!("A sound file on {h}.") })
}
pub fn file_name(url: &str) -> String { let p = url.split(['?', '#']).next().unwrap().rsplit('/').next().unwrap_or(""); let b = p.as_bytes(); let mut o = vec![]; let mut i = 0; while i < b.len() { if b[i] == b'%' && i + 2 < b.len() + 0 && b.get(i + 1..i + 3).is_some_and(|x| x.iter().all(u8::is_ascii_hexdigit)) { o.push(u8::from_str_radix(&p[i + 1..i + 3], 16).unwrap()); i += 3; } else { o.push(b[i]); i += 1; } } let s = String::from_utf8_lossy(&o).to_string(); if s.trim().is_empty() { "song".into() } else { names::part(&s, 120) } }
pub fn download(url: &str, to: &Path, cancel: &AtomicBool, at: impl FnMut(Option<f64>)) -> Res<()> { download_from(url, to, cancel, at, &|_| true) }
/// `ok` says whether the place a link finally leads to may be used
pub fn download_from(url: &str, to: &Path, cancel: &AtomicBool, mut at: impl FnMut(Option<f64>), ok: &dyn Fn(&str) -> bool) -> Res<()> {
    if video(url)?.is_some() { return Err("YouTube does not allow this.".into()); } let r = agent()?.get(url).call().map_err(net)?; let h = parts(r.get_url())?.0; if is_youtube(&h) { return Err("YouTube does not allow this.".into()); } if !ok(&h) { return Err("The download led to another site, so it was stopped.".into()); }
    let want: Option<u64> = r.header("content-length").and_then(|x| x.parse().ok()); let mut i = r.into_reader(); let mut o = std::fs::File::create(to).map_err(|e| format!("Could not save the download ({e})"))?; let mut b = vec![0; 1 << 16]; let mut n = 0u64;
    loop { if cancel.load(Ordering::Relaxed) { return Err(crate::files::STOPPED.into()); } let k = i.read(&mut b).map_err(|_| "The download was cut off. Try again.")?; if k == 0 { break; } n += k as u64; if n > MAX { return Err("That file is too large.".into()); } o.write_all(&b[..k]).map_err(|e| format!("Could not save the download ({e})"))?; at(want.map(|w| n as f64 / w.max(1) as f64)); }
    if want.is_some_and(|w| w != n) { return Err("The download was cut off. Try again.".into()); } Ok(())
}
pub fn picture(url: &str) -> Option<Vec<u8>> { if !url.starts_with("https://i.ytimg.com/") { return None; } let r = agent().ok()?.get(url).call().ok()?; let mut v = vec![]; r.into_reader().take(5 << 20).read_to_end(&mut v).ok()?; Some(v) }
#[cfg(test)] mod tests { use super::*;
    #[test] fn links() { for u in ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/watch?list=1&v=dQw4w9WgXcQ", "http://music.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/shorts/dQw4w9WgXcQ"] { assert_eq!(video(u).unwrap().unwrap(), "dQw4w9WgXcQ", "{u}"); } for u in ["", "hello", "ftp://a.b/c", "https://", "https://youtube.com/", "https://youtube.com/playlist?list=x", "https://youtu.be/short", "https://a@youtube.com/watch?v=dQw4w9WgXcQ"] { assert!(video(u).is_err(), "{u}"); } assert!(video("https://notyoutube.com/a.mp3").unwrap().is_none()); }
    #[test] fn names_from_links() { assert_eq!(file_name("https://a.b/x/My%20Song.mp3?k=1"), "My Song.mp3"); assert_eq!(file_name("https://a.b/%2e%2e%2f"), "_"); assert_eq!(file_name("https://a.b/%zz%"), "%zz%"); }
}
