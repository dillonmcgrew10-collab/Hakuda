/* Small drops thrown off by a click or a splash. The canvas exists only while there are any. */
import { animate, still } from './motion'
interface D { x: number; y: number; vx: number; vy: number; r: number; life: number; floor: number }
let c: HTMLCanvasElement | null = null, drops: D[] = []
export function spray(x: number, y: number, n: number, o: { up?: number; wide?: number; size?: number; floor?: number } = {}) {
  if (still()) return
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * (o.wide ?? 1.9), v = (o.up ?? 210) * (.55 + Math.random() * .7); drops.push({ x: x + (Math.random() - .5) * 10, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (o.size ?? 4) * (.45 + Math.random() * .75), life: .75 + Math.random() * .3, floor: o.floor ?? 1e5 }) }
  if (c) return; c = document.createElement('canvas'); c.className = 'spray'; document.querySelector('.app')!.append(c)
  const k = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d')!; c.width = innerWidth * k; c.height = innerHeight * k
  animate(dt => {
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight)
    for (const d of drops) { d.life -= dt; d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.y > d.floor || d.life <= 0) { d.life = 0; continue } const s = Math.hypot(d.vx, d.vy), a = Math.atan2(d.vy, d.vx), f = Math.min(1, d.life * 5), q = 1 + Math.min(.7, s / 900)
      g.save(); g.translate(d.x, d.y); g.rotate(a); g.beginPath(); g.moveTo(-d.r * f * q * 1.9, 0); g.quadraticCurveTo(-d.r * f * .5, -d.r * f / q, d.r * f * .2, -d.r * f / q); g.arc(d.r * f * .2, 0, d.r * f / q, -1.57, 1.57); g.quadraticCurveTo(-d.r * f * .5, d.r * f / q, -d.r * f * q * 1.9, 0); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore() }
    drops = drops.filter(d => d.life > 0); if (!drops.length) { c?.remove(); c = null; return false }
  })
}
