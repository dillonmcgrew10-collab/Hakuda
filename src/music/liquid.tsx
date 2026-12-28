/* What the player is made of. Everything here rests as a plain shape, moves only while touched or while music sounds, and always shows the true value. */
import { KeyboardEvent, ReactNode, useContext, useEffect, useRef } from 'react'
import { animate, reduced } from '../live/motion'
import { Simple } from '../ui'
import { player } from './player'
export const INK = '#000', PAPER = '#fff'
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2
/** whether black or white can be read on this colour */
export const readable = (c: string) => { if (!c) return INK; const n = parseInt(c.slice(1), 16), f = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) > .19 ? INK : PAPER }
export function fit(c: HTMLCanvasElement) { const k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k) } const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h] as const }
/** a closed smooth line through points */
function loop(g: CanvasRenderingContext2D | Path2D, p: number[][]) { const n = p.length, m = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let q = m(p[n - 1], p[0]); g.moveTo(q[0], q[1]); for (let i = 0; i < n; i++) { q = m(p[i], p[(i + 1) % n]); g.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]) } g.closePath() }

/** the surface of a liquid: a row of columns on springs that pull at their neighbours */
export class Surface {
  y: Float32Array; v: Float32Array; private rest = 0
  constructor(public n: number, public stiff = 46, public damp = 2.4, public spread = 900) { this.y = new Float32Array(n); this.v = new Float32Array(n) }
  push(x: number, power: number, wide = .05) { for (let i = 0; i < this.n; i++) { const d = (i / (this.n - 1) - x) / wide; if (d * d < 9) this.v[i] += power * Math.exp(-d * d) } }
  /** `to`: where a column would like to be. True while it moves */
  step(dt: number, to?: (i: number) => number) { this.rest = Math.min(this.rest + dt, .06); const h = 1 / 180, { n, y, v } = this; let e = 0; while (this.rest >= h) { this.rest -= h; for (let i = 0; i < n; i++) v[i] += (((to?.(i) ?? 0) - y[i]) * this.stiff + (y[i ? i - 1 : 0] + y[i < n - 1 ? i + 1 : i] - 2 * y[i]) * this.spread - v[i] * this.damp) * h; for (let i = 0; i < n; i++) y[i] += v[i] * h } for (let i = 0; i < n; i++) e = Math.max(e, to ? 0 : Math.abs(y[i]), Math.abs(v[i]) / 12); return e > .08 }
  at(x: number) { const q = clamp(x) * (this.n - 1), i = Math.min(this.n - 2, q | 0), f = q - i; return this.y[i] + (this.y[i + 1] - this.y[i]) * f }
}

/** a round button of slime. It leans to the cursor, gives where it is pressed, and rings out */
export function Blob({ size = 52, tone = 'paper', on, label, title, onClick, disabled, children, seed = 1, className = '', alive }: { size?: number; tone?: 'paper' | 'ink'; on?: boolean; label: string; title?: string; onClick: () => void; disabled?: boolean; children: ReactNode; seed?: number; className?: string; alive?: boolean }) {
  const el = useRef<HTMLButtonElement>(null), body = useRef<SVGPathElement>(null), sheen = useRef<SVGPathElement>(null), ring = useRef<SVGCircleElement>(null), icon = useRef<HTMLSpanElement>(null), simple = useContext(Simple), live = useRef(alive); live.current = alive
  useEffect(() => {
    const N = 22, r = new Float32Array(N), v = new Float32Array(N), lump = (a: number) => 1 + .028 * Math.sin(a * 2 + seed * 1.7) + .02 * Math.sin(a * 3 + seed * 2.9), b = el.current!; let over = false, down = false, px = 0, py = 0, sq = 0, sv = 0, stop: (() => void) | null = null, age = 9, rx = 0, ry = 0, t = 0, wait = 0
    const paint = () => {
      const p: number[][] = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, R = 47 * lump(a) + r[i]; p.push([Math.cos(a) * R * (1 + sq * .16), Math.sin(a) * R * (1 - sq * .2) + sq * 5]) }
      let d = ''; for (let i = 0; i < N; i++) { const a = p[i], c = p[(i + 1) % N], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; if (!i) { const z = p[N - 1]; d = `M${((z[0] + a[0]) / 2).toFixed(1)} ${((z[1] + a[1]) / 2).toFixed(1)}` } d += `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}` } body.current?.setAttribute('d', d + 'Z')
      // the light on it stays where the lamp is, and slides a little with the push
      const s = (a: number, k: number) => { const i = ((a / TAU * N) % N + N) % N, j = i | 0, R = (47 * lump(a) + r[j] * (1 - i + j) + r[(j + 1) % N] * (i - j)) * k; return `${(Math.cos(a) * R * (1 + sq * .16)).toFixed(1)} ${(Math.sin(a) * R * (1 - sq * .2) + sq * 5).toFixed(1)}` }
      sheen.current?.setAttribute('d', `M${s(3.5, .8)}Q${s(3.95, .86)} ${s(4.45, .8)}Q${s(3.95, .72)} ${s(3.5, .8)}ZM${s(4.72, .8)}Q${s(4.84, .84)} ${s(4.95, .79)}Q${s(4.84, .74)} ${s(4.72, .8)}Z`)
      if (icon.current) icon.current.style.transform = `translate(${(px * (over ? .05 : 0)).toFixed(1)}px,${(py * (over ? .05 : 0) + sq * 2).toFixed(1)}px) scale(${(1 + sq * .1).toFixed(3)},${(1 - sq * .14).toFixed(3)})`
      const c = ring.current; if (c) { if (age < .5) { c.setAttribute('cx', rx.toFixed(1)); c.setAttribute('cy', ry.toFixed(1)); c.setAttribute('r', (age * 150).toFixed(1)); c.style.opacity = String(1 - age * 2) } else c.style.opacity = '0' }
    }
    const step = (dt: number) => {
      const pulse = live.current && player.view.on && player.visuals !== 'off'; if (pulse && !over && !down && sq * sq < .0004) { wait += dt; if (wait < 1 / 26) return; dt = Math.min(.05, wait); wait = 0 }
      t += dt; age += dt; const low = pulse ? player.listen().low : 0, h = 1 / 240; let e = 0
      for (let q = Math.max(1, Math.round(dt / h)); q > 0; q--) {
        sv += (((down ? 1 : 0) - sq) * 620 - sv * (down ? 34 : 15)) * h; sq += sv * h; const A = Math.atan2(py, px), D = Math.min(1, Math.hypot(px, py) / 50)
        for (let i = 0; i < N; i++) { const a = i / N * TAU, near = Math.max(0, Math.cos(a - A)), to = (over && !down ? 7 * D * near * near - 1.5 : 0) + (down ? -9 * D * near * near : 0) + (pulse ? low * (7 + 4 * Math.sin(a * 3 + t * 5)) : 0); v[i] += ((to - r[i]) * 260 + (r[(i + 1) % N] + r[(i + N - 1) % N] - 2 * r[i]) * 900 - v[i] * 13) * h } for (let i = 0; i < N; i++) r[i] += v[i] * h }
      for (let i = 0; i < N; i++) e = Math.max(e, Math.abs(r[i]), Math.abs(v[i]) / 25); paint(); if (!over && !down && !pulse && e < .12 && Math.abs(sq) < .004 && age > .5) { r.fill(0); v.fill(0); sq = 0; paint(); stop = null; return false }
    }
    const wake = () => { if (!simple && !reduced()) stop ??= animate(step) }, put = (e: PointerEvent) => { const q = b.getBoundingClientRect(); px = (e.clientX - q.left - q.width / 2) / q.width * 100; py = (e.clientY - q.top - q.height / 2) / q.height * 100 }
    const on = { pointerenter: (e: PointerEvent) => { over = true; put(e); wake() }, pointermove: (e: PointerEvent) => { put(e); wake() }, pointerleave: () => { over = down = false; wake() }, pointerdown: (e: PointerEvent) => { put(e); down = true; rx = px; ry = py; age = 0; wake() }, pointerup: () => { if (down) sv -= 7; down = false; wake() }, keydown: (e: Event) => { const k = (e as unknown as KeyboardEvent).key; if (k === ' ' || k === 'Enter') { px = 0; py = 1; rx = ry = 0; age = 0; sv += 13; wake() } } }
    for (const k in on) b.addEventListener(k, (on as any)[k]); paint(); const w = player.subscribe(() => { if (live.current && player.view.on) wake() }); if (live.current && player.view.on) wake()
    return () => { for (const k in on) b.removeEventListener(k, (on as any)[k]); w(); stop?.() }
  }, [simple, seed])
  return <button ref={el} className={`blob ${tone} ${on ? 'on' : ''} ${className}`} style={{ width: size, height: size }} aria-label={label} aria-pressed={on} title={title ?? label} disabled={disabled} onClick={onClick}><svg viewBox="-60 -60 120 120" aria-hidden><path ref={body} className="b" /><path ref={sheen} className="s" /><circle ref={ring} className="r" style={{ opacity: 0 }} /></svg><span ref={icon}>{children}</span></button>
}

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
/** how far the song is: a strand of slime that runs along a thread. Its front is exactly where the song is */
export function Flow({ ink, accent, height = 40, label = 'Position in the song' }: { ink?: boolean; accent?: string; height?: number; label?: string }) {
  const c = useRef<HTMLCanvasElement>(null), simple = useContext(Simple), box = useRef<HTMLDivElement>(null), tip = useRef<HTMLElement>(null), look = useRef({ ink, accent }), again = useRef(() => {}); look.current = { ink, accent }
  useEffect(() => {
    const el = c.current!, w = box.current!, top = new Surface(44, 60, 3.4, 1500), low = new Surface(44, 60, 3.4, 1500); let drag = false, over = false, want = 0, fat = 0, fv = 0, stop: (() => void) | null = null, sent = 0, t = 0, wait = 0, lx = 0, speed = 0, key = 0, shown = 0
    const P = 14, calm = () => simple || reduced(), value = () => { const l = player.length(); return drag ? want : l ? clamp(player.time() / l) : 0 }
    const paint = () => {
      const [g, W, H] = fit(el), { ink, accent } = look.current, a = ink ? INK : PAPER, b = ink ? PAPER : INK, m = H / 2, X = P + (W - 2 * P) * shown, body = accent && !ink ? accent : a
      g.lineCap = 'round'; g.strokeStyle = b; g.lineWidth = 8; g.globalAlpha = ink ? 0 : 1; g.beginPath(); g.moveTo(P, m); g.lineTo(W - P, m); g.stroke(); g.globalAlpha = 1; g.strokeStyle = a; g.lineWidth = 3; g.beginPath(); g.moveTo(X, m); g.lineTo(W - P, m); g.stroke()
      const R = 7.5 + fat * 5.5, up: number[][] = [], dn: number[][] = [], n = Math.max(3, Math.round((X - P) / 9)), lag = clamp(speed * .012, -1, 1)
      for (let i = 0; i <= n; i++) { const f = i / n, x = P + (X - P) * f, near = Math.exp(-Math.pow((X - x) / (20 + fat * 14), 2)), start = Math.min(1, .35 + (x - P) / 16), th = (4.6 + near * (R - 4.6)) * start * (1 - Math.abs(lag) * .22 * near); up.push([x - lag * near * 7, m - Math.max(1.6, th + top.at(f))]); dn.unshift([x - lag * near * 7, m + Math.max(1.6, th + low.at(f))]) }
      const s = new Path2D(), pts = [[P - 3, m], ...up, [X + R * .72, m - R * .74], [X + R, m], [X + R * .72, m + R * .74], ...dn]; loop(s, pts); g.lineJoin = 'round'; g.strokeStyle = b; g.lineWidth = 5; g.stroke(s); g.fillStyle = body; g.fill(s)
      // light along the back
      if (!simple) { g.strokeStyle = b; g.lineWidth = 1.7; g.globalAlpha = .9; g.beginPath(); g.arc(X, m, R * .58, 3.5, 4.75); g.stroke(); g.globalAlpha = 1 }
      if (drag || over) { const i = tip.current; if (i) i.style.transform = `translateX(${(P + (W - 2 * P) * (drag ? want : clamp((lx - P) / (W - 2 * P)))).toFixed(1)}px) translateX(-50%)` }
    }
    const step = (dt: number) => {
      const on = player.view.on, idle = !drag && !over && fat < .01 && Math.abs(speed) < .5; wait += dt; if (idle && wait < (player.visuals === 'off' || calm() ? .25 : 1 / 24) - .004 && on) return; dt = Math.min(.05, wait); wait = 0; t += dt
      fv += (((drag ? 1 : over ? .55 : 0) - fat) * 420 - fv * 20) * dt; fat = clamp(fat + fv * dt, -.2, 1.4); const v = value(), W = el.clientWidth, d = (v - shown) * W; if (calm()) { shown = v; fat = drag ? 1 : 0 } else if (Math.abs(d) > 3) { const k = Math.min(1, dt * (drag ? 60 : 13)); shown += (v - shown) * k; speed += (d / Math.max(dt, .008) * k - speed) * Math.min(1, dt * 18) } else { shown = v; speed *= Math.exp(-dt * 7) }
      if (Math.abs(d) > 3 && !calm()) { top.push(.97, clamp(d * .55, -34, 34), .07); low.push(.97, clamp(d * .45, -30, 30), .07) }
      const l = on && player.visuals !== 'off' && !calm() ? player.listen() : null, q = player.visuals === 'calm' ? .5 : 1, m1 = top.step(dt, l ? i => l.bands[i * 26 / 44 | 0] * 7.5 * q * Math.sin(i * .62 - t * 5.2) : undefined), m2 = low.step(dt, l ? i => l.bands[i * 26 / 44 | 0] * 5.5 * q * Math.sin(i * .54 - t * 4.4 + 1.3) : undefined); paint()
      w.setAttribute('aria-valuenow', String(Math.round(v * 1000) / 10)); w.setAttribute('aria-valuetext', `${minutes(player.time())} of ${minutes(player.length())}`); if (!on && !drag && !over && !m1 && !m2 && Math.abs(fat) < .01 && Math.abs(speed) < .5) { fat = 0; shown = value(); paint(); stop = null; return false }
    }
    const wake = () => { stop ??= animate(step) }, at = (e: PointerEvent) => { const b = el.getBoundingClientRect(); lx = e.clientX - b.left; return clamp((lx - P) / (b.width - 2 * P)) }, say = (v: number) => { if (tip.current) tip.current.textContent = minutes(v * player.length()) }
    const seek = (v: number, now = false) => { want = v; const n = performance.now(); if (now || n - sent > 110) { sent = n; player.seek(v * player.length()) } }
    const on: Record<string, (e: any) => void> = { pointerenter: () => { over = true; wake() }, pointerleave: () => { over = false; wake() }, pointermove: e => { const v = at(e); say(v); if (drag) seek(v); wake() }, pointerdown: e => { if (e.button || !player.item) return; drag = true; w.setPointerCapture(e.pointerId); const v = at(e); say(v); seek(v, true); wake() }, pointerup: e => { if (!drag) return; seek(at(e), true); drag = false; fv += 6; wake() }, pointercancel: () => { drag = false; wake() }, keydown: (e: KeyboardEvent) => { const d = { ArrowLeft: -5, ArrowRight: 5, PageDown: -30, PageUp: 30 }[e.key as string]; if (d) player.seek(player.time() + d); else if (e.key === 'Home') player.seek(0); else if (e.key === 'End') player.seek(player.length()); else return; e.preventDefault(); e.stopPropagation(); wake() } }
    for (const k in on) w.addEventListener(k, on[k]); const o = new ResizeObserver(() => { shown = value(); paint(); wake() }); o.observe(el); const u = player.subscribe(() => { const i = player.item?.key ?? 0; if (i !== key) { key = i; top.push(shown, 26, .2) } wake() }); again.current = wake; wake()
    return () => { for (const k in on) w.removeEventListener(k, on[k]); o.disconnect(); u(); stop?.() }
  }, [simple])
  useEffect(() => again.current(), [ink, accent])
  return <div ref={box} className="flow" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} style={{ height }}><canvas ref={c} /><i ref={tip} aria-hidden /></div>
}

/** the volume: a jar. The liquid stands exactly as high as the sound is loud */
export function Jar({ width = 46, height = 62, ink }: { width?: number; height?: number; ink?: boolean }) {
  const c = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), simple = useContext(Simple)
  useEffect(() => {
    const el = c.current!, w = box.current!, s = new Surface(13, 70, 2.1, 700); let drag = false, shown = player.view.muted ? 0 : player.view.volume, stop: (() => void) | null = null, tilt = 0, tv = 0, lx = 0, moved = 0, bub: number[][] = [], t = 0, y0 = 0; const calm = () => simple || reduced(), T = 9, B = 5
    const jar = (W: number, H: number) => { const p = new Path2D(); p.moveTo(W * .3, 3); p.lineTo(W * .7, 3); p.bezierCurveTo(W * .7, T + 2, W - 3, T, W - 3, H * .34); p.lineTo(W - 4, H - 13); p.quadraticCurveTo(W - 5, H - 3, W * .72, H - 3); p.lineTo(W * .28, H - 3); p.quadraticCurveTo(5, H - 3, 4, H - 13); p.lineTo(3, H * .34); p.bezierCurveTo(3, T, W * .3, T + 2, W * .3, 3); p.closePath(); return p }
    const paint = () => {
      const [g, W, H] = fit(el), a = ink ? INK : PAPER, b = ink ? PAPER : INK, j = jar(W, H), L = H - B - (H - B - T) * shown; g.lineJoin = 'round'; if (!ink) { g.strokeStyle = b; g.lineWidth = 7; g.stroke(j) } g.fillStyle = b; g.fill(j); g.save(); g.clip(j)
      if (shown > .001) { g.fillStyle = a; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 12; i++) g.lineTo(W * i / 12, L + (s.y[i] + (i / 12 - .5) * tilt * W) * Math.min(1, shown * 6) * Math.min(1, (1.04 - shown) * 9)); g.lineTo(W, H); g.fill(); g.fillStyle = b; for (const q of bub) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, TAU); g.fill() } }
      g.restore(); g.strokeStyle = a; g.lineWidth = 2.6; g.stroke(j); g.globalCompositeOperation = 'difference'; g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(9.5, H * .42); g.quadraticCurveTo(8.500, H * .55, 9.5, H * .7); g.stroke(); g.globalCompositeOperation = 'source-over'
      if (player.view.muted) { g.strokeStyle = b; g.lineWidth = 9; g.lineCap = 'round'; const x = () => { g.beginPath(); g.moveTo(8, 12); g.lineTo(W - 8, H - 10); g.stroke() }; x(); g.strokeStyle = a; g.lineWidth = 4; x() }
    }
    const step = (dt: number) => {
      t += dt; const to = player.view.muted ? 0 : player.view.volume, d = to - shown; shown = calm() || drag ? to : Math.abs(d) < .004 ? to : shown + d * Math.min(1, dt * 14); tv += (-tilt * 130 - tv * 5) * dt; tilt = clamp(tilt + tv * dt, -.5, .5); if (Math.abs(d) > .004) s.push(.5, -d * 60, .3); const m = s.step(dt), H = el.clientHeight, L = H - B - (H - B - T) * shown
      bub = bub.filter(q => { q[1] -= (18 + q[2] * 9) * dt; q[0] += Math.sin(t * 7 + q[2] * 9) * 9 * dt; if (q[1] < L + q[2] + 2) { s.push(q[0] / el.clientWidth, 8, .12); return false } return true }); if (calm()) { tilt = tv = 0; s.y.fill(0); s.v.fill(0); bub = [] } paint(); w.setAttribute('aria-valuenow', String(Math.round(to * 100))); if (!drag && !m && !bub.length && Math.abs(tilt) + Math.abs(tv) < .004 && Math.abs(d) < .004) { stop = null; return false }
    }
    const wake = () => { stop ??= animate(step) }, set = (e: PointerEvent) => { const b = el.getBoundingClientRect(); player.volume((b.bottom - B - e.clientY) / (b.height - B - T)) }, nudge = (d: number) => { player.volume((player.view.muted ? 0 : player.view.volume) + d); s.push(.5, d * 160, .3); if (d > 0 && !calm() && bub.length < 5) bub.push([el.clientWidth * (.3 + Math.random() * .4), el.clientHeight - 8, 1.5 + Math.random() * 1.8]); wake() }
    const on: Record<string, (e: any) => void> = { pointerdown: e => { if (e.button) return; drag = true; moved = 0; lx = e.clientX; y0 = e.clientY; w.setPointerCapture(e.pointerId); wake() }, pointermove: e => { const d = e.clientX - lx; lx = e.clientX; if (!drag) { if (Math.abs(d) < 40) tv += d * .05; wake(); return } moved = Math.max(moved, Math.abs(e.clientY - y0)); if (moved > 3) { set(e); s.push(clamp((e.clientX - el.getBoundingClientRect().left) / el.clientWidth), e.movementY * 3, .3) } tv += d * .14; wake() }, pointerup: e => { if (drag && moved <= 3) set(e); drag = false; wake() }, pointercancel: () => { drag = false }, dblclick: () => player.mute(), wheel: e => { e.preventDefault(); nudge(e.deltaY < 0 ? .05 : -.05) }, keydown: (e: KeyboardEvent) => { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') nudge(.05); else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') nudge(-.05); else if (e.key === 'Home') player.volume(0); else if (e.key === 'End') player.volume(1); else if (e.key === 'Enter' || e.key === ' ') player.mute(); else return; e.preventDefault(); e.stopPropagation(); wake() } }
    for (const k in on) w.addEventListener(k, on[k], { passive: false }); const u = player.subscribe(wake); wake(); paint(); return () => { for (const k in on) w.removeEventListener(k, on[k]); u(); stop?.() }
  }, [simple, ink])
  return <div ref={box} className="jar" role="slider" tabIndex={0} aria-label="Volume" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} title="Volume. Drag, or turn the wheel. Double click: silence" style={{ width, height }}><canvas ref={c} /></div>
}
