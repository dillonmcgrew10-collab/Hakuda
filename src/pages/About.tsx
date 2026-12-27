import { api } from '../api'
import { useStore } from '../store'
import { Burst, Button, Cut, Panel, Strip } from '../ui'
export function About() {
  const s = useStore()
  return <div className="scroll" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}><Burst icon="sy-eye" size={320} seed={6} /><Strip className="empty-title" skew={16} seed={4}><Cut text="EMBER" size={76} /></Strip><p style={{ margin: '14px 0 24px', background: '#000', padding: '4px 22px' }}>EMBER DESKTOP {s.info?.version}</p>
    <div className="grid two" style={{ width: '100%' }}><Panel title="What it is" seed={3}><p>The desktop companion of EMBER, a music player firmware for the iPod nano. It installs EMBER, keeps your music and copies it over.</p></Panel><Panel title="Built with" seed={5}><div className="stack"><p>EMBER and EMBER DESKTOP are free software under the GPL. Drivers and decoders on the iPod come from Rockbox. Conversion uses FFmpeg{s.info?.ffmpeg ? ` ${s.info.ffmpeg}` : ' (not found)'}. The typefaces are under the Open Font License.</p><div className="rowline"><Button onClick={() => api.openPath('licenses')}>Licences</Button></div></div></Panel></div>
    <p className="small" style={{ background: '#000', padding: '6px 18px', marginTop: 18 }}>iPod is a trademark of Apple Inc. EMBER is not made or supported by Apple.</p></div>
}
