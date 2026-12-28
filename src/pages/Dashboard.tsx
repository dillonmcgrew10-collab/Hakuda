import { useStore } from '../store'
import { ago, Blocks, Burst, Button, bytes, Chip, Cut, Empty, Ink, Panel } from '../ui'
import { fits, TrackArt } from './shared'
import { UpdateStrips } from './Updates'
import { guideStep } from './Guide'
export function Dashboard() {
  const s = useStore(), d = s.device, fresh = !s.known && d?.firmware?.kind !== 'ember', has = d?.firmware?.kind === 'ember' && !s.update, working = s.queue.jobs.filter(j => j.state === 'working' || j.state === 'waiting'), recent = [...s.tracks].sort((a, b) => b.added - a.added).slice(0, 4)
  const acts = ([[s.update ? `Update to ${s.update.version}` : 'Install EMBER', 'sy-flame', 'firmware', s.update ? undefined : 'guide'], ['Add music', 'ic-plus', 'studio'], ['Music', 'sy-song', 'music'], ['Sync iPod', 'sy-shuffle', 'sync', d?.mode === 'disk' && d.firmware?.kind === 'ember' ? 'now' : undefined], ['My iPod', 'ic-usb', 'device']] as [string, string, string, string?][]).filter(a => a[2] !== 'firmware' || !has && (d || fresh))
  const main = s.update || fresh ? 'firmware' : d ? 'sync' : 'studio'
  return <><div className="head"><Cut text={d ? 'Connected' : 'EMBER'} size={58} /></div>
    <div className="scroll">
      <UpdateStrips />
      <div className="rowline" style={{ marginBottom: 18 }}>{acts.map(([t, i, to, arg], n) => <Button key={t} icon={i} seed={n + 2} primary={to === main} onClick={() => s.go(to, arg)}>{t}</Button>)}</div>
      <div className="grid wide">
        <div className="grid">{d ? <Panel seed={7}><div className="hero"><Burst icon={d.firmware?.kind === 'ember' ? 'sy-eye' : 'ic-usb'} size={176} /><div className="stack" style={{ minWidth: 0, flex: 1 }}>
          <div><h2>{d.model}</h2><span>{d.generation}</span></div>
          <div className="rowline"><Chip on={d.support === 'supported'}>{fits(d)}</Chip>{s.update && <Chip on>{s.update.version} IS HERE</Chip>}<Chip>{d.firmware?.kind === 'ember' ? 'EMBER ' + (d.firmware.version ?? '?') : d.mode === 'dfu' ? 'DFU MODE' : 'NO EMBER'}</Chip></div>
          {d.capacity ? <div><Blocks value={1 - (d.free ?? 0) / d.capacity} n={18} /><small>{bytes(d.free)} free of {bytes(d.capacity)}</small></div> : <small>Storage cannot be read in this mode.</small>}
        </div></div></Panel>
          : fresh ? <Panel seed={7}><Empty icon="sy-eye" title="Start here"><p>EMBER is new software for the iPod nano, 3rd generation. Is it on yours already?</p><div className="rowline" style={{ justifyContent: 'center' }}><Button primary icon="sy-flame" onClick={() => s.go('firmware', 'guide')}>{guideStep() ? 'Go on installing' : 'No, install it'}</Button><Button seed={3} onClick={() => s.go('device')}>Yes, connect it</Button></div></Empty></Panel>
          : <Panel seed={7}><Empty icon="sy-shut" title="No iPod"><p>Plug it in and choose Copy music on the iPod.</p><small>Not asked? On the iPod: Settings, USB cable, Copy music.</small></Empty></Panel>}
      <Panel title="New in your library" seed={17} className="after" right={<Chip>{s.tracks.length} {s.tracks.length === 1 ? 'SONG' : 'SONGS'}</Chip>}>{recent.length ? <div className="grid" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>{recent.map(t => <div className="rowline" style={{ flexWrap: 'nowrap', minWidth: 0 }} key={t.id}><div className="frame"><TrackArt t={t} size={74} /></div><div className="row" style={{ border: 0, padding: '0 0 0 8px' }}><div className="grow"><b>{t.title}</b><small style={{ display: 'block' }}>{t.artist}</small></div></div></div>)}</div> : <p>No songs yet. Press Add music.</p>}</Panel></div>
        <div className="grid">
          <Panel title="Working on" seed={11} right={<Chip on={working.length > 0}>{working.length}</Chip>}>{working.length ? working.slice(0, 2).map(j => <div key={j.id}><span>{j.name}</span><Blocks value={j.progress} n={20} /></div>) : <p>Nothing in the queue.</p>}</Panel>
          <Panel title="Lately" seed={13}><div className="list">{s.activity.length ? s.activity.slice(0, 3).map(a => <div className="row" key={a.id}><Ink name={{ firmware: 'sy-flame', music: 'sy-song', sync: 'sy-shuffle', device: 'ic-usb', app: 'ic-refresh' }[a.kind]} size={26} /><div className="grow wrap"><b>{a.text}</b><small>{ago(a.at)}</small></div></div>) : <p>Installs and syncs show up here.</p>}</div></Panel>
        </div>
      </div>
    </div></>
}
