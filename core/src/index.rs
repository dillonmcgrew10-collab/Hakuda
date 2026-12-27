//! EMBER's own music index, `.rockbox/ember.idx` (library.c, format 4). Read only: EMBER writes it.
//! A song that is listed here was found, opened and understood by the firmware itself.
use std::{fs, path::Path};
const MAGIC: u32 = 0x3142_4d45; const FORMAT: u32 = 4; const HEAD: usize = 24; const TRACK: usize = 36; const MAX: u32 = 6000; const POOL: u32 = 1200 * 1024;
#[derive(Debug, Clone, PartialEq)] pub struct Song { pub path: String, pub title: String, pub artist: String, pub album: String, pub size: u32, pub seconds: u32 }
#[derive(Debug)] pub struct Index { pub songs: Vec<Song>, pub free_kb: u32 }
/// Rockbox's crc_32: polynomial 04C11DB7, high bit first, no final inversion
pub fn crc(data: &[u8], mut c: u32) -> u32 { for &b in data { c ^= (b as u32) << 24; for _ in 0..8 { c = if c >> 31 != 0 { (c << 1) ^ 0x04C1_1DB7 } else { c << 1 }; } } c }
fn u(d: &[u8], o: usize) -> u32 { u32::from_le_bytes(d[o..o + 4].try_into().unwrap()) }
pub fn parse(d: &[u8]) -> Result<Index, &'static str> {
    if d.len() < HEAD || u(d, 0) != MAGIC { return Err("This is not an EMBER song list."); }
    if u(d, 4) != FORMAT { return Err("This version of EMBER writes its song list in a form EMBER DESKTOP does not know."); }
    let (n, pool) = (u(d, 8), u(d, 12)); let at = HEAD + n as usize * TRACK;
    if n > MAX || pool == 0 || pool > POOL || d.len() < at + pool as usize { return Err("EMBER's song list is damaged. EMBER makes a new one at its next start."); }
    let p = &d[at..at + pool as usize];
    if crc(p, crc(&d[HEAD..at], 0xffff_ffff)) != u(d, 20) || p[0] != 0 || p[p.len() - 1] != 0 { return Err("EMBER's song list is damaged. EMBER makes a new one at its next start."); }
    let text = |o: u32| { let s = &p[(o as usize).min(p.len() - 1)..]; String::from_utf8_lossy(&s[..s.iter().position(|b| *b == 0).unwrap_or(0)]).to_string() };
    Ok(Index { free_kb: u(d, 16), songs: (0..n as usize).map(|i| { let o = HEAD + i * TRACK; Song { path: text(u(d, o)), title: text(u(d, o + 4)), artist: text(u(d, o + 8)), album: text(u(d, o + 12)), size: u(d, o + 20), seconds: u(d, o + 28) } }).collect() })
}
pub fn read(root: &Path) -> Result<Index, &'static str> { parse(&fs::read(root.join(".rockbox/ember.idx")).map_err(|_| "EMBER has not made a song list on this iPod yet.")?) }
/// FAT compares plain letters without capitals
pub fn key(path: &str) -> String { path.to_ascii_lowercase() }
/// EMBER reads the storage again by itself only when free space moved by more than 256 KB (em_library_stale).
pub fn will_rescan(ix: &Index, free: u64) -> bool { ((free / 1024) as i64 - ix.free_kb as i64).abs() > 256 }
#[cfg(test)] pub mod tests { use super::*;
    pub fn build(songs: &[(&str, &str, &str, &str, u32)], free_kb: u32) -> Vec<u8> {
        let mut pool = vec![0u8]; let mut t = vec![];
        for (p, ti, ar, al, size) in songs { let mut f = |s: &str| { let o = pool.len() as u32; pool.extend(s.as_bytes()); pool.push(0); o }; let r = [f(p), f(ti), f(ar), f(al), 0, *size, 0, 100, 0]; t.extend(r.iter().flat_map(|x| x.to_le_bytes())); }
        let c = crc(&pool, crc(&t, !0)); let mut o: Vec<u8> = [MAGIC, FORMAT, songs.len() as u32, pool.len() as u32, free_kb, c].iter().flat_map(|x| x.to_le_bytes()).collect(); o.extend(t); o.extend(pool); o
    }
    #[test] fn crc_check_value() { assert_eq!(crc(b"123456789", !0), 0x0376_E6E7); }                 // CRC-32/MPEG-2
    #[test] fn reads_and_refuses() { let d = build(&[("/Music/a.mp3", "A", "B", "C", 9)], 5000); let i = parse(&d).unwrap(); assert_eq!(i.songs[0].artist, "B"); assert!(!will_rescan(&i, 5100 * 1024)); assert!(will_rescan(&i, 5300 * 1024)); for k in 24..d.len() { let mut e = d.clone(); e[k] ^= 1; assert!(parse(&e).is_err()); } for k in 0..d.len() { assert!(parse(&d[..k]).is_err()); } }
}
