//! Copying with proof. A file gets its name only after it was read back and matched.
use crate::{Res, Say};
use sha2::{Digest, Sha256};
use std::{fs::{self, File, OpenOptions}, io::{Read, Write}, path::{Path, PathBuf}, sync::atomic::{AtomicBool, Ordering}};
pub fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
pub fn sha(b: &[u8]) -> String { hex(&Sha256::digest(b)) }
pub fn sha_file(p: &Path) -> Res<String> { let mut f = File::open(p).say("Could not read a file")?; let mut h = Sha256::new(); let mut b = vec![0; 1 << 18]; loop { let n = f.read(&mut b).say("Could not read a file")?; if n == 0 { break; } h.update(&b[..n]); } Ok(hex(&h.finalize())) }
#[repr(align(65536))] struct Page([u8; 65536]);
/// Reads what is really stored, not what the computer still has in memory.
pub fn sha_stored(p: &Path) -> Res<String> {
    let mut o = OpenOptions::new(); o.read(true);
    #[cfg(windows)] { use std::os::windows::fs::OpenOptionsExt; o.custom_flags(0x2000_0000); }       // FILE_FLAG_NO_BUFFERING
    let mut f = match o.open(p) { Ok(f) => f, Err(_) => File::open(p).say("Could not read the copy back")? };
    #[cfg(target_os = "linux")] unsafe { use std::os::fd::AsRawFd; libc::posix_fadvise(f.as_raw_fd(), 0, 0, libc::POSIX_FADV_DONTNEED); }
    let mut h = Sha256::new(); let mut b = Box::new(Page([0; 65536]));
    loop { let n = f.read(&mut b.0).say("Could not read the copy back")?; if n == 0 { break; } h.update(&b.0[..n]); if n < b.0.len() && cfg!(windows) { break; } }
    Ok(hex(&h.finalize()))
}
/// `.name.part` beside the target: EMBER does not look at files that start with a dot.
pub fn part_of(dst: &Path) -> PathBuf { dst.with_file_name(format!(".{}.part", dst.file_name().unwrap_or_default().to_string_lossy())) }
/// Copies to a temporary name, flushes, reads back, compares, and only then replaces `dst`. Returns the SHA-256.
pub fn copy_checked(src: &Path, dst: &Path, cancel: &AtomicBool, mut moved: impl FnMut(u64)) -> Res<String> {
    let tmp = part_of(dst);
    let r = (|| -> Res<String> {
        if let Some(d) = dst.parent() { fs::create_dir_all(d).say("Could not make a folder")?; }
        let mut i = File::open(src).say("Could not open the original")?; let mut o = File::create(&tmp).say("Could not write the copy")?;
        let mut h = Sha256::new(); let mut b = vec![0; 1 << 18];
        loop { if cancel.load(Ordering::Relaxed) { return Err(STOPPED.into()); } let n = i.read(&mut b).say("Could not read the original")?; if n == 0 { break; } o.write_all(&b[..n]).say("Writing stopped. Is the iPod still connected, and is there room?")?; h.update(&b[..n]); moved(n as u64); }
        o.sync_all().say("The copy could not be finished")?; drop(o);
        let want = hex(&h.finalize());
        if sha_stored(&tmp)? != want { return Err("The copy reads back differently from the original".into()); }
        fs::rename(&tmp, dst).say("The copy could not get its final name")?; Ok(want)
    })();
    if r.is_err() { let _ = fs::remove_file(&tmp); }
    r
}
/// The same care for a few lines of text
pub fn write_checked(b: &[u8], dst: &Path) -> Res<()> {
    let tmp = part_of(dst); let r = (|| -> Res<()> { if let Some(d) = dst.parent() { fs::create_dir_all(d).say("Could not make a folder")?; } let mut o = File::create(&tmp).say("Could not write to the iPod")?; o.write_all(b).say("Writing stopped. Is the iPod still connected, and is there room?")?; o.sync_all().say("Writing could not be finished")?; drop(o); if sha_stored(&tmp)? != sha(b) { return Err("It reads back differently from what was written".into()); } fs::rename(&tmp, dst).say("The file could not get its final name") })();
    if r.is_err() { let _ = fs::remove_file(&tmp); } r
}
pub const STOPPED: &str = "Stopped";
/// removes only our own unfinished copies
pub fn sweep_parts(dir: &Path, depth: u32) { if depth > 8 { return; } if let Ok(d) = fs::read_dir(dir) { for e in d.flatten() { let n = e.file_name().to_string_lossy().to_string(); match e.file_type() { Ok(t) if t.is_dir() && !n.starts_with('.') => sweep_parts(&e.path(), depth + 1), Ok(t) if t.is_file() && n.starts_with('.') && (n.ends_with(".mp3.part") || n.ends_with(".m3u8.part")) => { let _ = fs::remove_file(e.path()); } _ => {} } } } }
/// a name that is still free: "Song.mp3", "Song (2).mp3" ...
pub fn free_name(p: PathBuf, taken: impl Fn(&Path) -> bool) -> PathBuf { if !taken(&p) { return p; } let (s, e) = (p.file_stem().unwrap_or_default().to_string_lossy().to_string(), p.extension().unwrap_or_default().to_string_lossy().to_string()); (2..).map(|i| p.with_file_name(format!("{s} ({i}).{e}"))).find(|q| !taken(q)).unwrap() }
#[cfg(test)] mod tests { use super::*;
    #[test] fn copies_and_replaces() { let d = tempfile::tempdir().unwrap(); let (a, b) = (d.path().join("a"), d.path().join("x/b.mp3")); fs::write(&a, vec![7u8; 200_000]).unwrap(); fs::create_dir_all(b.parent().unwrap()).unwrap(); fs::write(&b, b"old").unwrap(); let mut n = 0; let h = copy_checked(&a, &b, &AtomicBool::new(false), |x| n += x).unwrap(); assert_eq!(n, 200_000); assert_eq!(h, sha_file(&b).unwrap()); }
    #[test] fn exact_block_sizes() { let d = tempfile::tempdir().unwrap(); for n in [0usize, 1, 65535, 65536, 65537, 131072] { let p = d.path().join(n.to_string()); fs::write(&p, vec![3u8; n]).unwrap(); assert_eq!(sha_stored(&p).unwrap(), sha_file(&p).unwrap(), "{n}"); } }
    #[test] fn stopping_leaves_the_old_file() { let d = tempfile::tempdir().unwrap(); let (a, b) = (d.path().join("a"), d.path().join("b.mp3")); fs::write(&a, vec![7u8; 900_000]).unwrap(); fs::write(&b, b"old").unwrap(); let c = AtomicBool::new(false); assert_eq!(copy_checked(&a, &b, &c, |_| c.store(true, Ordering::Relaxed)).unwrap_err(), STOPPED); assert_eq!(fs::read(&b).unwrap(), b"old"); assert_eq!(fs::read_dir(d.path()).unwrap().count(), 2); }
}
