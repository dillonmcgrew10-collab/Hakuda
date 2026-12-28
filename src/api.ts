import { invoke as tauri, convertFileSrc } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open as pick } from '@tauri-apps/plugin-dialog'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import type * as T from './types'

// Pictures for design review only. Vite removes this branch from production builds.
const demo = import.meta.env.DEV && !('__TAURI_INTERNALS__' in window) ? await import('./demo') : null
async function invoke<R>(cmd: string, args?: Record<string, unknown>): Promise<R> {
  if (demo) return demo.answer(cmd, args) as R
  return tauri<R>(cmd, args)
}
export const on = <P,>(ev: string, f: (p: P) => void) => {
  if (demo) return () => {}
  const u = listen<P>(ev, e => f(e.payload)); return () => { u.then(x => x()) }
}
/** music dropped anywhere on the window */
export const onDrop = (f: (paths: string[]) => void) => { if (demo) return () => {}; const u = getCurrentWebview().onDragDropEvent(e => { if (e.payload.type === 'drop' && e.payload.paths.length) f(e.payload.paths) }); return () => { u.then(x => x()) } }
export const chooseFiles = async (name: string, extensions: string[], multiple = true): Promise<string[]> => { const r = await pick({ multiple, filters: [{ name, extensions }] }); return r === null ? [] : Array.isArray(r) ? r : [r] }
export const chooseFolder = async (at?: string): Promise<string | null> => (await pick({ directory: true, defaultPath: at })) as string | null
export const artUrl = (t: T.Track) => demo ? '' : convertFileSrc(`${t.id}-${t.art_rev}`, 'art')
export const coverUrl = (p: T.Playlist) => demo ? '' : convertFileSrc(`p${p.id}-${p.rev}`, 'art')
export const api = {
  info: () => invoke<T.AppInfo>('app_info'),
  settings: () => invoke<T.Settings>('get_settings'),
  saveSettings: (settings: T.Settings) => invoke<T.Settings>('set_settings', { settings }),
  devices: () => invoke<T.Device[]>('devices'),
  refreshDevices: () => invoke<T.Device[]>('refresh_devices'),
  profiles: () => invoke<{ id: string; model: string; generation: string; support: T.Support; note: string }[]>('profile_list'),
  eject: (key: string) => invoke<void>('eject', { key }),
  indexCheck: (key: string) => invoke<T.IndexCheck>('index_check', { key }),
  packages: () => invoke<T.Package[]>('packages'),
  importPackage: (path: string) => invoke<T.Package>('import_package', { path }),
  forgetPackage: (id: string) => invoke<void>('forget_package', { id }),
  findPackages: () => invoke<number>('find_packages'),
  install: (key: string, which: string) => invoke<T.InstallReport>('install', { key, which }),
  rollback: (key: string) => invoke<string>('rollback', { key }),
  verifyFirmware: (key: string) => invoke<string>('verify_firmware', { key }),
  dfu: () => invoke<T.DfuState>('dfu_state'),
  dfuSend: (action: string, confirm: string, nano3g: boolean) => invoke<string>('dfu_send', { action, confirm, nano3g }),
  music: () => invoke<T.MusicState>('music_state'),
  playlistSave: (id: number | null, change: T.PlaylistChange, tracks: number[]) => invoke<T.Playlist>('playlist_save', { id, change, tracks }),
  playlistArrange: (id: number, tracks: number[]) => invoke<T.Playlist>('playlist_arrange', { id, tracks }),
  playlistCopy: (id: number) => invoke<T.Playlist>('playlist_copy', { id }),
  hear: (id: number) => invoke<T.Heard | null>('hear', { id }), sumiNotes: () => invoke<T.SumiNotes>('sumi_notes'), sumiReview: (id: number, review: T.Review) => invoke<void>('sumi_review', { id, review }), sumiForget: () => invoke<void>('sumi_forget'),
  playlistIpod: (key: string, id: number, on: boolean) => invoke<void>('playlist_ipod', { key, id, on }),
  songsFromIpod: (key: string, paths: string[]) => invoke<number>('songs_from_ipod', { key, paths }),
  playlistAway: (id: number, away: boolean) => invoke<void>('playlist_away', { id, away }),
  love: (id: number, on: boolean) => invoke<void>('love', { id, on }),
  played: (id: number, list: number | null) => invoke<void>('played', { id, list }),
  keep: (key: 'player' | 'searches' | 'sumi', value: unknown) => invoke<void>('keep', { key, value }),
  song: (id: number) => invoke<ArrayBuffer>('song', { id }),
  tracks: () => invoke<T.Track[]>('tracks'),
  editTags: (ids: number[], tags: T.TagEdit, only: string[]) => invoke<void>('edit_tags', { ids, tags, only }),
  removeTracks: (ids: number[]) => invoke<void>('remove_tracks', { ids }),
  checkLibrary: () => invoke<{ checked: number; broken: number; missing: number }>('check_library'),
  addFiles: (paths: string[]) => invoke<number>('add_files', { paths }),
  linkInfo: (url: string) => invoke<T.LinkInfo>('link_info', { url }),
  addLink: (url: string, rights: boolean) => invoke<void>('add_link', { url, rights }),
  addForLink: (path: string, link: T.LinkInfo) => invoke<void>('add_for_link', { path, link }),
  freeSearch: (q: string, page: number) => invoke<T.FreeFound>('free_search', { q, page }),
  freeAdd: (id: string, whole: boolean) => invoke<number>('free_add', { id, whole }),
  lookInInbox: () => invoke<number>('look_in_inbox'),
  queue: () => invoke<T.QueueState>('queue_state'),
  queueAct: (action: 'pause' | 'resume' | 'clear' | 'retry' | 'cancel' | 'remove', id?: number) => invoke<void>('queue_act', { action, id: id ?? null }),
  plan: (key: string) => invoke<T.SyncPlan>('sync_plan', { key }),
  sync: (key: string, add: number[], remove: string[], confirmRemove: boolean) => invoke<T.SyncReport>('sync_run', { key, add, remove, confirmRemove }),
  cancelSync: () => invoke<void>('cancel_sync'),
  updateState: () => invoke<T.UpdateState>('update_state'),
  updateLook: () => invoke<T.UpdateState>('update_look'),
  updateRun: () => invoke<void>('update_run'),
  updateEmber: (version: string) => invoke<T.Package>('update_ember', { version }),
  updateStop: () => invoke<void>('update_stop'),
  activity: () => invoke<T.Activity[]>('activity_list'),
  openPath: (what: 'music' | 'inbox' | 'logs' | 'backups' | 'licenses') => invoke<void>('open_path', { what }),
}
export const message = (e: unknown) => typeof e === 'string' ? e : e instanceof Error ? e.message : String(e)
