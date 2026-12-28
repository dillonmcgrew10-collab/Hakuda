//! Sumi's ears. A song is decoded once and really measured: how loud, how much it breathes, bass, brightness, how busy, and the tempo.
//! Nothing in here is guessed from names. What cannot be told from the sound is left out (`tempo` is None when there is no clear beat).
use crate::{engine::Engine, library, log::now, Res, Say};
use rusqlite::{params, Connection, OptionalExtension}; use serde::{Deserialize, Serialize};
use std::{collections::HashMap, path::Path};
/// raise it when the measuring changes: old results are then made again
pub const VERSION: i64 = 1; const RATE: f64 = 22050.; const N: usize = 1024; const HOP: usize = 512;
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Heard { /** beats a minute */ pub tempo: Option<f64>, /** 0..1, how clear the beat is */ pub beat: f64, /** seconds of the first beat, for dancing */ pub first: f64, /** dB below full scale */ pub loud: f64, /** dB between its quiet and its loud parts */ pub range: f64, /** share of the power under 150 Hz */ pub bass: f64, /** Hz, the middle of the sound */ pub bright: f64, /** new sounds a second */ pub busy: f64, /** 0..1, all of it together */ pub energy: f64, /** seconds until it gets going */ pub intro: f64 }
pub fn prepare(c: &Connection) -> Res<()> { c.execute_batch("CREATE TABLE IF NOT EXISTS heard(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, sound TEXT NOT NULL, version INTEGER NOT NULL, facts TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reviews(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, at INTEGER NOT NULL, review TEXT NOT NULL);").say("Sumi's notes could not be prepared") }

struct Fft { cos: Vec<f32>, sin: Vec<f32>, rev: Vec<usize>, win: Vec<f32> }
impl Fft {
    fn new() -> Fft { let b = N.trailing_zeros(); let t = std::f32::consts::TAU / N as f32; Fft { cos: (0..N / 2).map(|i| (i as f32 * t).cos()).collect(), sin: (0..N / 2).map(|i| -(i as f32 * t).sin()).collect(), rev: (0..N).map(|i| i.reverse_bits() >> (usize::BITS - b)).collect(), win: (0..N).map(|i| 0.5 - 0.5 * (i as f32 * t).cos()).collect() } }
    /// power of each band
    fn power(&self, x: &[f32], out: &mut [f32]) {
        let mut re = [0f32; N]; let mut im = [0f32; N]; for i in 0..N { re[self.rev[i]] = x[i] * self.win[i]; } let mut len = 2;
        while len <= N { let (h, st) = (len / 2, N / len); for s in (0..N).step_by(len) { for k in 0..h { let (c, d) = (self.cos[k * st], self.sin[k * st]); let (a, b) = (s + k, s + k + h); let (r, i) = (re[b] * c - im[b] * d, re[b] * d + im[b] * c); re[b] = re[a] - r; im[b] = im[a] - i; re[a] += r; im[a] += i; } } len *= 2; }
        for k in 0..N / 2 { out[k] = re[k] * re[k] + im[k] * im[k]; }
    }
}
fn part(v: &[f32], q: f64) -> f64 { if v.is_empty() { return 0.; } let mut s = v.to_vec(); s.sort_by(|a, b| a.total_cmp(b)); s[((s.len() - 1) as f64 * q) as usize] as f64 }
/// `x`: one channel at 22,050 a second
pub fn measure(x: &[f32]) -> Option<Heard> {
    if x.len() < N * 8 { return None; } let f = Fft::new(); let mut p = vec![0f32; N / 2]; let mut old = vec![0f32; N / 2]; let (mut flux, mut db) = (vec![], vec![]); let (mut low, mut all, mut mid) = (0f64, 0f64, 0f64); let hz = RATE / N as f64;
    for w in x.windows(N).step_by(HOP) {
        f.power(w, &mut p); let e: f32 = p.iter().sum(); let rms = (w.iter().map(|s| s * s).sum::<f32>() / N as f32).sqrt(); db.push(20. * rms.max(1e-5).log10());
        let mut up = 0f32; for k in 1..N / 2 { let l = (1. + 1000. * p[k].sqrt() / N as f32).ln(); up += (l - old[k]).max(0.); old[k] = l; } flux.push(up / N as f32 * 2.);
        if rms > 1e-3 { let q = p.iter().enumerate().skip(1); let mut m = 0f64; for (k, v) in q { let h = k as f64 * hz; m += h * *v as f64; if h < 150. { low += *v as f64; } } mid += m; all += e as f64; }
    }
    if all <= 0. { return None; } let (bass, bright) = (low / all, mid / all); let sound: Vec<f32> = db.iter().copied().filter(|d| *d > -60.).collect(); if sound.is_empty() { return None; }
    let loud = 10. * (sound.iter().map(|d| 10f64.powf(*d as f64 / 10.)).sum::<f64>() / sound.len() as f64).log10(); let range = part(&sound, 0.95) - part(&sound, 0.10);
    // sudden rises only: what is above the neighbourhood
    let fps = RATE / HOP as f64; let r = 8usize; let on: Vec<f32> = (0..flux.len()).map(|i| { let a = i.saturating_sub(r); let b = (i + r + 1).min(flux.len()); (flux[i] - flux[a..b].iter().sum::<f32>() / (b - a) as f32).max(0.) }).collect();
    let top = part(&on, 0.98) as f32; let hits = (1..on.len() - 1).filter(|&i| on[i] > top * 0.35 && on[i] > 0.012 && on[i] >= on[i - 1] && on[i] > on[i + 1]).count(); let secs = x.len() as f64 / RATE; let busy = hits as f64 / secs;
    let (tempo, beat, first) = pulse(&on, fps, hits); let (peak, quiet) = (part(&sound, 0.9), 14.); let intro = db.windows(20).position(|w| w.iter().sum::<f32>() as f64 / 20. > peak - quiet).unwrap_or(0) as f64 / fps;
    let u = |v: f64, a: f64, b: f64| ((v - a) / (b - a)).clamp(0., 1.); let energy = 0.42 * u(loud, -26., -9.) + 0.26 * u(busy, 0.6, 6.) + 0.16 * u(bright, 700., 3200.) + 0.16 * tempo.map(|t| u(t, 70., 160.)).unwrap_or(0.2);
    Some(Heard { tempo: tempo.map(|t| (t * 10.).round() / 10.), beat: r2(beat), first: r2(first), loud: r2(loud), range: r2(range), bass: r2(bass), bright: bright.round(), busy: r2(busy), energy: r2(energy), intro: r2(intro) })
}
fn r2(v: f64) -> f64 { (v * 100.).round() / 100. }
/// The distance at which the hits repeat best, with a leaning to what people tap along to
fn pulse(on: &[f32], fps: f64, hits: usize) -> (Option<f64>, f64, f64) {
    if hits < 8 || on.len() < (fps * 6.) as usize { return (None, 0., 0.); } let on = &on[..on.len().min((fps * 240.) as usize)]; let mean = on.iter().sum::<f32>() / on.len() as f32; let v: Vec<f32> = on.iter().map(|x| x - mean).collect(); let e: f64 = v.iter().map(|x| (x * x) as f64).sum::<f64>() / v.len() as f64; if e <= 0. { return (None, 0., 0.); }
    let ac = |lag: f64| -> f64 { let (i, f) = (lag as usize, lag.fract()); let g = |l: usize| -> f64 { if l >= v.len() { return 0.; } v[l..].iter().zip(&v).map(|(a, b)| (a * b) as f64).sum::<f64>() / (v.len() - l) as f64 }; (g(i) * (1. - f) + g(i + 1) * f) / e };
    let most = (fps * 60. / 55. * 4.) as usize + 3; let t: Vec<f64> = (0..most).map(|l| ac(l as f64)).collect(); let at = |l: f64| { let i = l as usize; if i + 1 >= t.len() { 0. } else { t[i] * (1. - l.fract()) + t[i + 1] * l.fract() } };
    let mut best = (0f64, 0f64, 0f64); let mut bpm = 55.; while bpm <= 200. { let l = fps * 60. / bpm; let near = |x: f64| [x - 0.5, x, x + 0.5].iter().map(|x| at(*x)).fold(f64::MIN, f64::max); let raw = (near(l) + 0.7 * near(2. * l) + 0.5 * near(3. * l) + 0.5 * near(4. * l)) / 2.7; let lean = (-0.5 * ((bpm / 118f64).log2() / 0.75).powi(2)).exp(); if raw * lean > best.0 { best = (raw * lean, bpm, raw); } bpm += 0.5; }
    let clear = best.2.clamp(0., 1.); if clear < 0.12 { return (None, clear, 0.); }
    // finer over many beats, then where the first one falls
    let (mut fine, mut b) = (best.1, f64::MIN); let mut c = best.1 - 1.5; while c <= best.1 + 1.5 { let l = fps * 60. / c; let s: f64 = [4., 8., 12., 16.].iter().map(|k| ac(l * k)).sum(); if s > b { b = s; fine = c; } c += 0.1; }
    let l = fps * 60. / fine; let phase = (0..l as usize).map(|p| { let mut s = 0f64; let mut q = p as f64; while (q as usize) < on.len().min((fps * 60.) as usize) { s += on[q as usize] as f64; q += l; } (s, p) }).max_by(|a, b| a.0.total_cmp(&b.0)).map(|x| x.1).unwrap_or(0); (Some(fine), clear, (phase as f64 + 1.) / fps)
}
fn known(c: &Connection, id: i64, sound: &str) -> Option<Heard> { c.query_row("SELECT facts FROM heard WHERE track_id=? AND sound=? AND version=?", params![id, sound, VERSION], |r| r.get::<_, String>(0)).optional().ok().flatten().and_then(|s| serde_json::from_str(&s).ok()) }
/// listens to a song, once
pub fn hear(e: &Engine, id: i64) -> Res<Option<Heard>> {
    let t = library::one(&e.db(), id)?; if let Some(h) = known(&e.db(), id, &t.audio_hash) { return Ok(Some(h)); } if !Path::new(&t.path).is_file() { return Err("The file of this song is missing.".into()); }
    let x = e.tool()?.samples(Path::new(&t.path), RATE as u32, 60 * 20)?; let h = measure(&x); if let Some(h) = &h { let _ = e.db().execute("INSERT OR REPLACE INTO heard VALUES(?,?,?,?)", params![id, t.audio_hash, VERSION, serde_json::to_string(h).unwrap()]); } Ok(h)
}
#[derive(Serialize)] pub struct Notes { pub heard: HashMap<i64, Heard>, pub reviews: HashMap<i64, serde_json::Value>, pub mind: Option<serde_json::Value> }
pub fn notes(c: &Connection) -> Res<Notes> {
    let bad = "Sumi's notes could not be read"; let two = |q: &str| -> rusqlite::Result<Vec<(i64, String)>> { c.prepare(q)?.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect() };
    Ok(Notes { heard: two(&format!("SELECT h.track_id,h.facts FROM heard h JOIN tracks t ON t.id=h.track_id AND t.audio_hash=h.sound WHERE h.version={VERSION}")).say(bad)?.into_iter().filter_map(|(i, s)| Some((i, serde_json::from_str(&s).ok()?))).collect(), reviews: two("SELECT track_id,review FROM reviews").say(bad)?.into_iter().filter_map(|(i, s)| Some((i, serde_json::from_str(&s).ok()?))).collect(), mind: crate::music::kept(c, "sumi").and_then(|s| serde_json::from_str(&s).ok()) })
}
pub fn review(c: &Connection, id: i64, v: &serde_json::Value) -> Res<()> { let s = v.to_string(); if s.len() > 4000 { return Err("That is too long for a review.".into()); } c.execute("INSERT OR REPLACE INTO reviews SELECT id,?,? FROM tracks WHERE id=?", params![now(), s, id]).say("The review could not be kept")?; Ok(()) }
/// everything she knows about her human. What was measured from the sound says nothing about anybody and stays
pub fn forget(c: &Connection) -> Res<()> { c.execute_batch("DELETE FROM reviews; DELETE FROM kept WHERE key='sumi';").say("Sumi could not forget") }
#[cfg(test)] mod tests { use super::*;
    fn clicks(bpm: f64, secs: f64, more: impl Fn(f64) -> f64) -> Vec<f32> { let every = 60. / bpm; (0..(secs * RATE) as usize).map(|i| { let t = i as f64 / RATE; let p = (t - 0.2).rem_euclid(every); let hit = if t >= 0.2 { (-p * 45.).exp() * (p * 6283. * 0.9).sin() * 0.7 } else { 0. }; (hit + more(t)) as f32 }).collect() }
    #[test] fn finds_the_beat() { for b in [72., 90., 100., 118., 128., 140., 174.] { let h = measure(&clicks(b, 40., |_| 0.)).unwrap(); let t = h.tempo.unwrap(); assert!((t - b).abs() < 1.5 || (t * 2. - b).abs() < 1.5 && b > 150. , "{b} heard as {t}"); assert!(h.beat > 0.3, "{h:?}"); let off = (h.first - 0.2).rem_euclid(60. / t); assert!(off < 0.08 || 60. / t - off < 0.08, "{b}: first beat {}", h.first); } }
    #[test] fn does_not_invent_one() { let hum = |t: f64| (t * 6.283 * 220.).sin() * 0.3; let h = measure(&(0..(20. * RATE) as usize).map(|i| hum(i as f64 / RATE) as f32).collect::<Vec<_>>()).unwrap(); assert_eq!(h.tempo, None, "{h:?}"); assert!(measure(&vec![0.; 100_000]).is_none() && measure(&[0.1; 50]).is_none()); let mut s = 1u32; let noise: Vec<f32> = (0..(20. * RATE) as usize).map(|_| { s ^= s << 13; s ^= s >> 17; s ^= s << 5; (s as f32 / u32::MAX as f32 - 0.5) * 0.4 }).collect(); let h = measure(&noise).unwrap(); assert!(h.tempo.is_none() || h.beat < 0.2, "{h:?}"); }
    #[test] fn tells_sounds_apart() {
        let tone = |hz: f64, a: f64| -> Vec<f32> { (0..(12. * RATE) as usize).map(|i| ((i as f64 / RATE * hz * 6.28318).sin() * a) as f32).collect() }; let (lo, hi) = (measure(&tone(70., 0.5)).unwrap(), measure(&tone(4000., 0.5)).unwrap()); assert!(lo.bass > 0.9 && hi.bass < 0.05 && hi.bright > 3500. && lo.bright < 200., "{lo:?} {hi:?}");
        assert!((lo.loud - -9.03).abs() < 0.3, "{}", lo.loud); assert!(measure(&tone(440., 0.05)).unwrap().loud < -28.); let swell: Vec<f32> = tone(440., 1.).iter().enumerate().map(|(i, s)| s * if (i as f64 / RATE) < 6. { 0.03 } else { 0.7 }).collect(); let h = measure(&swell).unwrap(); assert!(h.range > 20. && (h.intro - 6.).abs() < 0.6, "{h:?}"); let calm = measure(&tone(300., 0.04)).unwrap(); let wild = measure(&clicks(150., 20., |t| (t * 6.283 * 90.).sin() * 0.4 + (t * 6.283 * 2900.).sin() * 0.25)).unwrap(); assert!(wild.energy > calm.energy + 0.35, "{} {}", wild.energy, calm.energy); }
}
