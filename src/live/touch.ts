/* What happens to a button under the cursor. Nothing is added to the page while nobody touches it. */
import { animate, pointer, still } from './motion'
import { Gel, stripPoly } from './gel'
import { ripple } from './water'
import { spray } from './spray'

const NS = 'http://www.w3.org/2000/svg'; let ids = 0
class Touch {
  gel: Gel; svg: SVGSVGElement; edge: SVGPathElement[]; fill: SVGPathElement; clip: SVGPathElement
  over = false; down = false; r = 0; v = 0; fx: number; fy: number; far: number; age = 0; phase = Math.random() * 6; stop: (() => void) | null = null; w: number; h: number; paper: boolean
  constructor(public el: HTMLElement, x: number, y: number) {
    this.gel = new Gel(stripPoly(el), 9); this.w = el.offsetWidth; this.h = el.offsetHeight; this.paper = el.classList.contains('paper'); this.fx = x; this.fy = y; this.far = Math.hypot(this.w, this.h) * 1.1
    const s = this.svg = document.createElementNS(NS, 'svg'), id = 'gel' + ++ids; s.setAttribute('class', 'gel'); s.setAttribute('aria-hidden', 'true')
    s.innerHTML = `<clipPath id="${id}"><path/></clipPath><path class="g-back"/><path class="g-edge"/><path class="g-fill" clip-path="url(#${id})"/><path class="g-rim"/>`
    this.clip = s.querySelector('clipPath path')!; this.fill = s.querySelector('.g-fill')!; this.edge = [...s.querySelectorAll<SVGPathElement>('.g-back,.g-edge,.g-rim')]
    el.append(s); el.classList.add('gel-on'); this.paint(); this.wake()
  }
  wake() { if (!this.stop) this.stop = animate((dt, t) => this.step(dt, t)) }
  aim(x: number, y: number) { if (this.r < this.far * .5 || !this.over) { this.fx = x; this.fy = y } }
  /** the outline leans towards the cursor, and dents under a press while the rest swells */
  pull = (x: number, y: number): [number, number] => {
    const b = this.box(), px = pointer.x - b.left, py = pointer.y - b.top, X = px - x, Y = py - y, d = Math.hypot(X, Y) || 1, near = Math.exp(-(d * d) / 2600)
    const sx = this.down ? (x - this.w / 2) * .035 : 0, sy = this.down ? (y - this.h / 2) * -.2 : 0
    return this.over ? [sx + X / d * near * (this.down ? 2 : 3.5), sy + Y / d * near * (this.down ? 3 : -3.5)] : [0, 0]
  }
  rect: DOMRect | null = null; box() { return this.rect ??= this.el.getBoundingClientRect() }
  step(dt: number, t: number) {
    if (!this.el.isConnected) { this.end(); return false }
    this.rect = null; this.age += dt; this.gel.meltTo = this.down ? 1 : this.over ? .8 : 0
    const to = this.over ? this.far : 0, k = this.over ? 95 : 130; this.v += ((to - this.r) * k - this.v * (this.over ? 17 : 21)) * dt; this.r = Math.max(0, this.r + this.v * dt); if (!this.r) this.v = 0
    const moving = this.gel.run(dt, this.pull); this.paint(t)
    const flowing = Math.abs(to - this.r) > 1.5
    if (!this.over && !moving && !flowing) { this.end(); return false }
    if (this.over && !flowing && !moving && performance.now() - pointer.at > 400) { this.stop = null; return false }
  }
  paint(t = 0) {
    const d = this.gel.path(); this.clip.setAttribute('d', d); for (const p of this.edge) p.setAttribute('d', d)
    if (this.r < .5) this.fill.setAttribute('d', ''); else { let s = 'M'; const wob = .13 * Math.min(1, 26 / (this.r + 1) + .25); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, r = this.r * (1 + wob * (Math.sin(a * 3 + this.phase + t * 5) * .6 + Math.sin(a * 5 - t * 7) * .4)); s += (i ? 'L' : '') + (this.fx + Math.cos(a) * r).toFixed(1) + ' ' + (this.fy + Math.sin(a) * r * .9).toFixed(1) } this.fill.setAttribute('d', s + 'Z') }
    // the words give a little with the shape
    const c = this.down ? 1 : 0, now = parseFloat(this.el.style.getPropertyValue('--press')) || 0, nx = now + (c - now) * .35; this.el.style.setProperty('--press', nx < .01 ? '0' : nx.toFixed(3))
  }
  end() { this.stop?.(); this.stop = null; this.svg.remove(); this.el.classList.remove('gel-on'); this.el.style.removeProperty('--press'); live.delete(this.el) }
}
const live = new Map<HTMLElement, Touch>()
const find = (e: Event) => { const b = (e.target as Element | null)?.closest?.('button.strip') as HTMLButtonElement | null; return b && !b.disabled && !b.closest('.still') ? b : null }
const get = (b: HTMLElement, x: number, y: number) => { let t = live.get(b); if (t && (Math.abs(t.w - b.offsetWidth) > 1 || t.paper !== b.classList.contains('paper'))) { t.end(); t = undefined } if (!t) { const r = b.getBoundingClientRect(); live.set(b, t = new Touch(b, x - r.left, y - r.top)) } return t }

export function startTouch() {
  const over = (e: PointerEvent) => { const b = find(e); if (!b || e.pointerType === 'touch' || still() || b.contains(e.relatedTarget as Node)) return; const t = get(b, e.clientX, e.clientY), r = b.getBoundingClientRect(); t.over = true; t.aim(e.clientX - r.left, e.clientY - r.top); t.gel.poke(e.clientX - r.left, e.clientY - r.top, 70, 34); t.wake() }
  const out = (e: PointerEvent) => { const b = find(e) ?? ((e.target as Element)?.closest?.('button.strip') as HTMLElement | null); const t = b && live.get(b); if (!t || b!.contains(e.relatedTarget as Node)) return; const r = b!.getBoundingClientRect(); t.over = t.down = false; t.fx = Math.min(t.w, Math.max(0, e.clientX - r.left)); t.fy = Math.min(t.h, Math.max(0, e.clientY - r.top)); t.r = Math.min(t.r, t.far * .8); t.wake() }
  const move = (e: PointerEvent) => { const b = find(e), t = b && live.get(b); if (t?.over) t.wake() }
  const down = (e: PointerEvent) => { if (still()) return; ripple(e.clientX, e.clientY, 1); const b = find(e); if (!b) return; const t = get(b, e.clientX, e.clientY); t.over = t.down = true; t.wake() }
  const up = (e: PointerEvent) => { for (const t of live.values()) if (t.down) { t.down = false; const r = t.el.getBoundingClientRect(); t.gel.poke(e.clientX - r.left, e.clientY - r.top, 420, 46); t.wake(); if (t.paper) spray(e.clientX, r.top + 4, 5) } }
  // from the keyboard: a push in the middle
  const click = (e: MouseEvent) => { if (e.detail || still()) return; const b = find(e); if (b) { const r = b.getBoundingClientRect(), t = get(b, r.left + r.width / 2, r.top + r.height / 2); t.gel.poke(r.width / 2, r.height / 2, 420, 70); t.wake() } }
  const L: [string, (e: never) => void][] = [['pointerover', over], ['pointerout', out], ['pointermove', move], ['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['click', click]]
  L.forEach(([n, f]) => document.addEventListener(n, f as EventListener, { passive: true })); return () => { L.forEach(([n, f]) => document.removeEventListener(n, f as EventListener)); for (const t of [...live.values()]) t.end() }
}
