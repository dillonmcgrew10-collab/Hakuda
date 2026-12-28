/* Where Sumi can be. Not a list of places: she looks at the page as it is, finds an edge with free room above it, and stands behind that.
   Free means: nothing to press and nothing to read there. If something comes there later, she leaves. */
import { TALL } from './sumi'
/** the middle of her in her box, and how wide and high the box is for a size */
export const MID = .43, WIDE = 540
export interface Spot { kind: 'home' | 'edge' | 'sea'; left: number; /** the edge she stands behind, from the top of the window */ edge: number; w: number; h: number; scale: number; sunk: number; el: Element | null; /** her words open to this side */ say: 'right' | 'left' | 'up' }
/** the big player tells where its water is: x in the window -> y in the window */
export const water: { at: ((x: number) => number) | null } = { at: null }
let STEP = 22; const SOLID = 'button,a,input,select,textarea,label,img,canvas,h1,h2,h3,p,small,b,dl,table,.cut,.cut-plain,.song,.line,.tile,.pool,.row,.chip,.warn,.blocks,.rowline,.bar,.keys,.name,.raft,.toast,.modal,.menu,.num,.ico,[role=slider],[role=img]'
const words = (e: Element) => { for (const n of e.childNodes) if (n.nodeType === 3 && n.nodeValue!.trim()) return true; return false }
/** is there something at this point that matters? */
export function taken(x: number, y: number) { const top = document.elementFromPoint(x, y); if (!top) return true; for (const e of top.closest('.sumi') || top.closest('.toast') ? document.elementsFromPoint(x, y) : [top]) { if (e.closest('.sumi')) continue; if (e.closest('.toast') || e.closest('.modal,.menu')) return true; const s = e.closest(SOLID); if (s && !s.matches('.app,main,.scroll')) return true; if (words(e)) return true; return false } return false }
const box = (scale: number) => ({ w: WIDE * scale, h: TALL * scale + 6 })
/** nothing in the way of a box standing here? Her outline is narrower than the box: the corners at the top may be used */
export function clear(s: Spot) { const { w, h } = box(s.scale), n = 5; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const fx = .07 + .82 * i / n, fy = .06 + .9 * j / n; if (fy < .5 && (fx < .16 || fx > .78)) continue; if (taken(s.left + w * fx, s.edge - h + h * fy)) return false } return true }

export function seaSpot(): Spot | null {
  const stage = document.querySelector('.now .stage'), raft = document.querySelector<HTMLElement>('.now button.raft'); if (!stage || !raft || !water.at) return null; const b = stage.getBoundingClientRect(), gap = (b.width - raft.offsetWidth) / 2 - 26, edge = water.at(b.left + gap / 2), scale = Math.min(.5, gap / (WIDE * .86), (edge - b.top - 74) / TALL); if (scale < .2) return null
  const { w, h } = box(scale), right = b.width > 760 && Math.random() < .5, left = right ? b.right - gap / 2 - w * .5 : b.left + gap / 2 - w * .46 + 6; return { kind: 'sea', left, edge, w, h, scale, sunk: 0, el: stage, say: right ? 'left' : 'up' }
}
/** every good place on this page, best first */
export function edges(): Spot[] {
  STEP = Math.max(22, Math.min(34, innerWidth / 56)); const main = document.querySelector('main'); if (!main || document.querySelector('.now')) return []; const b = main.getBoundingClientRect(), mini = document.querySelector('.mini')?.getBoundingClientRect(), floor = mini ? mini.top + 1 : b.bottom, x0 = b.left + 16, x1 = b.right - 26, y0 = b.top + 8, cols = Math.floor((x1 - x0) / STEP), rows = Math.floor((floor - y0) / STEP); if (cols < 6 || rows < 5) return []
  // one look at the whole page, then only counting
  const map = new Uint8Array(cols * rows); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) map[r * cols + c] = taken(x0 + (c + .5) * STEP, y0 + (r + .5) * STEP) ? 1 : 0
  const free = (l: number, t: number, w: number, h: number) => { for (let r = Math.max(0, Math.floor((t - y0) / STEP)); r <= Math.min(rows - 1, Math.floor((t + h - y0) / STEP - .25)); r++) for (let c = Math.max(0, Math.floor((l - x0) / STEP)); c <= Math.min(cols - 1, Math.floor((l + w - x0) / STEP)); c++) if (map[r * cols + c]) return false; return true }
  const list: [Element | null, number, number, number][] = [[mini ? document.querySelector('.mini') : main, floor, x0, x1]]
  for (const e of main.querySelectorAll('.panel,.songs,.list,.hold,.hollow,.shelf>div,.crown,.adder,.within,.empty,[role=list]')) { const r = e.getBoundingClientRect(); if (r.width < 180 || r.height < 24) continue; if (r.top > y0 + 110 && r.top < floor - 14) list.push([e, r.top + 3, r.left, r.right]); if (e.matches('.hold,.panel,.hollow,.crown') && r.bottom < floor && r.bottom > y0 + 130) list.push([e, r.bottom - 4, r.left, r.right]) }
  const out: Spot[] = []; for (const [el, edge, l, r] of list) for (const scale of [.46, .4, .34, .29, .245]) { const { w, h } = box(scale); if (edge - h < y0 - 26 || r - l < w * .9) continue; let best: Spot | null = null; for (let x = Math.min(r, x1 + 10) - w * .93; x >= l - w * .06; x -= STEP) if (free(x + w * .07, edge - h * .97, w * .82, h * .95 - 4)) { best = { kind: 'edge', left: x, edge, w, h, scale, sunk: 0, el, say: x + w * .8 + 330 < innerWidth - 8 ? 'right' : 'left' }; break } if (best) { out.push(best); break } }
  return out.filter(clear).sort((a, b) => b.scale - a.scale)
}
