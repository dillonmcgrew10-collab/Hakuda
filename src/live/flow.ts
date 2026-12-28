/* Larger movements: a page poured in, a dialog that grows out of the place you pressed, notices, the opening's end. */
import { animate, pointer, still } from './motion'
import { Gel, panelPoly, V } from './gel'
import { spray } from './spray'
const NS = 'http://www.w3.org/2000/svg'
const sheet = (cls: string, html: string) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = html; return s }
const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3)

/** the new page runs in from the entry you pressed, behind a bright edge */
export function pour(main: HTMLElement, y0: number) {
  if (still()) return () => {}
  const b = main.getBoundingClientRect(), W = b.width, H = b.height, oy = Math.min(H, Math.max(0, y0 - b.top)), s = sheet('pour', '<path/>'), p = s.firstChild as SVGPathElement, n = 34, T = .42; let t = 0; main.parentElement!.append(s); s.style.left = b.left + 'px'; s.style.width = W + 'px'
  const shown = new Set<HTMLElement>(), panels = [...main.querySelectorAll<HTMLElement>('.panel')].slice(0, 9)
  const front = (i: number) => { const y = H * i / n, late = Math.min(.36, (Math.hypot(y - oy, H * .22) - H * .22) / H * .44), e = ease((t / T - late) / .72), swell = Math.sin(y * .021 + t * 15) * 17 + Math.sin(y * .047 - t * 11) * 8; return e * (W + 80) - 40 + swell * Math.sin(Math.min(1, e) * Math.PI) }
  const clear = () => { main.style.clipPath = ''; s.remove() }
  const step = (dt: number) => {
    t += dt; if (t >= T || !main.isConnected) { clear(); for (const q of panels) if (!shown.has(q)) wobble(q); return false }
    let a = '', o = 'M', back = ''; for (let i = 0; i <= n; i++) { const y = H * i / n, x = front(i), thick = 30 * Math.sin(Math.min(1, t / T) * Math.PI) * (.55 + .45 * Math.sin(y * .03 + t * 9)); a += `,${x.toFixed(1)}px ${y.toFixed(1)}px`; o += (i ? 'L' : '') + x.toFixed(1) + ' ' + y.toFixed(1); back = `L${(x - thick).toFixed(1)} ${y.toFixed(1)}` + back }
    main.style.clipPath = `polygon(-40px 0${a},-40px ${H}px)`; p.setAttribute('d', o + back + 'Z')
    for (const q of panels) if (!shown.has(q)) { const r = q.getBoundingClientRect(), i = Math.round((r.top + r.height / 2 - b.top) / H * n); if (i > n || front(Math.max(0, Math.min(n, i))) > r.left - b.left + 30) { shown.add(q); wobble(q) } }
  }
  step(0); const stop = animate(step); return () => { stop(); clear() }
}
/** a panel hit by the wave: its frame gives and rings out. What is written in it stands still */
export function wobble(el: HTMLElement) {
  if (still() || !el.isConnected || el.offsetHeight > 1600) return
  const s = sheet('gel', '<path class="g-edge"/>'), p = s.firstChild as SVGPathElement, h = el.offsetHeight, g = new Gel(panelPoly(el), 22, { hold: 330, damp: 13, tension: 1300 }); el.append(s); el.classList.add('gel-on'); g.poke(-30, h * .5, 260, Math.max(90, h * .5)); g.melt = 1
  const w = el.offsetWidth; let age = 0; p.setAttribute('d', g.path()); animate(dt => { age += dt; if (!el.isConnected) return false; const more = g.run(dt) && age < 1.4 && Math.abs(el.offsetHeight - h) < 2 && el.offsetWidth === w; p.setAttribute('d', g.path()); if (!more) { s.remove(); el.classList.remove('gel-on'); return false } })
}

/** grow el out of a drop at (x, y) in the window. rim: draw the white edge that follows it */
export function form(el: HTMLElement, x: number, y: number) {
  if (still()) return () => {}
  const b = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, px = Math.min(w + 200, Math.max(-200, x - b.left)), py = Math.min(h + 200, Math.max(-200, y - b.top)), box: V[] = [[-3, -3], [w + 3, -3], [w + 3, h + 3], [-3, h + 3]]
  const g = new Gel(box, w > 400 ? 26 : 13, { hold: w > 400 ? 210 : 260, damp: w > 400 ? 24 : 21, tension: 500 }), cx = w / 2, cy = h / 2, a: number[] = []
  g.from((X, Y) => { const t = Math.atan2(Y - cy, X - cx); return [px + Math.cos(t) * 16, py + Math.sin(t) * 16] })
  // the side nearest to where it came from arrives last, so it seems to be let go
  const far = Math.hypot(w, h); for (let i = 0; i < g.n; i++) a.push(1.25 - .55 * (1 - Math.min(1, Math.hypot(g.x[i] - px, g.y[i] - py) / far)))
  const s = sheet('rim', '<path/>'), p = s.firstChild as SVGPathElement; s.style.left = b.left + 'px'; s.style.top = b.top + 'px'; el.closest('.app')!.append(s); let age = 0
  el.classList.add('forming'); const clear = () => { el.style.clipPath = ''; el.classList.remove('forming'); s.remove() }, step = (dt: number) => { age += dt; g.meltTo = age < .17 ? 1 : 0; const more = g.run(dt, undefined, i => a[i]) || age < .2; if (!el.isConnected || !more || age > .9) { clear(); return false } el.style.clipPath = g.polygon(); p.setAttribute('d', g.path()); let far = 0; for (let i = 0; i < g.n; i += 3) far = Math.max(far, Math.abs(g.dx[i]) + Math.abs(g.dy[i])); s.style.opacity = String(Math.min(1, far / 14)) }
  step(0); const stop = animate(step); return () => { stop(); clear() }
}
/** el is about to go: an empty copy of its shape shrinks to a drop. The real one is already gone */
export function melt(el: HTMLElement, x: number, y: number) {
  if (still()) return
  const b = el.getBoundingClientRect(); if (!b.width) return; const w = b.width, h = b.height, g = new Gel([[0, 0], [w, 0], [w, h], [0, h]], w > 400 ? 26 : 13, { hold: 0, damp: 0, tension: 0 }), s = sheet('rim gone', '<path/>'), p = s.firstChild as SVGPathElement; s.style.left = b.left + 'px'; s.style.top = b.top + 'px'; document.querySelector('.app')?.append(s)
  const px = x - b.left, py = y - b.top; let t = 0; const T = w > 400 ? .24 : .2
  const step = (dt: number) => { t += dt; const k = Math.min(1, t / T); g.melt = Math.min(1, k * 4); for (let i = 0; i < g.n; i++) { const d = Math.hypot(g.x[i] - px, g.y[i] - py) / Math.hypot(w, h), e = Math.pow(Math.min(1, k * (1.15 + d * .35)), 2.2); g.dx[i] = (px - g.x[i]) * e; g.dy[i] = (py - g.y[i]) * e } p.setAttribute('d', g.path()); if (k >= 1) { s.remove(); return false } }
  step(0); animate(step)
}
export const fromPress = (): V => performance.now() - pointer.at < 1500 ? [pointer.downX, pointer.downY] : [innerWidth / 2, innerHeight * .6]

/** the end of the opening: its black sheet runs off the window */
export function drain(el: HTMLElement, done: () => void) {
  if (still()) { done(); return }
  // a row of columns that fall and hold on to each other: heavy places run ahead as drips, thin ones hang back
  const W = innerWidth, H = innerHeight, n = 48, s = sheet('pour drain', '<path/>'), p = s.firstChild as SVGPathElement, y = new Float32Array(n + 1), v = new Float32Array(n + 1), w = new Float32Array(n + 1); el.parentElement!.append(s)
  const heavy: [number, number, number][] = [[.1, 1.6, .5], [.27, 2.6, .8], [.43, 3.4, 1.25], [.6, 2, .7], [.76, 2.8, 1.05], [.93, 1.8, .6]]
  for (let i = 0; i <= n; i++) { w[i] = 0; for (const [x, k, a] of heavy) w[i] += a * Math.exp(-Math.pow((i - x * n) / k, 2)); y[i] = -70; v[i] = 40 }
  const M = n * 4, P = new Float32Array(M + 1), Q = new Float32Array(M + 1)
  const fine = (a: Float32Array, o: Float32Array) => { for (let j = 0; j <= M; j++) { const i = Math.min(n - 1, j >> 2), f = j / 4 - i, A = a[Math.max(0, i - 1)], B = a[i], C = a[i + 1], D = a[Math.min(n, i + 2)]; o[j] = B + .5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A))) } }
  let last = 0; animate(dt => {
    const m = Math.max(1, Math.round(dt * 240)), h = dt / m; for (let q = 0; q < m; q++) { for (let i = 0; i <= n; i++) { const a = y[Math.max(0, i - 1)], b = y[Math.min(n, i + 1)]; v[i] += (820 + 1250 * w[i] + (a + b - 2 * y[i]) * 150 - v[i] * .35) * h } for (let i = 0; i <= n; i++) y[i] += v[i] * h }
    fine(y, P); fine(v, Q); const min = Math.min(...P); let a = '', o = 'M', back = ''
    // the bright rim is thick where the sheet hangs and thin on the drips, like light on the edge of water
    for (let j = 0; j <= M; j++) { const x = W * j / M, sl = Math.abs(P[Math.min(M, j + 1)] - P[Math.max(0, j - 1)]) / (2 * W / M), th = 5 + 13 / (1 + sl * 1.4) + Math.min(10, Q[j] * .006); a += `${j ? ',' : ''}${x.toFixed(1)}px ${Math.max(-60, P[j]).toFixed(1)}px`; o += (j ? 'L' : '') + x.toFixed(1) + ' ' + P[j].toFixed(1); back = `L${x.toFixed(1)} ${(P[j] - th).toFixed(1)}` + back }
    el.style.clipPath = `polygon(${a},${W}px ${H + 60}px,0 ${H + 60}px)`; p.setAttribute('d', o + back + 'Z')
    if (min > 30 && performance.now() - last > 90) { last = performance.now(); const j = Math.floor(Math.random() * M); spray(W * j / M, P[j], 1, { up: 60, size: 5 }) }
    if (min > H + 30) { s.remove(); done(); return false }
  })
}
