import { useEffect, useState, ReactNode } from 'react'
import { api } from '../api'
import { useStore } from '../store'
import type { DfuState } from '../types'
import { Button, Chip } from '../ui'
/** what each boot loader image does, and what the iPod's own screen says when it went well */
export const ACTS: Record<string, { name: string; does: string; word: string }> = {
  check: { name: 'Check the chip', does: 'Changes nothing. The iPod shows a page of text.', word: '' },
  try: { name: 'Start once', does: 'Starts EMBER from memory. After a restart everything is as it was.', word: '' },
  install: { name: 'Install for good', does: 'Writes to the chip that starts the iPod, so that EMBER starts by itself. Apple\'s own start-up code is saved there first. There is no full backup of that chip.', word: 'INSTALL' },
  remove: { name: 'Remove', does: 'Puts Apple\'s start-up code back. The iPod then starts Apple\'s software again.', word: 'REMOVE' },
}
/** DFU mode, and sending one image. sent: what the engine said */
export function Dfu({ act, sent, before }: { act: string; sent: (text: string) => void; before?: ReactNode }) {
  const s = useStore(), [st, setSt] = useState<DfuState>({ present: false, count: 0 }), [word, setWord] = useState(''), [nano, setNano] = useState(false), [help, setHelp] = useState(false), a = ACTS[act]
  useEffect(() => { let live = true; const f = () => api.dfu().then(x => live && setSt(x)).catch(() => {}); f(); const t = setInterval(f, 1500); return () => { live = false; clearInterval(t) } }, [])
  useEffect(() => { setWord('') }, [act])
  const can = !!s.info?.dfu_tool && st.count === 1 && nano && word === a.word && !s.busy
  return <div className="stack">{before}
    <ol className="steps"><li>Close iTunes. Keep the cable in.</li><li>Hold MENU and the centre button together, for about 12 seconds. The screen goes black, may light up, and goes black again.</li><li><span>Let go when this says it is found: <Chip on={st.present}>{st.count > 1 ? 'MORE THAN ONE FOUND' : st.present ? 'FOUND' : 'WAITING'}</Chip></span></li></ol>
    <label className="rowline" style={{ flexWrap: 'nowrap' }}><input type="checkbox" checked={nano} onChange={e => setNano(e.target.checked)} /><span>This is an iPod nano 3rd generation: short and wide. In this mode it looks the same as an iPod classic, so only you can tell.</span></label>
    {a.word && <label className="field"><span>Type {a.word} to go on</span><input value={word} onChange={e => setWord(e.target.value)} autoComplete="off" spellCheck={false} /></label>}
    <div className="rowline"><Button primary disabled={!can} onClick={async () => { const r = await s.run('dfu', () => api.dfuSend(act, word, nano)); setWord(''); if (r) sent(r) }}>{s.busy === 'dfu' ? 'Sending' : a.name}</Button><Button seed={2} onClick={() => setHelp(!help)}>It is not found</Button></div>
    {!s.info?.dfu_tool && s.info && <div className="warn">This step only works in the Windows version, and its tools are missing here.</div>}
    {help && <div className="warn"><p>Windows needs a driver for this mode. iTunes brings one: install it, restart the computer, close iTunes and try again.</p><p style={{ marginTop: 8 }}>Try another USB port and cable. Hold the buttons until the screen goes black the second time.</p><p style={{ marginTop: 8 }}>If it is still not found: the free program Zadig (zadig.akeo.ie) can give the device named USB DFU Device the driver WinUSB. Check that name twice. Another device would stop working.</p></div>}
  </div>
}
