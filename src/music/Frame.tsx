/* What the music lays around every page: the small player, the large one, the menu, the playlist dialog and the keys. */
import { MouseEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { chooseFiles } from '../api'
import { form } from '../live/flow'
import { TrackArt } from '../pages/shared'
import { useStore } from '../store'
import type { Look, Playlist } from '../types'
import { Button, Ink, Modal } from '../ui'
import { ACCENTS, Cover, LOOKS } from './covers'
import { useMusic } from './data'
import { Blob, Flow, Jar } from './liquid'
import { Clock, Modes, Now } from './Now'
import { Desk, DeskContext, Entry, Menu, Sign, useDesk } from './parts'
import { player, usePlayer } from './player'

/** whether the focus was last moved with the Tab key. After a mouse click the space bar belongs to the music */
let tabbed = false; addEventListener('pointerdown', () => { tabbed = false }, true); addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = true }, true)

function Editor({ p, tracks, done, close }: { p: Playlist | null; tracks: number[]; done?: (p: Playlist) => void; close: () => void }) {
  const m = useMusic(), d = useDesk(), [v, set] = useState({ name: p?.name ?? '', about: p?.about ?? '', accent: p?.accent ?? '', look: (p?.look ?? LOOKS[m.lists.length % 5][0]) as Look, theme: p?.theme ?? '' }), [pic, setPic] = useState<string | null>(null), [busy, setBusy] = useState(false), seed = p?.id ?? Math.max(0, ...m.lists.map(x => x.id)) + 1, name = v.name.trim()
  const save = async () => { if (!name || busy) return; setBusy(true); const { look, ...rest } = v, c = { ...rest, ...(look === 'own' ? {} : { look }), ...(pic ? { picture: pic } : {}) }, r = p ? await m.change(p.id, c) : await m.make(c, tracks); setBusy(false); if (r) { close(); if (done) done(r); else if (!p) d.show('list:' + r.id) } }
  const choose = async () => { const [f] = await chooseFiles('Picture', ['jpg', 'jpeg', 'png', 'webp', 'bmp'], false); if (f) { setPic(f); set({ ...v, look: 'own' }) } }
  return <Modal title={p ? 'Change playlist' : 'New playlist'} onClose={close} actions={<><Button onClick={close}>Cancel</Button><Button primary disabled={!name || busy} onClick={save}>{p ? 'Save' : tracks.length ? `Make it with ${tracks.length}` : 'Make it'}</Button></>}><form className="maker" onSubmit={e => { e.preventDefault(); void save() }}><button type="submit" hidden tabIndex={-1} />
    <div className="stack"><div className="pick" style={{ '--ac': v.accent || '#fff' } as React.CSSProperties}>{v.look === 'own' && pic ? <div className="chosen"><Ink name="ic-check" size={60} /><small>{pic.split(/[\\/]/).pop()}</small></div> : <Cover p={{ id: seed, rev: p?.rev ?? 0, ...v }} size={190} />}</div><Button seed={2} onClick={choose}>{v.look === 'own' ? 'Another picture' : 'Own picture'}</Button></div>
    <div className="stack"><label className="field"><span>Name</span><input autoFocus maxLength={80} value={v.name} onChange={e => set({ ...v, name: e.target.value })} /></label><label className="field"><span>What it is for</span><input maxLength={300} value={v.about} onChange={e => set({ ...v, about: e.target.value })} /></label>
      <div className="field"><span>Picture</span><div className="looks">{LOOKS.map(([k, n]) => <button type="button" key={k} aria-pressed={v.look === k} aria-label={n} title={n} onClick={() => { setPic(null); set({ ...v, look: k }) }}><Cover p={{ id: seed, rev: 0, ...v, look: k }} size={56} /></button>)}{p?.look === 'own' && <button type="button" aria-pressed={v.look === 'own' && !pic} aria-label="Your picture" title="Your picture" onClick={() => { setPic(null); set({ ...v, look: 'own' }) }}><Cover p={p} size={56} /></button>}</div></div>
      <div className="field"><span>Colour</span><div className="inks">{ACCENTS.map(([c, n]) => <button type="button" key={n} aria-pressed={v.accent === c} aria-label={n} title={n} style={{ background: c || '#fff' }} onClick={() => set({ ...v, accent: c })} />)}<label title="Any colour" className={ACCENTS.some(a => a[0] === v.accent) ? '' : 'on'} style={{ background: ACCENTS.some(a => a[0] === v.accent) ? undefined : v.accent }}><input type="color" aria-label="Any colour" value={v.accent || '#ffffff'} onChange={e => set({ ...v, accent: e.target.value })} /></label></div></div>
      <div className="field"><span>The sea while it plays</span><div className="rowline">{([['', 'Normal'], ['calm', 'Calm'], ['wild', 'Wild']] as const).map(([k, n], i) => <Button key={k} seed={i + 3} primary={v.theme === k} onClick={() => set({ ...v, theme: k })}>{n}</Button>)}</div></div></div></form></Modal>
}
function Mini() {
  const v = usePlayer(), m = useMusic(), d = useDesk(), t = player.track, el = useRef<HTMLDivElement>(null); useEffect(() => { const b = el.current?.getBoundingClientRect(); return b && el.current ? form(el.current, b.left + 40, b.bottom) : undefined }, []); if (!t) return null; const accent = v.from?.kind === 'list' ? m.lists.find(p => p.id === v.from!.id)?.accent : undefined, loved = m.loved.has(t.id)
  return <div ref={el} className="mini" role="region" aria-label="Player"><button className="open" title="Open the player" aria-label={'Open the player. ' + t.title} onClick={() => d.open(true)}><span className="swap" key={t.id}><TrackArt t={t} size={58} /></span><span className="who" key={'n' + t.id}><b>{t.title}</b><small>{t.artist || 'Unknown artist'}</small></span></button><button className={'tap' + (loved ? ' lit' : '')} aria-pressed={loved} aria-label={(loved ? 'No longer love ' : 'Love ') + t.title} title="Love" onClick={() => m.love(t.id)}><Sign name={loved ? 'loved' : 'heart'} /></button>
    <div className="keys"><Blob size={42} tone="ink" seed={2} label="Previous song" onClick={player.prev}><Sign name="prev" size={20} /></Blob><Blob size={58} seed={3} alive label={v.on ? 'Pause' : 'Play'} title={(v.on ? 'Pause' : 'Play') + ' (space)'} onClick={player.toggle}>{v.loading ? <i className="wait" /> : <Ink name={v.on ? 'ic-pause' : 'ic-play'} size={29} />}</Blob><Blob size={42} tone="ink" seed={4} label="Next song" onClick={player.next}><Sign name="next" size={20} /></Blob></div>
    <Clock /><Flow accent={accent} /><Clock left /><span className="extra"><Modes which="shuffle" /><Modes which="repeat" /></span><Jar /><button className="tap" aria-label="Open the player" title="Open the player" onClick={() => d.open(true)}><i className="flip"><Sign name="down" size={22} /></i></button></div>
}

export function Frame({ children }: { children: ReactNode }) {
  const s = useStore(), v = usePlayer(), [menu, setMenu] = useState<{ x: number; y: number; list: Entry[]; n: number } | null>(null), [edit, setEdit] = useState<{ p: Playlist | null; tracks: number[]; done?: (p: Playlist) => void } | null>(null), [now, setNow] = useState(false), [wide, setWide] = useState(false), n = useRef(0), sec = useRef(s.section)
  const open = useCallback((b: boolean) => { setNow(b); if (!b) setWide(false) }, []), show = useCallback((w: string) => { open(false); s.go('music', w + '#' + ++n.current) }, [s.go])
  const desk: Desk = useMemo(() => ({ menu: (at, list) => { const e = at as MouseEvent; let { x, y } = 'clientX' in at ? { x: e.clientX, y: e.clientY } : at; if ('clientX' in at && !e.clientX && !e.clientY) { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); x = b.left + 20; y = b.bottom } setMenu({ x, y, list, n: ++n.current }) }, edit: (p, tracks = [], done) => setEdit({ p, tracks, done }), now, open, show }), [now, show])
  useEffect(() => { if (sec.current !== s.section) { sec.current = s.section; if (now) open(false) } }, [s.section]); useEffect(() => { if (!v.queue.length && now) open(false) }, [v.queue.length])
  // keys. Never while something is typed, and never against a control that uses them itself
  useEffect(() => { const k = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement, typing = !!t.closest?.('input:not([type=checkbox]),textarea,select,[contenteditable]'), modal = !!document.querySelector('.modal,.menu,.opening'), c = e.ctrlKey || e.metaKey; if (e.altKey || e.defaultPrevented) return
    if (c && !e.shiftKey && !modal) { const l = e.key.toLowerCase(); if (l === 'f') { e.preventDefault(); show('find') } else if (l === 'n') { e.preventDefault(); setEdit({ p: null, tracks: [] }) } else if (!typing && e.key === 'ArrowRight') { e.preventDefault(); player.next() } else if (!typing && e.key === 'ArrowLeft') { e.preventDefault(); player.prev() } return }
    if (c || modal || typing) return; const own = !!t.closest?.('button,a,[role=slider],[role=tab]') && tabbed
    if (e.key === 'Escape' && now) { e.preventDefault(); if (wide) setWide(false); else open(false) } else if (e.key === ' ' && !own && player.item) { e.preventDefault(); player.toggle() } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !t.closest?.('[role=slider],.grip') && player.item) { e.preventDefault(); player.seek(player.time() + (e.key === 'ArrowLeft' ? -5 : 5)) } else if (e.key.toLowerCase() === 'm' && player.item) player.mute()
  }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [now, wide, show])
  return <DeskContext.Provider value={desk}>{children}{v.queue.length > 0 && !now && <Mini />}{now && <Now wide={wide} setWide={setWide} />}{menu && <Menu key={menu.n} {...menu} close={() => setMenu(null)} />}{edit && <Editor {...edit} close={() => setEdit(null)} />}</DeskContext.Provider>
}
