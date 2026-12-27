import { useEffect, useRef } from 'react'
import L from './letters.json'
// Port of cover.c: a song without a cover gets the same sleeve here as on the iPod.
const W = 124, H = 121
const SIGNS = ['flame', 'moth', 'antler', 'wave', 'mountain', 'root', 'crown', 'moon', 'key', 'feather', 'serpent', 'glass']
const img = (n: string) => { const i = new Image(); i.src = `/art/${n}.png`; return i }
let signs: Record<string, HTMLImageElement> | null = null, atlas: HTMLImageElement
const enc = new TextEncoder()
export function nameHash(s: string) {
  let h = 2166136261
  for (const b of enc.encode(s)) h = Math.imul(h ^ b, 16777619) >>> 0
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}
const Q = [0, 50, 98, 142, 181, 213, 237, 251, 256]
const wave = (a: number) => { a &= 31; const v = Q[(a & 8) ? 8 - (a & 7) : a & 7]; return a & 16 ? -v : v }
function tint(im: HTMLImageElement, c: string, sx = 0, sy = 0, sw = im.width, sh = im.height) {
  const t = document.createElement('canvas'); t.width = sw; t.height = sh; const g = t.getContext('2d')!
  g.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh); g.globalCompositeOperation = 'source-in'; g.fillStyle = c; g.fillRect(0, 0, sw, sh); return t
}
function compose(g: CanvasRenderingContext2D, name: string) {
  const hash = nameHash(name); let luck = (hash | 1) >>> 0
  const roll = (n: number) => { luck = (Math.imul(luck, 1103515245) + 12345) >>> 0; return (luck >>> 16) % n }
  const sign = SIGNS[(hash >>> 16) % 12]
  const poly = (p: number[][], c: string) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill() }
  const shape = (cx: number, cy: number, r0: number, r1: number, n: number, turn: number, rough: number, c: string) => poly(Array.from({ length: n }, (_, i) => {
    const a = turn + Math.trunc(i * 32 / n), r = (i & 1 ? r1 : r0) + (rough ? roll(2 * rough + 1) - rough : 0); return [cx + r * wave(a + 8) / 256, cy + r * wave(a) / 256] }), c)
  const ink = (x: number, y: number, s: number, c: string) => g.drawImage(tint(signs![sign], c), x - s / 2, y - s / 2, s, s)
  for (let i = 0; i < 3; i++) roll(2)
  const dark = roll(2), a = dark ? '#000' : '#fff', b = dark ? '#fff' : '#000'
  let side: any = roll(2); const cx = W / 2 + roll(17) - 8, cy = 60 + roll(13) - 8, h2 = 60
  g.fillStyle = a; g.fillRect(0, 0, W, H)
  switch (roll(6)) {
    case 0: { const n = 18 + 2 * roll(6); const r1 = 40 + roll(8), t = roll(32); shape(cx, cy, 86, r1, n, t, 9, b); ink(cx, cy, 58, a); break }
    case 1: { const left = roll(2), x = left ? -6 : W + 6, y = H + 6
      for (let i = 0; i < 5; i++) { const t = (left ? 24 : 16) + 2 * i, r = 260; poly([[x, y], [x + r * wave(t + 8) / 256, y + r * wave(t) / 256], [x + r * (wave(t + 8) + wave(t + 9)) / 512, y + r * (wave(t) + wave(t + 1)) / 512]], b) }
      shape(62, 56, 41, 41, 16, 0, 2, a); shape(62, 56, 37, 37, 16, 0, 2, b); ink(62, 56, 52, a); break }
    case 2: { const ox = roll(2) ? 12 : W - 12, oy = roll(2) ? 14 : H - 14
      for (let j = 0; j * 9 < H + 9; j++) for (let i = 0; i * 10 < W + 10; i++) { const x = i * 10 + (j & 1 ? 5 : 0), y = j * 9, d = (x - ox) ** 2 + (y - oy) ** 2, r = (108 - Math.trunc(d / 150)) / 16; if (r > .875) { g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() } }
      const sx = Math.trunc((W - ox + 62) / 2), sy = Math.trunc((H - oy + 60) / 2); side = sx < 62
      shape(sx, sy, 42, 38, 8, 1 + roll(6), 4, b); shape(sx, sy, 38, 34, 8, 1 + roll(6), 4, a); ink(sx, sy, 50, b); break }
    case 3: { const m = 62 + roll(21) - 10; g.fillStyle = b; g.fillRect(m, 0, W - m, H)
      for (const [x, w, c] of [[0, m, b], [m, W - m, a]] as const) { g.save(); g.beginPath(); g.rect(x, 0, w, H); g.clip(); ink(62, h2, 100, c); g.restore() } break }
    case 4: { for (let r = 70, k = 0; r > 28; r -= 9 + roll(4), k ^= 1) shape(cx, cy, r, r, 16, roll(32), 2, k ? a : b)
      shape(cx, cy, 31, 31, 16, 0, 1, a); ink(cx, cy, 44, b); break }
    default: { const up = roll(2) ? 26 : -26
      for (let i = 0, y = -20; i < 6 && y < H + 20; i++) { const t = 9 + roll(12), y0 = y + roll(7) - up / 2, y1 = y + roll(7) + up / 2, w1 = t + roll(8) - 4; poly([[-2, y0], [W + 2, y1], [W + 2, y1 + w1], [-2, y0 + t]], b); y += t + 10 + roll(8) }
      shape(cx, h2, 47, 44, 8, 2 + roll(5), 5, b); shape(cx, h2, 43, 40, 8, 2 + roll(5), 5, a); ink(cx, h2, 56, b) }
  }
  let letter = ''
  for (const c of name) { if (/[a-z0-9]/i.test(c)) { letter = c.toUpperCase(); break } if (c.charCodeAt(0) >= 128) break }
  const gl = (L.g as any)[letter]?.[2]
  if (gl) { const k = 34 / L.size, w = gl[2] * k, h = gl[3] * k, x = side ? W - w - 9 : 7
    poly([[x - 7, H - 41], [x + w + 9, H - 40], [x + w + 6, H], [x - 9, H - 1]], a); poly([[x - 4, H - 38], [x + w + 6, H - 37], [x + w + 3, H - 3], [x - 6, H - 4]], b)
    g.drawImage(tint(atlas, a, gl[0], gl[1], gl[2], gl[3]), x, H - 9 + gl[4] * k, w, h) }
}
let ready: Promise<unknown> | null = null
const load = () => ready ??= (() => { signs = Object.fromEntries(SIGNS.map(s => [s, img('sy-' + s)])); atlas = img('letters'); return Promise.all([...Object.values(signs), atlas].map(i => i.decode().catch(() => 0))) })()
export function Sleeve({ name, size }: { name: string; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { let live = true; load().then(() => { const c = ref.current; if (!live || !c) return; const k = size * (devicePixelRatio || 1) / W; c.width = W * k; c.height = H * k; const g = c.getContext('2d')!; g.scale(k, k); compose(g, name) }); return () => { live = false } }, [name, size])
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />
}
