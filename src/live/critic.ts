/* Sumi's judgement. What she can measure, she measured (listen.rs); what she cannot, she takes from the label and says so.
   The rest is taste: hers, always the same for the same song, and not up for discussion. To change what she likes, change the numbers here. */
import type { Heard, Review, Track } from '../types'
import { BUTS, GREW, LIKES, TITLES, VERDICTS } from './lines'
import type { Mood } from './sumi'
export interface Known { plays: number; loved: boolean; skips: number }
type Point = { by: number; key: string; n?: string }
/** 0..1 out of a text, always the same */
export function dice(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296 }
const GENRES: [RegExp, number][] = [[/lo-?fi|chill|downtempo/i, .7], [/jazz|bossa|swing/i, .6], [/funk|disco|soul|motown/i, .6], [/city pop|j-?pop|anime|vocaloid|k-?pop/i, .5], [/hip.?hop|rap|trap|phonk/i, .4], [/synth|house|techno|electro|dance|edm|drum|dnb|jungle|garage/i, .4], [/shoegaze|dream|indie|alternative|emo/i, .35], [/metal|punk|hardcore|grunge/i, .2], [/classical|orchestra|piano|ambient|soundtrack|score/i, .25], [/r&b|rnb|blues/i, .3], [/reggae|dub|ska/i, .2], [/country|bluegrass/i, -.45], [/march|polka|schlager/i, -.7], [/podcast|speech|spoken|audiobook/i, -1]]
const WORDS: [RegExp, number, string][] = [[/\bcat\b|cats\b|\b(kitty|kittens?|meow|neko|gato|katze)\b/i, 1.6, 'cat'], [/\b(dogs?|puppy|hound|woof|who let)\b/i, -1.3, 'dog'], [/\b(fish|tuna|salmon|shrimp)\b/i, .6, 'fish'], [/\b(mouse|mice|bird|butterfly|rat)\b/i, .45, 'mouse'], [/\b(night|moon|midnight|star(s|light)?)\b/i, .4, 'night'], [/\b(rain|water|bath|swim|ocean|river|shower)\b/i, -.4, 'wet']]
/** every single thing that moved the score, and how far */
export function weigh(t: Track, h: Heard | null, k: Known): Point[] {
  const p: Point[] = [], add = (by: number, key: string, n?: string | number) => p.push({ by, key, n: n === undefined ? undefined : String(n) })
  if (h) {
    const bpm = h.tempo ? Math.round(h.tempo) : null; if (h.bass > .62) add(-.5, 'boom'); else if (h.bass > .24) add(.5, 'bass'); else if (h.bass < .03) add(-.6, 'thin')
    if (bpm && h.beat > .42) add(.45, 'beat'); if (bpm && h.beat <= .42 && h.busy > 4) add(-.1, 'drift'); if (!bpm && h.energy > .4) add(-.35, 'drift')
    if (bpm) { if (bpm >= 158) add(.5, 'zoom', bpm); else if (bpm >= 116 && bpm <= 134) add(.35, 'dance', bpm); else if (bpm >= 82 && bpm <= 104) add(.45, 'stroll', bpm); else if (bpm < 74) add(.2, 'slow', bpm) }
    if (h.energy > .74) add(.5, 'energy'); else if (h.energy < .26) add(.4, 'calm'); if (h.range < 5) add(-.65, 'flat'); else if (h.range > 14) add(.6, 'range'); if (h.range < 3 && h.energy < .4) add(-.3, 'still')
    if (h.bright > 3600) add(-.5, 'shrill'); else if (h.bright > 2300) add(.2, 'bright'); else if (h.bright < 1000) add(.3, 'warm'); if (h.busy > 8) add(-.35, 'frantic'); if (h.intro > 16) add(-.45, 'intro', Math.round(h.intro))
  }
  if (t.seconds > 420) add(-.55, 'endless', Math.round(t.seconds / 60)); else if (t.seconds > 0 && t.seconds < 95) add(-.25, 'tiny'); else if (t.seconds > 0 && t.seconds < 165) add(.2, 'short')
  if (t.genre) { const m = GENRES.find(([r]) => r.test(t.genre)); if (m) add(m[1], 'genre', t.genre) } for (const [r, by, key] of WORDS) if (r.test(t.title)) { add(by, key); break }
  if (!t.artist) add(-.25, 'blank'); if (k.loved) add(.35, 'loved'); if (k.plays >= 8) add(.4, 'played', k.plays); if (k.skips >= 3) add(-.4, 'skipped', k.skips)
  // the part nobody can explain: two dice, so that the middle is more common than the ends
  const s = t.title.toLowerCase() + '\n' + t.artist.toLowerCase(), q = dice(s) + dice(s + '!') + dice(s + '?') - 1.5; add(q * 2.7, 'quirk'); return p
}
export const score = (p: Point[]) => Math.round(Math.min(10, Math.max(1, 5.05 + p.reduce((a, x) => a + x.by, 0))) * 10) / 10
const fill = (s: string, n?: string) => s.replace(/\{(n|genre)\}/g, n ?? ''), of = <T,>(l: readonly T[], key: string) => l[Math.floor(dice(key) * l.length)]
export const verdict = (s: number) => VERDICTS.find(v => s >= v[0])!
export const face = (s: number): Mood => verdict(s)[1]
export function review(t: Track, h: Heard | null, k: Known, old?: Review): Review {
  const p = weigh(t, h, k), s = score(p), key = `${t.title}/${t.artist}/${old ? k.plays : 0}`, good = p.filter(x => x.by > 0 && x.key in LIKES).sort((a, b) => b.by - a.by), bad = p.filter(x => x.by < 0 && x.key in BUTS).sort((a, b) => a.by - b.by)
  const real = good.filter(x => x.key !== 'quirk'), near = real.filter(x => x.by > real[0].by - .4).slice(0, 3), like = near.length ? of(near, key + 'w') : good[0], but = bad.find(x => x.by < -.2 || s < 7) ?? (s < 9.3 ? { key: 'quirk', by: 0, n: undefined } : null), moved = old && Math.abs(old.score - s) >= .3 && s > old.score
  return { score: s, title: of(TITLES.find(x => s >= x[0])![1], key + 't'), text: moved ? fill(of(GREW, key), old.score.toFixed(1)) : of(verdict(s)[2], key), like: fill(of(LIKES[(like?.key ?? 'quirk') as keyof typeof LIKES], key + 'l'), like?.n), but: but && fill(of(BUTS[but.key as keyof typeof BUTS], key + 'b'), but.n), ears: !!h, plays: k.plays, was: moved ? old.score : undefined, at: Math.floor(Date.now() / 1000) }
}
/** worth another opinion: she has heard it many more times by now, or this time she can really hear it */
export const again = (r: Review, h: Heard | null, k: Known) => !r.ears && !!h || k.plays >= r.plays + 7 && k.plays >= 8
