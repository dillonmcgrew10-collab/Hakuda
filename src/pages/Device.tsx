import { useEffect, useState } from 'react'
import { api } from '../api'
import { useStore } from '../store'
import type { IndexCheck, Support } from '../types'
import { Blocks, Burst, Button, bytes, Chip, Cut, Empty, Panel } from '../ui'
import { SUPPORT } from './shared'
export function DeviceManager() {
  const s = useStore(), d = s.device, [ix, setIx] = useState<IndexCheck | null>(null), [prof, setProf] = useState<{ id: string; model: string; generation: string; support: Support; note: string }[]>([])
  useEffect(() => { api.profiles().then(setProf).catch(() => {}) }, [])
  const disk = d?.mode === 'disk', key = disk ? d!.key : null
  useEffect(() => { setIx(null); if (key) api.indexCheck(key).then(setIx).catch(() => {}) }, [key, s.activity.length])
  return <><div className="head"><Cut text="Device Manager" size={52} max={560} /><div className="tools"><Button icon="ic-refresh" onClick={() => s.run('refresh', api.refreshDevices, l => l.length ? null : 'No iPod found.')}>Look again</Button>{disk && <Button icon="ic-power" primary disabled={!!s.busy} onClick={() => s.run('eject', () => api.eject(d!.key), () => 'Safe to use. EMBER comes back by itself, or restart with MENU + SELECT.')}>Eject</Button>}</div></div>
    <div className="scroll">
      {s.devices.length > 1 && <div className="rowline" style={{ marginBottom: 16 }}>{s.devices.map((x, i) => <Button key={x.key} seed={i} primary={x.key === d?.key} onClick={() => s.choose(x.key)}>{x.model} {x.drive ?? ''}</Button>)}</div>}
      {!d ? <Panel><Empty icon="ic-usb" title="No iPod"><p>Windows does not see an iPod.</p><ol className="steps" style={{ textAlign: 'left' }}><li>Plug in the cable.</li><li>On EMBER 4.3 or later: Settings, USB cable, Copy music.</li><li>Otherwise use disk mode: hold MENU + SELECT until the screen goes black, keep SELECT held and slide the other finger to PLAY.</li></ol></Empty></Panel>
        : <div className="grid wide"><div className="grid">
          <Panel seed={4}><div className="hero"><Burst icon="ic-usb" size={150} /><div className="stack"><div><h2>{d.model}</h2>{d.generation}</div><div className="rowline"><Chip on={d.support === 'supported'}>{SUPPORT[d.support]}</Chip>{d.simulated && s.info?.simulated && <Chip>SIMULATED</Chip>}</div><small>{d.note}</small></div></div></Panel>
          {d.problems.map(p => <div className="warn" key={p}>{p}</div>)}
          <Panel title="Storage" seed={8}>{d.capacity ? <><Blocks value={1 - (d.free ?? 0) / d.capacity} n={24} /><div className="rowline spread"><span>{bytes(d.capacity - (d.free ?? 0))} used</span><span>{bytes(d.free)} free of {bytes(d.capacity)}</span></div></> : <p>Not readable in this mode.</p>}</Panel>
          {disk && <Panel title="EMBER's song list" seed={15}>{!ix ? <p>Reading the list on the iPod.</p> : !ix.found ? <p>{ix.reason}</p> : <><p>{ix.tracks} songs are in EMBER's own list.{ix.waiting.length ? ` ${ix.waiting.length} copied here are not in it yet. Eject the iPod so EMBER can read them, then connect again to confirm.` : ''}</p>{ix.recognised > 0 && <small>{ix.recognised} of the songs copied with EMBER DESKTOP are confirmed there.</small>}</>}</Panel>}
        </div><div className="grid">
          <Panel title="Details" seed={6}><dl className="facts">
            <dt>Connection</dt><dd>{{ disk: 'Connected as drive ' + (d.drive ?? ''), dfu: 'DFU mode', usb: 'On the cable, without a drive' }[d.mode]}</dd>
            <dt>Firmware</dt><dd>{!d.firmware ? 'Not readable in this mode' : d.firmware.kind === 'ember' ? 'EMBER ' + (d.firmware.version ?? '(version not recognised)') : d.firmware.kind === 'other' ? 'Other Rockbox firmware' : 'No EMBER on the drive'}</dd>
            {d.firmware?.previous && <><dt>Kept version</dt><dd>EMBER {d.firmware.previous}</dd></>}
            {d.firmware?.last_run && <><dt>Last started</dt><dd>EMBER {d.firmware.last_run}</dd></>}
            <dt>Hardware</dt><dd>{d.hardware ?? 'Not detectable'}</dd><dt>Revision</dt><dd>Not reported over USB</dd><dt>Format</dt><dd>{d.filesystem ?? 'Not known'}</dd><dt>Battery</dt><dd>{d.battery ? d.battery + ', when EMBER connected' : 'Reported by EMBER 4.5 and later'}</dd><dt>USB ID</dt><dd>{d.usb_id}</dd><dt>Songs</dt><dd>{d.songs ?? 'Not known'}</dd></dl></Panel>
          <Panel title="Which iPods work" seed={19}><div className="list">{prof.map(p => <div className="row" key={p.id}><div className="grow wrap"><b>{p.model}, {p.generation}</b><small>{p.note}</small></div><Chip on={p.support === 'supported'}>{SUPPORT[p.support]}</Chip></div>)}</div></Panel>
        </div></div>}
    </div></>
}
