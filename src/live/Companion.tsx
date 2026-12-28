/* Sumi herself: how she moves, where she is, what she notices and when she speaks up. What she says is in lines.ts, what she thinks in critic.ts and mind.ts. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMusic } from '../music/data'
import { useStore } from '../store'
import type { Review, Track } from '../types'
import { animate, onCalm, pointer, reduced } from './motion'
import { draw, EDGE, Eyes, Face, Lips, Mood, MOODS, paws, Pose, REST, TALL } from './sumi'
import { form, melt } from './flow'
import { spray } from './spray'
import { face } from './critic'
import { TIPS, Topic } from './lines'
import { Fill, mind, pickFrom, Said, World } from './mind'
import { clear, edges, MID, seaSpot, Spot, water } from './perch'
import { catify } from './puns'
import type { Zone } from './sumi'
import { voice } from './voice'
import { From, player, usePlayer } from '../music/player'

type Sign = '!' | '?' | '...' | 'note' | 'z' | 'heart' | null
const SIGN: Partial<Record<Mood, Sign>> = { excited: '!', confused: '?', thinking: '...', asleep: 'z' }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), rand = (a: number, b: number) => a + Math.random() * (b - a)
/** how quickly each part follows, and how much it overshoots */
const PULL: Record<keyof Pose, [number, number]> = { yaw: [10, .7], pitch: [10, .7], tilt: [10, .55], lift: [13, .4], open: [32, 1], lookX: [16, 1], lookY: [16, 1], earL: [22, .42], earR: [22, .42], mouth: [30, 1], blush: [8, 1], brow: [16, .8], paw: [12, .6], tail: [5, .6], sway: [4, 1], puff: [18, .5], swing: [6, .22], breath: [9, 1], phones: [7, .5] }

export class Sumi {
  pose: Pose = { ...REST }; vel = Object.fromEntries(Object.keys(REST).map(k => [k, 0])) as unknown as Pose; eyes: Eyes = 'open'; lips: Lips = 'cat'
  base: Mood = 'calm'; mood: Mood = 'calm'; until = 0; sign: Sign = null; signAge = 0; rise = 0; riseV = 0; up = true; hover = false; woke = performance.now(); since = 0
  t = 0; blink = 2; shut = 0; twice = false; idle = 6; twitch = 4; glance: [number, number, number] = [0, 0, 0]; paw = 0; pet = 0; petX = 0; petted = 0; fedUp = 0; call = 0; flap = 0; frame = 0; flip = 0; acc = 0; stop: (() => void) | null = null
  /** headphones on: there is music */ phones = false; lively = .5; tempo: { bpm: number; first: number } | null = null; /** the water she stands in, if it is water */ sea = false; onDown?: () => void
  constructor(public c: HTMLCanvasElement, public scale: number, public sunk: number, public onUp?: () => void) {}
  /** react for a while, then go back to what she was doing */
  feel(m: Mood, secs: number, o: { paw?: number; sign?: Sign } = {}) { this.mood = m; this.until = this.t + secs; if (o.paw) this.paw = this.t + o.paw; this.show(o.sign !== undefined ? o.sign : SIGN[m] ?? null); this.vel.lift -= m === 'excited' || m === 'happy' || m === 'fright' ? 170 : 60; this.vel.swing += rand(-60, 60); this.still() }
  settle(m: Mood) { if (this.base === m) return; this.base = m; this.since = this.t; if (this.t > this.until) { this.mood = m; this.show(SIGN[m] ?? null) } this.still() }
  show(s: Sign) { if (s !== this.sign) { this.sign = s; this.signAge = 0 } }
  /** middle of her face on the screen */
  head(): [number, number] { const b = this.c.getBoundingClientRect(); return [b.left + b.width * MID, b.bottom - 24 - EDGE * this.scale + this.sunk] }
  /** what is under this point */
  zone(x: number, y: number): Zone { const [hx, hy] = this.head(), X = (x - hx) / this.scale, Y = (y - hy) / this.scale, a = Math.abs(X); if (X > 186) return 'tail'; if (Y > 196) return 'paw'; if (Y < -140 && a > 40) return 'ear'; if (Y < -36) return 'head'; if (a < 30 && Y > 46 && Y < 116) return 'nose'; if (a > 34 && a < 112 && Y > 44 && Y < 108) return 'cheek'; return 'hair' }
  start() { if (reduced()) { this.rise = 1; this.still(); return } this.stop ??= animate(dt => this.step(dt)) }
  end() { this.stop?.(); this.stop = null }
  wear(m: Mood, open = false) { const f: Face = MOODS[m as Mood]; this.eyes = f.eyes ?? 'open'; this.lips = f.lips ?? 'cat'; const { eyes: _e, lips: _l, ...p } = f; return { ...REST, ...p, ...(open ? {} : { mouth: 0 }), ...(this.phones ? { phones: 1 } : { phones: 0 }) } as Pose }
  /** the system asks for no motion: the face still changes, at once */
  still() { if (!reduced()) return; this.pose = this.wear(this.mood, true); this.rise = this.up ? 1 : 0; this.paint() }
  step(dt: number) {
    if (document.hidden) return
    const now = performance.now(), lively = now - pointer.at < 1500 || this.t < this.until + .6 || this.rise < .995 || this.hover || !this.up || this.flap > 0
    this.acc += dt; if (this.acc < (lively ? 1 / 36 : this.mood === 'dancing' ? 1 / 24 : this.mood === 'asleep' || !document.hasFocus() ? 1 / 8 : 1 / 15) - .003) return; dt = Math.min(.1, this.acc); this.acc = 0; this.t += dt; const t = this.t
    // a new drawing now and then: that is the flipbook
    this.flip -= dt; if (this.flip < 0) { this.flip = this.mood === 'asleep' ? .5 : .17; this.frame = (this.frame + 1) % 3 }
    if (this.until && t > this.until) { this.until = 0; this.mood = this.base; this.show(SIGN[this.base] ?? null) }

    // long work: she looks up from it now and then
    if (this.base === 'thinking' && !this.until) { const m: Mood = (t - this.since) % 17 < 6 ? 'thinking' : 'calm'; if (m !== this.mood) { this.mood = m; this.show(SIGN[m] ?? null) } }
    // with music: now lost in it, now looking about, now dancing if the song is that kind
    if (this.base === 'listening' && !this.until) { const p = (t - this.since) % 48, m: Mood = p < 16 ? 'listening' : p < 27 ? 'calm' : p < 42 && this.lively > .42 && player.visuals !== 'off' ? 'dancing' : 'listening'; if (m !== this.mood) { this.mood = m; this.show(m === 'dancing' ? 'note' : null) } }
    // tired when nobody is there
    const alone = (now - Math.max(pointer.at, this.woke)) / 1000; if (this.base === 'calm' && !this.until) { const m: Mood = alone > 200 ? 'asleep' : alone > 110 ? 'sleepy' : 'calm'; if (m !== this.mood) { if (this.mood === 'asleep' && m === 'calm') this.feel('curious', 1.8, { sign: '!' }); else { this.mood = m; this.show(SIGN[m] ?? null) } } }

    const busy = this.mood === 'thinking' && !this.until, free = busy && this.hover; if (busy) this.show(free ? this.pet > .5 ? 'heart' : null : '...')
    const petting = this.pet > .5, m = this.wear(petting ? 'happy' : free ? 'calm' : this.mood, !petting), awake = this.mood !== 'asleep' && this.mood !== 'sleepy'
    // where she looks: at the cursor, or at something of her own
    const [hx, hy] = this.head(), dx = pointer.x - hx, dy = pointer.y - hy, d = Math.hypot(dx, dy) || 1, see = awake && now - pointer.at < 5000 && (!busy || free || now - pointer.at < 900) && this.mood !== 'shy'
    if (see) { const k = Math.min(1, d / 200); m.lookX = dx / d * k; m.lookY = dy / d * k * .9 } else if (awake && t < this.glance[2]) { m.lookX = this.glance[0]; m.lookY = this.glance[1] }
    m.yaw += m.lookX * (this.hover ? .5 : .85); m.pitch += m.lookY * .8; m.tilt += m.lookX * .04
    // the ear on that side turns to a cursor close by
    if (see && d < 260 && !this.until) { if (dx > 30) { m.earR += .22; m.earL -= .1 } else if (dx < -30) { m.earL += .22; m.earR -= .1 } }
    if (awake) { this.idle -= dt; if (this.idle < 0) { this.idle = rand(7, 15); this.gesture() } }
    this.twitch -= dt; if (this.twitch < 0) { this.twitch = rand(2.5, 9); this.vel[Math.random() < .5 ? 'earL' : 'earR'] -= rand(9, 17) }
    if (player.view.on && player.visuals !== 'off' && awake) { const b = player.listen().low; m.pitch += b * 1.1; m.lift += b * 7; m.sway = Math.max(m.sway, 1 + b * 2) }
    if (this.mood === 'dancing' && player.view.on) { const b = this.tempo ? (player.time() - this.tempo.first) * this.tempo.bpm / 60 / (this.tempo.bpm > 150 ? 2 : 1) : t * 1.6, k = .6 + this.lively * .7; m.lift -= Math.abs(Math.sin(Math.PI * b)) * 17 * k; m.tilt += Math.sin(Math.PI * b) * .085 * k; m.yaw += Math.sin(Math.PI * b) * 6 * k; m.swing += Math.sin(Math.PI * b) * 16 }
    if (petting) m.tilt = Math.sin(t * 5) * .06; this.pet = Math.max(0, this.pet - dt * .7)

    m.breath = Math.sin(t * (this.mood === 'asleep' ? 1.15 : 1.75)); m.paw = t < this.paw ? 1 : 0; m.swing += Math.sin(t * .9) * 5 - this.pose.yaw * 9
    if (this.flap > 0) m.mouth = this.flap; if (t < this.call) m.mouth = 1
    // blinking, sometimes twice
    if (this.eyes === 'open' || this.eyes === 'shine') { this.blink -= dt; if (this.blink < 0) { this.shut = .13; this.twice = !this.twice && Math.random() < .18; this.blink = this.twice ? .26 : rand(2.2, 5.5) } } if (this.shut > 0) { this.shut -= dt; m.open = 0 }

    const n = Math.ceil(dt / .012), h = dt / n; for (const k in m) { const q = k as keyof Pose, [w, z] = PULL[q]; for (let i = 0; i < n; i++) { this.vel[q] += ((m[q] - this.pose[q]) * w * w - this.vel[q] * 2 * z * w) * h; this.pose[q] += this.vel[q] * h } }

    // up out of the strip, and down again
    const was = this.rise; for (let i = 0; i < 4; i++) { this.riseV += (((this.up ? 1 : 0) - this.rise) * 95 - this.riseV * 12.5) * dt / 4; this.rise += this.riseV * dt / 4 } if (was < .35 && this.rise >= .35 && this.up) { const b = this.c.getBoundingClientRect(); spray(b.left + b.width * MID, b.bottom - 26, 9, { up: 260, wide: 2.3, size: 4.5 }); this.vel.swing += 90; this.onUp?.() }
    if (!this.up && this.rise < .01) { this.rise = 0; this.paint(); this.end(); this.onDown?.(); return false }
    this.signAge += dt; this.paint()
  }
  gesture() { if (this.until || this.pet || this.flap) return; const r = Math.random(), t = this.t; if (r < .38) this.glance = [rand(-1, 1), rand(-.7, .4), t + rand(.9, 2)]; else if (r < .56) this.feel('glad', 2); else if (r < .7) this.feel('glad', 3.2, { sign: 'note' }); else if (r < .82) this.feel('curious', 1.9); else if (r < .9) this.feel('wink', 1); else this.vel.tail += 6 }
  /** gone from here at once, up again elsewhere */
  duck(then: () => void) { this.onDown = () => { this.onDown = undefined; then() }; this.up = false; if (reduced() || this.rise < .01) { this.rise = 0; this.paint(); this.end(); this.onDown() } else this.start() }
  paint() {
    const c = this.c, k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d')!; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k) }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); if (this.rise <= .005) return
    const s = this.scale, x0 = W * MID, bx = this.sea && water.at ? c.getBoundingClientRect() : null, top = (x: number) => bx ? water.at!(bx.left + x) - bx.top : H - 24, edge = top(x0), y0 = edge - EDGE * s + this.sunk + (1 - this.rise) * TALL * s, look = { eyes: this.shut > 0 && this.eyes === 'shine' ? 'open' as Eyes : this.eyes, lips: this.lips, time: this.t, frame: this.frame }
    // she is behind the strip; only her paws come over it
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); if (bx) for (let i = 8; i >= 0; i--) g.lineTo(W * i / 8, top(W * i / 8)); else { g.lineTo(W, edge + 1); g.lineTo(0, edge - 1) } g.clip(); g.translate(x0, y0); g.scale(s, s); draw(g, this.pose, look); g.restore()
    if (this.rise > .9 && !this.sunk) { g.save(); g.translate(x0, y0 + (1 - this.rise) * -40); g.scale(s, s); paws(g, this.pose, look); g.restore() }
    if (this.sign && this.rise > .9) this.bubble(g, Math.min(W - 24, x0 + 196 * s + this.pose.yaw * 5), Math.max(28, y0 - 168 * s), s * 1.15)
  }
  /** what she thinks, in a drop of white gel */
  bubble(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    const a = this.signAge, p = reduced() ? 1 : 1 - Math.exp(-a * 9) * Math.cos(a * 17), R = Math.max(17, 34 * s) * Math.max(0, p), t = this.t; g.save(); g.translate(x, y + Math.sin(t * 1.900) * 1.500); g.beginPath()
    for (let i = 0; i <= 36; i++) { const w = i / 36 * 6.2832, r = R * (1 + .045 * Math.sin(w * 2 + t * 2.600) + .03 * Math.sin(w * 3 - t * 3.300) + .42 * Math.exp(-Math.pow((((w - 2.500 + 9.425) % 6.2832) - 3.1416) / .2, 2))); g.lineTo(Math.cos(w) * r * 1.060, Math.sin(w) * r * .94) } g.closePath(); g.lineWidth = 5; g.strokeStyle = '#000'; g.stroke(); g.fillStyle = '#fff'; g.fill()
    g.fillStyle = '#17141a'; g.textAlign = 'center'; g.textBaseline = 'middle'; const z = R * .062
    if (this.sign === '...') for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(i * 6.500 * z, Math.sin(t * 5 - i) * 1.500 * z, 2 * z, 0, 7); g.fill() }
    else if (this.sign === 'heart') { g.fillStyle = '#17141a'; g.beginPath(); g.moveTo(0, 8 * z); g.bezierCurveTo(-13 * z, -1 * z, -8 * z, -10 * z, 0, -4 * z); g.bezierCurveTo(8 * z, -10 * z, 13 * z, -1 * z, 0, 8 * z); g.fill() }
    else if (this.sign === 'note') { g.rotate(Math.sin(t * 6.300) * .16); g.beginPath(); g.ellipse(-4 * z, 6 * z, 4 * z, 3 * z, -.4, 0, 7); g.fill(); g.fillRect(-1.300 * z, -9 * z, 2 * z, 15 * z); g.beginPath(); g.moveTo(-1 * z, -9 * z); g.quadraticCurveTo(8 * z, -6 * z, 6 * z, 2 * z); g.quadraticCurveTo(5 * z, -3 * z, -1 * z, -4 * z); g.fill() }
    else { g.font = `${21 * z}px Anton`; g.fillText(this.sign === 'z' ? 'Zz' : this.sign!, 0, 1.500 * z) } g.restore()
  }
}

export type Do = string | (() => Line | null | Promise<Line | null>)
export interface Line extends Said { ask?: [string, Do][]; card?: Review }
const line = (t: Topic, f?: Fill, ask?: [string, Do][]): Line => ({ ...mind.line(t, f), ask })

/** her words, letter by letter. Her mouth moves with them */
function Words({ line, me, onReply, onEnd, room }: { line: Line; me: React.RefObject<Sumi | null>; onReply: (n: Do) => void; onEnd: () => void; room: number }) {
  const [n, setN] = useState(reduced() ? line.text.length : 0), box = useRef<HTMLDivElement>(null), held = useRef(false), full = n >= line.text.length, c = line.card
  useEffect(() => { const el = box.current!, b = el.getBoundingClientRect(), off = form(el, b.left - 14, b.bottom - 12); return () => { off(); melt(el, b.left - 14, b.bottom - 12); if (me.current) me.current.flap = 0 } }, [])
  // whole, wherever she stands: a long opinion moves down or up into the window
  useLayoutEffect(() => { const el = box.current!, says = el.parentElement!, put = () => { says.style.translate = ''; const b = says.getBoundingClientRect(), h = el.offsetHeight, top = b.bottom - h, x = b.left < 6 ? 6 - b.left : b.left + el.offsetWidth > innerWidth - 6 && says.classList.contains('up') ? innerWidth - 6 - b.left - el.offsetWidth : 0, y = top < 10 ? 10 - top : 0; if (x || y) says.style.translate = `${x}px ${y}px` }; put(); const o = new ResizeObserver(put); o.observe(el); return () => { o.disconnect(); says.style.translate = '' } }, [])
  useEffect(() => { if (full) { if (me.current) me.current.flap = 0; return } const c = line.text[n], t = setTimeout(() => { if (me.current) me.current.flap = /[aeiouy]/i.test(c) ? .75 : /[a-z]/i.test(c) ? .3 : .05; setN(n + 1) }, /[.!?]/.test(c) ? 150 : c === ',' ? 95 : 26); return () => clearTimeout(t) }, [n, full])
  useEffect(() => { if (!full) return; let left = 2200 + line.text.length * 42 + (line.ask ? 5500 : 0) + (c ? 6500 : 0); const t = setInterval(() => { if (held.current || box.current?.contains(document.activeElement)) return; left -= 250; if (left <= 0) onEnd() }, 250); return () => clearInterval(t) }, [full])
  return <div ref={box} className={'sumi-words' + (line.ask ? '' : ' aside') + (c ? ' review' : '')} style={{ maxWidth: room }} onPointerEnter={() => { held.current = true }} onPointerLeave={() => { held.current = false }} onClick={() => setN(line.text.length)}>
    {c && <div className="score"><b>{c.score.toFixed(1)}</b><span><small>out of 10</small>{c.title}</span></div>}
    <p aria-hidden>{line.text.slice(0, n)}<span>{line.text.slice(n)}</span></p>
    {c && <ul className={full ? 'full' : ''}><li>{c.like}</li>{c.but && <li className="but">{c.but}</li>}</ul>}
    {line.ask && <div className="sumi-ask">{line.ask.map(([a, to]) => <button key={a} onClick={e => { e.stopPropagation(); onReply(to) }}>{a}</button>)}</div>}
  </div>
}

/** how talkative: least time between two remarks, and how often something is worth one */
const TALK = { quiet: { gap: 900, k: .18 }, some: { gap: 110, k: 1 }, lots: { gap: 40, k: 1.8 } } as const
const PAGE: Record<string, Topic> = { home: 'home', songs: 'library', albums: 'library', artists: 'artists', lists: 'lists', loved: 'lovedpage', search: 'search', settings: 'settings', studio: 'studio', sync: 'sync', help: 'help', about: 'about' }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), who = (t: Track) => t.album_artist || t.artist

export function Companion({ awake }: { awake: boolean }) {
  const s = useStore(), m = useMusic(), v = usePlayer(), pin = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null), can = useRef<HTMLCanvasElement>(null), me = useRef<Sumi | null>(null), [host, setHost] = useState<Element | null>(null), [room, setRoom] = useState(true), [spot, setSpot] = useState<Spot | null>(null), [said, setSaid] = useState<{ id: number; line: Line } | null>(null)
  const set = s.settings!, on = set.companion && awake, [gone, setGone] = useState(!on), here = on && (room || !!spot && spot.kind !== 'home'), ids = useRef(0), clicks = useRef<number[]>([]), hello = useRef(false), view = useRef({ v: 'home', list: 0 }), tried = useRef(new Set<number>())
  // the newest of everything, for what happens later
  const world: World = { tracks: s.tracks, by: m.by, plays: m.plays, loved: m.loved, lists: m.lists }, R = useRef({ s, m, world, here, spot, said, set }); R.current = { s, m, world, here, spot, said, set }

  /* ---- where she is ---- */
  const home = (): Spot | null => { const nav = pin.current?.closest('nav'), last = nav && [...nav.querySelectorAll<HTMLElement>('button.nav,button.nav-on')].pop(), plug = nav?.querySelector<HTMLElement>('.plug'); if (!nav || !last || !plug) return null; const b = nav.getBoundingClientRect(), free = plug.offsetTop - last.offsetTop - last.offsetHeight + 14, k = clamp(free / TALL, .33, Math.min(.54, nav.offsetWidth * (1 - MID) / 290)); setRoom(free > 62); return { kind: 'home', left: b.left, edge: b.top + plug.offsetTop, w: nav.offsetWidth, h: Math.min(free, TALL * k), scale: k, sunk: Math.max(0, TALL * k - free), el: plug, say: 'right' } }
  const stand = (p: Spot) => { const c = me.current; if (!c) return; c.scale = p.scale; c.sunk = p.sunk; c.sea = p.kind === 'sea'; const b = box.current!; b.style.left = p.left + 'px'; b.style.top = p.edge - p.h + 'px'; b.style.width = p.w + 'px'; b.style.height = p.h + 24 + 'px'; where.current = { top: p.el?.getBoundingClientRect().top ?? 0, wide: p.el?.clientWidth ?? 0, since: Date.now() }; setSpot(p) }
  const where = useRef({ top: 0, wide: 0, since: 0 }), moving = useRef(0), moves = useRef(0)
  const go = (p: Spot | null) => { const c = me.current; if (!c || !p) return; const n = ++moves.current; setSaid(null); c.duck(() => { if (n !== moves.current || !me.current) return; stand(p); if (R.current.set.companion) { c.up = true; c.vel.lift -= 60; c.start() } }) }
  /** looks for a place, now or a little later. Not every time: often enough she is at home, over the iPod */
  const wander = (ms: number, sure = false) => { clearTimeout(moving.current); moving.current = window.setTimeout(() => { const { set, said, spot } = R.current; if (!me.current || !set.companion || document.querySelector('.modal,.opening')) return; if (said?.line.ask) { wander(4000, sure); return } if (document.querySelector('.now')) { const p = set.companion_roams ? seaSpot() : null; if (p) go(p); else if (spot?.kind !== 'home') go(home()); return }
    const l = set.companion_roams && (sure || Math.random() < .72) ? edges().slice(0, 4) : []; if (l.length) go(l[Math.floor(Math.pow(Math.random(), 1.6) * l.length)]); else if (spot?.kind !== 'home') go(home()) }, ms) }
  useEffect(() => { setHost(pin.current!.closest('.app')) }, [])
  useEffect(() => {
    if (!host || !can.current) return; me.current = new Sumi(can.current, .45, 0); const h = home(); if (h) stand(h)
    const nav = pin.current!.closest('nav')!, fit = () => { if (!me.current) return; const p = home(); if (R.current.spot?.kind === 'home' || !R.current.spot) { if (p) { stand(p); me.current.still() } } else { go(p); wander(900) } }, o = new ResizeObserver(fit); o.observe(nav); const c = onCalm(() => { me.current!.end(); me.current!.still(); me.current!.start() })
    // she does not float over a page that moves, nor over something that has come to where she stands
    const away = (e: Event) => { const p = R.current.spot; if (p?.kind === 'edge' && (e.target as Element)?.closest?.('main') && me.current?.up) { go(home()); wander(1500) } }; document.addEventListener('scroll', away, { capture: true, passive: true }); let now = false
    const watch = setInterval(() => { const p = R.current.spot, c = me.current; if (!c || document.hidden) return; const is = !!document.querySelector('.now'); if (is !== now) { now = is; wander(is ? 850 : 500, true); if (!is && p?.kind === 'sea') go(home()); return } if (!p || p.kind === 'home' || !c.up || c.rise < .9) return
      if (p.kind === 'sea') { if (!water.at) { go(home()); return } if (Math.abs((p.el?.clientWidth ?? 0) - where.current.wide) > 4) wander(300, true); return } if (!p.el?.isConnected || Math.abs(p.el.getBoundingClientRect().top - where.current.top) > 3 || !clear(p)) { go(home()); wander(1200) } else if (Date.now() - where.current.since > 260000 && !R.current.said) wander(0) }, 450)
    return () => { o.disconnect(); c(); document.removeEventListener('scroll', away, { capture: true }); clearInterval(watch); clearTimeout(moving.current); me.current!.end(); me.current = null }
  }, [host])
  useEffect(() => { if (!awake) return; const f = (e: Event) => { const d = (e as CustomEvent).detail as { view: string; found?: number }; const [k, id] = d.view.split(':'); view.current = { v: k, list: k === 'list' ? +id : 0 }; if (d.found === undefined) { if (R.current.spot?.kind === 'edge') go(home()); wander(900); visit(k) } else if (d.found === 0) maybe('nothing', .5, 240) }; addEventListener('ember:view', f); return () => removeEventListener('ember:view', f) }, [awake])
  const sec = useRef(''); useEffect(() => { if (!awake || sec.current === s.section) return; const first = !sec.current; sec.current = s.section; if (first) return; if (R.current.spot?.kind === 'edge') go(home()); wander(1000); if (s.section === 'music') visit(view.current.v); else { visit(s.section) } }, [s.section, awake])
  useEffect(() => { if (!set.companion_roams && spot && spot.kind !== 'home') go(home()); else if (set.companion_roams && awake) wander(1500) }, [set.companion_roams])

  /* ---- speaking ---- */
  const last = useRef(0), cool = useRef(new Map<string, number>())
  /** face, sound and words together. She makes a sound only when somebody touched her */
  const say = (l: Line, touched = false) => { const c = me.current; if (!c || !R.current.set.companion) return; last.current = Date.now(); c.woke = performance.now(); c.feel(l.mood ?? 'glad', Math.max(2.4, l.text.length * .06 + 2 + (l.card ? 4 : 0)), { sign: l.sign ?? null, paw: l.paw ? 1.7 : 0 }); if (touched && l.sound) { voice(l.sound, R.current.set.companion_voice); if (l.sound !== 'purr') c.call = c.t + (l.sound === 'yawn' ? .8 : .36) } setSaid({ id: ++ids.current, line: { ...l, text: catify(l.text) } }) }
  /** something happened. She may have a word about it: not every time, not twice in a row, not while she is being talked to */
  const may = (key: string, chance: number, every: number) => { const { said, here, set } = R.current, t = TALK[set.companion_talk], now = Date.now(); if (!here || said || now - last.current < t.gap * 1000 || now < (cool.current.get(key) ?? 0) || Math.random() > chance * t.k) return false; cool.current.set(key, now + every * 1000); return true }
  const maybe = (topic: Topic, chance: number, every: number, f?: Fill) => { if (!may(topic, chance, every)) return false; say(line(topic, f)); return true }
  /** a sure thing: greetings, the iPod, something that failed */
  const tell = (topic: Topic, f?: Fill) => { if (R.current.here) say(line(topic, f)) }
  const warm = (up: boolean) => { if (up) setTimeout(() => { if (R.current.here && !R.current.said) say(line('closer')) }, 5200) }
  const visit = (k: string) => { const { m, s } = R.current; setTimeout(() => { if (k === 'list') { const p = m.lists.find(x => x.id === view.current.list); if (p) maybe(p.tracks.length ? 'list' : 'listempty', p.tracks.length ? .16 : .5, 500, { list: p.name }) } else if (s.section === 'music' && !s.tracks.length) maybe('nosongs', .8, 900); else if (PAGE[k]) maybe(PAGE[k], k === 'settings' || k === 'help' ? .3 : .17, 700, { n: s.tracks.length }) }, 1900) }

  /* ---- being talked to ---- */
  const song = () => { const t = player.track; return t && (player.view.on || player.time() > 0) ? t : null }
  const menu = (): [string, Do][] => song() ? [['Rate this song', 'rate'], ['Suggest something', 'try'], ['More', 'more']] : R.current.s.tracks.length ? [['Suggest something', 'try'], ['Let us chat', 'chat'], ['More', 'more']] : [['Got a tip?', 'tip'], ['Let us chat', 'chat'], ['Who are you?', 'who']]
  const listNow = () => { const { m } = R.current, id = R.current.s.section === 'music' && view.current.list || (player.view.from?.kind === 'list' ? player.view.from.id : 0); return m.lists.find(p => p.id === id) }
  const rate = async (t: Track): Promise<Line> => { const r = await mind.rate(t, R.current.world); warm(mind.grow(.5)); return { ...line(r.ears ? 'nice' : 'nohear'), text: r.ears ? r.text : `${r.text} ${line('nohear').text}`, card: r, mood: face(r.score), sound: r.score >= 7 ? 'meow' : r.score < 4.8 ? 'mrow' : 'mrrp', sign: r.score >= 8.4 ? 'heart' : null, ask: [['Something like it', 'try'], [`About ${who(t).length > 16 ? 'the artist' : who(t) || 'the artist'}`, 'artist'], [r.score >= 6 ? 'I agree' : 'How dare you', r.score >= 6 ? 'nice' : 'no']] } }
  const tips = () => { const { s } = R.current, d = s.device, o: string[] = []; if (s.updating || s.progress) return [...TIPS.busy]; if (!d) o.push(...(s.known ? [] : TIPS.new), ...TIPS.noipod); else { if (s.update) o.push(mind.fill(TIPS.update[0], { n: s.update.version })); o.push(...TIPS.ipod) } if (!s.tracks.length) o.push(...TIPS.nosongs); else { if (s.tracks.some(t => t.missing.length)) o.push(...TIPS.missing); o.push(...TIPS.songs) } if (s.settings?.inbox_on) o.push(...TIPS.inbox); o.push(...TIPS.me); return o }
  const tip = useRef(0)
  const SAY: Record<string, () => Line | Promise<Line> | null> = {
    rate: async () => { const t = song(); if (!t) return line('nosong', {}, [['Suggest something', 'try'], ['Never mind', 'nice']]); if (!mind.heard.has(t.id)) { say(line('listening')); const [r] = await Promise.all([rate(t), sleep(1500)]); return r } return rate(t) },
    try: () => { const { world, m } = R.current, t = song(), from = t ? [t] : m.heard.slice(0, 5).map(i => m.by.get(i)!).filter(Boolean), not = new Set([...tried.current, ...player.view.queue.slice(Math.max(0, player.view.at), player.view.at + 3).map(i => i.id)]); let [x] = mind.suggest(world, from, not); if (!x && tried.current.size) { tried.current.clear(); [x] = mind.suggest(world, from, new Set(t ? [t.id] : [])) } if (!x) return line('trynone'); tried.current.add(x.t.id); const l = line('try', { title: x.t.title, artist: x.t.artist || 'nobody knows who' })
      return { ...l, text: `${l.text} ${x.why}`, ask: [['Play it', () => { player.play([x.t.id, ...player.view.queue.slice(player.view.at + 1).map(i => i.id)], 0, player.view.from ?? { kind: 'mix', name: 'Sumi' } as From, false); return line('playing') }], ...(player.view.on ? [['Play it next', () => { player.add([x.t.id], true); return line('playnext') }] as [string, Do]] : []), ['Another', 'try']] } },
    artist: () => { const t = song(); if (!t || !who(t)) return line('nosong', {}, [['Suggest something', 'try']]); return { text: mind.artist(who(t), R.current.world), mood: 'sly', sound: 'mrrp', ask: [['Rate this song', 'rate'], ['Good to know', 'nice']] } },
    taste: () => { const t = mind.taste(R.current.world); return t ? { text: t, mood: 'sly', sound: 'mrrp', ask: [['Suggest something', 'try'], ['You know me', 'nice']] } : line('notaste', {}, [['Suggest something', 'try'], ['Fair', 'nice']]) },
    forlist: () => { const p = listNow(); if (!p) return line('nice'); const { world, m } = R.current, from = p.tracks.map(i => m.by.get(i)!).filter(Boolean), l = mind.suggest(world, from.slice(-25), new Set([...p.tracks, ...tried.current]), 3); l.forEach(x => tried.current.add(x.t.id)); if (!l.length) return line('forlistnone', { list: p.name }); return line('forlist', { list: p.name, title: l.map(x => x.t.title.length > 30 ? x.t.title.slice(0, 28).trimEnd() + '...' : x.t.title).join('", "') }, [['Add them', () => { const q = R.current.m.lists.find(x => x.id === p.id); if (q) R.current.m.arrange(p.id, [...q.tracks, ...l.map(x => x.t.id)]); return line('added') }], ['Others', 'forlist'], ['No, thank you', 'nice']]) },
    more: () => { const l: [string, Do][] = []; if (song()) l.push(['This artist', 'artist']); else l.push(['Rate a song', 'rate']); l.push(['My taste', 'taste']); const p = listNow(); if (p) l.push(['Songs for this playlist', 'forlist']); l.push(['Got a tip?', 'tip'], ['Let us chat', 'chat'], ['Go nap', 'rest']); return line('more', {}, l) },
    tip: () => { const l = tips(); return { text: l[tip.current++ % l.length], mood: 'glad', sound: 'mrrp', ask: [['Another', 'tip'], ['Thank you', 'nice']] } },
    chat: () => { const { s } = R.current; if (s.progress || s.updating) return line('busy'); const h = new Date().getHours(), t = s.tracks.length ? pickFrom(s.tracks) : null, l: (() => Line)[] = [() => line('mood', {}, [['Good', 'nice'], ['Are you busy?', 'isbusy']]), () => line('secret', {}, [['Why?', 'why'], ['Please do not', 'no']]), () => line('asks', {}, [['Loud', 'loud'], ['Quiet', 'soft2']]), () => line('wheel', {}, [['Yes', 'wheelyes'], ['Please do not', 'no']]), () => line('meow', {}, [['Meow meow', 'accent'], ['What did I say?', 'said']])]; if (t) l.push(() => line('stuck', { title: t.title }, [['Play it', () => { player.play([t.id], 0, { kind: 'mix', name: 'Sumi' } as From, false); return line('playing') }], ['Sorry', 'no']])); if (h < 5) l.push(() => line('lateagain', {}, [['Me too', 'meow'], ['Good night', 'bye']])); if (mind.stage > 0) l.push(() => line('closer', {}, [['You too', 'nice'], ['Meow', 'accent']])); return pickFrom(l)() },
    who: () => line('met', {}, [['Are you a cat?', 'iscat'], ['Nice to meet you', 'nice']]), iscat: () => line('iscat', {}, [['Meow', 'meow'], ['Got a tip?', 'tip']]), meow: () => line('meow', {}, [['Meow meow', 'accent'], ['What did I say?', 'said']]), accent: () => line('accent', {}, [['Meow', 'said'], ['Never', 'nice']]), isbusy: () => R.current.s.progress || R.current.s.updating ? line('busy') : line('secret'),
    rest: () => { setTimeout(() => R.current.s.save({ companion: false }), 3600); return line('rest') },
  }
  const answer = async (n: Do) => { const keys = !!box.current!.querySelector('.sumi-ask :focus-visible'), was = ids.current, l = await (typeof n === 'function' ? n() : SAY[n] ? SAY[n]() : line(n as Topic)); if (!l || ids.current > was + 1) return; say(l, true); if (keys) setTimeout(() => box.current?.querySelector<HTMLElement>('.sumi-ask button, .sumi-hit')?.focus(), 60) }
  useEffect(() => { const f = (e: Event) => { const t = R.current.m.by.get((e as CustomEvent).detail); if (t) { if (!mind.heard.has(t.id)) say(line('listening'), true); void rate(t).then(l => say(l, true)) } }; addEventListener('ember:rate', f); return () => removeEventListener('ember:rate', f) }, [])

  /* ---- coming and going ---- */
  useEffect(() => { if (!host || !me.current) return; const c = me.current; if (here) { setGone(false); c.up = true; c.woke = performance.now(); if (c.rise < .1) c.feel('glad', 2.4, { paw: 1.7, sign: null }); c.start(); if (!hello.current && m.ready && s.libraryRead) { hello.current = true; void mind.wake(set.companion_memory).then(async a => { await sleep(900); const h = new Date().getHours(); if (a.first) tell('met'); else if (a.away >= 4) tell('long', { n: a.away }); else tell(h < 5 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : h < 23 ? 'evening' : 'night'); wander(9000) }) } } else { setSaid(null); c.up = false; c.still(); const t = setTimeout(() => setGone(true), 700); return () => clearTimeout(t) } }, [here, host, m.ready, s.libraryRead])
  useEffect(() => { mind.keep = set.companion_memory }, [set.companion_memory])
  // a click anywhere else ends the talk, and still does what it was meant to do
  useEffect(() => { if (!said) return; const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setSaid(null) }; addEventListener('pointerdown', off, true); return () => removeEventListener('pointerdown', off, true) }, [said])

  /* ---- what she notices in the app ---- */
  const working = !!s.progress || !!s.updating || !!s.busy || s.queue.jobs.some(j => j.state === 'working'), was = useRef({ key: undefined as string | undefined, working, toast: 0, at: 0 })
  useEffect(() => { me.current?.settle(working ? 'thinking' : v.on ? 'listening' : 'calm'); if (me.current) me.current.phones = v.on }, [working, v.on, host])
  useEffect(() => { const k = s.device?.key, b = was.current.key; was.current.key = k ?? ''; if (b === undefined) return; if (k && k !== b) tell('here'); else if (!k && b) tell('away') }, [s.device?.key])
  useEffect(() => { const w = was.current; if (!w.working && working) w.at = Date.now(); if (w.working && !working) { if (Date.now() - w.at > 4000) tell('done'); else me.current?.feel('happy', 2.4, { sign: 'note' }) } w.working = working }, [working])
  useEffect(() => { const t = s.toasts[s.toasts.length - 1]; if (!t || t.id === was.current.toast) return; was.current.toast = t.id; if (t.bad) tell('bad'); else me.current?.feel('glad', 2.4, { sign: null }) }, [s.toasts])
  const lists = useRef(-1); useEffect(() => { if (!m.ready) return; const n = m.lists.length; if (lists.current >= 0 && n === lists.current + 1) { const p = m.lists[n - 1]; warm(mind.grow(2)); me.current?.feel('cheer', 2.4, { sign: '!' }); setTimeout(() => maybe('listnew', .8, 60, { list: p.name }), 1400) } lists.current = n }, [m.lists.length, m.ready])
  const hearts = useRef<Set<number> | null>(null); useEffect(() => { if (!m.ready) return; const o = hearts.current; hearts.current = m.loved; if (!o) return; const plus = [...m.loved].find(i => !o.has(i)), minus = [...o].find(i => !m.loved.has(i)); if (plus !== undefined) { const t = m.by.get(plus), r = mind.reviews.get(plus)?.score; warm(mind.grow(1)); me.current?.feel('cheer', 2.6, { sign: 'heart' }); if (t) { const k: Topic = r === undefined ? 'loved' : r >= 8.3 ? 'lovedhigh' : r < 5.5 ? 'lovedlow' : 'loved'; if (maybe(k, .75, 45, { title: t.title, n: r?.toFixed(1) })) cool.current.set('loved', Date.now() + 45000) } } else if (minus !== undefined) maybe('unloved', .4, 300) }, [m.loved, m.ready])

  /* ---- and in the music. Once a second she looks up ---- */
  const ear = useRef({ key: 0, id: 0, at: -1, t: 0, len: 0, started: 0, said: false, want: false, rolled: false, cuts: 0, on: false, off: 0, playing: 0 })
  useEffect(() => { const tick = setInterval(() => {
    const { m, s, world } = R.current, e = ear.current, i = player.item, t = player.track, c = me.current; if (!c || !mind.ready) return; const pos = player.time(), now = Date.now()
    if (player.view.on && t && i) {
      e.playing++; e.off = 0
      if (i.key !== e.key) {
        const done = e.len > 0 && e.t > e.len * .82, next = e.key !== 0 && player.view.queue[e.at]?.key === e.key && player.view.at === e.at + 1, cut = e.on && next && !done && e.t > 1.5 && e.t < e.len * .5, same = e.id === t.id && e.id !== 0; let spoke = false
        if (cut) { e.cuts++; const n = mind.skipped(e.id), o = m.by.get(e.id); c.feel('unimpressed', 2.6, { sign: null }); spoke = e.cuts >= 4 && maybe('skips', .9, 600, { n: e.cuts }) || n >= 3 && maybe('skipagain', .6, 900, { title: o?.title }) || maybe('skip', .38, 200) } else if (done) { e.cuts = 0; warm(mind.finished()) }
        Object.assign(e, { key: i.key, id: t.id, at: player.view.at, len: player.length() || t.seconds, started: now, said: spoke, want: false, rolled: false }); c.tempo = null; c.lively = .5; if (!cut) c.feel('curious', 2.2, { sign: 'note' }); void mind.hear(t.id).then(h => { if (ear.current.id !== t.id || !me.current) return; me.current.tempo = h?.tempo ? { bpm: h.tempo, first: h.first } : null; me.current.lively = h?.energy ?? .5 })
        const plays = m.plays.get(t.id)?.times ?? 0, f: Fill = { title: t.title, artist: who(t) }, L = player.view.from?.kind === 'list' ? m.lists.find(p => p.id === player.view.from!.id) : null, run = L ? mind.run(L.id) : null, met = mind.newArtist(t, world), r = mind.reviews.get(t.id)
        if (!spoke) { const recent = m.heard.slice(0, 12), lot = who(t) && recent.length > 9 && recent.filter(x => who(m.by.get(x)!) === who(t)).length >= 7; e.said = !!(met && maybe('newartist', .7, 240, f) || same && maybe('repeat', .7, 120) || L && run!.first && run!.n >= 3 && maybe('listrun', 1, 3600, { list: L.name, n: run!.n }) || plays >= 10 && plays % 5 === 0 && maybe('obsess', .8, 1200, { ...f, n: plays }) || lot && maybe('artistlot', .5, 14400, f) || r && maybe('known', .2, 600, { ...f, n: r.score.toFixed(1) }) || maybe('start', .2, 420, f)) }
      } else {
        if (e.t > e.len - 4 && e.len > 20 && pos < 4) { warm(mind.finished()); maybe('repeat', .7, 200) }
        const h = mind.heard.get(t.id); if (!e.said && pos > 13 && h) { e.said = true; void (h.bass > .5 && h.energy > .5 && maybe('bassy', .45, 1500) || h.tempo && h.beat > .4 && h.tempo >= 160 && maybe('fast', .45, 1500, { n: Math.round(h.tempo) }) || h.tempo && h.beat > .4 && h.tempo < 74 && maybe('slow', .35, 1500, { n: Math.round(h.tempo) }) || h.energy < .22 && maybe('soft', .4, 1500) || h.range > 17 && maybe('wide', .4, 1500)) }
        if (!e.rolled && pos > Math.min(34, e.len * .5)) { e.rolled = true; e.want = !mind.reviews.has(t.id) && Math.random() < .42 * TALK[R.current.set.companion_talk].k }
        if (e.want && pos < e.len - 12 && may('review', 9, 330)) { e.want = false; void mind.rate(t, world).then(r => { if (ear.current.id === t.id && !R.current.said) say({ text: r.text, card: r, mood: face(r.score) }) }) }
        if (e.playing > 3600 && maybe('long1', .02, 5400)) e.playing = 0
      }
      e.t = pos; e.len = player.length() || e.len; e.on = true
    } else {
      if (e.on) { e.on = false; e.off = now; const end = player.view.at === player.view.queue.length - 1 && pos < .5 && e.t > e.len * .8; if (end) { e.key = 0; warm(mind.finished()); maybe('ended', .8, 600) } else c.feel('sad', 2.2, { sign: null }) }
      else if (e.off && now - e.off > 7000) { e.off = 0; maybe('pause', .3, 1200) } if (e.playing) e.playing = Math.max(0, e.playing - 2)
      if (!e.off && s.tracks.length && now - last.current > 300000 && performance.now() - pointer.at < 20000) maybe('quiet', .05, 1500)
    }
  }, 1000); return () => clearInterval(tick) }, [])
  // when there is nothing else to do she listens ahead, one song at a time, so that she knows what she is talking about
  useEffect(() => { if (!on) return; const n = setInterval(() => { const { s, m } = R.current; if (!mind.ready || document.hidden || s.busy || s.progress || s.updating || s.queue.jobs.some(j => j.state === 'working')) return; const next = player.view.queue.slice(player.view.at + 1, player.view.at + 3).map(i => i.id), id = [...next, ...m.lovedOrder, ...m.heard].find(i => m.by.has(i) && !mind.heard.has(i)) ?? s.tracks.find(t => !mind.heard.has(t.id) && !t.broken)?.id; if (id !== undefined) void mind.hear(id) }, 20000); return () => clearInterval(n) }, [on])

  /* ---- touched ---- */
  const click = (e: React.MouseEvent) => {
    const c = me.current!, now = performance.now(), z = e.detail ? c.zone(e.clientX, e.clientY) : 'head', asleep = c.mood === 'asleep' || c.mood === 'sleepy'; clicks.current = [...clicks.current.filter(t => now - t < 7000), now]; if (clicks.current.length > 6) c.fedUp = now + 5000; const many = now < c.fedUp
    c.pet = 0; const [x, y] = c.head(); if (e.detail) spray(e.clientX, e.clientY, 4, { up: 150, wide: 2.6 }); else spray(x, y - 150 * c.scale, 4, { up: 150, wide: 2.6 })
    if (z === 'ear') { const r = e.clientX > x; c.vel[r ? 'earR' : 'earL'] -= 34 } c.vel.tilt += e.detail ? clamp((e.clientX - x) / c.scale / 100, -1, 1) * -1.6 : 0; warm(mind.grow(.3)); say(line(asleep ? 'woke' : many ? 'many' : z, {}, many ? [['Sorry', 'nice'], ['Meow', 'meow']] : menu()), true)
  }
  // to and fro over her head is a scratch behind the ear
  const move = (e: React.PointerEvent) => { const c = me.current!, d = e.clientX - c.petX; if (Math.abs(d) < 60 && c.zone(e.clientX, e.clientY) !== 'tail') c.pet = Math.min(1.3, c.pet + Math.abs(d) * .0085); c.petX = e.clientX; if (c.pet > .9) { if (c.sign !== 'heart') c.show('heart'); if (performance.now() - c.petted > 2600) { c.petted = performance.now(); mind.grow(.2); voice('purr', set.companion_voice) } } }
  const wide = Math.min(330, spot?.say === 'left' ? spot.left + spot.w * .3 - 12 : 330)
  return <><span ref={pin} hidden />{host && createPortal(<div ref={box} className={'sumi' + (gone ? ' gone' : '') + (spot && spot.kind !== 'home' ? ' out' : '')} data-at={spot?.kind}>
    <canvas ref={can} aria-hidden />
    {here && <><button className="sumi-hit" aria-label="Sumi. Press to talk to her" onClick={click} onPointerMove={move} onPointerEnter={() => { me.current!.hover = true; me.current!.woke = performance.now() }} onPointerLeave={() => { me.current!.hover = false; if (me.current!.sign === 'heart') me.current!.show(null) }} /><button className="sumi-rest" title="Let Sumi rest" onClick={() => s.save({ companion: false })}><i /></button></>}
    {!set.companion && room && spot?.kind === 'home' && <button className="sumi-call" title="Call Sumi" onClick={() => s.save({ companion: true })}><i /></button>}
    <div className={'sumi-says ' + (spot?.say ?? 'right')}>{said && <Words key={said.id} line={said.line} me={me} room={wide} onReply={answer} onEnd={() => setSaid(null)} />}</div><span className="sumi-heard" role="status">{said ? (said.line.card ? `${said.line.card.score.toFixed(1)} out of 10. ${said.line.card.title}. ` : '') + said.line.text : ''}</span>
  </div>, host)}</>
}
