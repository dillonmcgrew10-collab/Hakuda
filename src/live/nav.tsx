/* The white strip behind the chosen section is one piece of gel: it stretches from entry to entry. */
import { useLayoutEffect, useRef } from 'react'
import { animate, still } from './motion'
import { Gel } from './gel'
let last: number | null = null
export function Pill() {
  const ref = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const s = ref.current!, b = s.parentElement as HTMLElement, w = b.offsetWidth, h = b.offsetHeight, from = last; last = b.offsetTop; if (from === null || from === last || still()) return
    const g = new Gel([[16, 0], [w, 2], [w - 12, h], [0, h - 3]], 11, { hold: 250, damp: 22, tension: 900 }), d = from - last, p = [...s.querySelectorAll('path')], ahead = d > 0 ? 0 : 1
    g.from((x, y) => [x, y + d]); s.style.display = 'block'; b.classList.add('gel-on'); let age = 0
    // the side that leads is quick, the one that trails is let go late. That is what stretches it
    const step = (dt: number) => { age += dt; const more = g.run(dt, undefined, i => { const f = Math.min(1, Math.max(0, g.y[i] / h)), lead = ahead ? f : 1 - f; return (.5 + lead * 1.15) * (1 + .18 * Math.sin(g.x[i] * .03)) }), q = g.path(); for (const e of p) e.setAttribute('d', q); if (!more || age > 1.1 || !b.isConnected) { s.style.display = 'none'; b.classList.remove('gel-on'); return false } }
    step(0); const stop = animate(step); return () => { stop(); b.classList.remove('gel-on') }
  }, [])
  return <svg ref={ref} className="pill" aria-hidden><path /><path /><path /><path /></svg>
}
/** the other entries slide to their new places instead of jumping */
let seen: number[] = []
export function slideEntries(nav: HTMLElement) {
  const b = [...nav.querySelectorAll<HTMLElement>('button.nav,button.nav-on')], now = b.map(x => x.offsetTop);
  if (seen.length === b.length && !still()) b.forEach((x, i) => { const d = seen[i] - now[i]; if (d && !x.classList.contains('nav-on')) x.animate([{ translate: `0 ${d}px` }, { translate: '0 0' }], { duration: 420, easing: 'linear(0,.32 12%,.86 30%,1.06 44%,1.02 58%,.99 74%,1)', delay: i * 8, fill: 'backwards' }) })
  seen = now
}
