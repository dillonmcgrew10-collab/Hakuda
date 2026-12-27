//! Names of files and songs. `split_name` follows EMBER's own library.c, so that a song
//! without tags is called the same here as on the iPod.
pub const PLAYABLE: [&str; 15] = ["mp3", "m4a", "m4b", "aac", "flac", "ogg", "opus", "wav", "aif", "aiff", "mp2", "wma", "wv", "mpc", "ape"];
pub fn extension(name: &str) -> String { name.rsplit_once('.').map(|x| x.1.to_ascii_lowercase()).unwrap_or_default() }
pub fn playable(name: &str) -> bool { !name.starts_with('.') && PLAYABLE.contains(&extension(name).as_str()) }
#[derive(Debug, PartialEq, Default)] pub struct Split { pub artist: Option<String>, pub title: String, pub number: Option<u32> }
pub fn split_name(name: &str) -> Split {
    let mut s = if name.contains(' ') { name.to_string() } else { name.replace('_', " ") };
    let mut number = None;
    let digits = s.bytes().take(3).take_while(|b| b.is_ascii_digit()).count();
    if digits > 0 { for sep in [" - ", ". "] { if let Some(rest) = s[digits..].strip_prefix(sep) { if !rest.is_empty() { number = s[..digits].parse().ok().filter(|n| (1..256).contains(n)); s = rest.to_string(); break; } } } }
    loop {
        let t = s.trim_end().to_string(); let t = if t.ends_with(" .") { t[..t.len() - 1].trim_end().to_string() } else { t }; s = t;
        let open = match s.chars().last() { Some(')') => s.rfind('('), Some(']') => s.rfind('['), _ => None };
        match open { Some(o) if o > 0 && { let l = s[o..].to_lowercase(); ["official", "lyric", "visuali", "audio"].iter().any(|w| l.contains(w)) } => s.truncate(o), _ => break }
    }
    match s.split_once(" - ") { Some((a, t)) if !a.is_empty() && !t.is_empty() => Split { artist: Some(a.trim().into()), title: t.trim_start().into(), number }, _ => Split { artist: None, title: s.trim_start().into(), number } }
}
/// One part of a path that FAT32 and Windows both accept, never empty, never starting with a dot (EMBER skips those).
pub fn part(s: &str, max: usize) -> String {
    let mut o: String = s.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '_' } else { c }).collect();
    o = o.trim().trim_start_matches('.').trim().to_string();
    while o.len() > max { o.pop(); }
    o = o.trim_end_matches(['.', ' ']).to_string();
    let stem = o.split('.').next().unwrap_or("").trim_end().to_uppercase();
    if ["CON", "PRN", "AUX", "NUL"].contains(&stem.as_str()) || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.as_bytes()[3].is_ascii_digit()) { o.insert(0, '_'); }
    if o.is_empty() { "Unknown".into() } else { o }
}
/// Artist/Album/NN Title.mp3, always with forward slashes
pub fn song_path(owner: &str, album: &str, title: &str, track: Option<u32>) -> String {
    let t = match track { Some(n) if n > 0 => format!("{n:02} {title}"), _ => title.to_string() };
    format!("{}/{}/{}.mp3", part(if owner.trim().is_empty() { "Unknown artist" } else { owner }, 60), part(if album.trim().is_empty() { "Unknown album" } else { album }, 60), part(&t, 80))
}
/// for comparing: capitals, blanks and punctuation do not matter
pub fn fold(s: &str) -> String { let f: String = s.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect(); if f.is_empty() { s.trim().to_lowercase() } else { f } }
#[cfg(test)] mod tests { use super::*;
    #[test] fn like_the_firmware() {
        let s = |a: &str| { let x = split_name(a); (x.artist.unwrap_or_default(), x.title, x.number.unwrap_or(0)) };
        assert_eq!(s("OsamaSon - Addicted"), ("OsamaSon".into(), "Addicted".into(), 0));
        assert_eq!(s("03 - Artist - Title (Official Audio)"), ("Artist".into(), "Title".into(), 3));
        assert_eq!(s("03. Title"), ("".into(), "Title".into(), 3));
        assert_eq!(s("50 Cent - In Da Club"), ("50 Cent".into(), "In Da Club".into(), 0));
        assert_eq!(s("Some_Artist_-_A_Song_[Lyrics]"), ("Some Artist".into(), "A Song".into(), 0));
        assert_eq!(s("(Official Audio)"), ("".into(), "(Official Audio)".into(), 0));
    }
    #[test] fn safe_parts() { assert_eq!(part("AC/DC", 60), "AC_DC"); assert_eq!(part("...", 60), "Unknown"); assert_eq!(part("con", 60), "_con"); assert_eq!(part("What?. ", 60), "What_"); assert_eq!(part(".hidden", 60), "hidden"); let l = part(&"é".repeat(90), 61); assert!(l.len() <= 61); }
    #[test] fn paths_stay_inside() { assert_eq!(song_path("../..", "..", "../x", None), "_/Unknown/_x.mp3"); }
}
