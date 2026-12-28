import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { api, on, onDrop, message } from './api'
import type * as T from './types'
interface Store {
  info: T.AppInfo | null; settings: T.Settings | null; save: (p: Partial<T.Settings>) => Promise<void>
  devices: T.Device[]; device: T.Device | null; choose: (k: string) => void; tracks: T.Track[]; reload: () => Promise<void>
  packages: T.Package[]; update: T.Package | null; loadPackages: () => Promise<void>
  queue: T.QueueState; activity: T.Activity[]; progress: T.Progress | null; busy: string | null
  upd: T.UpdateState | null; look: () => Promise<void>; updating: T.Updating | null; news: 'app' | 'ember' | null; showNews: (w: 'app' | 'ember' | null) => void; getApp: () => void; getEmber: () => void
  run: <R>(name: string, f: () => Promise<R>, ok?: (r: R) => string | null) => Promise<R | undefined>
  known: boolean; playing: number | null; play: (t: T.Track) => void; hush: () => void; say: (text: string, bad?: boolean) => void; toasts: { id: number; text: string; bad: boolean }[]; go: (s: string, arg?: string) => void; section: string; arg?: string
}
/** "4.10" is newer than "4.9" */
export const newer = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
export const proven = (p: T.Package) => p.ran || p.status === 'confirmed'
const C = createContext<Store>(null!)
export const useStore = () => useContext(C)
export function Provider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<T.AppInfo | null>(null), [settings, setSettings] = useState<T.Settings | null>(null)
  const [devices, setDevices] = useState<T.Device[]>([]), [chosen, choose] = useState<string | null>(null)
  const [tracks, setTracks] = useState<T.Track[]>([]), [queue, setQueue] = useState<T.QueueState>({ paused: false, jobs: [] })
  const [activity, setActivity] = useState<T.Activity[]>([]), [progress, setProgress] = useState<T.Progress | null>(null), [busy, setBusy] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Store['toasts']>([]), [place, setPlace] = useState<{ s: string; arg?: string }>({ s: new URLSearchParams(location.search).get('s') || '' })
  const [packages, setPackages] = useState<T.Package[]>([]), n = useRef(0)
  const say = useCallback((text: string, bad = false) => { const id = ++n.current; setToasts(t => [...t.slice(-3), { id, text, bad }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), bad ? 9000 : 4500) }, [])
  const [upd, setUpd] = useState<T.UpdateState | null>(null), [updating, setUpdating] = useState<T.Updating | null>(null), [news, showNews] = useState<'app' | 'ember' | null>(null)
  const loadUpd = useCallback(async () => { const u = await api.updateState(); setUpd(u); if (u.said) say(u.said.text, u.said.bad) }, [say])
  const reload = useCallback(async () => { const [t, a] = await Promise.all([api.tracks(), api.activity()]); setTracks(t); setActivity(a) }, [])
  const loadPackages = useCallback(async () => setPackages(await api.packages()), [])
  useEffect(() => { if (settings) loadPackages().catch(() => {}) }, [settings?.offer_simulator_builds, settings?.firmware_dir, loadPackages])
  useEffect(() => {
    const bad = (e: unknown) => say(message(e), true)
    api.info().then(setInfo).catch(bad); api.settings().then(s => { setSettings(s); setPlace(p => p.s ? p : { s: s.start_section }) }).catch(bad)
    api.devices().then(setDevices).catch(bad); api.queue().then(setQueue).catch(bad); reload().catch(bad); loadUpd().catch(bad)
    const off = [on<T.Device[]>('devices', setDevices), on<T.QueueState>('queue', setQueue), on<null>('library', () => reload().catch(bad)), on<T.Progress | null>('progress', setProgress), on<null>('packages', () => { loadPackages().catch(bad); loadUpd().catch(bad) }), on<null>('update', () => loadUpd().catch(bad)), on<T.Updating>('updating', setUpdating), on<{ text: string; bad: boolean }>('notice', m => say(m.text, m.bad))]
    off.push(onDrop(async l => { const z = l.filter(x => /\.zip$/i.test(x)); for (const f of z) await api.importPackage(f).then(p => { say(`EMBER ${p.version} is ready in Install EMBER.`); return loadPackages() }).catch(bad); const m = l.filter(x => !z.includes(x)); if (m.length) await api.addFiles(m).then(n => say(n ? `${n} added to the queue.` : 'There is no music in that.', !n)).catch(bad) }))
    return () => off.forEach(f => f())
  }, [reload, say, loadPackages, loadUpd])
  const save = async (p: Partial<T.Settings>) => { if (!settings) return; try { setSettings(await api.saveSettings({ ...settings, ...p })) } catch (e) { say(message(e), true) } }
  const run: Store['run'] = async (name, f, ok) => { setBusy(name); try { const r = await f(); const m = ok?.(r); if (m) say(m); return r } catch (e) { say(message(e), true) } finally { setBusy(null); setProgress(null); reload().catch(() => {}) } }
  const look = async () => { await run('look', api.updateLook, u => { setUpd(u); return u.offer || u.ember ? null : 'Nothing newer is out.' }) }
  /** the bar shows what the engine reports. When the download is checked, the program closes and comes back by itself */
  const fetching = async (size: number, f: () => Promise<void>) => { showNews(null); setUpdating({ step: 'Downloading', done: 0, total: size }); try { await f() } catch (e) { setUpdating(null); const m = message(e); say(m === 'Stopped' ? 'Stopped. Nothing was changed.' : m, m !== 'Stopped') } }
  const getApp = () => { const o = upd?.offer; if (o) fetching(o.size, api.updateRun) }
  const getEmber = () => { const o = upd?.ember; if (o) fetching(o.size, async () => { const p = await api.updateEmber(o.version); setUpdating(null); say(`EMBER ${p.version} is ready in Install EMBER.`); await loadPackages(); await loadUpd(); setPlace({ s: 'firmware' }) }) }
  const device = devices.find(d => d.key === chosen) ?? devices.find(d => d.mode === 'disk') ?? devices[0] ?? null
  const have = device?.firmware?.kind === 'ember' ? device.firmware.version : null, update = have && device?.mode === 'disk' ? packages.find(p => p.ok && newer(p.version, have)) ?? null : null
  // an iPod with EMBER was here before: the start screen need not explain how to install it
  const [known, setKnown] = useState(() => { try { return localStorage.getItem('ember.known') === '1' } catch { return false } })
  const met = devices.some(d => d.firmware?.kind === 'ember') || activity.some(a => a.kind === 'sync')
  useEffect(() => { if (met && !known) { setKnown(true); try { localStorage.setItem('ember.known', '1') } catch { /* asked again next time */ } } }, [met, known])
  // listening to a song of the library
  const sound = useRef<HTMLAudioElement | null>(null), turn = useRef(0), [playing, setPlaying] = useState<number | null>(null)
  const hush = () => { turn.current++; const a = sound.current; sound.current = null; if (a) { a.pause(); URL.revokeObjectURL(a.src) } setPlaying(null) }
  const play = async (t: T.Track) => { hush(); const mine = turn.current; setPlaying(t.id); try { const b = await api.song(t.id); if (mine !== turn.current) return; const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))); sound.current = a; a.onended = hush; await a.play() } catch (e) { if (mine !== turn.current) return; hush(); say(typeof e === 'string' ? e : 'This song cannot be played here.', true) } }
  return <C.Provider value={{ known, playing, play, hush, upd, look, updating, news, showNews, getApp, getEmber, packages, update, loadPackages, info, settings, save, devices, device, choose, tracks, reload, queue, activity, progress, busy, run, say, toasts, go: (s, arg) => setPlace({ s, arg }), section: place.s, arg: place.arg }}>{children}</C.Provider>
}
