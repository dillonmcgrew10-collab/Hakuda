use std::{fs, io::Write, path::PathBuf, sync::Mutex, time::{SystemTime, UNIX_EPOCH}};
static FILE: Mutex<Option<PathBuf>> = Mutex::new(None);
pub fn now() -> i64 { SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0) }
/// keeps the last megabyte or so: one file in use, one before it
pub fn start(dir: &std::path::Path) { let _ = fs::create_dir_all(dir); let f = dir.join("ember-desktop.log"); if fs::metadata(&f).map(|m| m.len() > 1 << 20).unwrap_or(false) { let _ = fs::rename(&f, dir.join("ember-desktop.old.log")); } *FILE.lock().unwrap() = Some(f); }
pub fn path() -> Option<PathBuf> { FILE.lock().unwrap().clone() }
pub fn line(level: &str, text: &str) {
    let g = FILE.lock().unwrap();
    if let Some(p) = g.as_ref() { if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(p) { let t = now(); let (d, s) = (t.div_euclid(86400), t.rem_euclid(86400)); let (y, m, dd) = date(d); let _ = writeln!(f, "{y:04}-{m:02}-{dd:02} {:02}:{:02}:{:02}Z {level} {text}", s / 3600, s / 60 % 60, s % 60); } }
}
/// days since 1970 to a date
pub fn date(z: i64) -> (i64, i64, i64) { let z = z + 719468; let era = z.div_euclid(146097); let doe = z.rem_euclid(146097); let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365; let doy = doe - (365 * yoe + yoe / 4 - yoe / 100); let mp = (5 * doy + 2) / 153; let m = if mp < 10 { mp + 3 } else { mp - 9 }; (yoe + era * 400 + (m <= 2) as i64, m, doy - (153 * mp + 2) / 5 + 1) }
pub fn stamp() -> String { let t = now(); let (y, m, d) = date(t.div_euclid(86400)); let s = t.rem_euclid(86400); format!("{y:04}{m:02}{d:02}-{:02}{:02}{:02}", s / 3600, s / 60 % 60, s % 60) }
#[macro_export] macro_rules! info { ($($a:tt)*) => { $crate::log::line("info ", &format!($($a)*)) } }
#[macro_export] macro_rules! warn { ($($a:tt)*) => { $crate::log::line("WARN ", &format!($($a)*)) } }
