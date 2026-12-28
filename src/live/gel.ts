/* The material: cut paper that remembers being liquid.
   A Gel is an outline of small masses. Each is tied to its own place on the cut shape and to its two
   neighbours, so a push travels along the edge as a wave. While it is disturbed the corners melt;
   at rest the outline is the original polygon again, to the pixel. */
export type V = [number, number]
export interface Feel { hold: number; damp: number; tension: number }
const FIRM: Feel = { hold: 520, damp: 21, tension: 1500 }
export class Gel {
  n: number; x: Float32Array; y: Float32Array; mx: Float32Array; my: Float32Array          // rest place, melted rest place
  dx: Float32Array; dy: Float32Array; vx: Float32Array; vy: Float32Array; melt = 0; meltTo = 0; cx = 0; cy = 0
  private t = 0
  constructor(poly: V[], public step = 10, public feel: Feel = FIRM) {
    const p: V[] = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < m; k++) p.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]) })
    const n = this.n = p.length, f = () => new Float32Array(n); this.x = f(); this.y = f(); this.mx = f(); this.my = f(); this.dx = f(); this.dy = f(); this.vx = f(); this.vy = f()
    let s = p.map(q => [...q] as V); for (let r = 0; r < 7; r++) s = s.map((q, i) => { const a = s[(i + n - 1) % n], b = s[(i + 1) % n]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4] })
    p.forEach((q, i) => { this.x[i] = q[0]; this.y[i] = q[1]; this.mx[i] = s[i][0]; this.my[i] = s[i][1]; this.cx += q[0] / n; this.cy += q[1] / n })
  }
  /** a push at a point: masses nearby are thrown away from it (or drawn to it when negative) */
  poke(px: number, py: number, power: number, reach = 60) { for (let i = 0; i < this.n; i++) { const X = this.x[i] + this.dx[i] - px, Y = this.y[i] + this.dy[i] - py, d = Math.hypot(X, Y) || 1, f = power * Math.exp(-(d * d) / (reach * reach)); this.vx[i] += X / d * f; this.vy[i] += Y / d * f } this.melt = Math.max(this.melt, .7) }
  /** everything starts from one place, or somewhere else altogether */
  from(f: (x: number, y: number) => V) { for (let i = 0; i < this.n; i++) { const [a, b] = f(this.x[i], this.y[i]); this.dx[i] = a - this.x[i]; this.dy[i] = b - this.y[i] } this.melt = 1 }
  /** pull: how each mass is drawn right now, for hovering and pressing. True while it still moves */
  run(dt: number, pull?: (x: number, y: number, i: number) => V | null, hold?: (i: number) => number): boolean {
    const h = 1 / 240, { hold: K, damp: D, tension: T } = this.feel, n = this.n; this.t = Math.min(this.t + dt, .05); let e = 0
    while (this.t >= h) {
      this.t -= h; this.melt += (this.meltTo - this.melt) * h * 11
      for (let i = 0; i < n; i++) {
        const a = i ? i - 1 : n - 1, b = i < n - 1 ? i + 1 : 0, q = pull?.(this.x[i], this.y[i], i), k = hold ? K * hold(i) : K
        this.vx[i] += (((q ? q[0] : 0) - this.dx[i]) * k + ((this.dx[a] + this.dx[b]) / 2 - this.dx[i]) * T - this.vx[i] * D) * h
        this.vy[i] += (((q ? q[1] : 0) - this.dy[i]) * k + ((this.dy[a] + this.dy[b]) / 2 - this.dy[i]) * T - this.vy[i] * D) * h
      }
      for (let i = 0; i < n; i++) { this.dx[i] += this.vx[i] * h; this.dy[i] += this.vy[i] * h }
    }
    for (let i = 0; i < n; i++) e = Math.max(e, Math.abs(this.dx[i]) + Math.abs(this.dy[i]), (Math.abs(this.vx[i]) + Math.abs(this.vy[i])) / 20)
    return e > .12 || Math.abs(this.melt - this.meltTo) > .015
  }
  at(i: number): V { const m = this.melt; return [this.x[i] + (this.mx[i] - this.x[i]) * m + this.dx[i], this.y[i] + (this.my[i] - this.y[i]) * m + this.dy[i]] }
  path() { let s = 'M'; for (let i = 0; i < this.n; i++) { const q = this.at(i); s += (i ? 'L' : '') + q[0].toFixed(1) + ' ' + q[1].toFixed(1) } return s + 'Z' }
  polygon() { const o: string[] = []; for (let i = 0; i < this.n; i++) { const q = this.at(i); o.push(q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px') } return `polygon(${o.join(',')})` }
}

/* ---- the same polygons as in style.css, g pixels further in ---- */
const num = (el: Element, k: string) => parseFloat((el as HTMLElement).style.getPropertyValue(k)) || 0
export function stripPoly(el: HTMLElement, g = 1): V[] { const w = el.offsetWidth, h = el.offsetHeight, s = num(el, '--sk'), v = (k: string) => num(el, '--' + k); return [[s + v('a') + g, g], [w * .5, v('b') * .5 + 1.5 + g], [w - 2 + v('c') * .5 - g, g], [w - s + v('d') - g, h - g], [w * .45, h - 1.5 + v('e') * .5 - g], [2 + g, h - 1 - g]] }
export function panelPoly(el: HTMLElement, g = 1.25): V[] { const w = el.offsetWidth, h = el.offsetHeight, s = num(el, '--sk'), v = (k: string) => num(el, '--' + k); return [[s + v('a') + g, 4 + g], [w - 3 - g, v('b') * .4 + 1 + g], [w - s - g, h - 4 - g], [2 + g, h - 1 - g]] }
