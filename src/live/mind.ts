/* What Sumi remembers, and what she makes of it. Kept on this computer, in the app's own library file, and nowhere else.
   With "Sumi remembers" switched off nothing is written, and she starts anew each time. */
import { api } from '../api'
import type { Heard, Playlist, Review, Track } from '../types'
import { again, dice, Known, review } from './critic'
import { ARTIST, Entry, LINES, TASTE, Topic } from './lines'
import { catify } from './puns'
import type { Mood } from './sumi'
import type { Sound } from './voice'
/** how she came to know her human: everything small, nothing with a name in it that the library does not hold already */
interface Memory { v: 1; bond: number; today: number; day: string; days: number; last: number; skips: Record<string, number>; artists: string[]; runs: Record<string, [string, number]>; said: number[]; late: number; whole: number; cut: number; stage: number }
const fresh = (): Memory => ({ v: 1, bond: 0, today: 0, day: '', days: 0, last: 0, skips: {}, artists: [], runs: {}, said: [], late: 0, whole: 0, cut: 0, stage: 0 })
export const day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export type Plays = Map<number, { at: number; times: number }>
export interface World { tracks: Track[]; by: Map<number, Track>; plays: Plays; loved: Set<number>; lists: Playlist[] }
export type Fill = Partial<Record<'title' | 'artist' | 'list' | 'n' | 'genre' | 'who', string | number | undefined>>
export interface Said { text: string; mood?: Mood; sound?: Sound; sign?: Entry['sign']; paw?: boolean }
const code = (s: string) => Math.floor(dice(s) * 1e9), STAGES = [0, 14, 60, 180], owner = (t: Track) => t.album_artist || t.artist

class Mind {
  m = fresh(); heard = new Map<number, Heard | null>(); reviews = new Map<number, Review>(); keep = true; ready = false; private t = 0; private pun = ''; private asked = new Map<number, Promise<Heard | null>>()
  async wake(keep: boolean) {
    this.keep = keep; try { const n = await api.sumiNotes(); for (const k in n.heard) this.heard.set(+k, n.heard[k]); if (keep) { for (const k in n.reviews) this.reviews.set(+k, n.reviews[k]); const m = n.mind as Memory | null; if (m && m.v === 1) this.m = { ...fresh(), ...m } } } catch (e) { console.warn('Sumi could not find her notes', e) }
    const m = this.m, d = day(), away = m.last ? Math.floor((new Date(d).getTime() - new Date(day(m.last)).getTime()) / 864e5) : 0, first = !m.last; if (m.day !== d) { m.day = d; m.today = 0; m.days++; this.grow(3) } m.last = Date.now(); this.save(); this.ready = true; return { away, first }
  }
  save() { if (!this.keep) return; clearTimeout(this.t); this.t = window.setTimeout(() => { const m = this.m, k = Object.keys(m.skips); if (k.length > 1500) for (const x of k.slice(0, 300)) delete m.skips[x]; m.artists = m.artists.slice(-1500); m.last = Date.now(); api.keep('sumi', m).catch(e => console.warn(e)) }, 1500) }
  async forget() { clearTimeout(this.t); await api.sumiForget(); this.m = fresh(); this.m.last = Date.now(); this.m.day = day(); this.reviews.clear() }
  /** familiar by being around, not by doing chores: a day can only add so much. True when she warmed up a step */
  grow(by: number) { const m = this.m; if (m.today >= 25) return false; m.today += by; m.bond += by; const s = STAGES.filter(x => m.bond >= x).length - 1, up = s > m.stage; m.stage = Math.max(m.stage, s); this.save(); return up }
  get stage() { return this.m.stage }

  /* ---- speaking ---- */
  /** a line for this. Not one she said lately, not the same pun twice running, and only one whose blanks can be filled */
  line(topic: Topic, f: Fill = {}): Said {
    const { say, ...g } = LINES[topic] as { say: (string | Entry)[] } & Omit<Entry, 't'>, can = (e: Entry) => (e.at ?? 0) <= this.stage && [...e.t.matchAll(/\{(\w+)\}/g)].every(x => { const v = f[x[1] as keyof Fill]; return v !== undefined && v !== '' })
    const all = say.map(x => ({ ...g, ...(typeof x === 'string' ? { t: x } : x) }) as Entry); let l = all.filter(can); if (!l.length) l = all.filter(e => !/\{/.test(e.t)); if (!l.length) l = all
    const old = new Map(this.m.said.map((c, i) => [c, i])), wait = (e: Entry) => old.get(code(e.t)) ?? -1; let best = l.filter(e => wait(e) < 0); if (!best.length) { const o = [...l].sort((a, b) => wait(a) - wait(b)); best = o.slice(0, Math.max(1, Math.ceil(o.length / 3))) }
    const other = best.filter(e => word(e.t) !== this.pun); if (other.length) best = other; const warm = this.stage && Math.random() < .5 ? best.filter(e => e.at) : []; const e = pickFrom(warm.length ? warm : best); this.pun = word(e.t); const c = code(e.t); this.m.said = [...this.m.said.filter(x => x !== c), c].slice(-160); this.save()
    return { text: catify(this.fill(e.t, f)), mood: e.mood, sound: e.sound, sign: e.sign, paw: e.paw }
  }
  /** cut long names, so that a whole sentence still fits */
  fill(t: string, f: Fill) { return t.replace(/\{(\w+)\}/g, (_, k) => { const v = String(f[k as keyof Fill] ?? ''), s = v.length > 42 ? v.slice(0, 40).trimEnd() + '...' : v; return k !== 'title' ? s : v.includes('", "') ? `"${v}"` : `"${s}"` }).replace(/\.\.\.\./g, '...') }

  /* ---- listening ---- */
  /** the sound of a song, measured once. null: there was no way to hear it */
  hear(id: number) { if (this.heard.has(id)) return Promise.resolve(this.heard.get(id)!); let p = this.asked.get(id); if (!p) { p = api.hear(id).catch(() => null).then(h => { this.heard.set(id, h); this.asked.delete(id); return h }); this.asked.set(id, p) } return p }
  known(id: number, w: World): Known { return { plays: w.plays.get(id)?.times ?? 0, loved: w.loved.has(id), skips: this.m.skips[id] ?? 0 } }
  /** her opinion. The same as last time, unless she has a reason to change it */
  async rate(t: Track, w: World): Promise<Review> { const h = await this.hear(t.id), k = this.known(t.id, w), old = this.reviews.get(t.id); if (old && !again(old, h, k)) return old; const r = review(t, h, k, old?.ears ? old : undefined); this.reviews.set(t.id, r); if (this.keep) api.sumiReview(t.id, r).catch(e => console.warn(e)); return r }

  /* ---- what happened ---- */
  skipped(id: number) { this.m.skips[id] = (this.m.skips[id] ?? 0) + 1; this.m.cut++; this.save(); return this.m.skips[id] }
  finished() { this.m.whole++; const h = new Date().getHours(); if (h < 5 || h > 22) this.m.late++; return this.grow(1) }
  /** true the first time she meets somebody. What was played before she started to pay attention counts as met */
  newArtist(t: Track, w: World) { const a = owner(t); if (!a) return false; const c = code(a.toLowerCase()).toString(36); if (this.m.artists.includes(c)) return false; this.m.artists.push(c); this.save(); for (const [i, p] of w.plays) { const o = w.by.get(i); if (o && i !== t.id && owner(o) === a && p.times > 0) return false } this.grow(1); return true }
  /** how many days running this playlist was played */
  run(list: number) { const d = day(), y = day(Date.now() - 864e5), r = this.m.runs[list]; const n = !r ? 1 : r[0] === d ? r[1] : r[0] === y ? r[1] + 1 : 1; this.m.runs[list] = [d, n]; this.save(); return { n, first: r?.[0] !== d } }

  /* ---- opinions about people ---- */
  artist(name: string, w: World): string {
    const mine = w.tracks.filter(t => owner(t) === name || t.artist === name), r = mine.map(t => this.reviews.get(t.id)?.score).filter((x): x is number => x !== undefined), n = r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0, count = new Map<string, number>(); for (const [i, p] of w.plays) { const t = w.by.get(i); if (t) count.set(owner(t), (count.get(owner(t)) ?? 0) + p.times) }
    const top = [...count].sort((a, b) => b[1] - a[1]), f: Fill = { artist: name, n: n.toFixed(1), who: `${mine.length} ${mine.length === 1 ? 'song' : 'songs'}` }, o = [pickFrom(!r.length ? ARTIST.none : n >= 7.4 ? ARTIST.high : n >= 5.4 ? ARTIST.mid : ARTIST.low)]; if (top.length > 2 && top[0][0] === name) o.push(pickFrom(ARTIST.often)); else if (top.length > 2 && r.length && (count.get(name) ?? 0) <= 2) o.push(pickFrom(ARTIST.rare)); return catify(o.map(x => this.fill(x, f)).join(' '))
  }
  /** three things at most, and only true ones */
  taste(w: World): string | null {
    const l = [...w.plays].filter(([i]) => w.by.has(i)), all = l.reduce((a, [, p]) => a + p.times, 0); if (l.length < 3 || all < 6) return null; const o: string[] = [], sum = (key: (t: Track) => string) => { const c = new Map<string, number>(); for (const [i, p] of l) { const k = key(w.by.get(i)!); if (k) c.set(k, (c.get(k) ?? 0) + p.times) } return [...c].sort((a, b) => b[1] - a[1]) }, a = sum(owner), g = sum(t => t.genre)
    if (a[0] && a[0][1] >= all * .22 && a.length > 1) o.push(this.fill(pickFrom(TASTE.artist), { artist: a[0][0] })); if (g[0] && g[0][1] >= all * .4) o.push(this.fill(pickFrom(TASTE.genre), { genre: g[0][0] })); if (!o.length) o.push(pickFrom(TASTE.mix))
    let e = 0, en = 0, b = 0, bn = 0; for (const [i, p] of l) { const h = this.heard.get(i); if (!h) continue; e += h.energy * p.times; en += p.times; if (h.tempo) { b += h.tempo * p.times; bn += p.times } } const more: string[] = []; if (bn > all * .3) { const n = Math.round(b / bn); more.push(this.fill(pickFrom(n >= 112 ? TASTE.fast : TASTE.slow), { n })) } if (en > all * .3) { const x = e / en; if (x > .62) more.push(pickFrom(TASTE.loud)); else if (x < .4) more.push(pickFrom(TASTE.calm)) }
    const m = this.m; if (m.whole + m.cut > 20) more.push(pickFrom(m.cut > m.whole * .8 ? TASTE.skips : m.cut < m.whole * .2 ? TASTE.loyal : TASTE.mix)); if (m.late > 15 && m.late > m.whole * .4) more.push(pickFrom(TASTE.night)); const both = [...w.loved].map(i => this.reviews.get(i)?.score).filter((x): x is number => x !== undefined); if (both.length > 3) more.push(pickFrom(both.reduce((x, y) => x + y, 0) / both.length >= 6.8 ? TASTE.agree : TASTE.differ))
    return catify([...o, ...shuffled([...new Set(more)]).slice(0, 2)].slice(0, 3).join(' '))
  }
  /** a song from this library that goes with these. Says which of its reasons was the strongest */
  suggest(w: World, from: Track[], not: Set<number>, n = 1): { t: Track; why: string }[] {
    const now = Date.now() / 1000, hs = from.map(t => this.heard.get(t.id)).filter((h): h is Heard => !!h), avg = (k: 'energy' | 'bright' | 'bass') => hs.reduce((a, h) => a + h[k], 0) / hs.length, bpm = hs.map(h => h.tempo).filter((x): x is number => !!x), T = bpm.length ? bpm.reduce((a, b) => a + b, 0) / bpm.length : 0, gs = new Set(from.map(t => t.genre.toLowerCase()).filter(Boolean)), as = new Set(from.map(owner).filter(Boolean))
    const l = w.tracks.filter(t => !t.broken && !not.has(t.id)).map(t => {
      const h = this.heard.get(t.id), p = w.plays.get(t.id), why: [number, Topic, Fill][] = [], r = this.reviews.get(t.id), days = p ? (now - p.at) / 86400 : 999
      if (gs.has(t.genre.toLowerCase())) why.push([1.5, 'trygenre', { genre: t.genre }]); if (as.has(owner(t))) why.push([.9, 'tryartist', {}]); if (h?.tempo && T && Math.abs(h.tempo / T - 1) < .06) why.push([1.1, 'trytempo', { n: Math.round(h.tempo) }]); if (h && hs.length) { const d = Math.abs(h.energy - avg('energy')) + Math.abs(h.bass - avg('bass')) * .7 + Math.abs(Math.log2((h.bright + 200) / (avg('bright') + 200))) * .4; if (d < .3) why.push([1.4 - d * 2, 'trymood', {}]) }
      if (w.loved.has(t.id) && days > 14) why.push([.9, 'tryloved', {}]); if (days > 60) why.push([.55, 'tryleft', {}]); if (r && r.score >= 8.3) why.push([.7, 'tryscore', { n: r.score.toFixed(1) }]); why.push([.1, 'tryany', {}])
      const s = why.reduce((a, x) => a + x[0], 0) - (days < 1 ? 1.6 : days < 4 ? .6 : 0) - (this.m.skips[t.id] ?? 0) * .5 + Math.random() * .9; why.sort((a, b) => b[0] - a[0]); return { t, s, why: why[0] }
    }).sort((a, b) => b.s - a.s).slice(0, n); return l.map(x => ({ t: x.t, why: this.line(x.why[1], x.why[2]).text }))
  }
}
const word = (t: string) => t.toLowerCase().match(/purr\w*|paw\w*|claw\w*|meow\w*|whisker|feline|fur\b|hiss|kitt\w*|cat\w*/)?.[0].slice(0, 6) ?? ''
const pickFrom = <T,>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)], shuffled = <T,>(l: T[]) => l.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1])
export const mind = new Mind()
export { pickFrom }
