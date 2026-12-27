import { useEffect, useState } from 'react'
import { api, chooseFiles, message } from '../api'
import { newer, useStore } from '../store'
import type { DfuState, InstallReport, Package } from '../types'
import { Button, bytes, Chip, Cut, Ink, Modal, Panel } from '../ui'
const label = (p: Package) => p.ran ? 'HAS RUN ON YOUR IPOD' : { confirmed: 'CONFIRMED ON THE IPOD', simulator: 'SIMULATOR TESTED ONLY', imported: 'NOT TRIED YET' }[p.status]
const proven = (p: Package) => p.ran || p.status === 'confirmed'
export function Firmware() {
  const s = useStore(), d = s.device, pk = s.packages, [ask, setAsk] = useState<Package | null>(null), [ok, setOk] = useState(false), [done, setDone] = useState<InstallReport | null>(null), [boot, setBoot] = useState(false), [undo, setUndo] = useState(false)
  const load = () => s.loadPackages().catch(e => s.say(message(e), true)); useEffect(() => { load() }, [])
  const ready = d?.mode === 'disk' && (d.support === 'supported' || d.support === 'experimental') && !d.problems.length
  const why = !d ? 'Connect the iPod as a drive first.' : d.mode !== 'disk' ? 'The iPod has to show up as a drive for this.' : d.support === 'unsupported' || d.support === 'unknown' ? 'EMBER does not run on this device. Nothing can be installed on it.' : d.problems[0]
  const now = d?.firmware?.kind === 'ember' ? d.firmware.version : null
  const go = async (p: Package) => { setAsk(null); const r = await s.run('install', () => api.install(d!.key, p.id)); if (r) setDone(r) }
  return <><div className="head"><Cut text="Firmware Installer" size={50} max={470} /><div className="tools"><Button icon="ic-refresh" onClick={() => s.run('find', async () => { const n = await api.findPackages(); await load(); return n }, n => n ? null : 'Nothing new in Downloads.')}>Look for new</Button><Button icon="ic-plus" onClick={async () => { const [f] = await chooseFiles('EMBER package', ['zip'], false); if (f && await s.run('import', () => api.importPackage(f), p => `EMBER ${p.version} checked and added.`)) load() }}>Add a file</Button></div></div>
    <div className="scroll"><div className="grid wide"><div className="grid">
      <Panel seed={5}><div className="hero"><Ink name="sy-flame" size={84} /><div><h2>{ready ? now ? s.update ? `EMBER ${s.update.version} can replace ${now}` : `EMBER ${now} is on this iPod` : 'Ready for EMBER' : 'Not ready'}</h2><p>{ready ? `${d!.model}, ${d!.generation}, drive ${d!.drive}. ${bytes(d!.free)} free.` : why}</p></div></div></Panel>
      {d?.interrupted && <div className="warn">{d.note}</div>}
      {pk.map((p, i) => { const main = p.id === (s.update ?? pk.find(proven) ?? pk[0])?.id; return <Panel key={p.id} seed={i + 9} title={<>EMBER {p.version}</>} right={<Chip on={proven(p)}>{label(p)}</Chip>}>
        <p>{p.ran && p.status === 'imported' ? 'Your iPod reported that it started this version.' : p.summary}</p><small>{p.from ? `From ${p.from}. ` : ''}{bytes(p.size)}, {p.codecs} sound decoders. SHA-256 {p.sha256.slice(0, 16)}</small>{p.problem && <div className="warn">{p.problem}</div>}
        <div className="rowline" style={{ marginTop: 14 }}><Button primary={main} icon="sy-flame" disabled={!ready || !p.ok || !!s.busy} title={ready ? '' : why} onClick={() => { setOk(false); setAsk(p) }}>{now === p.version ? 'Install again' : now && newer(p.version, now) ? 'Update' : now ? 'Install older' : 'Install'}</Button>{p.removable && <Button icon="ic-trash" seed={3} disabled={!!s.busy} onClick={() => s.run('forget', () => api.forgetPackage(p.id).then(load), () => `EMBER ${p.version} is out of the list. The file in Downloads stays.`)}>Take out</Button>}</div></Panel> })}
    </div><div className="grid">
      <Panel title="On the iPod" seed={3}><div className="stack"><p>{d?.firmware?.previous ? `EMBER ${d.firmware.previous} is kept as the way back.` : 'The version you replace is always kept on the iPod.'}</p><div className="rowline">
        <Button icon="ic-check" disabled={!ready || !now || !!s.busy} onClick={() => s.run('verify', () => api.verifyFirmware(d!.key), r => r)}>Check files</Button><Button icon="ic-repeat" disabled={!ready || !d?.firmware?.previous || !!s.busy} onClick={() => setUndo(true)}>Go back</Button></div></div></Panel>
      <Panel title="Boot loader" seed={14}><div className="stack"><p>Needed once, on an iPod that never had EMBER. Updates never touch it.</p><Button icon="ic-lock" disabled={!s.info?.dfu_tool || !!s.busy} onClick={() => setBoot(true)}>Open boot loader tools</Button></div></Panel>
      <Panel title="If it will not start" seed={16}><ol className="steps"><li>Hold MENU + SELECT until the screen goes black.</li><li>Hold MENU while it starts, for Apple's software.</li><li>Connect in disk mode and press Go back here.</li><li>Last resort: DFU mode, then Restore in iTunes. This erases the music.</li></ol></Panel>
    </div></div></div>
    {ask && <Modal title={'Install ' + ask.version} onClose={() => setAsk(null)} actions={<><Button onClick={() => setAsk(null)}>Not now</Button><Button primary disabled={!ok} onClick={() => go(ask)}>Install EMBER {ask.version}</Button></>}>
      <p>This replaces EMBER's program and its sound decoders on drive {d!.drive}. Music, playlists and settings stay. {now && now !== ask.version ? `EMBER ${now} is kept so you can go back.` : ''}</p>
      {now && newer(now, ask.version) && <div className="warn">This is older than EMBER {now}, which is on the iPod now.</div>}
      {!proven(ask) && <div className="warn">EMBER {ask.version} has not been tried on an iPod as far as EMBER DESKTOP knows. {now ? `If it does not start, connect in disk mode and press Go back for EMBER ${now}.` : ''}</div>}
      {d!.support === 'experimental' && <div className="warn">{d!.note}</div>}
      <label className="rowline" style={{ flexWrap: 'nowrap' }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>The cable stays in until this is finished.</span></label></Modal>}
    {undo && <Modal title="Go back" onClose={() => setUndo(false)} actions={<><Button onClick={() => setUndo(false)}>Not now</Button><Button primary onClick={() => { setUndo(false); s.run('rollback', () => api.rollback(d!.key), r => r) }}>Swap versions</Button></>}><p>EMBER {d?.firmware?.previous} takes the place of {now}. The two are swapped, so doing this again undoes it.</p></Modal>}
    {done && <Modal title="Copied" onClose={() => setDone(null)} actions={<><Button onClick={() => setDone(null)}>Close</Button><Button primary icon="ic-power" onClick={() => { setDone(null); s.run('eject', () => api.eject(d!.key), () => 'Ejected. Now restart the iPod with MENU + SELECT.') }}>Eject the iPod</Button></>}>
      <p>EMBER {done.version} is on the iPod. {done.verified_files} files were read back and match.</p>{!done.bootloader_seen && <div className="warn">There is no sign yet that this iPod has started EMBER before. If it opens Apple's software, it still needs the boot loader.</div>}
      <ol className="steps"><li>Eject the iPod here.</li><li>Hold MENU + SELECT until the screen goes black, then let go.</li><li>Look in Settings, About on the iPod for version {done.version}.</li></ol><small>EMBER DESKTOP confirms the new version really started the next time the iPod connects.</small></Modal>}
    {boot && <Boot close={() => setBoot(false)} />}
  </>
}
function Boot({ close }: { close: () => void }) {
  const s = useStore(), [st, setSt] = useState<DfuState>({ present: false, count: 0 }), [act, setAct] = useState('check'), [word, setWord] = useState(''), [nano, setNano] = useState(false), [sent, setSent] = useState<string | null>(null)
  useEffect(() => { let live = true; const f = () => api.dfu().then(x => live && setSt(x)).catch(() => {}); f(); const t = setInterval(f, 1500); return () => { live = false; clearInterval(t) } }, [])
  const A: Record<string, [string, string, string]> = { check: ['Check the chip', 'Changes nothing. Shows the storage chip on the iPod\'s screen.', ''], try: ['Start once', 'Starts from memory. The boot chip is not touched.', ''], install: ['Install', 'Writes the boot chip, so EMBER starts by itself. There is no full backup of that chip.', 'INSTALL'], remove: ['Remove', 'Puts Apple\'s boot code back in the boot chip.', 'REMOVE'] }
  const need = A[act][2], can = st.count === 1 && nano && word === need && !s.busy
  return <Modal title="Boot loader" onClose={s.busy ? undefined : close} actions={<><Button disabled={!!s.busy} onClick={close}>Close</Button><Button primary disabled={!can} onClick={async () => { const r = await s.run('dfu', () => api.dfuSend(act, word, nano)); setWord(''); if (r) setSent(r) }}>{A[act][0]}</Button></>}>
    <div className="rowline">{Object.entries(A).map(([k, v], i) => <Button key={k} seed={i} primary={k === act} onClick={() => { setAct(k); setWord(''); setSent(null) }}>{v[0]}</Button>)}</div>
    <p>{A[act][1]}</p>{need && <div className="warn">Never cut the power or pull the cable while the boot chip is being written.</div>}
    <ol className="steps"><li>Keep the cable in. Hold MENU + SELECT for about 12 seconds, until the screen goes black and stays black.</li><li>Let go when this says it is found: <Chip on={st.present}>{st.count > 1 ? 'MORE THAN ONE FOUND' : st.present ? 'FOUND IN DFU MODE' : 'WAITING'}</Chip></li></ol>
    <label className="rowline" style={{ flexWrap: 'nowrap' }}><input type="checkbox" checked={nano} onChange={e => setNano(e.target.checked)} /><span>This is an iPod nano 3rd generation. In DFU mode it looks the same as an iPod classic, so only you can confirm it.</span></label>
    {need && <label className="field"><span>Type {need} to go on</span><input value={word} onChange={e => setWord(e.target.value)} autoComplete="off" spellCheck={false} /></label>}
    {sent && <div className="warn">{sent}</div>}</Modal>
}
