import { createRoot } from 'react-dom/client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './style.css'
import { Provider, useStore } from './store'
import { Blocks, Cut, Drops, Eye, Ink, Scene, Simple, Strip, Toast } from './ui'
import { Companion } from './live/Companion'
import { drain, pour } from './live/flow'
import { startTouch } from './live/touch'
import { Pill, slideEntries } from './live/nav'
import { Dashboard } from './pages/Dashboard'
import { DeviceManager } from './pages/Device'
import { Firmware } from './pages/Firmware'
import { Studio } from './pages/Studio'
import { Library } from './pages/Library'
import { Sync } from './pages/Sync'
import { SettingsPage } from './pages/Settings'
import { Updates } from './pages/Updates'
import { About } from './pages/About'
import { Help } from './pages/Help'
import { Music } from './music/Music'
import { Frame } from './music/Frame'
import { MusicProvider } from './music/data'
import './music/music.css'

const SECTIONS = [
  ['dashboard', 'Dashboard', 'sy-eye', Dashboard, 'listing'], ['device', 'My iPod', 'ic-usb', DeviceManager, 'options'], ['firmware', 'Install', 'sy-flame', Firmware, 'options'], ['studio', 'Add music', 'sy-playing', Studio, 'options'],
  ['music', 'Music', 'sy-song', Music, 'options'], ['library', 'Library', 'sy-album', Library, 'options'], ['sync', 'Sync', 'sy-shuffle', Sync, 'options'], ['settings', 'Settings', 'sy-settings', SettingsPage, 'options'], ['help', 'Help', 'sy-search', Help, 'options'], ['about', 'About', 'ic-info', About, 'listing'],
] as const
/** pages without an entry of their own, and where they belong */
const UNDER: Record<string, string> = { about: 'help', library: 'music' }
const FULL: Record<string, string> = { firmware: 'Install EMBER', library: 'Music files', sync: 'Sync iPod', about: 'About EMBER' }

function Shell() {
  // the opening's black sheet runs off the window, and what is under it can be used at once
  const leaving = useRef(false), leave = () => { const f = frame.current; if (!f || leaving.current) return; leaving.current = true; f.style.pointerEvents = 'none'; hit.current?.remove(); drain(f, () => { setSplash(false) }); setTimeout(() => setAwake(true), 380) }
  const hit = useRef<HTMLDivElement>(null), [awake, setAwake] = useState(false), nav = useRef<HTMLElement>(null), page = useRef<HTMLElement>(null), first = useRef(true)
  const s = useStore(), [splash, setSplash] = useState<boolean | null>(null), frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => { if (s.settings && splash === null) setSplash(s.settings.startup_animation && !s.settings.simple_mode && !matchMedia('(prefers-reduced-motion:reduce)').matches) }, [s.settings, splash])
  useEffect(() => {
    if (!splash) return
    const end = leave; addEventListener('keydown', end)
    const cap = setTimeout(end, 12000); return () => { removeEventListener('keydown', end); clearTimeout(cap) }
  }, [splash])
  useEffect(startTouch, [])
  const watch = () => frame.current?.contentWindow?.addEventListener('ember:complete', () => setTimeout(leave, 350))
  const cur = SECTIONS.find(x => x[0] === s.section) ?? SECTIONS[0], Page = cur[3], d = s.device, simple = !!s.settings?.simple_mode
  useEffect(() => { if (splash === false) setAwake(true) }, [splash])
  useLayoutEffect(() => { if (!s.settings) return; if (nav.current) slideEntries(nav.current); if (first.current) { first.current = false; return } const on = nav.current?.querySelector('.nav-on')?.getBoundingClientRect(); if (page.current && on) return pour(page.current, on.top + on.height / 2) }, [cur[0], !!s.settings])
  if (!s.settings) return <div className="empty">{s.toasts.length ? s.toasts.map(t => <p key={t.id}>{t.text}</p>) : <Drops size={150} />}</div>
  return <Simple.Provider value={simple}><div className={'app' + (simple ? ' simple' : '')}>
    <Scene kind={cur[4]} />
    <nav aria-label="Sections" ref={nav}>
      <div className="brand"><Eye size={78} /><div><Cut text="EMBER" size={42} /><small>DESKTOP</small></div></div>
      {SECTIONS.filter(x => !(x[0] in UNDER)).map(([id, name, icon]) => id === (UNDER[cur[0]] ?? cur[0])
        ? <button key={id} className="nav-on" aria-current="page" title={FULL[id] ?? name}><i className="shade s0" /><i className="shade s1" /><i className="shade s2" /><i className="shade s3" />{!simple && <Pill />}<span className="in"><Ink name={icon} size={42} /><Cut text={name} size={36} max={196} /></span></button>
        : <button key={id} className="nav" title={FULL[id] ?? name} onClick={() => s.go(id)}><Ink name={icon} size={30} /><span>{FULL[id] ?? name}</span></button>)}
      <div className="plug">{!simple && <Companion awake={awake} />}{s.progress
        ? <Strip seed={21}><div style={{ flex: 1 }}><b className="small">{s.progress.step}</b><Blocks value={s.progress.total ? s.progress.done / s.progress.total : null} n={18} /></div></Strip>
        : <Strip seed={21} onClick={() => s.go('device')}><Ink name={d ? 'ic-usb' : 'sy-shut'} size={30} /><span style={{ minWidth: 0 }}><b>{d ? d.model + (d.simulated && s.info?.simulated ? ' (simulated)' : '') : 'No iPod connected'}</b><small>{d ? d.mode === 'dfu' ? 'DFU mode' : d.firmware?.kind === 'ember' ? `EMBER ${d.firmware.version ?? '(version unknown)'}` : d.generation : 'Connect it with the cable'}</small></span></Strip>}</div>
    </nav>
    <Frame>
    <main key={cur[0]} ref={page}><Page /></main>
    <div className="toast" role="status">{s.toasts.map(t => <Toast key={t.id} t={t} />)}</div>
    </Frame>
    <Updates />
    {splash && <div className="opening"><iframe ref={frame} className="splash" src="/startup.html" title="EMBER is starting" onLoad={watch} /><div ref={hit}><button className="splash-hit" aria-label="Skip the opening" onClick={leave} /></div></div>}
  </div></Simple.Provider>
}
createRoot(document.getElementById('root')!).render(<Provider><MusicProvider><Shell /></MusicProvider></Provider>)
