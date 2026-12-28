/* Sumi's place in the window: behind the strip that shows the iPod. She watches, reacts, and can be sent to rest. */
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { animate, onCalm, pointer, reduced } from './motion'
import { draw, EDGE, Hair, Mood, MOODS, placer, Pose, REST } from './sumi'
import { form, melt } from './flow'
import { spray } from './spray'

type Sign = '!' | '?' | '...' | 'note' | 'z' | 'heart' | null
const SIGN: Partial<Record<Mood, Sign>> = { excited: '!', confused: '?', thinking: '...', asleep: 'z' }
const FAST = new Set<keyof Pose>(['open', 'wink', 'smile', 'lookX', 'lookY', 'mouth'])
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), rand = (a: number, b: number) => a + Math.random() * (b - a)

export class Sumi {
  pose: Pose = { ...REST }; vel = Object.fromEntries(Object.keys(REST).map(k => [k, 0])) as unknown as Pose
  hair = new Hair(); base: Mood = 'calm'; mood: Mood = 'calm'; until = 0; sign: Sign = null; signAge = 0; rise = 0; riseV = 0; up = true; hover = false
  t = 0; blink = 2; shut = 0; twice = false; idle = 6; glance: [number, number, number] = [0, 0, 0]; wave = 0; pet = 0; petX = 0; hum = 0; drops: { x: number; y: number; v: number; r: number }[] = []; rings: { x: number; t: number }[] = []; drip = 7; acc = 0; stop: (() => void) | null = null
  constructor(public c: HTMLCanvasElement, public scale: number, public sunk: number, public onUp?: () => void) { this.hair.settle(placer(this.pose)) }
  /** react for a while, then go back to what she was doing */
  feel(m: Mood, secs: number, o: { wave?: number; sign?: Sign } = {}) { this.mood = m; this.until = this.t + secs; this.wave = o.wave ? this.t + o.wave : this.wave; this.show(o.sign !== undefined ? o.sign : SIGN[m] ?? null); this.pose.lift -= 1; this.vel.lift -= m === 'excited' || m === 'happy' ? 90 : 34; this.hair.kick(rand(-14, 14), 6); this.still() }
  settle(m: Mood) { if (this.base === m) return; this.base = m; this.since = this.t; if (this.t > this.until) { this.mood = m; this.show(SIGN[m] ?? null) } this.still() }
  show(s: Sign) { if (s !== this.sign) { this.sign = s; this.signAge = 0 } }
  head(): [number, number] { const b = this.c.getBoundingClientRect(); return [b.left + b.width * .46, b.top + b.height - (EDGE - 180) * this.scale + this.sunk] }
  start() { if (reduced()) { this.rise = 1; this.still(); return } this.stop ??= animate(dt => this.step(dt)) }
  end() { this.stop?.(); this.stop = null }
  /** the system asks for no motion: the face still changes, at once */
  still() { if (!reduced()) return; const m = { ...REST, ...MOODS[this.mood], wave: 0 }; this.pose = m; this.hair.settle(placer(m)); this.rise = this.up ? 1 : 0; this.paint() }
  step(dt: number) {
    if (document.hidden) return
    const now = performance.now(), lively = now - pointer.at < 1500 || this.t < this.until + .6 || this.rise < .995 || this.hover || !this.up
    this.acc += dt; if (this.acc < (lively ? 1 / 60 : this.mood === 'asleep' || !document.hasFocus() ? 1 / 12 : 1 / 24) - .003) return; dt = Math.min(.07, this.acc); this.acc = 0; this.t += dt; const t = this.t
    if (this.until && t > this.until) { this.until = 0; this.mood = this.base; this.show(SIGN[this.base] ?? null) }

    // long work: she looks up from it now and then
    if (this.base === 'thinking' && !this.until) { const m: Mood = (t - this.since) % 17 < 6 ? 'thinking' : 'calm'; if (m !== this.mood) { this.mood = m; this.show(SIGN[m] ?? null) } }
    // tired when nobody is there
    const alone = (now - Math.max(pointer.at, this.woke)) / 1000; if (this.base === 'calm' && !this.until) { const m: Mood = alone > 200 ? 'asleep' : alone > 110 ? 'sleepy' : 'calm'; if (m !== this.mood) { if (this.mood === 'asleep' && m === 'calm') this.feel('curious', 1.8, { sign: '!' }); else { this.mood = m; this.show(SIGN[m] ?? null) } } }

    const busy = this.mood === 'thinking' && !this.until, free = busy && this.hover; if (busy) this.show(free ? this.pet > .5 ? 'heart' : null : '...')
    const m: Pose = { ...REST, ...MOODS[free ? 'calm' : this.mood] }, awake = this.mood !== 'asleep' && this.mood !== 'sleepy'
    // where she looks: at the cursor, or at something of her own
    const [hx, hy] = this.head(), dx = pointer.x - hx, dy = pointer.y - hy, d = Math.hypot(dx, dy) || 1, see = awake && now - pointer.at < 5000 && (!busy || free || now - pointer.at < 900) && this.mood !== 'shy'
    if (see) { const k = Math.min(1, d / 220); m.lookX = dx / d * k; m.lookY = dy / d * k * .9 } else if (awake && t < this.glance[2]) { m.lookX = this.glance[0]; m.lookY = this.glance[1] }
    m.yaw += m.lookX * (this.hover ? .5 : .85); m.pitch += m.lookY * .8; m.tilt += m.lookX * .035
    if (awake) { this.idle -= dt; if (this.idle < 0) { this.idle = rand(7, 15); this.gesture() } }
    if (this.hover && (free || this.mood === 'calm')) { m.grin = 1; m.blush = .6; m.brow = .35 }
    if (this.pet > .5) Object.assign(m, MOODS.happy, { tilt: Math.sin(t * 5) * .06, mouth: 0 }); this.pet = Math.max(0, this.pet - dt * .7)

    // breathing, humming, waving
    m.breath = Math.sin(t * (this.mood === 'asleep' ? 1.15 : 1.75)); if (t < this.hum) m.tilt += Math.sin(t * 6.300) * .05
    m.wave = t < this.wave ? 1 : 0; if (m.wave) m.think = 0
    // blinking, sometimes twice
    if (this.mood !== 'happy' && this.mood !== 'asleep') { this.blink -= dt; if (this.blink < 0) { this.shut = .13; this.twice = !this.twice && Math.random() < .18; this.blink = this.twice ? .26 : rand(2.200, 5.500) } } if (this.shut > 0) { this.shut -= dt; m.open = 0; m.wink = 0 }

    for (const k in m) { const q = k as keyof Pose; if (q === 'breath') { this.pose.breath = m.breath; continue } const w = q === 'open' || q === 'wink' ? 34 : FAST.has(q) ? 17 : q === 'wave' || q === 'think' ? 9 : 10.500, z = FAST.has(q) || q === 'wave' || q === 'think' ? 1 : .62, n = Math.ceil(dt / .012), h = dt / n; for (let i = 0; i < n; i++) { this.vel[q] += ((m[q] - this.pose[q]) * w * w - this.vel[q] * 2 * z * w) * h; this.pose[q] += this.vel[q] * h } }
    this.hair.step(dt, placer(this.pose), i => Math.sin(t * .9 + i * .55) * 1.500 + Math.sin(t * .37 + i) * 1.200)

    // up out of the strip, and down again
    const was = this.rise; for (let i = 0; i < 4; i++) { this.riseV += (((this.up ? 1 : 0) - this.rise) * 95 - this.riseV * 12.500) * dt / 4; this.rise += this.riseV * dt / 4 } if (was < .35 && this.rise >= .35 && this.up) { const b = this.c.getBoundingClientRect(); spray(b.left + b.width * .46, b.bottom - 26, 9, { up: 260, wide: 2.300, size: 4.500 }); this.hair.kick(0, 60); this.onUp?.() }
    if (!this.up && this.rise < .01) { this.rise = 0; this.paint(); this.end(); return false }

    // now and then the drop in her hair lets one go
    this.drip -= dt; if (this.drip < 0 && this.rise > .9) { this.drip = rand(9, 20); const e = this.hair.locks[this.hair.locks.length - 1].p[4]; this.drops.push({ x: e[0], y: e[1] + 8, v: 0, r: 4.200 }) }
    for (const p of this.drops) { p.v += 620 * dt; p.y += p.v * dt } for (const p of this.drops) if (p.y > EDGE - 3) this.rings.push({ x: p.x, t: 0 }); this.drops = this.drops.filter(p => p.y <= EDGE - 3); for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < .7)
    this.signAge += dt; this.paint()
  }
  woke = performance.now(); since = 0
  gesture() { if (this.until || this.pet) return; const r = Math.random(), t = this.t; if (r < .38) this.glance = [rand(-1, 1), rand(-.7, .4), t + rand(.9, 2)]; else if (r < .56) this.feel('glad', 2); else if (r < .7) { this.hum = t + 3.200; this.feel('glad', 3.200, { sign: 'note' }) } else if (r < .8) this.feel('curious', 1.900); else if (r < .87) this.feel('wink', 1) ; else this.vel.tilt += rand(-1, 1) > 0 ? 1.600 : -1.600 }
  paint() {
    const c = this.c, k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d')!; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k) }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); if (this.rise <= .005) return
    const s = this.scale, x0 = W * .46 - 200 * s, edge = H - 24, y0 = edge - EDGE * s + this.sunk + (1 - this.rise) * EDGE * s
    // she is behind the strip; only her fingers come over it
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, edge + 1); g.lineTo(0, edge - 1); g.clip(); g.translate(x0, y0); g.scale(s, s); draw(g, this.pose, this.hair, { time: this.t })
    for (const p of this.drops) { g.fillStyle = '#ffb3d4'; g.strokeStyle = '#241031'; g.lineWidth = 2; const l = 1 + Math.min(1, p.v / 420); g.beginPath(); g.moveTo(p.x, p.y - p.r * 1.900 * l); g.quadraticCurveTo(p.x + p.r, p.y - 2, p.x + p.r, p.y + 1); g.arc(p.x, p.y + 1, p.r, 0, Math.PI); g.quadraticCurveTo(p.x - p.r, p.y - 2, p.x, p.y - p.r * 1.900 * l); g.fill(); g.stroke() } g.restore()
    if (this.rise > .96 && !this.sunk) { g.save(); g.beginPath(); g.rect(0, edge - 1, W, 25); g.clip(); g.translate(x0, y0); g.scale(s, s); draw(g, { ...this.pose, breath: 0 }, this.hair, { time: this.t, fingers: true }); g.restore() }
    for (const r of this.rings) { g.save(); g.globalAlpha = 1 - r.t / .7; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse(x0 + r.x * s, edge - 1, 4 + r.t * 34, 1.500 + r.t * 7, 0, Math.PI, 0); g.stroke(); g.restore() }
    if (this.sign && this.rise > .9) this.bubble(g, x0 + 322 * s + this.pose.yaw * 5, Math.max(30, y0 + 74 * s), s)
  }
  /** what she thinks, in a drop of white gel */
  bubble(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    const a = this.signAge, p = reduced() ? 1 : 1 - Math.exp(-a * 9) * Math.cos(a * 17), R = Math.max(17, 34 * s) * Math.max(0, p), t = this.t; g.save(); g.translate(x, y + Math.sin(t * 1.900) * 1.500); g.beginPath()
    for (let i = 0; i <= 36; i++) { const w = i / 36 * 6.2832, r = R * (1 + .045 * Math.sin(w * 2 + t * 2.600) + .03 * Math.sin(w * 3 - t * 3.300) + .42 * Math.exp(-Math.pow((((w - 2.500 + 9.425) % 6.2832) - 3.1416) / .2, 2))); g.lineTo(Math.cos(w) * r * 1.060, Math.sin(w) * r * .94) } g.closePath(); g.lineWidth = 5; g.strokeStyle = '#000'; g.stroke(); g.fillStyle = '#fff'; g.fill()
    g.fillStyle = '#241031'; g.textAlign = 'center'; g.textBaseline = 'middle'; const z = R * .062
    if (this.sign === '...') for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(i * 6.500 * z, Math.sin(t * 5 - i) * 1.500 * z, 2 * z, 0, 7); g.fill() }
    else if (this.sign === 'heart') { g.fillStyle = '#ee6fae'; g.beginPath(); g.moveTo(0, 8 * z); g.bezierCurveTo(-13 * z, -1 * z, -8 * z, -10 * z, 0, -4 * z); g.bezierCurveTo(8 * z, -10 * z, 13 * z, -1 * z, 0, 8 * z); g.fill() }
    else if (this.sign === 'note') { g.rotate(Math.sin(t * 6.300) * .16); g.beginPath(); g.ellipse(-4 * z, 6 * z, 4 * z, 3 * z, -.4, 0, 7); g.fill(); g.fillRect(-1.300 * z, -9 * z, 2 * z, 15 * z); g.beginPath(); g.moveTo(-1 * z, -9 * z); g.quadraticCurveTo(8 * z, -6 * z, 6 * z, 2 * z); g.quadraticCurveTo(5 * z, -3 * z, -1 * z, -4 * z); g.fill() }
    else { g.font = `${21 * z}px Anton`; g.fillText(this.sign === 'z' ? 'Zz' : this.sign!, 0, 1.500 * z) } g.restore()
  }
}

/** true things that help, chosen by what is going on */
function hints(s: ReturnType<typeof useStore>): string[] {
  const d = s.device, o: string[] = []
  if (s.updating || s.progress) return ['Leave the cable in. I am watching it.', 'Still going. No need to press anything.']
  if (!d) o.push('Your iPod hides on Only charge. Try Settings, USB cable, Copy music on it.', 'No iPod needed to add songs. I can wait.')
  else { if (s.update) o.push(`EMBER ${s.update.version} is here. The old one stays on the iPod as the way back.`); o.push('Eject before you pull the cable. Then EMBER reads your new songs.') }
  if (!s.tracks.length) o.push('Drop songs anywhere on this window. I will not mind.'); else { const n = s.tracks.filter(t => t.missing.length).length; if (n) o.push(`${n} ${n === 1 ? 'song has' : 'songs have'} missing details. Music Library can fix that.`) }
  if (s.settings?.inbox_on) o.push('Songs in the music inbox add themselves.'); o.push('You can scratch my head, you know.'); return o
}

export function Companion({ awake }: { awake: boolean }) {
  const s = useStore(), box = useRef<HTMLDivElement>(null), can = useRef<HTMLCanvasElement>(null), me = useRef<Sumi | null>(null), [room, setRoom] = useState(true), [said, setSaid] = useState<string | null>(null), talk = useRef<HTMLDivElement>(null), turn = useRef(0), on = s.settings!.companion && awake
  const [gone, setGone] = useState(!on)
  // her size follows the space between the last entry and the strip
  useEffect(() => {
    const nav = box.current!.closest('nav')!, fit = () => { const last = [...nav.querySelectorAll<HTMLElement>('button.nav,button.nav-on')].pop(); if (!last) return; const free = nav.querySelector<HTMLElement>('.plug')!.offsetTop - last.offsetTop - last.offsetHeight + 14, k = clamp(free / 352, .42, .66), sunk = Math.max(0, 352 * k - free); setRoom(free > 62); box.current!.style.height = Math.min(free, 352 * k) + 24 + 'px'; if (me.current) { me.current.scale = k; me.current.sunk = sunk; me.current.still() } }
    me.current = new Sumi(can.current!, .55, 0); fit(); const o = new ResizeObserver(fit); o.observe(nav); const c = onCalm(() => { me.current!.end(); me.current!.still(); me.current!.start() }); return () => { o.disconnect(); c(); me.current!.end(); me.current = null }
  }, [])
  const here = on && room
  useEffect(() => { const m = me.current!; m.up = here; if (here) { setGone(false); m.woke = performance.now(); if (m.rise < .1) m.feel(m.t ? 'glad' : 'excited', 2.400, { wave: 1.700, sign: null }); m.start() } else { setSaid(null); m.still(); const t = setTimeout(() => setGone(true), 700); return () => clearTimeout(t) } }, [here])

  /* what she notices */
  const working = !!s.progress || !!s.updating || !!s.busy || s.queue.jobs.some(j => j.state === 'working'), was = useRef({ key: undefined as string | undefined, working, toast: 0 })
  useEffect(() => { me.current!.settle(working ? 'thinking' : 'calm') }, [working])
  useEffect(() => { const k = s.device?.key, b = was.current.key; was.current.key = k ?? ''; if (b === undefined) return; if (k && k !== b) me.current!.feel('excited', 3, { wave: 1.800 }); else if (!k && b) me.current!.feel('curious', 2.600, { sign: '?' }) }, [s.device?.key])
  useEffect(() => { if (was.current.working && !working) me.current!.feel('happy', 2.400, { sign: 'note' }); was.current.working = working }, [working])
  useEffect(() => { const t = s.toasts[s.toasts.length - 1]; if (!t || t.id === was.current.toast) return; was.current.toast = t.id; me.current!.feel(t.bad ? 'confused' : 'glad', t.bad ? 4.500 : 2.400, { sign: t.bad ? '?' : null }) }, [s.toasts])

  useEffect(() => { if (!said) return; const el = talk.current!, b = el.getBoundingClientRect(), off = form(el, b.left - 14, b.bottom - 12), t = setTimeout(() => setSaid(null), 1800 + said.length * 62); return () => { clearTimeout(t); off(); melt(el, b.left - 14, b.bottom - 12) } }, [said])
  const click = () => { const m = me.current!, n = turn.current++, l = hints(s); m.woke = performance.now(); m.feel((['happy', 'wink', 'excited', 'shy'] as Mood[])[n % 4], 1.900, { sign: n % 4 === 0 ? 'heart' : null, wave: n % 4 === 2 ? 1.400 : 0 }); m.vel.lift -= 60; const [x, y] = m.head(); spray(x, y - 150 * m.scale, 4, { up: 150, wide: 2.6 }); setSaid(l[n % l.length]) }
  // to and fro over her head is a scratch behind the ear
  const move = (e: React.PointerEvent) => { const m = me.current!, d = e.clientX - m.petX; if (Math.abs(d) < 60) m.pet = Math.min(1.300, m.pet + Math.abs(d) * .0085); m.petX = e.clientX; if (m.pet > .5 && m.sign !== 'heart') m.show('heart') }
  return <div ref={box} className={'sumi' + (gone ? ' gone' : '')}>
    <canvas ref={can} aria-hidden />
    {here && <><button className="sumi-hit" aria-label="Sumi. Press for a hint" onClick={click} onPointerMove={move} onPointerEnter={() => { me.current!.hover = true; me.current!.woke = performance.now() }} onPointerLeave={() => { me.current!.hover = false; if (me.current!.sign === 'heart') me.current!.show(null) }} /><button className="sumi-rest" title="Let Sumi rest" onClick={() => s.save({ companion: false })}><i /></button></>}
    {!s.settings!.companion && room && <button className="sumi-call" title="Call Sumi" onClick={() => s.save({ companion: true })}><i /></button>}
    <div className="sumi-says" role="status">{said && <div ref={talk}>{said}</div>}</div>
  </div>
}
