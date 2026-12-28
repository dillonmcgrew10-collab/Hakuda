//! Sound files: reading names, converting with FFmpeg, writing ID3 tags EMBER can read.
use crate::{files, names, Res, Say};
use id3::TagLike; use lofty::{file::{AudioFile, TaggedFileExt}, prelude::{Accessor, ItemKey}};
use std::{io::{BufRead, BufReader, Read}, path::{Path, PathBuf}, process::{Command, Stdio}, sync::atomic::{AtomicBool, Ordering}, time::Duration};
/// no black window on Windows
pub fn quiet(_c: &mut Command) { #[cfg(windows)] { use std::os::windows::process::CommandExt; _c.creation_flags(0x0800_0000); } }
#[derive(Clone, Default, Debug, PartialEq)] pub struct Tags { pub title: String, pub artist: String, pub album: String, pub album_artist: String, pub genre: String, pub year: Option<i32>, pub track: Option<u32>, /** address of the licence, for free music */ pub licence: String }
#[derive(Default)] pub struct Known { pub tags: Tags, pub seconds: f64, pub bitrate: u32, pub art: Option<Vec<u8>> }
pub struct Tool(pub PathBuf);
pub const DAMAGED: &str = "This is not a readable sound file.";
impl Tool {
    pub fn find(res: &Path) -> Option<Tool> { let own = res.join(if cfg!(windows) { "ffmpeg/ffmpeg.exe" } else { "ffmpeg/ffmpeg" }); if own.is_file() { return Some(Tool(own)); } let t = Tool("ffmpeg".into()); t.version().map(|_| t) }
    fn cmd(&self) -> Command { let mut c = Command::new(&self.0); quiet(&mut c); c.arg("-hide_banner").arg("-nostdin").stdin(Stdio::null()); c }
    pub fn version(&self) -> Option<String> { let mut c = Command::new(&self.0); quiet(&mut c); let o = c.arg("-version").output().ok()?; String::from_utf8_lossy(&o.stdout).split_whitespace().nth(2).map(|v| v.split('-').next().unwrap_or(v).to_string()) }
    /// length in seconds, as FFmpeg understands the file
    pub fn seconds(&self, f: &Path) -> Res<f64> { let o = self.cmd().arg("-i").arg(f).output().say("FFmpeg did not start")?; let t = String::from_utf8_lossy(&o.stderr).to_string(); if !t.contains("Audio:") { return Err(DAMAGED.into()); } Ok(t.split("Duration: ").nth(1).and_then(|x| x.get(..11)).and_then(|x| { let mut p = x.split(':'); Some(p.next()?.parse::<f64>().ok()? * 3600. + p.next()?.parse::<f64>().ok()? * 60. + p.next()?.parse::<f64>().ok()?) }).unwrap_or(0.)) }
    /// Runs until done, reporting the real position. Killed at once when `cancel` is set.
    fn work(&self, mut c: Command, seconds: f64, cancel: &AtomicBool, mut at: impl FnMut(f64)) -> Res<(f64, String)> {
        let mut ch = c.stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().say("FFmpeg did not start")?; let out = ch.stdout.take().unwrap(); let mut er = ch.stderr.take().unwrap();
        let errs = std::thread::spawn(move || { let mut v = vec![]; let _ = er.by_ref().take(1 << 16).read_to_end(&mut v); let _ = std::io::copy(&mut er, &mut std::io::sink()); String::from_utf8_lossy(&v).to_string() });
        let (tx, rx) = std::sync::mpsc::channel(); std::thread::spawn(move || for l in BufReader::new(out).lines().map_while(Result::ok) { if let Some(u) = l.strip_prefix("out_time_us=").and_then(|x| x.trim().parse::<f64>().ok()) { if tx.send(u / 1e6).is_err() { break; } } });
        let mut pos = 0.; let st = loop {
            if cancel.load(Ordering::Relaxed) { let _ = ch.kill(); let _ = ch.wait(); return Err(files::STOPPED.into()); }
            while let Ok(p) = rx.recv_timeout(Duration::from_millis(60)) { pos = f64::max(pos, p); if seconds > 0. { at((pos / seconds).min(1.)); } if cancel.load(Ordering::Relaxed) { break; } }
            if let Some(s) = ch.try_wait().say("FFmpeg was lost")? { while let Ok(p) = rx.recv_timeout(Duration::from_millis(60)) { pos = f64::max(pos, p); } break s; } std::thread::sleep(Duration::from_millis(20)); };
        let e = errs.join().unwrap_or_default(); if !st.success() { crate::warn!("ffmpeg: {}", e.trim()); return Err(if e.contains("No space left") { "The computer's disk is full.".into() } else { DAMAGED.into() }); } Ok((pos, e))
    }
    pub fn to_mp3(&self, src: &Path, dst: &Path, kbps: u32, seconds: f64, cancel: &AtomicBool, at: impl FnMut(f64)) -> Res<()> {
        let mut c = self.cmd(); c.args(["-v", "error", "-y", "-progress", "pipe:1", "-i"]).arg(src).args(["-map", "0:a:0", "-vn", "-sn", "-dn", "-map_metadata", "-1", "-map_chapters", "-1", "-c:a", "libmp3lame", "-b:a", &format!("{kbps}k"), "-ar", "44100", "-ac", "2", "-id3v2_version", "3", "-f", "mp3"]).arg(dst);
        let r = self.work(c, seconds, cancel, at).and_then(|(p, _)| if seconds > 2. && p < seconds * 0.9 { Err(format!("The file is cut short: {p:.0} of {seconds:.0} seconds could be read.")) } else if p <= 0. { Err(DAMAGED.into()) } else { Ok(()) }); if r.is_err() { let _ = std::fs::remove_file(dst); } r
    }
    /// one channel of plain numbers, at most `most` seconds of it
    pub fn samples(&self, f: &Path, rate: u32, most: u32) -> Res<Vec<f32>> {
        let mut ch = self.cmd().args(["-v", "error", "-i"]).arg(f).args(["-map", "0:a:0", "-t", &most.to_string(), "-ac", "1", "-ar", &rate.to_string(), "-c:a", "pcm_s16le", "-f", "wav", "pipe:1"]).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().say("FFmpeg did not start")?;
        let mut b = vec![]; let r = ch.stdout.take().unwrap().take(rate as u64 * 2 * most as u64 + 4096).read_to_end(&mut b); let _ = ch.kill(); let _ = ch.wait(); r.say("The song could not be decoded")?; let at = b.windows(4).take(4096).position(|w| w == b"data").ok_or(DAMAGED)? + 8; if at >= b.len() { return Err(DAMAGED.into()); }
        Ok(b[at..].chunks_exact(2).map(|c| i16::from_le_bytes([c[0], c[1]]) as f32 / 32768.).collect())
    }
    /// decodes the whole file without writing anything
    pub fn check(&self, f: &Path, seconds: f64, cancel: &AtomicBool, at: impl FnMut(f64)) -> Res<()> { let mut c = self.cmd(); c.args(["-v", "error", "-progress", "pipe:1", "-i"]).arg(f).args(["-map", "0:a:0", "-f", "null", "-"]); let (p, e) = self.work(c, seconds, cancel, at)?; if p <= 0. { return Err(DAMAGED.into()); } if seconds > 2. && p < seconds * 0.9 { return Err(format!("The file is cut short: {p:.0} of {seconds:.0} seconds could be read.")); } let bad = e.lines().filter(|l| l.contains("Error") || l.contains("invalid") || l.contains("Invalid") || l.contains("missing")).count(); if bad > 25 { return Err("Parts of this file are damaged.".into()); } Ok(()) }
}
fn clean(s: impl AsRef<str>) -> String { s.as_ref().replace('\0', " ").split_whitespace().collect::<Vec<_>>().join(" ") }
/// what the file says about itself; never fails, a file without tags is normal
pub fn read(f: &Path) -> Known {
    let mut k = Known::default(); let Ok(t) = lofty::probe::Probe::open(f).and_then(|p| p.guess_file_type().map_err(Into::into)).and_then(|p| p.read()) else { return k };
    let p = t.properties(); k.seconds = p.duration().as_secs_f64(); k.bitrate = p.audio_bitrate().unwrap_or(0);
    if let Some(g) = t.primary_tag().or(t.first_tag()) { k.tags = Tags { title: g.title().map(clean).unwrap_or_default(), artist: g.artist().map(clean).unwrap_or_default(), album: g.album().map(clean).unwrap_or_default(), album_artist: g.get_string(&ItemKey::AlbumArtist).map(clean).unwrap_or_default(), genre: g.genre().map(clean).unwrap_or_default(), year: g.year().map(|y| y as i32).filter(|y| (1..10000).contains(y)), track: g.track().filter(|n| (1..256).contains(n)), licence: String::new() }; k.art = g.pictures().first().map(|p| p.data().to_vec()); } k
}
/// fills what is missing the way EMBER would
pub fn complete(t: &mut Tags, file: &str, from_name: bool) { if from_name && (t.title.is_empty() || t.artist.is_empty() && t.album_artist.is_empty()) { let base = if t.title.is_empty() { file.rsplit_once('.').map(|x| x.0).unwrap_or(file).to_string() } else { t.title.clone() }; let s = names::split_name(&base); if t.artist.is_empty() { if let Some(a) = s.artist { t.artist = a; } } if !s.title.is_empty() { t.title = s.title; } t.track = t.track.or(s.number); } if t.title.is_empty() { t.title = file.rsplit_once('.').map(|x| x.0).unwrap_or(file).to_string(); } }
/// A plain (not progressive) JPEG of at most `max` pixels: cheap for the iPod to decode.
pub fn cover(b: &[u8], max: u32) -> Res<Vec<u8>> {
    let mut r = image::ImageReader::new(std::io::Cursor::new(b)).with_guessed_format().say("The picture could not be read")?; let mut l = image::Limits::default(); l.max_image_width = Some(12000); l.max_image_height = Some(12000); l.max_alloc = Some(400 << 20); r.limits(l);
    let i = r.decode().say("The picture could not be read")?; let i = if i.width() > max || i.height() > max { i.resize(max, max, image::imageops::FilterType::Lanczos3) } else { i }; let mut o = vec![]; image::codecs::jpeg::JpegEncoder::new_with_quality(&mut o, 88).encode_image(&i.to_rgb8()).say("The picture could not be made smaller")?; Ok(o)
}
/// ID3v2.3, one cover, nothing else: what Rockbox's tag reader handles best
pub fn write(f: &Path, t: &Tags, art: Option<&[u8]>) -> Res<()> {
    let mut g = id3::Tag::new(); g.set_title(&t.title); for (v, id) in [(&t.artist, "TPE1"), (&t.album, "TALB"), (&t.album_artist, "TPE2"), (&t.genre, "TCON")] { if !v.is_empty() { g.set_text(id, v); } }
    if let Some(y) = t.year { g.set_text("TYER", format!("{y:04}")); } if let Some(n) = t.track { g.set_text("TRCK", n.to_string()); }
    if !t.licence.is_empty() { g.add_frame(id3::Frame::link("WCOP", &t.licence)); }
    if let Some(a) = art { g.add_frame(id3::frame::Picture { mime_type: "image/jpeg".into(), picture_type: id3::frame::PictureType::CoverFront, description: String::new(), data: a.to_vec() }); }
    let _ = id3::v1::Tag::remove_from_path(f); g.write_to_path(f, id3::Version::Id3v23).say("The details could not be written into the file")
}
/// a fingerprint of the sound alone, so changed tags do not make a new song
pub fn sound_hash(f: &Path) -> Res<String> { let b = std::fs::read(f).say("The file could not be read")?; let mut a = 0; while b.len() > a + 10 && &b[a..a + 3] == b"ID3" { let n = b[a + 6..a + 10].iter().fold(0usize, |x, y| x << 7 | (*y & 127) as usize); a = (a + 10 + n + if b[a + 5] & 16 != 0 { 10 } else { 0 }).min(b.len()); } let mut z = b.len(); if z >= a + 128 && &b[z - 128..z - 125] == b"TAG" { z -= 128; } Ok(files::sha(&b[a..z])) }
