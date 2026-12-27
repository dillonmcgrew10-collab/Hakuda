import { useStore } from '../store'
import { ago, Blocks, Burst, Button, bytes, Chip, Cut, Empty, Ink, Panel } from '../ui'
import { TrackArt, SUPPORT } from './shared'
import { UpdateStrips } from './Updates'
export function Dashboard() {
  const s = useStore(), d = s.device, working = s.queue.jobs.filter(j => j.state === 'working' || j.state === 'waiting'), recent = [...s.tracks].sort((a, b) => b.added - a.added).slice(0, 4)
  const acts = [[s.update ? `Update to ${s.update.version}` : 'Install EMBER', 'sy-flame', 'firmware'], ['Manage Device', 'ic-usb', 'device'], ['Add Music', 'ic-plus', 'studio'], ['Open Library', 'sy-album', 'library'], ['Synchronize', 'sy-shuffle', 'sync']]
  return <><div className="head"><Cut text={d ? 'Connected' : 'EMBER'} size={58} /></div>
    <div className="scroll">
      <UpdateStrips />
      <div className="rowline" style={{ marginBottom: 18 }}>{acts.map(([t, i, to], n) => <Button key={t} icon={i} seed={n + 2} primary={n === (d ? d.firmware?.kind === 'ember' && !s.update ? 4 : 0 : 2)} onClick={() => s.go(to)}>{t}</Button>)}</div>
      <div className="grid wide">
        <div className="grid">{d ? <Panel seed={7}><div className="hero"><Burst icon={d.firmware?.kind === 'ember' ? 'sy-eye' : 'ic-usb'} size={176} /><div className="stack" style={{ minWidth: 0, flex: 1 }}>
          <div><h2>{d.model}</h2><span>{d.generation}</span></div>
          <div className="rowline"><Chip on={d.support === 'supported'}>{SUPPORT[d.support]}</Chip>{s.update && <Chip on>{s.update.version} IS HERE</Chip>}<Chip>{d.firmware?.kind === 'ember' ? 'EMBER ' + (d.firmware.version ?? '?') : d.mode === 'dfu' ? 'DFU MODE' : 'NO EMBER'}</Chip></div>
          {d.capacity ? <div><Blocks value={1 - (d.free ?? 0) / d.capacity} n={18} /><small>{bytes(d.free)} free of {bytes(d.capacity)}</small></div> : <small>Storage cannot be read in this mode.</small>}
        </div></div></Panel>
          : <Panel seed={7}><Empty icon="sy-shut" title="No iPod">Connect your iPod with the cable. On EMBER, choose Settings, USB cable, Copy music.</Empty></Panel>}
      <Panel title="New in your library" seed={17} className="after" right={<Chip>{s.tracks.length} {s.tracks.length === 1 ? 'SONG' : 'SONGS'}</Chip>}>{recent.length ? <div className="grid" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>{recent.map(t => <div className="rowline" style={{ flexWrap: 'nowrap', minWidth: 0 }} key={t.id}><div className="frame"><TrackArt t={t} size={74} /></div><div className="row" style={{ border: 0, padding: '0 0 0 8px' }}><div className="grow"><b>{t.title}</b><small style={{ display: 'block' }}>{t.artist}</small></div></div></div>)}</div> : <p>No songs yet. Add some in Music Studio.</p>}</Panel></div>
        <div className="grid">
          <Panel title="Working on" seed={11} right={<Chip on={working.length > 0}>{working.length}</Chip>}>{working.length ? working.slice(0, 2).map(j => <div key={j.id}><span>{j.name}</span><Blocks value={j.progress} n={20} /></div>) : <p>Nothing in the queue.</p>}</Panel>
          <Panel title="Lately" seed={13}><div className="list">{s.activity.length ? s.activity.slice(0, 3).map(a => <div className="row" key={a.id}><Ink name={{ firmware: 'sy-flame', music: 'sy-song', sync: 'sy-shuffle', device: 'ic-usb', app: 'ic-refresh' }[a.kind]} size={26} /><div className="grow wrap"><b>{a.text}</b><small>{ago(a.at)}</small></div></div>) : <p>Installs and syncs show up here.</p>}</div></Panel>
        </div>
      </div>
    </div></>
}
