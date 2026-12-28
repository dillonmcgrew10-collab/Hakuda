/* Sumi, drawn with a pen: a cat-eared girl from someone's sketchbook. Every line is worked out afresh and trembles a little, like a flipbook.
   Eyes sit on y=0, the face is 200 wide, the chin is at 126. She is cut out of white paper; ink never leaves it. */
type V = [number, number]
export interface Pose { yaw: number; pitch: number; tilt: number; lift: number; open: number; lookX: number; lookY: number; earL: number; earR: number; mouth: number; blush: number; brow: number; paw: number; tail: number; sway: number; puff: number; swing: number; breath: number; /** headphones: 0 off, 1 on */ phones: number }
export const REST: Pose = { yaw: 0, pitch: 0, tilt: 0, lift: 0, open: 1, lookX: 0, lookY: 0, earL: 1, earR: 1, mouth: 0, blush: 0, brow: 0, paw: 0, tail: 1, sway: 1, puff: 0, swing: 0, breath: 0, phones: 0 }
export type Eyes = 'open' | 'joy' | 'shut' | 'wink' | 'tight' | 'shine'
export type Lips = 'cat' | 'down' | 'wave' | 'dot'
export interface Face extends Partial<Pose> { eyes?: Eyes; lips?: Lips }
export const MOODS = {
  calm: {}, glad: { earL: 1.15, earR: 1.15, blush: .5, tail: 1 }, happy: { eyes: 'joy', earL: 1.2, earR: 1.2, blush: 1, sway: 2, mouth: .5 }, excited: { eyes: 'shine', earL: 1.25, earR: 1.25, blush: .6, brow: 8, sway: 2.4, mouth: .7, lift: -6 },
  curious: { earL: 1.25, earR: .75, tilt: .12, brow: 6, lips: 'dot' }, confused: { earL: 1.2, earR: .05, tilt: -.12, brow: -4, lips: 'wave', blush: .3 }, thinking: { lookX: .5, lookY: -.8, earL: 1, earR: .7, lips: 'dot', sway: .7 },
  shy: { eyes: 'open', open: .8, lookX: -.8, lookY: .5, earL: .45, earR: .45, blush: 1.3, tilt: -.1, lips: 'wave', tail: .5 }, wink: { eyes: 'wink', earR: .8, blush: .6, tilt: .1, mouth: .35 }, boop: { eyes: 'tight', earL: .25, earR: .25, blush: 1.2, pitch: -.6, lips: 'wave' },
  cross: { open: .5, brow: -10, earL: .1, earR: .1, lips: 'down', sway: 3, tilt: .05 }, fright: { eyes: 'shine', open: 1.1, brow: 12, earL: .1, earR: .1, puff: 1, tail: 1.2, sway: .2, mouth: .8, lift: -12 },
  listening: { eyes: 'joy', earL: .95, earR: .95, blush: .5, sway: 1.4, phones: 1 }, dancing: { eyes: 'joy', earL: 1.2, earR: 1.2, blush: .9, sway: 2.6, mouth: .45, phones: 1 }, impressed: { eyes: 'shine', open: 1.12, brow: 14, earL: 1.35, earR: 1.35, blush: .5, lips: 'dot', lift: -8, sway: .5 },
  unimpressed: { open: .5, lookX: .75, lookY: -.25, brow: -2, earL: .8, earR: .55, lips: 'down', tilt: .06, sway: 2.2 }, sly: { eyes: 'wink', open: .7, earL: 1.2, earR: .9, blush: .4, tilt: .13, brow: -5, sway: 2.2 }, sad: { open: .72, lookY: .75, earL: .2, earR: .2, lips: 'wave', brow: 5, pitch: .4, tail: .35, sway: .4 }, cheer: { eyes: 'joy', earL: 1.35, earR: 1.35, blush: 1.2, mouth: 1, lift: -10, sway: 3, paw: 1 },
  sleepy: { open: .42, earL: .6, earR: .6, pitch: .5, sway: .3, tail: .6 }, asleep: { eyes: 'shut', earL: .35, earR: .35, pitch: .9, tilt: .1, sway: .12, tail: .2 },
} satisfies Record<string, Face>
export type Mood = keyof typeof MOODS
export type Zone = 'ear' | 'head' | 'nose' | 'cheek' | 'paw' | 'tail' | 'hair'
/** where the strip's upper edge meets her, and how far above it her ears reach */
export const EDGE = 236, TALL = 544

const L = (a: number, b: number, k: number) => a + (b - a) * k, INK = '#17141a', GREY = '#a9a6ad'
const poly = (p: V[]) => { const d = new Path2D(); p.forEach(([x, y], i) => i ? d.lineTo(x, y) : d.moveTo(x, y)); d.closePath(); return d }
function curve(p: V[], per: number): V[] { if (p.length === 2) { const o: V[] = []; for (let i = 0; i <= per; i++) o.push([L(p[0][0], p[1][0], i / per), L(p[0][1], p[1][1], i / per)]); return o } const o: V[] = [], m = p.length - 1; for (let k = 0; k < m; k++) { const a = p[k ? k - 1 : 0], b = p[k], c = p[k + 1], d = p[k + 2 > m ? m : k + 2]; for (let i = k ? 1 : 0; i <= per; i++) { const f = i / per, q = (j: 0 | 1) => b[j] + .5 * f * (c[j] - a[j] + f * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + f * (3 * (b[j] - c[j]) + d[j] - a[j]))); o.push([q(0), q(1)]) } } return o }

/** paper and ink, in the order they were put down */
class Sheet {
  put: { d: Path2D; c: string; in?: boolean }[] = []; ink: Path2D | null = null; n = 0; constructor(public seed: number, public wide = 1) {}
  r() { let h = (this.seed * 7919 + ++this.n * 104729) | 0; h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 10000) / 5000 - 1 }
  paper(d: Path2D, inside = false) { this.ink = null; this.put.push({ d, c: '#fff', in: inside }) }
  grey(d: Path2D) { this.ink = null; this.put.push({ d, c: GREY }) }
  solid(p: V[]) { const d = this.to(); p.forEach(([x, y], i) => i ? d.lineTo(x, y) : d.moveTo(x, y)); d.closePath() }
  to() { if (!this.ink) { this.ink = new Path2D(); this.put.push({ d: this.ink, c: INK }) } return this.ink }
  /** one pull of the pen: starts pressed, leaves light */
  line(p: V[], w = 4, shake = 1.3) {
    const q = curve(p.map(([x, y]) => [x + this.r() * shake, y + this.r() * shake] as V), p.length > 4 ? 4 : 6), n = q.length - 1, d = this.to(), B: V[] = []; w *= this.wide * (1 + .12 * this.r())
    for (let i = 0; i <= n; i++) { const a = q[i ? i - 1 : 0], b = q[i < n ? i + 1 : n], x = b[0] - a[0], y = b[1] - a[1], m = Math.hypot(x, y) || 1, t = i / n, k = w * .5 * Math.min(1, .7 + t * 3, .45 + (1 - t) * 4); d[i ? 'lineTo' : 'moveTo'](q[i][0] - y / m * k, q[i][1] + x / m * k); B.push([q[i][0] + y / m * k, q[i][1] - x / m * k]) }
    for (let i = n; i >= 0; i--) d.lineTo(B[i][0], B[i][1]); d.closePath()
  }
  jag(p: V[], w = 4) { for (let i = 0; i < p.length - 1; i++) { const [x, y] = p[i], [X, Y] = p[i + 1]; this.line([[x, y], [X + (X - x) * .03, Y + (Y - y) * .03]], w) } }
  rows(a: V, b: V, c: V, d: V, n: number, w = 3) { for (let i = 0; i < n; i++) { const t = i / (n - 1); this.line([[L(a[0], b[0], t), L(a[1], b[1], t) + this.r() * 5], [L(c[0], d[0], t), L(c[1], d[1], t) + this.r() * 5]], w) } }
  /** black edge, white cut edge, then everything on it */
  show(g: CanvasRenderingContext2D, rim = true) { g.lineJoin = 'round'; if (rim) { const all = new Path2D(); for (const x of this.put) if (x.c === '#fff' && !x.in) all.addPath(x.d); for (const [w, c] of [[24, '#000'], [13, '#fff']] as const) { g.lineWidth = w; g.strokeStyle = c; g.stroke(all) } } for (const x of this.put) { g.fillStyle = x.c; g.fill(x.d) } }
}
export interface Look { eyes: Eyes; lips: Lips; time: number; frame: number }

const TIPS: [number, V][] = [[0, [170, -176]], [.35, [156, -208]], [1, [106, -272]], [1.25, [92, -284]]]
const tip = (e: number): V => { e = Math.max(-.15, Math.min(1.45, e)); let i = 0; while (i < 2 && e > TIPS[i + 1][0]) i++; const [a, p] = TIPS[i], [b, q] = TIPS[i + 1], k = (e - a) / (b - a); return [L(p[0], q[0], k), L(p[1], q[1], k)] }

export function draw(g: CanvasRenderingContext2D, q: Pose, o: Look) {
  const S = new Sheet(1 + o.frame), t = o.time, br = q.breath * 2.2, ct = Math.cos(q.tilt), st = Math.sin(q.tilt)
  /* a point of the head: nearer things move further when she turns */
  const H = (z: number, p: V[], s = 1): V[] => p.map(([x, y]) => { const X = x * s + q.yaw * z, Y = y + q.pitch * z * .8 - 140, k = Math.max(0, y - 40) / 220, w = z < 6 ? q.swing * k * k : 0; return [X * ct - Y * st + w, X * st + Y * ct + 140 + q.lift + br * .6] })
  const B = (p: V[], s = 1): V[] => p.map(([x, y]) => [x * s, y + q.lift * .5 + br * (1 - Math.min(1, Math.max(0, (y - 160) / 90)))])

  tail(S, q, t)
  /* ragged hair round the neck, neck, shoulders */
  S.paper(poly(H(1, [[-100, 40], [-104, 160], [-60, 178], [60, 178], [104, 160], [100, 40]]))); for (const s of [-1, 1]) { S.jag(H(1, [[88, 142], [76, 172], [67, 142], [58, 176], [47, 147], [37, 170], [30, 145]], s), 3.4); S.rows(...H(1, [[84, 92], [36, 116], [82, 140], [36, 144]], s) as [V, V, V, V], 6, 3) }
  S.paper(poly([...H(2, [[-27, 104], [27, 104]]), ...B([[27, 150], [62, 168], [118, 186], [166, 214], [192, 330], [-192, 330], [-166, 214], [-118, 186], [-62, 168], [-27, 150]])]))
  for (const s of [-1, 1]) { S.line([...H(2, [[27, 112]], s), ...B([[27, 142], [35, 156], [52, 164]], s)], 3.8); S.line(B([[50, 164], [94, 178], [136, 191], [166, 216], [182, 262]], s), 4.4); S.line(B([[36, 190], [24, 187], [13, 192]], s), 3) }
  S.jag(B([[-52, 164], [-28, 214], [2, 256]]), 3.8); S.jag(B([[50, 164], [32, 210], [-30, 320]]), 3.8); S.jag(B([[-68, 169], [-44, 224], [-16, 268]]), 4.6); S.jag(B([[68, 169], [48, 216], [-8, 320]]), 4.6); S.rows(...B([[-62, 170], [-14, 252], [-50, 170], [-4, 244]]) as [V, V, V, V], 7, 3.6); S.rows(...B([[62, 170], [14, 270], [50, 170], [2, 262]]) as [V, V, V, V], 7, 3.6)

  /* long side hair, torn at the edges */
  const l: V[] = [[-128, -70], [-148, 20], [-172, 44], [-150, 40], [-154, 120], [-180, 150], [-156, 144], [-158, 200], [-182, 236], [-154, 226], [-150, 290], [-128, 240], [-114, 280], [-104, 160], [-112, 110], [-102, 40]], r: V[] = [[128, -70], [146, 6], [172, 36], [150, 30], [154, 104], [178, 138], [156, 130], [156, 190], [180, 220], [152, 212], [146, 280], [128, 232], [114, 270], [104, 160], [114, 104], [102, 40]]
  for (const f of [l, r]) { const s = Math.sign(f[0][0]); S.paper(poly(H(4, f))); S.jag(H(4, f)); for (const m of [[[128, -30], [132, 80], [134, 190]], [[118, 20], [122, 110], [120, 210]], [[142, 70], [144, 170]]] as V[][]) S.line(H(4, m, s), 2.8) }

  /* the head itself */
  S.paper(poly(H(5, [[-104, 20], [-128, -20], [-132, -74], [-122, -122], [-92, -164], [-46, -189], [0, -195], [46, -189], [92, -164], [122, -122], [132, -74], [128, -20], [104, 20], [102, 40], [88, 76], [46, 106], [0, 127], [-46, 106], [-88, 76], [-102, 40]])))
  for (const s of [-1, 1]) { S.line(H(6, [[103, 4], [101, 34], [95, 60], [87, 78]], s), 3.8); S.jag(H(6, [[90, 75], [48, 105], [-1, 127]], s), 6.6); S.line(H(5, [[134, -58], [129, -110], [98, -160], [48, -189], [-6, -195]], s), 4.6) }
  for (const s of [-1, 1]) ear(S, p => H(3, p, s), s < 0 ? q.earL : q.earR)
  { const h: V[] = [[4, -193], [-4, -214], [-26, -223 + q.swing * .1], [-46, -213]], c = curve(H(3, h), 5); S.paper(poly([...c, ...[...c].reverse().map(([x, y]) => [x + .5, y + .5] as V)])); S.line(H(3, h), 3.8) }

  /* face */
  const fx = 11, X = q.lookX * 7, Y = q.lookY * 7
  if (q.blush > .15) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S.line(H(fx, [[s * 66 - 15 + i * 10, 62], [s * 66 - 15 + i * 10 - 7 * Math.min(1.2, q.blush), 62 + 14 * Math.min(1.2, q.blush)]]), 2.8)
  S.line(H(fx + 2, [[0, 62], [1, 72]]), 3.6); for (const s of [-1, 1]) { S.line(H(fx, [[76, 71], [100, 67], [130, 70 - q.puff * 8]], s), 2.6); S.line(H(fx, [[74, 81], [98, 83], [124, 92 - q.puff * 6]], s), 2.6) }
  mouth(S, p => H(fx, p), q.mouth, o.lips)
  /* fringe: thin blades */
  const F: V[][] = [[[-112, -78], [-100, 6], [-92, -96]], [[-92, -92], [-84, -36], [-70, -118]], [[-70, -112], [-40, 0], [-46, -128]], [[-48, -124], [-26, -34], [-28, -138]], [[-28, -134], [6, 26], [2, -140]], [[14, -138], [34, -44], [30, -134]], [[30, -132], [44, -52], [46, -124]], [[46, -126], [74, -40], [66, -114]], [[66, -118], [92, -14], [88, -96]], [[88, -92], [106, 10], [110, -74]]]
  for (const f of F) S.jag(H(8, f), 3.6); S.grey(poly(H(8, [[-38, -128], [-30, -128], [-27, -64], [-34, -64]]))); S.grey(poly(H(8, [[60, -112], [67, -112], [75, -58], [69, -58]]))); S.line(H(6, [[2, -192], [-2, -168], [-10, -150]]), 3.4); for (const m of [[[-22, -168], [-40, -140], [-52, -104]], [[24, -170], [36, -142], [40, -104]], [[62, -156], [80, -122], [88, -86]], [[-66, -152], [-84, -118], [-92, -82]]] as V[][]) S.line(H(7, m), 2.8)
  for (const s of [-1, 1]) eye(S, p => H(fx, p.map(([x, y]) => [x * s + X, y + Y])), p => H(fx, p.map(([x, y]) => [x * s + X * .35, y + Y * .4])), q, o.eyes, s)
  if (q.phones > .04) phones(S, p => H(9, p.map(([x, y]) => [x, y - (1 - Math.min(1.1, q.phones)) * 230])))
  /* the clasp with EMBER's eye */
  const c = (p: V[]): V[] => H(4, p.map(([x, y]) => [136 + x * .5 + y * .09, 126 + y * .5 - x * .09])), box = c([[-60, -34], [-28, -44], [26, -46], [62, -36], [57, 30], [26, 40], [-24, 42], [-59, 28]]); S.paper(poly(box)); S.line([...box, box[0]], 3.8); S.line(c([[-42, -2], [-18, -24], [18, -26], [42, -4]]), 3.4); S.line(c([[42, -4], [18, 19], [-20, 18], [-42, -2]]), 3.4); const e = c([[1, -3]])[0], d = S.to(); d.moveTo(e[0] + 7, e[1]); d.arc(e[0], e[1], 7, 0, 6.3); const gl = new Path2D(); gl.arc(e[0] - 2, e[1] - 2.500, 2.200, 0, 6.3); S.paper(gl, true)
  S.show(g)
  if (q.paw > .06) { const P = new Sheet(1 + o.frame); arm(P, q, t); P.show(g) }
}
/** her headphones: a band between the ears, and a cup on each side */
function phones(S: Sheet, M: (p: V[]) => V[]) {
  const out: V[] = [[-146, -24], [-150, -92], [-122, -160], [-66, -207], [0, -222], [66, -207], [122, -160], [150, -92], [146, -24]], inn: V[] = [[133, -30], [136, -88], [111, -148], [60, -191], [0, -205], [-60, -191], [-111, -148], [-136, -88], [-133, -30]]
  S.solid([...curve(M(out), 5), ...curve(M(inn), 5)]); const gl = curve(M([[-126, -146], [-72, -192], [-10, -209]]), 5); S.paper(poly([...gl, ...[...gl].reverse().map(([x, y]) => [x + 1.500, y + 3.500] as V)]), true)
  for (const s of [-1, 1]) { const cup = curve(M(([[128, -44], [150, -46], [168, -30], [174, 0], [168, 32], [150, 46], [128, 44], [122, 0], [128, -44]] as V[]).map(([x, y]) => [x * s, y])), 5); S.paper(poly(cup)); S.solid(curve(M(([[134, -36], [150, -38], [162, -24], [166, 0], [162, 25], [150, 38], [134, 36], [129, 0], [134, -36]] as V[]).map(([x, y]) => [x * s, y])), 5)); const e = curve(M(([[140, -4], [148, -13], [157, -4], [149, 4], [140, -4]] as V[]).map(([x, y]) => [x * s, y])), 4); S.paper(poly(e), true) }
}
function ear(S: Sheet, M: (p: V[]) => V[], e: number) {
  const A: V = [38, -188], B: V = [122, -122], T = tip(e), q = (a: V, b: V, k: number, n: number): V => { const m = Math.hypot(b[0] - a[0], b[1] - a[1]); return [L(a[0], b[0], k) + (b[1] - a[1]) / m * n, L(a[1], b[1], k) - (b[0] - a[0]) / m * n] }
  S.paper(poly(M([A, q(A, T, .3, 7), q(A, T, .65, 7), T, q(T, B, .35, 8), q(T, B, .7, 7), B, [84, -146]]))); S.line(M([A, q(A, T, .3, 7), q(A, T, .65, 7), T]), 4.8); S.line(M([T, q(T, B, .35, 8), q(T, B, .7, 7), B]), 4.8)
  const c: V = [82, -158], i = q(c, T, .74, 0), a = q(A, c, .62, 0), b = q(c, B, .4, 0); S.rows(...M([a, b, q(i, a, .12, 0), q(i, b, .12, 0)]) as [V, V, V, V], 7, 3.4)
  const d = Math.hypot(T[0] - c[0], T[1] - c[1]), v = (u: number, h: number): V => [44 + 74 * u + (T[0] - c[0]) / d * h, -186 + 58 * u + (T[1] - c[1]) / d * h], f = M([v(.12, 0), v(.26, 30), v(.38, 6), v(.52, 40), v(.62, 6), v(.76, 28), v(.92, 0)]); S.paper(poly(f), true); S.jag(f, 3.4)
}
function eye(S: Sheet, M: (p: V[]) => V[], N: (p: V[]) => V[], q: Pose, kind: Eyes, s: number) {
  const joy = kind === 'joy' || kind === 'wink' && s > 0, k = Math.max(0, q.open)
  if (Math.abs(q.brow) > 1.5) S.line(N([[44, -78 - q.brow - (q.brow < 0 ? -8 : 0)], [80, -80 - q.brow - (q.brow < 0 ? 4 : 0)]]), 4.4)
  if (joy) { for (let i = 0; i < 2; i++) S.line(N([[38, 14 - i], [47, -8], [64, -18 + i], [82, -10], [95, 13 - i]]), 6.6); return }
  if (kind === 'tight') { for (let i = 0; i < 2; i++) S.jag(N([[88, -26 + i], [50, -2], [90, 20 - i]]), 6); return }
  if (kind === 'shut' || k < .16) { for (let i = 0; i < 2; i++) S.line(N([[40, 14], [54, 24 + i], [76, 24 - i], [96, 10]]), 6); S.line(N([[92, 14], [103, 21]]), 4); S.line(N([[80, 23], [87, 33]]), 4); return }
  /* tall, inked in solid, with a bite out of it. The lid comes down over it */
  const b = 44, T = b - 92 * k, y = (v: number) => b - (b - v) * k, L0 = s < 0, z = (v: number) => Math.max(T + 3, v)
  S.solid(M(L0 ? [[46, T + 8 * k], [58, T], [78, T + 2], [87, T + 12 * k], [86, y(0)], [80, z(30)], [70, b], [50, b + 1], [42, z(38)], [43, z(26)], [50, z(23)], [43, z(17)], [42, y(-10)]] : [[45, T + 10 * k], [55, T + 1], [76, T], [86, T + 10 * k], [88, y(-4)], [84, z(26)], [72, b - 2], [54, b + 2], [43, z(36)], [42, y(6)], [49, y(1)], [48, y(-6)], [42, y(-11)]]))
  for (const x of [46, 53, 62, 71, 79]) S.line(M([[x, b - 14 * k], [x + S.r(), b + 6 + S.r() * 4]]), 3)
  if (kind === 'shine') { const st = (x: number, v: number, r: number) => { const p: V[] = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, R = i % 2 ? r * .34 : r; p.push([x + Math.cos(a) * R, v + Math.sin(a) * R * 1.250]) } S.paper(poly(M(p)), true) }; st(58, T + 26, 13); st(74, b - 24, 7) }
  for (let i = 0; i < 2; i++) S.line(N([[39, T + 16 - i], [49, T - 3], [67, T - 6 + i], [86, T + 5], [97, T + 26 - i]]), i ? 5 : 8); S.line(N([[95, T + 20], [102, L(T + 30, -4, k)], [100, L(T + 38, 14, k)]]), 5)
  if (k > .7) S.line(N([[44, T - 13], [66, T - 19], [84, T - 14]]), 2.800)
  S.grey(poly(N([[46, b + 8], [84, b + 6], [83, b + 12], [74, b + 12], [74, b + 16], [54, b + 17], [54, b + 13], [47, b + 13]])))
}
function mouth(S: Sheet, M: (p: V[]) => V[], o: number, lips: Lips) {
  if (o > .1) { const h = 9 + 22 * o, w = 13 + 3 * o, p = M([[-w, 91], [-w * .6, 96], [-3, 95], [0, 91], [3, 95], [w * .6, 96], [w, 91], [w * .82, 91 + h * .7], [0, 94 + h], [-w * .82, 91 + h * .7]]); S.solid(p); S.grey(poly(M([[-w * .55, 92 + h * .72], [0, 88 + h * .72], [w * .55, 92 + h * .72], [0, 92 + h]]))); S.paper(poly(M([[5, 95], [12, 95], [9, 95 + Math.min(9, h * .45)]])), true) }
  if (o > .1 || lips === 'cat') { const w = o > .1 ? 15 + 3 * o : 13, y = o > .1 ? 90 : 92; for (const s of [-1, 1]) S.line(M([[s * w, y + 1], [s * w * .7, y + 6], [s * w * .3, y + 6], [0, y]]), 4.200, .6) }
  else S.line(M(lips === 'down' ? [[-10, 99], [-1, 94], [10, 99]] : lips === 'dot' ? [[-5, 95], [1, 98], [7, 94]] : [[-12, 96], [-5, 91], [3, 97], [11, 92]]), 4.200, .6)
}
/** the tail thinks for itself */
function tail(S: Sheet, q: Pose, t: number) {
  const a = Math.min(3, q.sway), w = (i: number) => Math.sin(t * (1.1 + a * .9) - i * .9) * (6 + a * 7) * i * .33, u = Math.max(0, Math.min(1.3, q.tail)), p = curve([[150, 330], [206, 262], [L(196, 240, u) + w(1), L(238, 184, u)], [L(212, 226, u) + w(2), L(222, 106, u)], [L(240, 232, u) + w(3), L(214, 40, u)], [L(262, 256, u) + w(4), L(222, -12, u)]] as V[], 9), n = p.length - 1, A: V[] = [], B: V[] = []
  p.forEach(([x, y], i) => { const b = p[i ? i - 1 : 0], c = p[i < n ? i + 1 : n], X = c[0] - b[0], Y = c[1] - b[1], m = Math.hypot(X, Y) || 1, f = i / n, k = 17 * (.72 + .5 * f) * (1 + q.puff * .75) * (f > .9 ? Math.sqrt(Math.max(0, 1 - ((f - .9) / .1) ** 2)) : 1) * (1 + (q.puff > .15 && i % 2 ? .45 * q.puff : 0)); A.push([x - Y / m * k, y + X / m * k]); B.push([x + Y / m * k, y - X / m * k]) })
  S.paper(poly([...A, ...[...B].reverse()])); const c = Math.round(n * .78), few = (e: V[]) => q.puff > .15 ? e : e.filter((_, i) => i % 4 === 0 || i === e.length - 1); for (const e of [A, B]) { const m = few(e.slice(0, c + 1)); if (q.puff > .15) S.jag(m, 4); else S.line(m, 4.200) } S.solid([...A.slice(c), ...[...B].reverse().slice(0, n - c + 1)])
  for (const z of [16, 23, 30]) for (const y of [0, 1.4]) { const i = Math.round(z + y); S.line([A[i], [(A[i][0] + B[i][0]) / 2 + (p[i + 2][0] - p[i][0]) * .6, (A[i][1] + B[i][1]) / 2 + (p[i + 2][1] - p[i][1]) * .6], B[i]], 3.4) }
}
const mitt = (S: Sheet, x: number, y: number, a: number, k = 1) => { const c = Math.cos(a) * k, s = Math.sin(a) * k, m = (p: V[]): V[] => p.map(([X, Y]) => [x + X * c - Y * s, y + X * s + Y * c]), o = m([[-19, 26], [-23, 4], [-20, -14], [-10, -22], [4, -23], [16, -18], [22, -4], [20, 26]]); S.paper(poly(curve(o, 5))); S.line(o, 4.2); S.line(m([[-8, -20], [-7, -8]]), 3.2); S.line(m([[7, -21], [7, -9]]), 3.2) }
/** her two paws on the edge of the strip */
export function paws(g: CanvasRenderingContext2D, q: Pose, o: Look) { const S = new Sheet(1 + o.frame); for (const s of [-1, 1]) if (s < 0 || q.paw < .06) mitt(S, s * 74, EDGE + 1, Math.PI + s * .08, .92); S.show(g) }
function arm(S: Sheet, q: Pose, t: number) {
  const k = Math.min(1.1, q.paw), w = Math.sin(t * 9) * .16 * k, x = L(74, 122, k) + w * 60, y = L(240, 92, k), ex = 158, ey = 262, a = Math.atan2(y - ey, x - ex) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), m = (X: number, Y: number): V => [x + X * c - Y * s, y + X * s + Y * c]
  mitt(S, x, y, a + w); const p: V[] = [m(-26, 24), m(26, 24), [ex + 36, ey - 10], [ex + 34, ey + 60], [ex - 50, ey + 60], [ex - 34, ey + 6]]; S.paper(poly(p)); S.line([p[0], p[5], p[4]], 4.2); S.line([p[1], p[2], p[3]], 4.2); S.line([p[0], m(0, 29), p[1]], 4.4); S.rows(m(6, 40), m(22, 42), m(8, 74), m(24, 78), 4, 3)
}
