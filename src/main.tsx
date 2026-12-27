import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import './style.css'
import { Provider, useStore } from './store'
import { Blocks, Cut, Ink, Scene, Simple, Strip } from './ui'
import { Dashboard } from './pages/Dashboard'
import { DeviceManager } from './pages/Device'
import { Firmware } from './pages/Firmware'
import { Studio } from './pages/Studio'
import { Library } from './pages/Library'
import { Sync } from './pages/Sync'
import { SettingsPage } from './pages/Settings'
import { Updates } from './pages/Updates'
import { About } from './pages/About'

const SECTIONS = [
  ['dashboard', 'Dashboard', 'sy-eye', Dashboard, 'listing'], ['device', 'Device', 'ic-usb', DeviceManager, 'options'], ['firmware', 'Firmware', 'sy-flame', Firmware, 'options'], ['studio', 'Studio', 'sy-playing', Studio, 'options'],
  ['library', 'Library', 'sy-album', Library, 'options'], ['sync', 'Sync', 'sy-shuffle', Sync, 'options'], ['settings', 'Settings', 'sy-settings', SettingsPage, 'options'], ['about', 'About', 'ic-info', About, 'listing'],
] as const
const FULL: Record<string, string> = { device: 'Device Manager', firmware: 'Firmware Installer', studio: 'Music Studio', library: 'Music Library', sync: 'Synchronization', about: 'About EMBER' }

function Shell() {
  const s = useStore(), [splash, setSplash] = useState<boolean | null>(null), frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => { if (s.settings && splash === null) setSplash(s.settings.startup_animation && !s.settings.simple_mode && !matchMedia('(prefers-reduced-motion:reduce)').matches) }, [s.settings, splash])
  useEffect(() => {
    if (!splash) return
    const end = () => setSplash(false); addEventListener('keydown', end)
    const cap = setTimeout(end, 8000); return () => { removeEventListener('keydown', end); clearTimeout(cap) }
  }, [splash])
  const watch = () => frame.current?.contentWindow?.addEventListener('ember:complete', () => setTimeout(() => setSplash(false), 350))
  const cur = SECTIONS.find(x => x[0] === s.section) ?? SECTIONS[0], Page = cur[3], d = s.device, simple = !!s.settings?.simple_mode
  if (!s.settings) return <div className="empty">{s.toasts.map(t => <p key={t.id}>{t.text}</p>)}</div>
  return <Simple.Provider value={simple}><div className={'app' + (simple ? ' simple' : '')}>
    <Scene kind={cur[4]} />
    <nav aria-label="Sections">
      <div className="brand"><Ink name="sy-eye" size={78} /><div><Cut text="EMBER" size={42} /><small>DESKTOP</small></div></div>
      {SECTIONS.map(([id, name, icon]) => id === cur[0]
        ? <button key={id} className="nav-on" aria-current="page" title={FULL[id] ?? name}><i className="shade s0" /><i className="shade s1" /><i className="shade s2" /><i className="shade s3" /><span className="in"><Ink name={icon} size={42} /><Cut text={name} size={36} max={196} /></span></button>
        : <button key={id} className="nav" title={FULL[id] ?? name} onClick={() => s.go(id)}><Ink name={icon} size={30} /><span>{FULL[id] ?? name}</span></button>)}
      <div className="plug">{s.progress
        ? <Strip seed={21}><div style={{ flex: 1 }}><b className="small">{s.progress.step}</b><Blocks value={s.progress.total ? s.progress.done / s.progress.total : null} n={18} /></div></Strip>
        : <Strip seed={21} onClick={() => s.go('device')}><Ink name={d ? 'ic-usb' : 'sy-shut'} size={30} /><span style={{ minWidth: 0 }}><b>{d ? d.model + (d.simulated && s.info?.simulated ? ' (simulated)' : '') : 'No iPod connected'}</b><small>{d ? d.mode === 'dfu' ? 'DFU mode' : d.firmware?.kind === 'ember' ? `EMBER ${d.firmware.version ?? '(version unknown)'}` : d.generation : 'Connect it with the cable'}</small></span></Strip>}</div>
    </nav>
    <main key={cur[0]}><Page /></main>
    <div className="toast" role="status">{s.toasts.map(t => <Strip key={t.id} tone={t.bad ? 'paper' : 'ink'} seed={t.id}><Ink name={t.bad ? 'ic-bolt' : 'ic-check'} size={24} />{t.text}</Strip>)}</div>
    <Updates />
    {splash && <><iframe ref={frame} className="splash" src="/startup.html" title="EMBER is starting" onLoad={watch} /><button className="splash-hit" aria-label="Skip the opening" onClick={() => setSplash(false)} /></>}
  </div></Simple.Provider>
}
createRoot(document.getElementById('root')!).render(<Provider><Shell /></Provider>)
