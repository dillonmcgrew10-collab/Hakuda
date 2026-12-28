import { useEffect, useState } from 'react'
import { api, chooseFiles, message } from '../api'
import { newer, proven, useStore } from '../store'
import type { InstallReport, Package } from '../types'
import { Button, bytes, Chip, Cut, Ink, Modal, Panel } from '../ui'
import { ACTS, Dfu } from './Dfu'
import { Guide, guideStep } from './Guide'
const label = (p: Package) => p.ran ? 'HAS RUN ON YOUR IPOD' : { confirmed: 'CONFIRMED ON THE IPOD', simulator: 'SIMULATOR TESTED ONLY', imported: 'NOT TRIED YET' }[p.status]
export function Firmware() { const s = useStore(); return s.arg === 'guide' ? <Guide /> : <Versions /> }
function Versions() {
  const s = useStore(), d = s.device, pk = s.packages, [ask, setAsk] = useState<Package | null>(null), [ok, setOk] = useState(false), [done, setDone] = useState<InstallReport | null>(null), [boot, setBoot] = useState(false), [undo, setUndo] = useState(false), [out, setOut] = useState<string | null>(null), [all, setAll] = useState(false)
  const load = () => s.loadPackages().catch(e => s.say(message(e), true)); useEffect(() => { load() }, [])
  const ready = d?.mode === 'disk' && (d.support === 'supported' || d.support === 'experimental') && !d.problems.length
  const why = !d ? 'Connect the iPod as a drive first.' : d.mode !== 'disk' ? 'The iPod has to show up as a drive for this.' : d.support === 'unsupported' || d.support === 'unknown' ? 'EMBER does not run on this device. Nothing can be installed on it.' : d.problems[0]
  const now = d?.firmware?.kind === 'ember' ? d.firmware.version : null
  const go = async (p: Package) => { setAsk(null); const r = await s.run('install', () => api.install(d!.key, p.id)); if (r) setDone(r) }
  const top = s.update ?? pk.find(proven) ?? pk[0], rest = pk.filter(p => p !== top && p.version !== now && !newer(p.version, top.version)), list = all ? pk : pk.filter(p => !rest.includes(p))
  return <><div className="head"><Cut text="Install EMBER" size={50} max={470} /><div className="tools"><Button icon="ic-refresh" onClick={() => s.run('find', async () => { const n = await api.findPackages(); await load(); return n }, n => n ? null : 'Nothing new in Downloads.')}>Look for new</Button><Button icon="ic-plus" onClick={async () => { const [f] = await chooseFiles('EMBER package', ['zip'], false); if (f && await s.run('import', () => api.importPackage(f), p => `EMBER ${p.version} checked and added.`)) load() }}>Add a file</Button></div></div>
    <div className="scroll"><div className="grid wide"><div className="grid">
      <Panel seed={5}><div className="hero"><Ink name="sy-flame" size={84} /><div><h2>{ready ? now ? s.update ? `EMBER ${s.update.version} can replace ${now}` : `EMBER ${now} is on this iPod` : 'Ready for EMBER' : 'Not ready'}</h2><p>{ready ? `${d!.model}, ${d!.generation}, drive ${d!.drive}. ${bytes(d!.free)} free.` : why}</p></div></div></Panel>
      {d?.interrupted && <div className="warn">{d.note}</div>}
      {!now && !s.known && <Panel seed={4} title="First time on this iPod?"><div className="stack"><p>Five steps, with a check of the chip before anything is changed.</p><div className="rowline"><Button primary icon="sy-flame" onClick={() => s.go('firmware', 'guide')}>{guideStep() ? 'Go on installing' : 'Lead me through it'}</Button></div></div></Panel>}
      {list.map((p, i) => { const main = (!!now || s.known) && p.id === top?.id; return <Panel key={p.id} seed={i + 9} title={<>EMBER {p.version}</>} right={<Chip on={proven(p)}>{label(p)}</Chip>}>
        <p>{p.ran && p.status === 'imported' ? 'Your iPod reported that it started this version.' : p.summary}</p><small>{p.from ? `From ${p.from}. ` : ''}{bytes(p.size)}, {p.codecs} sound decoders. SHA-256 {p.sha256.slice(0, 16)}</small>{p.problem && <div className="warn">{p.problem}</div>}
        <div className="rowline" style={{ marginTop: 14 }}><Button primary={main} icon="sy-flame" disabled={!ready || !p.ok || !!s.busy} title={ready ? '' : why} onClick={() => { if (now || s.known) { setOk(false); setAsk(p) } else s.go('firmware', 'guide') }}>{now === p.version ? 'Install again' : now && newer(p.version, now) ? 'Update' : now ? 'Install older' : 'Install'}</Button>{p.removable && <Button icon="ic-trash" seed={3} disabled={!!s.busy} onClick={() => s.run('forget', () => api.forgetPackage(p.id).then(load), () => `EMBER ${p.version} is out of the list. The file in Downloads stays.`)}>Take out</Button>}</div></Panel> })}
      {rest.length > 0 && <div className="rowline"><Button seed={2} onClick={() => setAll(!all)}>{all ? 'Hide older versions' : `Older versions (${rest.length})`}</Button></div>}
    </div><div className="grid">
      <Panel title="On the iPod" seed={3}><div className="stack"><p>{d?.firmware?.previous ? `EMBER ${d.firmware.previous} is kept as the way back.` : 'The version you replace is always kept on the iPod.'}</p><div className="rowline">
        <Button icon="ic-check" disabled={!ready || !now || !!s.busy} onClick={() => s.run('verify', () => api.verifyFirmware(d!.key), r => r)}>Check files</Button><Button icon="ic-repeat" disabled={!ready || !d?.firmware?.previous || !!s.busy} onClick={() => setUndo(true)}>Go back</Button></div></div></Panel>
      <Panel title="Boot loader" seed={14}><div className="stack"><p>The small program that starts EMBER. The guide installs it; here you can also remove it. Updates never touch it.</p><Button icon="ic-lock" disabled={!s.info?.dfu_tool || !!s.busy} onClick={() => setBoot(true)}>Open boot loader tools</Button></div></Panel>
      <Panel title="If it will not start" seed={16}><ol className="steps"><li>Hold MENU and the centre button until the screen goes black.</li><li>Hold MENU while it starts, for Apple's software.</li><li>Connect in disk mode and press Go back here.</li><li>Last resort: DFU mode, then Restore in iTunes. This erases the music.</li></ol></Panel>
    </div></div></div>
    {ask && <Modal title={'Install ' + ask.version} onClose={() => setAsk(null)} actions={<><Button onClick={() => setAsk(null)}>Not now</Button><Button primary disabled={!ok} onClick={() => go(ask)}>Install EMBER {ask.version}</Button></>}>
      <p>{now ? 'This replaces EMBER\'s program and its sound decoders' : 'This puts EMBER\'s program and its sound decoders'} on drive {d!.drive}. Music, playlists and settings stay. {now && now !== ask.version ? `EMBER ${now} is kept so you can go back.` : ''}</p>
      {now && newer(now, ask.version) && <div className="warn">This is older than EMBER {now}, which is on the iPod now.</div>}
      {!proven(ask) && <div className="warn">EMBER {ask.version} has not been tried on an iPod as far as EMBER DESKTOP knows. {now ? `If it does not start, connect in disk mode and press Go back for EMBER ${now}.` : ''}</div>}
      {d!.support === 'experimental' && <div className="warn">{d!.note}</div>}
      <label className="rowline" style={{ flexWrap: 'nowrap' }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>The cable stays in until this is finished.</span></label></Modal>}
    {undo && <Modal title="Go back" onClose={() => setUndo(false)} actions={<><Button onClick={() => setUndo(false)}>Not now</Button><Button primary onClick={() => { setUndo(false); s.run('rollback', () => api.rollback(d!.key), r => r) }}>Swap versions</Button></>}><p>EMBER {d?.firmware?.previous} takes the place of {now}. The two are swapped, so doing this again undoes it.</p></Modal>}
    {done && <Modal title="Copied" onClose={() => setDone(null)} actions={<><Button onClick={() => setDone(null)}>Close</Button><Button primary icon="ic-power" onClick={async () => { const v = done.version, r = await s.run('eject', () => api.eject(d!.key).then(() => true)); if (r) { setDone(null); setOut(v) } }}>Eject the iPod</Button></>}>
      <p>EMBER {done.version} is on the iPod. {done.verified_files} files were read back and match.</p>{!done.bootloader_seen && <div className="warn">There is no sign yet that this iPod has started EMBER before. If it opens Apple's software, it still needs the last steps of the guide.<div className="rowline" style={{ marginTop: 10 }}><Button seed={3} onClick={() => { setDone(null); s.go('firmware', 'guide') }}>Open the guide</Button></div></div>}
      <ol className="steps"><li>Eject the iPod here.</li><li>Then restart it. The next page says how.</li></ol><small>EMBER DESKTOP confirms the new version really started the next time the iPod connects.</small></Modal>}
    {out && <Modal title="Now restart it" onClose={() => setOut(null)} actions={<Button primary onClick={() => setOut(null)}>Done</Button>}><p>The iPod is ejected.</p><ol className="steps"><li>Hold MENU and the centre button until the screen goes black, then let go.</li><li>EMBER starts with a white drop.</li><li>On the iPod, Settings, About shows version {out}.</li></ol></Modal>}
    {boot && <Boot close={() => setBoot(false)} />}
  </>
}
function Boot({ close }: { close: () => void }) {
  const s = useStore(), [act, setAct] = useState('check'), [ok, setOk] = useState(false), [sent, setSent] = useState<string | null>(null)
  return <Modal title="Boot loader" onClose={s.busy ? undefined : close} actions={<Button disabled={!!s.busy} onClick={close}>Close</Button>}>
    <div className="rowline">{Object.entries(ACTS).map(([k, v], i) => <Button key={k} seed={i} primary={k === act} disabled={!!s.busy} onClick={() => { setAct(k); setSent(null) }}>{v.name}</Button>)}</div>
    <p>{ACTS[act].does}</p>
    {sent ? <div className="warn">{sent}</div> : act === 'install' && !ok ? <div className="stack"><p>First use <i>Check the chip</i>. The iPod then has to say:</p><p className="quote">verdict: OK, validated chip</p><p>Anything else means that EMBER cannot run on it.</p><div className="rowline"><Button onClick={() => setOk(true)}>It said OK, validated chip</Button></div></div>
      : <>{ACTS[act].word && <div className="warn">Never pull the cable while the iPod is writing.</div>}<Dfu act={act} sent={setSent} /></>}</Modal>
}
