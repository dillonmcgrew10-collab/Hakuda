/* Sumi, EMBER's companion. Drawn with paths, no pictures: 400 x 420 units, chin near y 252.
   draw() paints one moment from a pose; Hair keeps the strands moving between moments. */
export interface Pose {
  yaw: number; pitch: number; tilt: number; lift: number   // head: -1..1, -1..1, radians, units
  open: number; wink: number; smile: number                // eyes: 0..1.15, 0..1 (her left eye), closed eyes curve up
  lookX: number; lookY: number; big: number                // -1..1, pupil size around 1
  brow: number; worry: number; skew: number                // up/down, inner ends up, one brow higher
  mouth: number; grin: number; flat: number; side: number  // open 0..1, corners up -1..1, straight 0..1, to one side
  blush: number; breath: number; wave: number; lean: number; think: number
}
export const REST: Pose = { yaw: 0, pitch: 0, tilt: 0, lift: 0, open: 1, wink: 0, smile: 0, lookX: 0, lookY: 0, big: 1, brow: 0, worry: 0, skew: 0, mouth: 0, grin: .55, flat: 0, side: 0, blush: .35, breath: 0, wave: 0, lean: 0, think: 0 }

const INK = '#241031', SKIN = '#ffece4', SHADE = '#f3bdbf', PAPER = '#fff', COOL = '#d8d0ea', NIGHT = '#17101f'
const P2 = (d?: string) => new Path2D(d), lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
type V = [number, number]

/* ---- hair: chains that hang from the head and are late for everything it does ---- */
interface Lock { root: V; pts: V[]; w: number; layer: 0 | 1 | 2; p: V[]; v: V[] }
const L = (layer: 0 | 1 | 2, w: number, ...pts: V[]): Lock => ({ root: pts[0], pts, w, layer, p: pts.map(q => [...q] as V), v: pts.map(() => [0, 0] as V) })
const mir = (l: Lock, dx = 0): Lock => L(l.layer, l.w, ...l.pts.map(([x, y]) => [400 - x + dx, y] as V))
export class Hair {
  locks: Lock[]
  constructor() {
    const back = [
      L(0, 62, [150, 118], [116, 190], [104, 258], [92, 318], [66, 366], [30, 384]), L(0, 40, [134, 150], [98, 214], [80, 268], [58, 306], [34, 322]),
      L(0, 60, [168, 130], [140, 214], [130, 290], [116, 350], [104, 412]), L(0, 34, [146, 160], [122, 240], [112, 300], [88, 352], [74, 404])]
    const side = [L(1, 27, [131, 150], [120, 200], [127, 250], [139, 296], [131, 342], [118, 366]), L(1, 15, [122, 168], [106, 212], [103, 254], [112, 290], [101, 322], [88, 330])]
    const top = [L(2, 7, [207, 74], [206, 50], [222, 32], [244, 34], [252, 50])]
    this.locks = [...back, ...back.map(b => mir(b)), ...side, ...side.map(b => mir(b)), ...top]
  }
  /** place: where a point of the still head is now. wind: a slow push */
  step(dt: number, place: (x: number, y: number, depth: number) => V, wind: (i: number) => number) {
    const n = Math.max(1, Math.round(dt / .008)), h = dt / n
    for (let s = 0; s < n; s++) this.locks.forEach((l, li) => {
      const r = place(l.root[0], l.root[1], l.layer === 0 ? -6 : 7); l.p[0] = r
      for (let i = 1; i < l.pts.length; i++) {
        const f = i / (l.pts.length - 1), hold = l.layer === 2 ? 190 : lerp(170, 62, f), damp = l.layer === 2 ? 7 : lerp(15, 8.5, f)
        // rest place: hangs from the segment above, which is what makes the ends trail
        const tx = l.p[i - 1][0] + l.pts[i][0] - l.pts[i - 1][0] + wind(li + i * .7) * f * f, ty = l.p[i - 1][1] + l.pts[i][1] - l.pts[i - 1][1]
        l.v[i][0] += ((tx - l.p[i][0]) * hold - l.v[i][0] * damp) * h; l.v[i][1] += ((ty - l.p[i][1]) * hold - l.v[i][1] * damp) * h
        l.p[i][0] += l.v[i][0] * h; l.p[i][1] += l.v[i][1] * h
      }
    })
  }
  settle(place: (x: number, y: number, depth: number) => V) { for (const l of this.locks) { const r = place(l.root[0], l.root[1], l.layer === 0 ? -6 : 7); l.p = l.pts.map(([x, y]) => [r[0] + x - l.root[0], r[1] + y - l.root[1]]); l.v = l.pts.map(() => [0, 0]) } }
  kick(x: number, y: number) { for (const l of this.locks) l.v.forEach((v, i) => { v[0] += x * i; v[1] += y * i }) }
}
/** a ribbon along a chain: full near the root, a point at the end */
function ribbon(p: V[], w: number, tipdrop = 0) {
  const a: V[] = [], b: V[] = [], n = p.length
  p.forEach(([x, y], i) => {
    const q = p[Math.min(n - 1, i + 1)], o = p[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dx, dy) || 1, f = i / (n - 1)
    const k = w * .5 * (f < .4 ? lerp(.7, 1, Math.sin(f / .4 * 1.57)) : Math.pow(1 - (f - .4) / .6, .8))
    a.push([x - dy / m * k, y + dx / m * k]); b.push([x + dy / m * k, y - dx / m * k])
  })
  const s = P2(), run = (q: V[]) => { for (let i = 1; i < q.length - 1; i++) { const e: V = i === q.length - 2 ? q[i + 1] : [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]; s.quadraticCurveTo(q[i][0], q[i][1], e[0], e[1]) } }
  s.moveTo(a[0][0], a[0][1]); run(a); if (tipdrop) { const e = p[n - 1]; s.arc(e[0], e[1], tipdrop, 0, 7); s.moveTo(e[0], e[1]) } run(b.reverse()); s.closePath(); return s
}

/* ---- where a point of the still head ends up ---- */
export function placer(q: Pose) {
  const c = Math.cos(q.tilt), s = Math.sin(q.tilt), up = q.breath * -2.2 + q.lift, lx = q.lean * 10
  return (x: number, y: number, depth = 0): V => {
    const X = x + q.yaw * depth - 200, Y = y + q.pitch * depth * .7 - 262
    return [200 + lx + X * c - Y * s, 262 + up + X * s + Y * c]
  }
}

const FACE = 'M131 160C130 190 133 208 143 222C156 239 180 252 200 254C220 252 244 239 257 222C267 208 270 190 269 160C268 110 132 110 131 160Z'
// the fringe, from her left to her right: tip, valley after it, and which way the tip hooks
const TIPS: [number, number, number, number, number][] = [[287, 222, 268, 150, 5], [262, 200, 251, 158, 6], [240, 191, 218, 132, 5], [203, 189, 194, 150, -9], [181, 197, 170, 146, -7], [153, 206, 143, 158, -7], [114, 224, 0, 0, -4]]

/** fingers: only what comes over the edge, for the part in front of the strip */
export interface Extra { time: number; cut?: boolean; fingers?: boolean }
export function draw(g: CanvasRenderingContext2D, q: Pose, hair: Hair, x: Extra) {
  const at = placer(q), br = q.breath
  g.lineJoin = g.lineCap = 'round'
  if (x.fingers) { for (const a of sleeves(q, 0, x.time)) if (a.over) { g.strokeStyle = '#000'; g.lineWidth = 9; g.stroke(a.over); g.fillStyle = SKIN; g.fill(a.over); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke(a.over) } return }
  const tone = g.createLinearGradient(0, 74, 0, 400); tone.addColorStop(0, '#4f3388'); tone.addColorStop(.24, '#7450b4'); tone.addColorStop(.48, '#a870cc'); tone.addColorStop(.68, '#ea92c6'); tone.addColorStop(.9, '#ffc2dc')
  const deep = g.createLinearGradient(0, 90, 0, 410); deep.addColorStop(0, '#2f1d56'); deep.addColorStop(.38, '#543889'); deep.addColorStop(.62, '#9a5cb0'); deep.addColorStop(.85, '#e588bd'); deep.addColorStop(1, '#f7a6cc')
  const head = (depth: number, f: () => void) => { const o = at(200, 262, depth); g.save(); g.translate(o[0], o[1]); g.rotate(q.tilt); g.translate(-200, -262); f(); g.restore() }

  /* shapes that make the outline */
  const back = hair.locks.filter(l => l.layer === 0).map(l => ribbon(l.p, l.w)), sideL = hair.locks.filter(l => l.layer === 1).map(l => ribbon(l.p, l.w)), top = ribbon(hair.locks[hair.locks.length - 1].p, 7, 0)
  const drop = hair.locks[hair.locks.length - 1].p[4], sy = br * -1.6
  const skull = P2('M112 184C100 104 144 66 202 66C260 66 302 106 288 184C290 220 300 250 280 276L120 276C100 250 110 220 112 184Z')
  const body = P2(`M174 ${276 + sy}L226 ${276 + sy}C246 ${284 + sy} 284 ${284 + sy} 300 ${304 + sy}C318 ${326 + sy} 322 380 326 430L74 430C78 380 82 ${326 + sy} 100 ${304 + sy}C116 ${284 + sy} 154 ${284 + sy} 174 ${276 + sy}Z`)
  const arm = sleeves(q, sy, x.time)
  const bang = P2(); {
    bang.moveTo(113, 190); bang.bezierCurveTo(98, 108, 142, 64, 202, 64); bang.bezierCurveTo(262, 64, 302, 108, 287, 190)
    let [px, py] = [287, 190]; TIPS.forEach(([tx, ty, vx, vy, k], i) => {
      const e = i === 0 ? 292 : px; bang.bezierCurveTo(e + (k > 0 ? 7 : 1), lerp(py, ty, .5), tx + k * 1.4 + (k > 0 ? 3 : 5), ty - 15, tx, ty)
      if (vx) { bang.bezierCurveTo(tx - k * .2 - 4, ty - 17, vx + (k > 0 ? 0 : -8), lerp(vy, ty, .5), vx, vy);[px, py] = [vx, vy] } else bang.bezierCurveTo(108, 212, 110, 200, 113, 190)
    }); bang.closePath()
  }

  /* she is cut out of paper: a white rim with a black one behind it */
  if (x.cut !== false) for (const [w, c] of [[17, '#000'], [11, PAPER]] as const) {
    g.strokeStyle = c; g.lineWidth = w; for (const p of [...back, ...sideL, body, ...arm.flatMap(a => [a.cloth, a.under]), top]) g.stroke(p)
    head(-3, () => g.stroke(skull)); head(7, () => g.stroke(bang)); g.fillStyle = c; g.beginPath(); g.arc(drop[0], drop[1], 6 + w / 2, 0, 7); g.fill()
  }
  const line = (p: Path2D, fill: string | CanvasGradient, w = 2.4) => { g.fillStyle = fill; g.fill(p); g.strokeStyle = INK; g.lineWidth = w; g.stroke(p) }

  /* back hair */
  back.forEach(p => line(p, deep)); head(-3, () => { g.fillStyle = deep; g.fill(skull) })
  g.save(); g.globalAlpha = .5; g.strokeStyle = '#ffd3e8'; g.lineWidth = 1.6
  for (const l of hair.locks) if (l.layer === 0) { const p = l.p; g.beginPath(); g.moveTo(p[2][0] + 3, p[2][1]); g.quadraticCurveTo(p[3][0] + 4, p[3][1], lerp(p[3][0], p[4][0], .7) + 1, lerp(p[3][1], p[4][1], .7)); g.stroke() } g.restore()

  /* neck, shirt, cardigan */
  line(P2(`M181 ${236 + sy}L219 ${236 + sy}L221 ${284 + sy}L179 ${284 + sy}Z`), SKIN)
  g.fillStyle = SHADE; g.fill(P2(`M181 ${240 + sy}L219 ${240 + sy}L219.500 ${258 + sy}C206 ${270 + sy} 192 ${268 + sy} 180.500 ${256 + sy}Z`))
  line(body, PAPER)
  const shirt = P2(`M173 ${274 + sy}C182 ${282 + sy} 218 ${282 + sy} 227 ${274 + sy}C238 ${296 + sy} 238 360 232 430L168 430C162 360 162 ${296 + sy} 173 ${274 + sy}Z`)
  line(shirt, NIGHT); g.save(); g.clip(shirt)
  g.fillStyle = '#fff'; for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++) { const d = (r + 1) * .62; g.beginPath(); g.arc(164 + c * 9 + (r % 2 ? 4.5 : 0), 352 + r * 8 + sy * .5, d, 0, 7); g.fill() } g.restore()
  // a band round the neck with a drop on it
  line(P2(`M179.500 ${260 + sy}C190 ${269 + sy} 210 ${269 + sy} 220.500 ${260 + sy}L221 ${268 + sy}C210 ${277 + sy} 190 ${277 + sy} 179 ${268 + sy}Z`), NIGHT, 1.6)
  const sw = Math.sin(x.time * 1.7) * .08 + q.tilt * .8; g.save(); g.translate(200, 274 + sy); g.rotate(sw); line(P2('M0 0C3 7 8 11 8 17A8 8 0 0 1 -8 17C-8 11 -3 7 0 0Z'), PAPER, 1.8); g.fillStyle = COOL; g.fill(P2('M5 14A6 6 0 0 1 -3 23C2 22 5 19 5 14Z')); g.restore()
  // folds and the cardigan's edges
  g.fillStyle = COOL; g.fill(P2(`M100 ${318 + sy}C96 350 92 390 90 430L122 430C112 392 108 350 100 ${318 + sy}Z`)); g.fill(P2(`M300 ${318 + sy}C304 350 308 390 310 430L278 430C288 392 292 350 300 ${318 + sy}Z`))
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke(P2(`M156 ${288 + sy}C148 330 146 380 148 430M244 ${288 + sy}C252 330 254 380 252 430`))
  // headphones, resting on her shoulders
  const hp = P2(`M158 ${304 + sy}C146 ${276 + sy} 158 ${258 + sy} 180 ${256 + sy}M242 ${304 + sy}C254 ${276 + sy} 242 ${258 + sy} 220 ${256 + sy}`); g.lineCap = 'butt'; g.lineWidth = 13; g.strokeStyle = INK; g.stroke(hp); g.lineWidth = 8.500; g.strokeStyle = PAPER; g.stroke(hp); g.lineCap = 'round'
  for (const s of [-1, 1]) { g.save(); g.translate(200 + s * 37, 312 + sy); g.rotate(s * -.3); g.scale(s, 1); line(P2('M-16 -16C-9 -20 -3 -19 -1 -14L-1 14C-3 19 -9 20 -16 16C-20 8 -20 -8 -16 -16Z'), NIGHT); line(P2('M-2 -19C10 -23 19 -14 19 0C19 14 10 23 -2 19Z'), PAPER); g.fillStyle = COOL; g.fill(P2('M12 -12C17 -4 17 6 11 13C14 5 14 -4 12 -12Z')); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(6, 0, 4.500, 7.500, 0, 0, 7); g.stroke(); g.restore() }

  /* face */
  head(0, () => {
    const f = P2(FACE); line(f, SKIN); g.save(); g.clip(f)
    g.fillStyle = SHADE; g.save(); g.globalAlpha = .75; g.translate(q.yaw * 7, 5 + q.pitch * 3); g.fill(bang); g.restore()
    g.fillStyle = SKIN; g.restore()
  })
  head(6, () => faceOn(g, q))

  /* hair in front */
  sideL.forEach(p => line(p, tone))
  g.save(); g.strokeStyle = '#ffe1ef'; g.globalAlpha = .7; g.lineWidth = 2; for (const l of hair.locks) if (l.layer === 1 && l.w > 20) { const p = l.p; g.beginPath(); g.moveTo(p[1][0] - 2, p[1][1] + 12); g.quadraticCurveTo(p[2][0] - 3, p[2][1], p[3][0] - 1, p[3][1]); g.stroke() } g.restore()
  line(top, tone, 2.2)
  { // the strand that ends in a drop
    const v = hair.locks[hair.locks.length - 1].v[4], a = Math.atan2(v[1], v[0]), k = clamp(Math.hypot(v[0], v[1]) / 420, 0, .3); g.save(); g.translate(drop[0], drop[1]); g.rotate(a); g.scale(1 + k, 1 - k); g.rotate(-a)
    const d = P2('M0 -12C2 -6 8 -2 8 4A8 8 0 0 1 -8 4C-8 -2 -2 -6 0 -12Z'); line(d, '#ffb3d4', 2.2); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-2.800, 3, 2, 3, .5, 0, 7); g.fill(); g.restore()
  }
  head(7, () => {
    line(bang, tone, 2.600)
    g.save(); g.clip(bang)
    // light on the hair: a band that breaks where the strands part
    const y0 = 112 - q.pitch * 9, dx = q.yaw * 9, ring = P2(), T = [5, 20, 9, 26, 12, 7, 22, 11, 28, 8, 17, 6], U = [2, 6, 1, 8, 3, 7, 2, 5, 1, 7, 3, 4], X = (i: number) => 128 + i * 12.6 + dx, Y = (a: number) => y0 + Math.pow((a - 200) / 80, 2) * 30
    for (const [a, b] of [[0, 4], [4.35, 7], [7.3, 11]]) { ring.moveTo(X(a), Y(X(a)) + 6); for (let i = Math.ceil(a); i <= b; i++) { ring.lineTo(X(i) - 2, Y(X(i)) - U[i]); ring.lineTo(X(i) + 4, Y(X(i) + 4) + 2) } for (let i = Math.floor(b); i >= a; i--) { ring.lineTo(X(i) + 2, Y(X(i)) + T[i]); ring.lineTo(X(i) - 4, Y(X(i)) + 7) } ring.closePath() }
    g.fillStyle = 'rgba(206,168,242,.6)'; g.fill(ring)
    // the tips carry the pink
    const tip = g.createLinearGradient(0, 150, 0, 214); tip.addColorStop(0, 'rgba(240,150,205,0)'); tip.addColorStop(1, 'rgba(255,170,212,.95)'); g.fillStyle = tip; g.fillRect(90, 140, 220, 90)
    g.restore()
    g.fillStyle = INK; g.globalAlpha = .8; const s = P2(); TIPS.forEach(([, , vx, vy], i) => { if (!vx) return; const u = [.5, .28, .72, .3, .55, .34][i], ex = lerp(vx, 212, u * .8), ey = lerp(vy, 74, u), mx = lerp(vx, ex, .35) + (vx - 212) * .04, my = lerp(vy, ey, .5); s.moveTo(vx - 1.1, vy); s.quadraticCurveTo(mx - .5, my, ex, ey); s.quadraticCurveTo(mx + .6, my, vx + 1.1, vy) }); g.fill(s); g.globalAlpha = 1
    // the pin: EMBER's eye, cut from paper
    g.save(); g.translate(262, 130); g.rotate(.5); g.fillStyle = INK; g.fill(P2('M-26 3C-14 -15 10 -17 26 -3L33 -8L29 5C12 18 -12 17 -26 3Z')); g.fillStyle = PAPER; g.fill(P2('M-22 3C-12 -11 9 -13 23 -2L28 -4L26 3C11 14 -11 13 -22 3Z')); g.strokeStyle = INK; g.lineWidth = 2.400; g.beginPath(); g.ellipse(1, .5, 7.500, 8, 0, 0, 7); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(1, .5, 3, 3.400, 0, 0, 7); g.fill(); g.restore()
  })
  // brows are seen through the hair, as they are in anime
  head(6, () => { g.save(); g.translate(q.yaw * 1, 0); g.clip(bang); g.globalAlpha = .4; eye(g, q, -1); eye(g, q, 1); g.restore() }); head(8, () => brows(g, q))
  for (const a of arm) { line(a.under, SKIN, 2.200); line(a.cloth, PAPER); g.fillStyle = COOL; g.fill(a.shade); g.strokeStyle = INK; g.lineWidth = 1.900; g.stroke(a.fold); if (a.over) line(a.over, SKIN, 2.200) }
}

/** her hands: on the edge she looks over, waving, or at her chin. Between two places a hand dips out of sight */
export const EDGE = 372
function sleeves(q: Pose, sy: number, time: number) {
  const one = (s: number, up: number, chin: boolean) => {
    const low = clamp(1 - up * 2.2), high = clamp(up * 2.2 - 1.2) / 1, w = chin ? 0 : Math.sin(time * 11) * .2 * high
    if (up < .5) {
      const x = 200 + s * 92, y = EDGE - 4 + (1 - low) * 70 + sy * .4, p = (a: number, b: number) => `${(x + a * s).toFixed(1)} ${(y + b).toFixed(1)}`, over = P2()
      for (let i = 0; i < 4; i++) { const a = -16 + i * 11.500, d = [16, 21, 20, 15][i]; over.moveTo(x + (a - 5.700) * s, y - 2); over.lineTo(x + (a - 5.700) * s, y + d - 5); over.bezierCurveTo(x + (a - 5.700) * s, y + d + 2, x + (a + 5.700) * s, y + d + 2, x + (a + 5.700) * s, y + d - 5); over.lineTo(x + (a + 5.700) * s, y - 2) }
      return { under: P2(), over, cloth: P2(`M${p(-27, 3)}C${p(-31, -14)} ${p(-24, -31)} ${p(-6, -36)}C${p(14, -40)} ${p(34, -28)} ${p(38, 8)}L${p(26, 7)}C${p(24, 2)} ${p(-20, -2)} ${p(-27, 3)}Z`), shade: P2(`M${p(38, 8)}C${p(35, -20)} ${p(22, -32)} ${p(10, -35)}C${p(22, -20)} ${p(24, -8)} ${p(24, 3)}Z`), fold: P2(`M${p(-28, -7)}C${p(-14, -13)} ${p(10, -13)} ${p(27, -5)}M${p(4, -28)}C${p(10, -26)} ${p(14, -22)} ${p(16, -18)}`) }
    }
    const ex = chin ? 200 + s * 36 : 200 + s * 128, ey = (chin ? 296 : 318) + (1 - high) * 110 + sy, a = chin ? s * -.5 : s * .16 + w, c = Math.cos(a), n = Math.sin(a), p = (u: number, v: number) => { const X = u * s, Y = v; return `${(ex + X * c - Y * n).toFixed(1)} ${(ey + X * n + Y * c).toFixed(1)}` }
    const hand = chin ? P2(`M${p(-12, 2)}C${p(-17, -10)} ${p(-15, -20)} ${p(-9, -22)}C${p(-8, -34)} ${p(-1, -36)} ${p(0, -23)}C${p(6, -26)} ${p(13, -22)} ${p(13, -14)}C${p(14, -8)} ${p(13, -2)} ${p(12, 3)}Z`)
      : P2(`M${p(-11, 4)}C${p(-15, -4)} ${p(-24, -8)} ${p(-24, -14)}C${p(-23, -19)} ${p(-17, -17)} ${p(-13, -13)}C${p(-15, -26)} ${p(-15, -36)} ${p(-10, -36)}C${p(-6, -36)} ${p(-6, -28)} ${p(-5, -23)}C${p(-5, -33)} ${p(-4, -42)} ${p(0, -42)}C${p(4.500, -42)} ${p(4, -32)} ${p(4, -23)}C${p(5, -31)} ${p(7, -38)} ${p(11, -37)}C${p(15, -35)} ${p(12, -26)} ${p(12, -19)}C${p(14, -25)} ${p(17, -29)} ${p(20, -27)}C${p(23, -24)} ${p(18, -10)} ${p(13, 4)}Z`)
    return { under: hand, over: null, cloth: P2(`M${p(-21, 5)}C${p(-8, -4)} ${p(10, -4)} ${p(22, 4)}C${p(26, 30)} ${p(28, 70)} ${p(30, 130)}L${p(-26, 130)}C${p(-24, 70)} ${p(-25, 30)} ${p(-21, 5)}Z`), shade: P2(`M${p(22, 6)}C${p(26, 30)} ${p(28, 70)} ${p(30, 130)}L${p(14, 130)}C${p(16, 70)} ${p(18, 30)} ${p(22, 6)}Z`), fold: P2(`M${p(-23, 17)}C${p(-10, 9)} ${p(12, 9)} ${p(24, 16)}M${p(-22, 46)}C${p(-12, 50)} ${p(-4, 48)} ${p(2, 42)}`) }
  }
  return [one(-1, q.think, true), one(1, q.wave, false)]
}

function faceOn(g: CanvasRenderingContext2D, q: Pose) {
  /* cheeks */
  for (const s of [-1, 1]) { const cx = 200 + s * 45 * (1 - s * q.yaw * .1), cy = 221, r = g.createRadialGradient(cx, cy, 1, cx, cy, 17); r.addColorStop(0, `rgba(255,120,150,${.62 * q.blush})`); r.addColorStop(1, 'rgba(255,120,150,0)'); g.save(); g.translate(0, cy); g.scale(1, .62); g.translate(0, -cy); g.fillStyle = r; g.fillRect(cx - 18, cy - 18, 36, 36); g.restore()
    if (q.blush > .6) { g.strokeStyle = `rgba(230,80,120,${(q.blush - .6) * 1.600})`; g.lineWidth = 1.500; for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(cx + i * 6 + 2, cy - 4); g.lineTo(cx + i * 6 - 2, cy + 3); g.stroke() } } }
  /* nose, mouth */
  const mx = 200 + q.side * 6 + q.yaw * 1.500, my = 236; g.strokeStyle = '#c9777e'; g.lineWidth = 1.900; g.beginPath(); g.moveTo(200 + q.yaw * 3, 219.500); g.lineTo(201.500 + q.yaw * 3, 222); g.stroke()
  const w = lerp(9.500, 11.500, clamp(q.grin)) * (1 - q.mouth * .12), c = q.grin * (1 - q.flat)
  g.strokeStyle = '#6d2743'; g.lineWidth = 2.300
  if (q.mouth > .06) {
    const h = q.mouth * 15, u = lerp(-h * .42, 1.500, clamp(c + .2)), m = P2(`M${mx - w} ${my - c * 2.500}Q${mx} ${my + u} ${mx + w} ${my - c * 2.500}C${mx + w * .9} ${my + h * .9} ${mx + w * .42} ${my + h} ${mx} ${my + h}C${mx - w * .42} ${my + h} ${mx - w * .9} ${my + h * .9} ${mx - w} ${my - c * 2.500}Z`)
    g.fillStyle = '#7c2342'; g.fill(m); g.save(); g.clip(m); g.fillStyle = '#ff8aa0'; g.beginPath(); g.ellipse(mx, my + h * 1.060, w * .72, h * .5, 0, 0, 7); g.fill(); g.restore(); g.stroke(m)
  } else {   // a small cat's mouth when she smiles, a line when she does not
    const m = P2(); if (q.flat > .5) { m.moveTo(mx - 7, my + 1.500); m.quadraticCurveTo(mx, my + 1.500 - q.flat * 2 + q.worry * -3, mx + 7, my + 1.500 + q.side) }
    else { m.moveTo(mx - w, my - c * 2); m.quadraticCurveTo(mx - w * .5, my + c * 6.500, mx, my + c * 1.400); m.quadraticCurveTo(mx + w * .5, my + c * 6.500, mx + w, my - c * 2) } g.stroke(m)
  }
  for (const s of [-1, 1]) eye(g, q, s)
}

function eye(g: CanvasRenderingContext2D, q: Pose, s: number) {
  const o = Math.max(0, q.open * (s === 1 ? 1 - q.wink : 1)), sm = s === 1 ? Math.max(q.smile, q.wink) : q.smile
  g.save(); g.translate(200 + s * 32.500 + q.yaw * (s * q.yaw > 0 ? -1.500 : 1), 197); g.scale(s * (1 - Math.max(0, s * q.yaw) * .13), 1)      // x grows outwards from here
  const top = lerp(8, -20, Math.min(o, 1.15)), bot = lerp(9, 18, clamp(o * 2)), I = '#2a0f36'
  if (o < .14) {
    g.strokeStyle = I; g.lineWidth = 3.900; g.beginPath(); const b = lerp(13, -6, sm); g.moveTo(-17, lerp(6, 11, sm)); g.quadraticCurveTo(0, b, 19, lerp(4, 10, sm)); g.stroke()
    g.lineWidth = 2.200; g.beginPath(); g.moveTo(16, lerp(6, 8, sm)); g.lineTo(23, lerp(9, 5, sm)); g.moveTo(12, lerp(8, 5, sm)); g.lineTo(18, lerp(13, 1, sm)); g.stroke(); g.restore(); return
  }
  const white = P2(`M-17 ${lerp(10, 1, clamp(o))}C-14 ${top + 3} -6 ${top} 2 ${top}C12 ${top} 19 ${top + 7} 20 ${lerp(8, -2, clamp(o))}C20 8 16 ${bot - 3} 10 ${bot}C2 ${bot + 2} -7 ${bot + 1} -11 ${bot - 2}C-15 ${bot - 7} -17 8 -17 ${lerp(10, 1, clamp(o))}Z`)
  g.fillStyle = '#fff'; g.fill(white); g.save(); g.clip(white)
  const ix = 1 + q.lookX * s * 5.500, iy = q.lookY * 5, rx = 14.800 * q.big, ry = 19.500 * q.big, c = g.createLinearGradient(0, iy - ry, 0, iy + ry)
  c.addColorStop(0, '#2c1046'); c.addColorStop(.36, '#6b2a7e'); c.addColorStop(.68, '#dc4f97'); c.addColorStop(1, '#ffb0cf')
  g.fillStyle = I; g.beginPath(); g.ellipse(ix, iy, rx + 1.500, ry + 1.500, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, 7); g.fill()
  g.strokeStyle = 'rgba(255,214,234,.55)'; g.lineWidth = 1.700; g.beginPath(); g.ellipse(ix, iy + 1, rx * .66, ry * .66, 0, .2, 2.940); g.stroke()   // the ring of EMBER's eye
  g.fillStyle = '#210a30'; g.beginPath(); g.ellipse(ix, iy - .500, rx * .4, ry * .42, 0, 0, 7); g.fill()
  g.fillStyle = 'rgba(255,220,238,.75)'; g.beginPath(); g.ellipse(ix, iy + ry * .7, rx * .52, ry * .18, 0, 0, 7); g.fill()
  g.fillStyle = 'rgba(60,20,80,.3)'; g.fillRect(-24, top - 2, 50, 7.500)                                 // shadow of the lid
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - 5.500 * s, iy - 8.500, 4.800, 6.200, -.3 * s, 0, 7); g.fill(); g.beginPath(); g.arc(ix + 6 * s, iy + 7.500, 2.500, 0, 7); g.fill()
  g.restore()
  // the upper lid: one brush stroke, thick outside, with a wing
  const e = lerp(8, -2, clamp(o)), i = lerp(10, 1, clamp(o)); g.fillStyle = I
  g.fill(P2(`M-19 ${i + 2}C-15 ${top + 1} -6 ${top - 3.500} 3 ${top - 3.500}C13 ${top - 3.500} 20 ${top + 4} 22 ${e - 3}L28 ${e - 7}C27 ${e - 1} 25 ${e + 4} 20.500 ${e + 7}C20 ${e} 14 ${top + 5.500} 2 ${top + 3.200}C-6 ${top + 2.500} -13 ${top + 6} -19 ${i + 2}Z`))
  g.strokeStyle = I; g.lineWidth = 2; g.beginPath(); g.moveTo(17, top + 6); g.lineTo(23, top + 1); g.moveTo(11, bot); g.quadraticCurveTo(16, bot - 3, 18, bot - 8); g.stroke()
  g.strokeStyle = '#c78a94'; g.lineWidth = 1.300; g.beginPath(); g.moveTo(-10, top - 5); g.quadraticCurveTo(3, top - 11, 16, top - 4); g.stroke(); g.restore()
}
function brows(g: CanvasRenderingContext2D, q: Pose) {
  g.fillStyle = 'rgba(58,30,92,.85)'
  for (const s of [-1, 1]) { const y = 165 - q.brow * 7 - (s === 1 ? q.skew * 6 : 0), a = -q.worry * 6; g.save(); g.translate(200 + s * 33, y); g.scale(s, 1); g.fill(P2(`M-13 ${3 + a}C-5 ${-2.500 + a * .6} 7 ${-3 - a * .3} 16 ${3 - a * .5}C7 ${.500 - a * .2} -4 ${1.500 + a * .5} -13 ${3 + a}Z`)); g.restore() }
}
/** the moods, as differences from REST */
export const MOODS = {
  calm: {}, happy: { open: 0, smile: 1, grin: 1, mouth: .55, blush: .8, brow: .5 }, glad: { grin: 1, blush: .6, brow: .35, mouth: .25 },
  curious: { open: 1.1, big: 1.06, brow: .7, skew: .6, tilt: .1, mouth: .12, grin: .3, lookY: -.2 }, confused: { open: .92, brow: .1, worry: .8, skew: .7, tilt: -.12, flat: 1, side: .5, grin: 0, blush: .2 },
  thinking: { open: .8, lookX: .7, lookY: -.75, brow: .3, skew: .5, flat: .8, side: .7, tilt: .07, think: 1, grin: .1 }, excited: { open: 1.15, big: 1.1, brow: .9, mouth: .95, grin: 1, blush: .75, lift: -3 },
  sleepy: { open: .3, brow: -.35, flat: .8, grin: .1, tilt: .1, pitch: .5, lookY: .5, blush: .3 }, asleep: { open: 0, smile: 0, brow: -.3, grin: .2, tilt: .14, pitch: .7, mouth: .1 }, wink: { wink: 1, grin: 1, blush: .7, tilt: .08, brow: .3 }, shy: { open: .85, lookX: -.7, lookY: .5, blush: 1, worry: .5, grin: .5, tilt: -.08 },
} satisfies Record<string, Partial<Pose>>
export type Mood = keyof typeof MOODS
