import { api } from '../api'
import { useStore } from '../store'
import { Blocks, Button, bytes, Ink, Modal, short, Strip } from '../ui'
const mb = (n: number) => (n / 1e6).toFixed(n < 1e7 ? 1 : 0)
/** on the dashboard: one strip for EMBER DESKTOP itself, one for a new EMBER */
export function UpdateStrips() {
  const s = useStore(), u = s.upd; if (!u) return null
  const row = (what: 'app' | 'ember', title: string, sub: string, go: () => void, act: string) => <Strip key={what} seed={what === 'app' ? 14 : 18} skew={12} className="offer"><Ink name={what === 'app' ? 'ic-refresh' : 'sy-flame'} size={34} /><div className="grow"><b>{title}</b><small>{sub}</small></div><Button seed={3} onClick={() => s.showNews(what)}>What is new</Button><Button primary seed={6} onClick={go}>{act}</Button></Strip>
  return <>{u.offer && row('app', `EMBER DESKTOP ${short(u.offer.version)} is ready`, u.offer.short, s.getApp, 'Update')}{u.ember && row('ember', `EMBER ${u.ember.version} is out`, u.ember.short, s.getEmber, 'Download')}</>
}
export function Updates() {
  const s = useStore(), u = s.upd, g = s.updating, o = s.news === 'app' ? u?.offer : s.news === 'ember' ? u?.ember : null, app = s.news === 'app'
  if (g) { const end = g.step === 'Restarting'; return <Modal title={end ? 'Restarting' : 'Updating'} actions={end ? null : <Button onClick={() => api.updateStop()}>Stop</Button>}><p>{end ? 'EMBER DESKTOP closes now and comes back by itself.' : g.step === 'Checking' ? 'Checking the download' : 'Downloading'}</p><Blocks value={g.total ? g.done / g.total : null} n={36} /><small>{end ? 'This takes less than a minute.' : `${mb(g.done)} of ${mb(g.total)} MB. It is only used if it is exactly what the maker signed.`}</small></Modal> }
  if (!o || !u) return null
  return <Modal title={app ? `Version ${short(o.version)}` : `EMBER ${o.version}`} onClose={() => s.showNews(null)} actions={<><Button onClick={() => s.showNews(null)}>Later</Button><Button primary icon="ic-refresh" onClick={app ? s.getApp : s.getEmber}>{app ? 'Update and restart' : 'Download'}</Button></>}>
    <p>{app ? `You have ${short(u.version)}. This one brings:` : 'This one brings:'}</p><ol className="steps">{(o.news.length ? o.news : [o.short]).map(n => <li key={n}>{n}</li>)}</ol>
    <small>{bytes(o.size)}, from the EMBER page on GitHub. {app ? 'Your music, settings and iPod stay as they are.' : 'It goes to Firmware Installer. Your iPod is not changed until you install it there.'}</small></Modal>
}
