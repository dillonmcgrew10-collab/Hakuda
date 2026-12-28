#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! The window. Every command hands its work to ember-core and returns either a value or a plain sentence.
use ember_core::{listen, lists, activity, device::{self, Device}, dfu, engine::Engine, firmware, inbox, free, library, link, music, profiles, queue, settings::Settings, sync, update, Res};
use std::{path::PathBuf, sync::Arc};
use tauri::{Emitter, Manager, State};
type E<'a> = State<'a, Arc<Engine>>;
/// off the window's thread, so it never freezes
async fn go<T: Send + 'static>(e: E<'_>, f: impl FnOnce(&Engine) -> Res<T> + Send + 'static) -> Res<T> { let e = e.inner().clone(); tauri::async_runtime::spawn_blocking(move || f(&e)).await.map_err(|x| { ember_core::warn!("a task ended badly: {x}"); "Something unexpected went wrong. The log has the details.".to_string() })? }
#[derive(serde::Serialize)] struct Info { version: String, ffmpeg: Option<String>, dfu_tool: bool, data_dir: String, log_file: String, os: &'static str, simulated: bool }
#[tauri::command] async fn app_info(e: E<'_>) -> Res<Info> { go(e, |e| Ok(Info { version: env!("CARGO_PKG_VERSION").into(), ffmpeg: e.tool().ok().and_then(|t| t.version()), dfu_tool: dfu::available(e), data_dir: e.data.to_string_lossy().into(), log_file: ember_core::log::path().unwrap_or_default().to_string_lossy().into(), os: std::env::consts::OS, simulated: cfg!(feature = "sim") })).await }
/// a song of the library, for listening to it in the window
#[tauri::command] async fn song(e: E<'_>, id: i64) -> Res<tauri::ipc::Response> { go(e, move |e| { let t = library::one(&e.db(), id)?; std::fs::read(&t.path).map(tauri::ipc::Response::new).map_err(|_| "The file of this song is missing.".into()) }).await }
#[tauri::command] async fn music_state(e: E<'_>) -> Res<music::State> { go(e, |e| music::state(&e.db())).await }
#[tauri::command] async fn playlist_save(e: E<'_>, id: Option<i64>, change: music::Change, tracks: Vec<i64>) -> Res<music::Playlist> { go(e, move |e| music::save(e, id, &change, &tracks)).await }
#[tauri::command] async fn playlist_arrange(e: E<'_>, id: i64, tracks: Vec<i64>) -> Res<music::Playlist> { go(e, move |e| music::arrange(e, id, &tracks)).await }
#[tauri::command] async fn playlist_copy(e: E<'_>, id: i64) -> Res<music::Playlist> { go(e, move |e| music::copy(e, id)).await }
#[tauri::command] async fn playlist_away(e: E<'_>, id: i64, away: bool) -> Res<()> { go(e, move |e| music::put_away(e, id, away)).await }
#[tauri::command] async fn love(e: E<'_>, id: i64, on: bool) -> Res<()> { go(e, move |e| music::love(&e.db(), id, on)).await }
#[tauri::command] async fn played(e: E<'_>, id: i64, list: Option<i64>) -> Res<()> { go(e, move |e| music::played(&e.db(), id, list)).await }
#[tauri::command] async fn hear(e: E<'_>, id: i64) -> Res<Option<listen::Heard>> { go(e, move |e| listen::hear(e, id)).await }
#[tauri::command] async fn sumi_notes(e: E<'_>) -> Res<listen::Notes> { go(e, |e| listen::notes(&e.db())).await }
#[tauri::command] async fn sumi_review(e: E<'_>, id: i64, review: serde_json::Value) -> Res<()> { go(e, move |e| listen::review(&e.db(), id, &review)).await }
#[tauri::command] async fn sumi_forget(e: E<'_>) -> Res<()> { go(e, |e| listen::forget(&e.db())).await }
#[tauri::command] async fn keep(e: E<'_>, key: String, value: serde_json::Value) -> Res<()> { go(e, move |e| music::keep(&e.db(), &key, &value)).await }
#[tauri::command] fn get_settings(e: E) -> Settings { e.settings() }
#[tauri::command] async fn set_settings(e: E<'_>, settings: Settings) -> Res<Settings> { go(e, |e| e.set_settings(settings)).await }
#[tauri::command] fn devices(e: E) -> Vec<Device> { e.devices() }
#[tauri::command] async fn refresh_devices(e: E<'_>) -> Res<Vec<Device>> { go(e, |e| Ok(e.rescan())).await }
#[tauri::command] fn profile_list() -> Vec<profiles::ProfileView> { profiles::views() }
#[tauri::command] async fn eject(e: E<'_>, key: String) -> Res<()> { go(e, move |e| e.eject(&key)).await }
#[tauri::command] async fn index_check(e: E<'_>, key: String) -> Res<sync::Check> { go(e, move |e| { let d = e.fresh(&key)?; sync::check(e, &d) }).await }
#[tauri::command] async fn packages(e: E<'_>) -> Res<Vec<firmware::Package>> { go(e, |e| Ok(firmware::packages(e))).await }
#[tauri::command] async fn import_package(e: E<'_>, path: PathBuf) -> Res<firmware::Package> { go(e, move |e| firmware::import(e, &path)).await }
#[tauri::command] async fn install(e: E<'_>, key: String, which: String) -> Res<firmware::Report> { go(e, move |e| firmware::install(e, &key, &which)).await }
#[tauri::command] async fn forget_package(e: E<'_>, id: String) -> Res<()> { go(e, move |e| firmware::forget(e, &id)).await }
#[tauri::command] async fn find_packages(e: E<'_>) -> Res<usize> { go(e, |e| { e.looked.lock().unwrap().clear(); let n = firmware::look(e); if let Some(p) = n.first() { e.emit("notice", &serde_json::json!({"text": format!("EMBER {} was found and is ready.", p.version), "bad": false})); } Ok(n.len()) }).await }
#[tauri::command] async fn rollback(e: E<'_>, key: String) -> Res<String> { go(e, move |e| firmware::rollback(e, &key)).await }
#[tauri::command] async fn verify_firmware(e: E<'_>, key: String) -> Res<String> { go(e, move |e| firmware::verify(e, &key)).await }
#[tauri::command] async fn dfu_state(e: E<'_>) -> Res<dfu::State> { go(e, |e| Ok(dfu::state(e))).await }
#[tauri::command] async fn dfu_send(e: E<'_>, action: String, confirm: String, nano3g: bool) -> Res<String> { go(e, move |e| dfu::send(e, &action, &confirm, nano3g)).await }
#[tauri::command] async fn tracks(e: E<'_>) -> Res<Vec<library::Track>> { go(e, |e| library::all(&e.db())).await }
#[tauri::command] async fn edit_tags(e: E<'_>, ids: Vec<i64>, tags: library::Edit, only: Vec<String>) -> Res<()> { go(e, move |e| library::edit(e, &ids, &tags, &only)).await }
#[tauri::command] async fn remove_tracks(e: E<'_>, ids: Vec<i64>) -> Res<()> { go(e, move |e| library::remove(e, &ids)).await }
#[tauri::command] async fn check_library(e: E<'_>) -> Res<library::Checked> { go(e, library::check).await }
#[tauri::command] async fn add_files(e: E<'_>, paths: Vec<PathBuf>) -> Res<usize> { go(e, move |e| Ok(e.queue.add(e, queue::collect(&paths)))).await }
#[tauri::command] async fn link_info(e: E<'_>, url: String) -> Res<link::Info> { go(e, move |_| link::info(&url)).await }
#[tauri::command] async fn add_link(e: E<'_>, url: String, rights: bool) -> Res<()> { go(e, move |e| { if !rights { return Err("Confirm first that you may download this file.".into()); } if link::video(&url)?.is_some() { return Err("YouTube does not allow this.".into()); } e.queue.add(e, vec![queue::What::Link(url)]); Ok(()) }).await }
#[tauri::command] async fn add_for_link(e: E<'_>, path: PathBuf, link: link::Info) -> Res<()> { go(e, move |e| { e.queue.add(e, vec![queue::What::Named(path, link)]); Ok(()) }).await }
#[tauri::command] async fn free_search(e: E<'_>, q: String, page: u32) -> Res<free::Found> { go(e, move |e| { let mut f = free::search(&e.shown, &q, page)?; library::mark(&e.db(), &mut f.songs); Ok(f) }).await }
/// `whole`: every song of that release. Only what a search has shown can be asked for.
#[tauri::command] async fn free_add(e: E<'_>, id: String, whole: bool) -> Res<usize> { go(e, move |e| { let s = e.shown.get(&id).ok_or("That song is no longer in the list. Search again.")?; let mut l = if whole { e.shown.release(&s.release) } else { vec![s] }; library::mark(&e.db(), &mut l); let busy: Vec<String> = e.queue.get().jobs.into_iter().filter(|j| matches!(j.state, "waiting" | "working")).filter_map(|j| j.free).collect(); let l: Vec<_> = l.into_iter().filter(|s| !s.in_library && !busy.contains(&s.id)).map(queue::What::Free).collect(); Ok(if l.is_empty() { 0 } else { e.queue.add(e, l) }) }).await }
#[tauri::command] async fn look_in_inbox(e: E<'_>) -> Res<usize> { go(e, |e| { inbox::look(e); std::thread::sleep(std::time::Duration::from_millis(700)); Ok(inbox::look(e)) }).await }
#[tauri::command] fn queue_state(e: E) -> queue::State { e.queue.get() }
#[tauri::command] fn queue_act(e: E, action: String, id: Option<u64>) -> Res<()> { e.queue.act(&e, &action, id) }
#[tauri::command] async fn playlist_ipod(e: E<'_>, key: String, id: i64, on: bool) -> Res<()> { go(e, move |e| lists::want(e, &key, id, on)).await }
#[tauri::command] async fn songs_from_ipod(e: E<'_>, key: String, paths: Vec<String>) -> Res<usize> { go(e, move |e| sync::fetch(e, &key, &paths)).await }
#[tauri::command] async fn sync_plan(e: E<'_>, key: String) -> Res<sync::Plan> { go(e, move |e| { let d = e.fresh(&key)?; sync::plan(e, &d) }).await }
#[tauri::command] async fn sync_run(e: E<'_>, key: String, add: Vec<i64>, remove: Vec<String>, confirm_remove: bool) -> Res<sync::Report> { go(e, move |e| sync::run(e, &key, &add, &remove, confirm_remove)).await }
#[tauri::command] async fn update_state(e: E<'_>) -> Res<update::State> { go(e, |e| Ok(update::State { said: update::said(e), ..update::state(e) })).await }
#[tauri::command] async fn update_look(e: E<'_>) -> Res<update::State> { go(e, |e| { update::look(e)?; Ok(update::state(e)) }).await }
/// downloads, checks and starts the installer. After that this program has to end, so that its files can be replaced
#[tauri::command] async fn update_run(app: tauri::AppHandle, e: E<'_>) -> Res<()> { go(e, update::run).await?; app.exit(0); Ok(()) }
#[tauri::command] async fn update_ember(e: E<'_>, version: String) -> Res<firmware::Package> { go(e, move |e| update::ember(e, &version)).await }
#[tauri::command] fn update_stop(e: E) { e.update.stop.store(true, std::sync::atomic::Ordering::Relaxed) }
#[tauri::command] fn cancel_sync(e: E) { e.cancel.store(true, std::sync::atomic::Ordering::Relaxed) }
#[tauri::command] async fn activity_list(e: E<'_>) -> Res<Vec<activity::Activity>> { go(e, |e| Ok(activity::list(&e.db()))).await }
#[tauri::command] async fn open_path(app: tauri::AppHandle, e: E<'_>, what: String) -> Res<()> { use tauri_plugin_opener::OpenerExt; let s = e.settings(); let p = match what.as_str() { "music" => s.music_dir, "inbox" => s.inbox_dir, "logs" => e.data.join("logs"), "backups" => s.backup_dir, "licenses" => e.resources.join("licenses"), _ => return Err("Unknown folder".into()) }; let _ = std::fs::create_dir_all(&p); app.opener().open_path(p.to_string_lossy(), None::<&str>).map_err(|x| format!("The folder could not be opened ({x})")) }
#[cfg(windows)] fn tell(t: &str) { #[link(name = "user32")] extern "system" { fn MessageBoxW(h: *mut std::ffi::c_void, t: *const u16, c: *const u16, k: u32) -> i32; } let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>(); unsafe { MessageBoxW(std::ptr::null_mut(), w(t).as_ptr(), w("EMBER DESKTOP").as_ptr(), 0x10); } }
#[cfg(not(windows))] fn tell(_: &str) {}
fn main() {
    let hook = std::panic::take_hook(); std::panic::set_hook(Box::new(move |p| { ember_core::warn!("PANIC {p}"); hook(p) }));
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.set_focus(); }))
        .plugin(tauri_plugin_dialog::init()).plugin(tauri_plugin_notification::init()).plugin(tauri_plugin_opener::init())
        .register_asynchronous_uri_scheme_protocol("art", |ctx, req, out| { let e = ctx.app_handle().state::<Arc<Engine>>().inner().clone(); let p = req.uri().path().trim_start_matches('/').to_string(); std::thread::spawn(move || { let mut n = p.trim_start_matches('p').split('-').map_while(|x| x.parse::<i64>().ok()); let b = n.next().and_then(|i| if p.starts_with('p') { music::cover(&e, i, n.next()?) } else { library::art(&e, i) }); let r = tauri::http::Response::builder(); out.respond(match b { Some(b) => r.header("Content-Type", "image/jpeg").header("Cache-Control", "max-age=31536000").header("Access-Control-Allow-Origin", "*").body(b), None => r.status(404).body(vec![]) }.unwrap()) }); })
        .setup(|app| {
            let h = app.handle().clone(); let p = app.path(); let data = std::env::var_os("EMBER_DESKTOP_DATA").map(PathBuf::from).unwrap_or(p.app_local_data_dir()?); let res = [p.resource_dir()?.join("resources"), PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources")].into_iter().find(|d| d.join("firmware").is_dir()).unwrap_or_default(); let music = p.audio_dir().unwrap_or_else(|_| data.clone());
            let downloads = std::env::var_os("EMBER_DESKTOP_DOWNLOADS").map(PathBuf::from).or_else(|| p.download_dir().ok()).unwrap_or_default(); let e = Engine::new(data, res, music, downloads, device::port(), Box::new(move |n, v| { let _ = h.emit(n, v.clone()); if n == "notice" { let on = h.try_state::<Arc<Engine>>().map(|e| e.settings().notifications).unwrap_or(false); let hidden = h.get_webview_window("main").map(|w| !w.is_focused().unwrap_or(true)).unwrap_or(false); if on && hidden { use tauri_plugin_notification::NotificationExt; let _ = h.notification().builder().title("EMBER DESKTOP").body(v["text"].as_str().unwrap_or("")).show(); } } }))?;
            app.manage(e.clone()); e.start(); Ok(())
        })
        .on_window_event(|w, ev| if let tauri::WindowEvent::CloseRequested { api, .. } = ev { let e = w.state::<Arc<Engine>>(); if e.is_busy() { api.prevent_close(); let _ = w.emit("notice", serde_json::json!({"text":"Still working on the iPod. Wait until it is finished, or stop it first.","bad":true})); } })
        .invoke_handler(tauri::generate_handler![app_info, get_settings, set_settings, devices, refresh_devices, profile_list, eject, index_check, packages, import_package, forget_package, find_packages, install, rollback, verify_firmware, dfu_state, dfu_send, song, music_state, playlist_save, playlist_arrange, playlist_copy, playlist_away, playlist_ipod, songs_from_ipod, love, played, keep, hear, sumi_notes, sumi_review, sumi_forget, tracks, edit_tags, remove_tracks, check_library, add_files, link_info, add_link, add_for_link, free_search, free_add, look_in_inbox, queue_state, queue_act, sync_plan, sync_run, cancel_sync, update_state, update_look, update_run, update_ember, update_stop, activity_list, open_path])
        .build(tauri::generate_context!());
    match app { Ok(a) => a.run(|_, _| {}), Err(x) => { ember_core::warn!("could not start: {x}"); eprintln!("{x}"); tell(&format!("EMBER DESKTOP could not start.\n\n{x}\n\nIf this mentions WebView2, install the Microsoft Edge WebView2 Runtime from microsoft.com and try again.")); std::process::exit(1) } }
}
