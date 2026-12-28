import { useMemo, useState } from 'react'
import { api, message } from '../api'
import { useStore } from '../store'
import type { FreeFound, FreeSong } from '../types'
import { Blocks, Button, Chip, Drops, Empty, Modal, Panel, time } from '../ui'
import { Sleeve } from '../sleeve'
const RIGHT = { public: 'PUBLIC DOMAIN', share: 'FREE TO SHARE', personal: 'FREE FOR YOURSELF' }
// kept while you look at other sections
let kept: { q: string; asked: string; found: FreeFound | null } = { q: '', asked: '', found: null }
export function FreeMusic() {
  const s = useStore(), [q, setQ] = useState(kept.q), [found, setFound] = useState(kept.found), [busy, setBusy] = useState(false), [open, setOpen] = useState<FreeSong | null>(null), [err, setErr] = useState<string | null>(null)
  const search = async (page: number) => {
    const ask = page === 1 ? q.trim() : kept.asked; if (!ask || busy) return; setBusy(true); setErr(null)
    try { const f = await api.freeSearch(ask, page); const all = page === 1 ? f : { ...f, songs: [...(kept.found?.songs ?? []), ...f.songs.filter(x => !kept.found?.songs.some(y => y.id === x.id))] }; kept = { q: ask, asked: ask, found: all }; setFound(all) } catch (e) { setErr(message(e)); if (page === 1) { kept = { q, asked: '', found: null }; setFound(null) } } finally { setBusy(false) }
  }
  const add = (x: FreeSong, whole = false) => s.run('free', () => api.freeAdd(x.id, whole), n => n ? n === 1 ? `${x.title} is on its way.` : `${n} songs are on their way.` : 'Already here, or on its way.')
  const job = (x: FreeSong) => [...s.queue.jobs].reverse().find(j => j.free === x.id)
  const sources = useMemo(() => new Set(s.tracks.map(t => t.source)), [s.tracks])
  const here = (x: FreeSong) => { const j = job(x); return sources.has(`https://archive.org/details/${x.release}#${x.id.slice(x.release.length + 1)}`) || j?.state === 'done' && s.tracks.some(t => t.id === j.track_id) }
  const form = (w?: number) => <form onSubmit={e => { e.preventDefault(); search(1) }} style={{ display: 'flex', gap: 12, width: w ?? '100%' }}><input aria-label="Search free music" autoFocus placeholder="Artist, song or style" value={q} onChange={e => setQ(e.target.value)} /><Button primary icon="sy-search" disabled={!q.trim() || busy} onClick={() => search(1)}>{busy ? 'Searching' : 'Search'}</Button></form>
  const end = (x: FreeSong) => { const j = job(x); return here(x) ? <Chip on>IN LIBRARY</Chip> : j?.state === 'working' ? <div style={{ width: 150 }}><Blocks value={j.progress} n={12} /></div> : j?.state === 'waiting' ? <Chip>WAITING</Chip> : <Button icon={j?.state === 'failed' ? 'ic-refresh' : 'ic-plus'} title={j?.error ?? 'Add to my library'} onClick={() => add(x)}>{j?.state === 'failed' ? 'Again' : 'Add'}</Button> }
  if (!found) return <Empty icon="sy-search" title="Free music"><p>Songs whose makers let you download them, from the Internet Archive. Most chart music is not here.</p>{form(560)}{busy && <Drops size={84} />}{err && <p>{err}</p>}</Empty>
  return <><div style={{ marginBottom: 16 }}>{form()}</div><div className="scroll">{err && <div className="warn" style={{ marginBottom: 14 }}>{err}</div>}
    {!found.songs.length ? <Panel><p>Nothing found for {kept.asked}. Try fewer or other words, or a style such as ambient, techno or folk.</p></Panel> : <Panel title="Songs you may download" seed={8} right={<Chip>{found.releases.toLocaleString()} {found.releases === 1 ? 'RELEASE' : 'RELEASES'}</Chip>}>
      <div className="list">{found.songs.map(x => <div className="row" key={x.id}><button className="frame" title={'About ' + x.title} onClick={() => setOpen(x)}><Sleeve name={x.album || x.title} size={54} /></button><button className="grow" style={{ paddingLeft: 8 }} title={'About ' + x.title} onClick={() => setOpen(x)}><b>{x.title}</b><small style={{ display: 'block' }}>{x.artist || 'Unknown artist'}{x.seconds ? ', ' + time(x.seconds) : ''}{x.album && x.album !== x.title ? ', from ' + x.album : ''}</small></button><Chip on={false}>{RIGHT[x.right]}</Chip>{end(x)}</div>)}</div>
      <div className="rowline" style={{ marginTop: 14 }}>{found.more && <Button icon="ic-plus" disabled={busy} onClick={() => search(found.page + 1)}>{busy ? 'Searching' : 'More'}</Button>}{found.unread > 0 && <small>{found.unread} releases did not answer.</small>}</div></Panel>}</div>
    {open && <Modal title={open.title} onClose={() => setOpen(null)} actions={<><Button onClick={() => setOpen(null)}>Close</Button>{open.of > 1 && <Button icon="sy-album" onClick={() => { add(open, true); setOpen(null) }}>Add all {open.of} songs</Button>}{!here(open) && <Button primary icon="ic-plus" onClick={() => { add(open); setOpen(null) }}>Add to my library</Button>}</>}>
      <div className="hero" style={{ alignItems: 'flex-start' }}><div className="frame"><Sleeve name={open.album || open.title} size={170} /></div><div className="stack" style={{ minWidth: 0, alignItems: 'flex-start' }}><div><h2>{open.artist || 'Unknown artist'}</h2>{open.album}{open.seconds ? ', ' + time(open.seconds) : ''}</div><Chip>{RIGHT[open.right]}</Chip><p>{open.says}</p><small>Licence: {open.licence}, as stated by whoever put it on the Internet Archive.</small></div></div></Modal>}
  </>
}
