/* The player. There is exactly one, it lives outside the pages, and it goes on while they come and go.
   Two decks: while one plays, the other already holds the next song, so one can follow the other at once or fade into it.
   A song is read whole into memory first: seeking is instant, and a file that disappears cannot stop a song that has begun. */
import { useSyncExternalStore } from 'react'
import { api, artUrl, message } from '../api'
import type { Track } from '../types'
export interface Item { key: number; id: number }
export type Repeat = 'off' | 'all' | 'one'
export interface From { kind: 'list' | 'album' | 'artist' | 'songs' | 'loved' | 'mix'; name: string; id?: number }
export interface View { queue: Item[]; at: number; on: boolean; loading: boolean; length: number; volume: number; muted: boolean; shuffle: boolean; repeat: Repeat; from: From | null }
interface Deck { a: HTMLAudioElement; key: number; id: number; url: string; gain: number; to: number; pace: number; ready: Promise<boolean> | null; node?: MediaElementAudioSourceNode }
export const BANDS = 28
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** the sound of the moment: 0 to 1 each */
export interface Level { bands: Float32Array; low: number; all: number }

class Player {
  view: View = { queue: [], at: -1, on: false, loading: false, length: 0, volume: .8, muted: false, shuffle: false, repeat: 'off', from: null }
  private heard = new Set<() => void>(); private keys = 1; private decks: Deck[] = []; private cur = 0; private turn = 0; private base: Item[] = []; private start = 0; private timer = 0; private failed = 0; private counted = -1; private saving = 0; private wake = false
  private songs = new Map<number, Track>(); fade = 0; visuals: 'off' | 'calm' | 'full' = 'full'
  say: (text: string, bad?: boolean) => void = () => {}; onPlayed: (id: number, list?: number) => void = () => {}
  private ctx: AudioContext | null = null; private ear: AnalyserNode | null = null; /** WebKitGTK aborts when a stereo song follows a mono one while it is listened to, so there the music only plays. Windows has Chromium inside */ private plain = /Linux/.test(navigator.userAgent) && !/Chrom/.test(navigator.userAgent); private freq = new Uint8Array(512); readonly level: Level = { bands: new Float32Array(BANDS), low: 0, all: 0 }; private listened = 0; private lastEar = 0

  /* ---- telling the pages ---- */
  subscribe = (f: () => void) => { this.heard.add(f); return () => { this.heard.delete(f) } }
  snapshot = () => this.view
  private set(p: Partial<View>, keep = false) { this.view = { ...this.view, ...p }; for (const f of [...this.heard]) f(); if (keep) this.remember() }
  get item(): Item | null { return this.view.queue[this.view.at] ?? null }
  get track(): Track | null { const i = this.item; return i ? this.songs.get(i.id) ?? null : null }
  song(id: number) { return this.songs.get(id) }
  /** where the song is, in seconds. Read it as often as you like */
  time() { const d = this.decks[this.cur]; return d && d.key === this.item?.key && d.url ? d.a.currentTime : this.start }
  length() { const d = this.decks[this.cur], l = d?.key === this.item?.key ? d?.a.duration : 0; return l && isFinite(l) ? l : this.track?.seconds ?? 0 }

  /* ---- the library changed ---- */
  know(l: Track[]) {
    this.songs = new Map(l.map(t => [t.id, t])); if (!l.length && !this.view.queue.length) return
    const gone = this.view.queue.some(i => !this.songs.has(i.id)); if (!gone || !this.wake) return
    const was = this.item, q = this.view.queue.filter(i => this.songs.has(i.id)); this.base = this.base.filter(i => this.songs.has(i.id)); let at = was ? q.findIndex(i => i.key === was.key) : -1
    if (was && at < 0) { const on = this.view.on; this.halt(); at = Math.min(this.view.at, q.length - 1); this.start = 0; this.set({ queue: q, at, on: false }, true); if (on && q.length) void this.go(at) } else this.set({ queue: q, at }, true)
  }
  /** puts back what was kept. Nothing starts by itself */
  restore(v: unknown) {
    if (this.wake) return; this.wake = true
    try {
      const k = v as { ids: number[]; at: number; base?: number[]; repeat: Repeat; volume: number; muted: boolean; from: From | null } | null; if (!k || !Array.isArray(k.ids)) return
      const all = k.ids.map(id => ({ key: this.keys++, id })), q = all.filter(i => this.songs.has(i.id)), at = q.indexOf(all[k.at]); this.base = k.base ? k.base.map(n => all[n]).filter(i => i && this.songs.has(i.id)) : []
      const s = JSON.parse(localStorage.getItem('ember.where') ?? 'null'); this.start = at >= 0 && s?.id === q[at].id ? Math.max(0, +s.time || 0) : 0
      this.view = { ...this.view, queue: q, at: at < 0 ? q.length ? 0 : -1 : at, shuffle: !!k.base, repeat: ['off', 'all', 'one'].includes(k.repeat) ? k.repeat : 'off', volume: clamp(+k.volume || 0), muted: !!k.muted, from: k.from ?? null }; this.set({})
    } catch (e) { console.warn('the last queue could not be read', e) }
  }
  private remember() { if (!this.wake) return; clearTimeout(this.saving); this.saving = window.setTimeout(() => { const v = this.view, at = new Map(v.queue.map((i, n) => [i.key, n])); api.keep('player', { ids: v.queue.map(i => i.id), at: v.at, base: v.shuffle ? this.base.map(i => at.get(i.key)).filter(n => n !== undefined) : undefined, repeat: v.repeat, volume: v.volume, muted: v.muted, from: v.from }).catch(e => console.warn(e)) }, 350) }
  mark = () => { const i = this.item; if (i) try { localStorage.setItem('ember.where', JSON.stringify({ id: i.id, time: this.time() })) } catch { /* starts at the beginning next time */ } }

  /* ---- decks ---- */
  private deck(n: number): Deck { return this.decks[n] ??= this.fresh() }
  private fresh(): Deck {
    const a = new Audio(); a.preload = 'auto'; const d: Deck = { a, key: 0, id: 0, url: '', gain: 1, to: 1, pace: 0, ready: null }
    a.onended = () => { if (this.decks[this.cur] === d) this.finished() }; a.onloadedmetadata = () => { if (this.decks[this.cur] === d) this.set({ length: this.length() }) }
    a.onpause = () => { if (this.decks[this.cur] === d && this.view.on && !a.ended && d.url && d.to > 0) { this.set({ on: false }); this.tell() } }   // paused from outside, such as by headphones
    return d
  }
  private empty(d: Deck) { d.a.pause(); if (d.url) { d.a.removeAttribute('src'); d.a.load(); URL.revokeObjectURL(d.url) } d.url = ''; d.key = d.id = 0; d.ready = null; d.to = d.gain = 1 }
  private fill(d: Deck, i: Item): Promise<boolean> {
    if (d.key === i.key && d.ready) return d.ready; this.empty(d); d.key = i.key; d.id = i.id
    return d.ready = (async () => {
      try {
        const b = await api.song(i.id); if (d.key !== i.key) return false; d.url = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))
        await new Promise<void>((ok, no) => { const a = d.a, off = () => { a.removeEventListener('canplay', y); a.removeEventListener('error', n) }, y = () => { off(); ok() }, n = () => { off(); no(new Error('This file cannot be played.')) }; a.addEventListener('canplay', y); a.addEventListener('error', n); a.src = d.url; a.load() }); return d.key === i.key
      } catch (e) { if (d.key === i.key) { d.ready = null; throw e } return false }
    })()
  }
  private loud(d: Deck) { const v = this.view.muted ? 0 : this.view.volume; d.a.volume = clamp(v * v * d.gain) }   // squared: the ear hears it as even
  /** moves gains, notices the end of a song. Runs only while something sounds */
  private tick = () => {
    let busy = this.view.on; for (const d of this.decks) if (d && (d.gain !== d.to || d.to === 0 && d.url && !d.a.paused)) { const s = d.pace * .04; d.gain = Math.abs(d.to - d.gain) <= s ? d.to : d.gain + Math.sign(d.to - d.gain) * s; this.loud(d); if (d.gain === 0 && d.to === 0) { if (d !== this.decks[this.cur]) this.empty(d); else d.a.pause() } else busy = true }
    const d = this.decks[this.cur]; if (this.view.on && d?.url && d.key === this.item?.key) {
      const t = d.a.currentTime, l = this.length(), left = l - t; if (++this.listened % 75 === 0) this.mark(); if (this.counted !== d.key && t > Math.min(30, l / 2)) { this.counted = d.key; this.failed = 0; this.onPlayed(d.id, this.view.from?.kind === 'list' ? this.view.from.id : undefined) }
      if (left < 25 + this.fade) { const n = this.follower(); if (n >= 0 && n !== this.view.at) { const o = this.deck(1 - this.cur), i = this.view.queue[n]; if (o.key !== i.key && o.to !== 0) this.fill(o, i).catch(() => {}); else if (this.fade > 0 && l > this.fade * 2.5 && left <= this.fade && o.key === i.key && o.url && d.to > 0) { this.swap(n); return } } }
    }
    if (!busy) { clearInterval(this.timer); this.timer = 0 }
  }
  private run() { if (!this.timer) this.timer = window.setInterval(this.tick, 40) }
  private glide(d: Deck, to: number, secs: number) { d.to = to; d.pace = 1 / Math.max(.04, secs); this.run() }
  /** the next song is there: fade over to it */
  private swap(n: number) { const a = this.decks[this.cur], b = this.decks[1 - this.cur]; this.cur = 1 - this.cur; this.start = 0; this.glide(a, 0, this.fade); b.gain = 0; this.loud(b); this.glide(b, 1, this.fade * .8); this.turn++; this.set({ at: n, length: this.length() }, true); void b.a.play().catch(() => {}); this.tell() }
  private halt() { this.turn++; for (const d of this.decks) if (d) { d.to = d.gain = 1; this.empty(d) } }

  /** plays the song at this place of the queue */
  private async go(n: number, from = 0): Promise<void> {
    const i = this.view.queue[n]; if (!i) return; const mine = ++this.turn, old = this.decks[this.cur]; this.start = from; this.wire()
    const ready = this.decks[1 - this.cur]; if (ready?.key === i.key && ready.to !== 0) this.cur = 1 - this.cur
    const d = this.deck(this.cur); if (old && old !== d && old.url) this.glide(old, 0, .14); d.gain = d.to = 1
    this.set({ at: n, on: true, loading: !d.url || d.key !== i.key, length: this.songs.get(i.id)?.seconds ?? 0 }, true); this.tell()
    try {
      if (!await this.fill(d, i) || mine !== this.turn) return; if (Math.abs(d.a.currentTime - from) > .05) d.a.currentTime = from; this.loud(d); if (!this.view.on) { this.set({ loading: false }); return }
      await d.a.play(); if (mine !== this.turn) return; this.set({ loading: false, length: this.length() }); this.run(); this.tell(); this.check()
    } catch (e) {
      if (mine !== this.turn) return; if (e instanceof DOMException && (e.name === 'AbortError' || e.name === 'NotAllowedError')) { this.set({ loading: false, on: false }); return }
      const t = this.songs.get(i.id)?.title ?? 'A song'; this.failed++; this.say(`${t}: ${message(e)}`, true); const next = this.follower(true); this.empty(d)
      if (this.failed >= Math.min(6, this.view.queue.length) || next < 0 || next === n) { this.failed = 0; this.start = 0; this.set({ on: false, loading: false }); this.tell(); return } await new Promise(r => setTimeout(r, 700)); if (mine === this.turn) return this.go(next)
    }
  }
  /** which place comes after this one. `by hand`: also when one song is being repeated */
  private follower(hand = false) { const { queue: q, at, repeat } = this.view; if (!q.length) return -1; if (repeat === 'one' && !hand) return at; return at + 1 < q.length ? at + 1 : repeat === 'all' || repeat === 'one' ? 0 : -1 }
  private finished() { const n = this.follower(); if (n < 0) { this.start = 0; const d = this.decks[this.cur]; d.a.currentTime = 0; this.set({ on: false }, true); this.mark(); this.tell(); return } this.counted = -1; if (n === this.view.at) { const d = this.decks[this.cur]; d.a.currentTime = 0; void d.a.play().catch(() => {}); this.set({}); return } void this.go(n) }

  /* ---- what the buttons do ---- */
  /** a new queue */
  play(ids: number[], at = 0, from: From | null = null, shuffle = this.view.shuffle) {
    this.wake = true; const l = ids.filter(id => this.songs.has(id)); if (!l.length) return; const q = l.map(id => ({ key: this.keys++, id })); let n = clamp(l.indexOf(ids[at]) < 0 ? 0 : ids.length === l.length ? at : l.indexOf(ids[at]), 0, l.length - 1); this.base = shuffle ? [...q] : []; this.failed = 0
    if (shuffle) { const first = at < 0 ? q[Math.floor(Math.random() * q.length)] : q[n], rest = q.filter(i => i !== first); mix(rest); q.splice(0, q.length, first, ...rest); n = 0 } this.view = { ...this.view, queue: q, shuffle, from }; void this.go(n)
  }
  toggle = () => { if (this.view.on) this.pause(); else this.resume() }
  pause() { const d = this.decks[this.cur]; if (!this.view.on) return; this.set({ on: false, loading: false }); if (d?.url) this.glide(d, 0, .12); const o = this.decks[1 - this.cur]; if (o?.to === 0) this.glide(o, 0, .12); this.mark(); this.tell() }
  resume() { const d = this.decks[this.cur], i = this.item; if (!i) return; this.wire(); if (d?.url && d.key === i.key) { this.set({ on: true }); if (d.a.paused) d.gain = 0; this.loud(d); void d.a.play().then(() => this.check()).catch(() => this.set({ on: false })); this.glide(d, 1, .12); this.tell() } else void this.go(this.view.at, this.start) }
  next = () => { const n = this.follower(true); this.failed = 0; if (n < 0) { this.say('That was the last song of the queue.'); return } if (this.view.on || this.view.loading) void this.go(n); else this.stay(n) }
  prev = () => { this.failed = 0; if (this.time() > 3 || !this.view.at && this.view.repeat !== 'all') { this.seek(0); return } const n = this.view.at > 0 ? this.view.at - 1 : this.view.queue.length - 1; if (this.view.on || this.view.loading) void this.go(n); else this.stay(n) }
  /** moves without starting */
  private stay(n: number) { this.halt(); this.start = 0; this.set({ at: n, length: this.songs.get(this.view.queue[n]?.id)?.seconds ?? 0 }, true); this.tell() }
  jump(key: number) { const n = this.view.queue.findIndex(i => i.key === key); if (n < 0) return; if (n === this.view.at) this.toggle(); else { this.failed = 0; void this.go(n) } }
  seek(t: number) { const d = this.decks[this.cur]; t = clamp(t, 0, Math.max(0, this.length() - .25)); this.start = t; if (d?.url && d.key === this.item?.key) d.a.currentTime = t; this.set({}); this.place() }
  volume(v: number) { this.set({ volume: clamp(v), muted: false }, true); for (const d of this.decks) if (d) this.loud(d) }
  mute = () => { this.set({ muted: !this.view.muted }, true); for (const d of this.decks) if (d) this.loud(d) }
  repeat = () => this.set({ repeat: ({ off: 'all', all: 'one', one: 'off' } as const)[this.view.repeat] }, true)
  shuffle = () => {
    const { queue: q, at, shuffle } = this.view, now = q[at]; if (!q.length) { this.set({ shuffle: !shuffle }, true); return }
    if (!shuffle) { this.base = [...q]; const rest = q.filter(i => i !== now); mix(rest); this.set({ shuffle: true, queue: now ? [now, ...rest] : rest, at: now ? 0 : -1 }, true) }
    else { const has = new Set(q), old = this.base.filter(i => has.has(i)), known = new Set(old), b = [...old, ...q.filter(i => !known.has(i))]; this.base = []; this.set({ shuffle: false, queue: b, at: b.indexOf(now) }, true) } this.stale()
  }
  /** the deck in waiting may hold a song that no longer comes next */
  private stale() { const o = this.decks[1 - this.cur], n = this.follower(), i = this.view.queue[n]; if (o && o.to !== 0 && o.key && o.key !== i?.key) this.empty(o) }

  /* ---- the queue ---- */
  add(ids: number[], next = false) { const l = ids.filter(id => this.songs.has(id)).map(id => ({ key: this.keys++, id })); if (!l.length) return; const q = [...this.view.queue], empty = !q.length; if (next) q.splice(this.view.at + 1, 0, ...l); else q.push(...l); if (this.view.shuffle) this.base.push(...l); this.set({ queue: q, at: empty ? 0 : this.view.at }, true); this.stale() }
  drop(key: number) { const q = this.view.queue, n = q.findIndex(i => i.key === key); if (n < 0) return; this.base = this.base.filter(i => i.key !== key); const l = q.filter(i => i.key !== key); if (n === this.view.at) { const on = this.view.on; this.halt(); this.start = 0; const at = Math.min(n, l.length - 1), end = n >= l.length; this.set({ queue: l, at, on: false }, true); if (on && l.length && !end) void this.go(at); this.tell(); return } this.set({ queue: l, at: n < this.view.at ? this.view.at - 1 : this.view.at }, true); this.stale() }
  move(from: number, to: number) { const q = [...this.view.queue], now = this.item, [i] = q.splice(from, 1); if (!i) return; q.splice(clamp(to, 0, q.length), 0, i); this.set({ queue: q, at: now ? q.indexOf(now) : -1 }, true); this.stale() }
  /** everything after the song that plays */
  clear() { const q = this.view.queue.slice(0, this.view.at + 1); const has = new Set(q); this.base = this.base.filter(i => has.has(i)); this.set({ queue: q }, true); this.stale() }
  stop() { this.halt(); this.start = 0; this.base = []; this.set({ queue: [], at: -1, on: false, loading: false, from: null }, true); this.tell() }

  /* ---- listening in, for the pictures. Not even connected while they are off ---- */
  private wire() {
    if (this.plain || this.visuals === 'off' && !this.ctx) return
    try {
      this.ctx ??= new AudioContext(); if (this.ctx.state !== 'running') void this.ctx.resume(); if (!this.ear) { this.ear = this.ctx.createAnalyser(); this.ear.fftSize = 1024; this.ear.smoothingTimeConstant = .72 }
      for (const n of [0, 1]) { const d = this.deck(n); if (!d.node) { d.node = this.ctx.createMediaElementSource(d.a); d.node.connect(this.ctx.destination); if (this.visuals !== 'off') d.node.connect(this.ear) } }
    } catch (e) { console.warn('no sound pictures', e); this.unwire() }
  }
  looks(v: 'off' | 'calm' | 'full') { if (v === this.visuals) return; const was = this.visuals; this.visuals = v; if (this.ear && (v === 'off') !== (was === 'off')) for (const d of this.decks) if (d?.node) { if (v === 'off') d.node.disconnect(this.ear); else d.node.connect(this.ear) } if (v !== 'off' && this.view.on) this.wire() }
  /** a sound card that refuses the other way must not cost the music: play without the pictures */
  private unwire() { if (this.plain) return; this.plain = true; const t = this.time(), on = this.view.on; for (const d of this.decks) if (d) { this.empty(d); d.node?.disconnect() } void this.ctx?.close().catch(() => {}); this.ctx = this.ear = null; this.decks = []; this.cur = 0; if (on) void this.go(this.view.at, t) }
  private check() { const c = this.ctx; if (c && c.state !== 'running') setTimeout(() => { if (this.view.on && this.ctx === c && c.state !== 'running') { console.warn('the sound card did not wake'); this.unwire() } }, 1500) }
  /** what sounds right now. Several pictures may ask for it in the same moment */
  listen(): Level {
    const now = performance.now(), dt = Math.min(.1, (now - this.lastEar) / 1000), l = this.level; if (dt < .012) return l; this.lastEar = now; const on = this.ear && this.view.on && this.visuals !== 'off'; let sum = 0; if (on) this.ear!.getByteFrequencyData(this.freq)
    for (let b = 0; b < BANDS; b++) { let v = 0; if (on) { const f = (x: number) => 42 * Math.pow(340, x / BANDS) / (this.ctx!.sampleRate / 1024), a = f(b), z = Math.max(a + 1, f(b + 1)); let n = 0; for (let i = Math.floor(a); i < z && i < 512; i++) { v += this.freq[i]; n++ } v = Math.pow(v / Math.max(1, n) / 255, 1.5) * (.8 + b / BANDS * .75) } const w = l.bands[b]; l.bands[b] = v > w ? w + (v - w) * Math.min(1, dt * 26) : w + (v - w) * Math.min(1, dt * 7); sum += l.bands[b] }
    l.all = sum / BANDS; l.low = (l.bands[1] + l.bands[2] + l.bands[3] + l.bands[4]) / 4; return l
  }

  /* ---- Windows' own media keys and its little window ---- */
  private tell() {
    const m = navigator.mediaSession; if (!m) return; const t = this.track
    try { m.playbackState = !t ? 'none' : this.view.on ? 'playing' : 'paused'; m.metadata = t ? new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: t.has_art && artUrl(t) ? [{ src: artUrl(t), sizes: '320x320', type: 'image/jpeg' }] : [] }) : null } catch { /* only a convenience */ } this.place()
  }
  private place() { const m = navigator.mediaSession, l = this.length(); if (m?.setPositionState && l > 0) try { m.setPositionState({ duration: l, playbackRate: 1, position: clamp(this.time(), 0, l) }) } catch { /* the same */ } }
  keysOfTheSystem() { const m = navigator.mediaSession; if (!m) return; const on = (a: MediaSessionAction, f: MediaSessionActionHandler) => { try { m.setActionHandler(a, f) } catch { /* unknown to this one */ } }; on('play', () => this.resume()); on('pause', () => this.pause()); on('previoustrack', this.prev); on('nexttrack', this.next); on('stop', () => this.pause()); on('seekto', d => d.seekTime !== undefined && this.seek(d.seekTime!)); on('seekbackward', d => this.seek(this.time() - (d.seekOffset || 10))); on('seekforward', d => this.seek(this.time() + (d.seekOffset || 10))) }
}
function mix<T>(l: T[]) { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } }
export const player = new Player()
addEventListener('pagehide', player.mark)
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.snapshot)
if (import.meta.env.DEV) (window as any).player = player
