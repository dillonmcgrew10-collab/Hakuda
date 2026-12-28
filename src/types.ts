export type Support = 'supported' | 'experimental' | 'unsupported' | 'unknown'
export type Mode = 'disk' | 'dfu' | 'usb'
export interface FirmwareState { kind: 'ember' | 'other' | 'none'; version: string | null; sha256: string | null; known: boolean; previous: string | null; last_run: string | null }
export interface Device {
  key: string; mode: Mode; drive: string | null; profile: string | null; model: string; generation: string; support: Support; note: string
  hardware: string | null; usb_id: string; capacity: number | null; free: number | null; filesystem: string | null
  firmware: FirmwareState | null; songs: number | null; battery: string | null; simulated: boolean; problems: string[]; interrupted: boolean
}
export interface Package { id: string; from: string; ran: boolean; removable: boolean; version: string; status: 'confirmed' | 'simulator' | 'imported'; summary: string; profile: string; sha256: string; size: number; codecs: number; ok: boolean; problem: string | null }
export interface Track {
  id: number; title: string; artist: string; album: string; album_artist: string; genre: string; year: number | null; track: number | null
  seconds: number; bitrate: number; size: number; path: string; has_art: boolean; art_rev: number; added: number; source: string; licence: string; missing: string[]; duplicate: boolean; broken: string | null
}
export type JobState = 'waiting' | 'working' | 'done' | 'failed' | 'cancelled'
export interface Job { id: number; name: string; kind: 'file' | 'link' | 'inbox' | 'free'; free: string | null; state: JobState; progress: number | null; step: string; error: string | null; track_id: number | null }
export interface QueueState { paused: boolean; jobs: Job[] }
export interface LinkInfo { kind: 'youtube' | 'direct'; url: string; title: string; author: string; thumbnail: string | null; seconds: number | null; size: number | null; allowed: boolean; reason: string }
export interface TagEdit { title: string; artist: string; album: string; album_artist: string; genre: string; year: number | null; track: number | null; art_path?: string | null; remove_art?: boolean }
export interface PlanItem { track_id: number; title: string; artist: string; size: number; dest: string; why: string }
export interface DeviceSong { path: string; title: string; artist: string; size: number; in_library: boolean; indexed: boolean }
export interface SyncPlan { add: PlanItem[]; update: PlanItem[]; present: number; device_songs: DeviceSong[]; need: number; free: number; reserve: number; fits: boolean; pending_check: number; lists: { items: ListItem[]; waiting: boolean; too_many: boolean } }
/** a playlist, seen from both sides. No id: only the iPod has it so far. Id 0: the loved songs */
export interface ListItem { id: number | null; name: string; wanted: boolean; songs: number; needs: number[]; only_there: string[]; added: number; taken: number; write: boolean; state: 'new' | 'from_ipod' | 'deleted_there' | 'remove' | 'same' | 'changed' | 'off' }
export interface SyncReport { copied: number; removed: number; failed: { title: string; error: string }[]; bytes: number; cancelled: boolean; state: string; lists: { written: number; removed: number; from_ipod: string[]; notes: string[]; failed: string[] } }
export interface IndexCheck { found: boolean; reason: string | null; tracks: number; recognised: number; waiting: { title: string; path: string }[] }
export interface Progress { task: string; step: string; done: number; total: number; unit: 'bytes' | 'steps' }
export interface Activity { id: number; at: number; kind: 'firmware' | 'music' | 'sync' | 'device' | 'app'; text: string; ok: boolean }
export interface Settings {
  startup_animation: boolean; simple_mode: boolean; companion: boolean; companion_voice: boolean; companion_roams: boolean; companion_talk: 'quiet' | 'some' | 'lots'; companion_memory: boolean; music_visuals: 'off' | 'calm' | 'full'; crossfade: number; notifications: boolean; start_section: string
  inbox_dir: string; inbox_on: boolean; music_dir: string; bitrate: number; art_size: number; title_from_name: boolean; auto_organise: boolean
  auto_sync: boolean; duplicates: 'skip' | 'ask'; reserve_mb: number; device_folder: string
  firmware_dir: string; backup_dir: string; offer_simulator_builds: boolean; find_packages: boolean; look_for_updates: boolean; backup_settings: boolean
}
export type Look = 'tide' | 'drops' | 'dots' | 'rings' | 'letter' | 'own'
export interface Playlist { id: number; name: string; about: string; accent: string; look: Look; theme: '' | 'calm' | 'wild'; rev: number; created: number; changed: number; played: number; tracks: number[] }
export interface PlaylistChange { name?: string; about?: string; accent?: string; look?: Look; theme?: string; picture?: string }
export interface MusicState { playlists: Playlist[]; loved: number[]; plays: { track: number; at: number; times: number }[]; player: unknown; searches: string[] }
export interface AppInfo { version: string; ffmpeg: string | null; dfu_tool: boolean; data_dir: string; log_file: string; os: string; simulated: boolean }
export interface InstallReport { version: string; replaced: string | null; verified_files: number; backup: string | null; bootloader_seen: boolean }
export interface DfuState { present: boolean; count: number }
export interface FreeSong { id: string; title: string; artist: string; album: string; release: string; seconds: number | null; right: 'public' | 'share' | 'personal'; licence: string; says: string; in_library: boolean; of: number }
export interface FreeFound { songs: FreeSong[]; releases: number; page: number; more: boolean; unread: number }
export interface Offer { version: string; short: string; news: string[]; size: number }
export interface UpdateState { version: string; offer: Offer | null; ember: Offer | null; looked: number | null; listed: boolean; said?: { text: string; bad: boolean } | null }
export interface Updating { step: string; done: number; total: number }

/** what was really measured from the sound of a song. tempo is null when there is no clear beat */
export interface Heard { tempo: number | null; beat: number; first: number; loud: number; range: number; bass: number; bright: number; busy: number; energy: number; intro: number }
/** what Sumi thinks of a song. `ears`: she heard it, and did not only read the label */
export interface Review { score: number; title: string; text: string; like: string; but: string | null; ears: boolean; plays: number; was?: number; at: number }
export interface SumiNotes { heard: Record<number, Heard>; reviews: Record<number, Review>; mind: unknown }
