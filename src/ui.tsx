import { CSSProperties, ReactNode, useEffect, useLayoutEffect, useRef, createContext, useContext } from 'react'
import { createPortal } from 'react-dom'
import L from './letters.json'
import { form, fromPress, melt } from './live/flow'
import { spray } from './live/spray'
import { Water, water } from './live/water'

export const Simple = createContext(false)
type G = [number, number, number, number, number, number]
const glyphs = L.g as unknown as Record<string, G[]>

// The same arithmetic as gfx.c, so a title is cut from the same letters as on the iPod.
const lattice = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return (h ^ (h >>> 16)) & 255
}
const enc = new TextEncoder()

/** A title cut out of magazines. Falls back to the reading face for letters the set lacks. */
export function Cut({ text, size = 40, className = '', max }: { text: string; size?: number; className?: string; max?: number }) {
  const simple = useContext(Simple)
  const fits = !simple && [...text].every(c => c === ' ' || glyphs[c.toUpperCase()])
  let seed = 0
  for (const b of enc.encode(text)) seed = (Math.imul(seed, 31) + b) | 0
  const letters: { g: G; x: number }[] = []
  let x = 0, scrap = false, i = 0
  if (fits) for (const c of text) {
    if (c === ' ') { x += L.size * 5 / 16; scrap = false; continue }
    const r = lattice(seed & 0xffff, i++)
    scrap = !scrap && r < 128
    const g = glyphs[c.toUpperCase()][(scrap ? 1 : 0) + (text === 'EMBER' ? 0 : r & 2)]
    letters.push({ g, x }); x += g[5]
  }
  if (max && x * size / L.size > max) size = Math.max(22, max * L.size / x)
  const k = size / L.size
  if (!fits || (max && x * k > max + 1)) return <span className={'cut-plain ' + className} style={{ fontSize: size * .95 }}>{text}</span>
  return <span className={'cut ' + className} role="img" aria-label={text} style={{ width: x * k, height: size * 1.25 }}>
    {letters.map(({ g, x }, n) => <i key={n + text} style={{
      left: x * k, top: size * 1.02 + g[4] * k, width: g[2] * k, height: g[3] * k, animationDelay: n * 14 + 'ms',
      maskSize: `${L.w * k}px ${L.h * k}px`, maskPosition: `${-g[0] * k}px ${-g[1] * k}px`,
    }} />)}
  </span>
}

export const Ink = ({ name, size = 28, className = '' }: { name: string; size?: number; className?: string }) =>
  <i aria-hidden className={'ico ' + className} style={{ width: size, height: size, maskImage: `url(/art/${name}.png)` }} />

/** EMBER's eye. It blinks */
export const Eye = ({ size }: { size: number }) => <i aria-hidden className="ico eye" style={{ width: size, height: size }} />

/** drops that find each other and become the eye: something is being read or fetched */
export const Drops = ({ size = 90, label }: { size?: number; label?: string }) => <div className="drops" role="status" aria-label={label ?? 'One moment'}><svg viewBox="0 0 120 120" width={size} height={size} aria-hidden><defs><filter id="goo" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" /></filter></defs><g filter="url(#goo)" fill="currentColor">{[0, 1, 2, 3, 4].map(i => <g key={i} transform={`rotate(${i * 72} 60 60)`}><circle cx="60" cy="60" r={[8, 6, 9, 7, 6.5][i]} style={{ animationDelay: i * 45 + 'ms' }} /></g>)}</g></svg><i className="ico eye" style={{ width: size * .74, height: size * .74 }} />{label && <span>{label}</span>}</div>

/** a notice: gathers from a drop at the corner, and goes the same way */
export function Toast({ t }: { t: { id: number; text: string; bad: boolean; act?: { label: string; run: () => void } } }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const el = ref.current!, at = () => { const b = el.getBoundingClientRect(); return [b.right - 26, b.bottom + 6] as const }, off = form(el, ...at()); if (!t.bad) spray(at()[0], at()[1] - 14, 3, { up: 150 }); return () => { off(); melt(el, ...at()) } }, [])
  return <div ref={ref}><Strip tone={t.bad ? 'paper' : 'ink'} seed={t.id}><Ink name={t.bad ? 'ic-bolt' : 'ic-check'} size={24} />{t.text}{t.act && <button className="undo" onClick={t.act.run}>{t.act.label}</button>}</Strip></div>
}

/** corners that are a little off, always the same way for the same seed */
function corners(seed: number, skew: number, j = 3): CSSProperties {
  const q = (i: number) => ((lattice(seed, i) / 255 - .5) * 2 * j).toFixed(1) + 'px'
  return { '--sk': skew + 'px', '--a': q(1), '--b': q(2), '--c': q(3), '--d': q(4), '--e': q(5) } as CSSProperties
}
export function Strip({ children, seed = 1, skew = 10, tone = 'ink', className = '', style, onClick, title, disabled }: {
  children?: ReactNode; seed?: number; skew?: number; tone?: 'ink' | 'paper' | 'chosen' | 'bare'; className?: string; style?: CSSProperties; onClick?: () => void; title?: string; disabled?: boolean
}) {
  const T = onClick ? 'button' : 'div'
  return <T className={`strip ${tone} ${className}`} style={{ ...corners(seed, skew), ...style }} onClick={onClick} title={title} disabled={onClick ? disabled : undefined}>{children}</T>
}
export const Button = ({ children, onClick, primary, disabled, icon, seed = 5, title }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; icon?: string; seed?: number; title?: string }) =>
  <Strip tone={primary ? 'paper' : 'ink'} className="btn" seed={seed} skew={8} onClick={onClick} disabled={disabled} title={title}>{icon && <Ink name={icon} size={19} />}<span>{children}</span></Strip>
export const Chip = ({ children, on }: { children: ReactNode; on?: boolean }) => <Strip tone={on ? 'paper' : 'ink'} className="chip" skew={5} seed={9}>{children}</Strip>
export const Panel = ({ title, children, seed = 3, className = '', right }: { title?: ReactNode; children: ReactNode; seed?: number; className?: string; right?: ReactNode }) =>
  <section className={'panel ' + className} style={corners(seed, 9, 4)}>{(title || right) && <header><h2>{title}</h2>{right}</header>}{children}</section>
export const Toggle = ({ on, set, label, hint, disabled }: { on: boolean; set: (b: boolean) => void; label: string; hint?: string; disabled?: boolean }) =>
  <button className="toggle" role="switch" aria-checked={on} disabled={disabled} onClick={() => set(!on)}><span><b>{label}</b>{hint && <small>{hint}</small>}</span><Chip on={on}>{on ? 'ON' : 'OFF'}</Chip></button>

/** level as slanted blocks, from em_blocks. value null = still unknown, nothing is made up */
export const Blocks = ({ value, n = 24 }: { value: number | null; n?: number }) => {
  const lit = value === null ? 0 : value >= 1 ? n : Math.floor(value * n)
  return <div className={'blocks' + (value === null ? ' unknown' : value < 1 ? ' filling' : '')} role="progressbar" aria-valuenow={value === null ? undefined : Math.round(value * 100)}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < lit ? 'on' : ''} style={value === null ? { animationDelay: i * -70 + 'ms' } : undefined} />)}</div>
}

function rnd(seed: number) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function burstPath(cx: number, cy: number, r0: number, r1: number, n: number, seed: number, sx = 1) {
  const r = rnd(seed), u = (a: number, b: number) => a + r() * (b - a)
  return Array.from({ length: 2 * n }, (_, i) => { const a = Math.PI * i / n + u(-.08, .08), R = i % 2 ? r1 : r0; return `${(cx + sx * R * u(.86, 1.1) * Math.cos(a)).toFixed(1)},${(cy + R * u(.9, 1.08) * Math.sin(a)).toFixed(1)}` }).join(' ')
}
export function Burst({ icon, size = 170, seed = 4, invert }: { icon: string; size?: number; seed?: number; invert?: boolean }) {
  const a = invert ? 'var(--ink)' : 'var(--paper)', b = invert ? 'var(--paper)' : 'var(--ink)'
  return <div className="burst" style={{ width: size, height: size, color: invert ? 'var(--paper)' : 'var(--ink)' }}><svg viewBox="0 0 200 200">
    <polygon points={burstPath(100, 100, 97, 66, 9, seed)} fill={a} /><polygon points={burstPath(100, 100, 89, 60, 9, seed)} fill={b} /><polygon points={burstPath(100, 100, 82, 55, 9, seed)} fill={a} />
  </svg>{icon === 'sy-eye' ? <Eye size={size * .46} /> : <Ink name={icon} size={size * .46} />}</div>
}

/** the diagonal of paper with comic dots along its edge: scenes.py, for any window size */
export function Scene({ kind }: { kind: 'listing' | 'options' }) {
  const ref = useRef<HTMLCanvasElement>(null), simple = useContext(Simple), top = useRef<HTMLCanvasElement>(null), w = useRef<Water | null>(null)
  // the moving one lies on the still one, and is missing when it should be or cannot run
  useEffect(() => { if (simple || matchMedia('(prefers-reduced-motion:reduce)').matches) return; w.current = water(top.current!, kind); if (!w.current) top.current!.style.display = 'none'; return () => { w.current?.stop(); w.current = null } }, [simple])
  useEffect(() => { w.current?.kind(kind) }, [kind])
  useEffect(() => {
    const c = ref.current!
    const draw = () => {
      const k = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d')!
      c.width = W * k; c.height = H * k; g.scale(k, k); g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
      if (simple) return
      g.fillStyle = '#fff'; g.beginPath()
      const edge = kind === 'listing' ? (y: number) => W * .93 - y * .30 : () => 0
      const top = (x: number) => Math.max(H * .80, 648) - x * .16
      const step = 15
      for (let j = 0, y = 0; y < H + step; y += step * .5, j++) for (let x = j % 2 ? step / 2 : 0; x < W + step; x += step) {
        const d = kind === 'listing' ? (x < edge(y) + 3 ? 1 - (edge(y) - x) / 120 : 0) : (y < top(x) + 3 ? 1 - (top(x) - y) / 90 : 0)
        const r = Math.min(Math.max(0, d) * .85 * step * .72, step * .75)
        if (r > .7) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) }
      }
      if (kind === 'listing') { g.moveTo(edge(0), 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(edge(H), H) }
      else { g.moveTo(0, top(0)); g.lineTo(W, top(W)); g.lineTo(W, H); g.lineTo(0, H) }
      g.fill()
    }
    draw(); const o = new ResizeObserver(draw); o.observe(c); return () => o.disconnect()
  }, [kind, simple])
  return <><canvas className="scene" ref={ref} aria-hidden />{!simple && <canvas className="scene" ref={top} aria-hidden />}</>
}

export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) =>
  <div className="empty"><Burst icon={icon} size={230} seed={6} /><Strip className="empty-title" seed={12} skew={14}><Cut text={title} size={44} /></Strip><div className="empty-text">{children}</div></div>

export function Modal({ title, children, onClose, actions }: { title: string; children: ReactNode; onClose?: () => void; actions: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  const box = useRef<HTMLDivElement>(null), from = useRef(fromPress())
  useLayoutEffect(() => { const el = box.current!, off = form(el, ...from.current); return () => { off(); melt(el, ...fromPress()) } }, [])
  return createPortal(<div className="veil"><div ref={box} className="modal" role="dialog" aria-label={title}><Cut text={title} size={38} max={560} /><div className="modal-body">{children}</div><footer>{actions}</footer></div></div>, document.querySelector('.app')!)
}
export const bytes = (n: number | null | undefined) => n == null ? 'not known' : n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(n ? 1 : 0, Math.round(n / 1e3)) + ' KB'
/** 1.2.0 is written as 1.2 */
export const short = (v: string) => v.replace(/^(\d+\.\d+)\.0$/, '$1')
export const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const ago = (t: number) => { const s = Date.now() / 1000 - t; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t * 1000).toLocaleDateString() }
