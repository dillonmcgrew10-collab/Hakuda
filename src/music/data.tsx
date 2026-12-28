/* Playlists, loved songs and what was heard, for the pages. The engine keeps them; this only mirrors it. */
import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, message, on } from '../api'
import { useStore } from '../store'
import type { Playlist, PlaylistChange, Track } from '../types'
import { player } from './player'
interface Music {
  ready: boolean; lists: Playlist[]; loved: Set<number>; lovedOrder: number[]; plays: Map<number, { at: number; times: number }>; heard: number[]; searches: string[]; by: Map<number, Track>
  make: (c: PlaylistChange, tracks?: number[]) => Promise<Playlist | null>; change: (id: number, c: PlaylistChange) => Promise<Playlist | null>; arrange: (id: number, tracks: number[]) => void; addTo: (id: number, tracks: number[]) => void
  copy: (id: number) => Promise<Playlist | null>; away: (p: Playlist) => void; love: (id: number) => void; searched: (q: string) => void; length: (l: number[]) => number
}
const C = createContext<Music>(null!); export const useMusic = () => useContext(C)
export function MusicProvider({ children }: { children: ReactNode }) {
  const s = useStore(), [ready, setReady] = useState(false), [lists, setLists] = useState<Playlist[]>([]), [lovedOrder, setLoved] = useState<number[]>([]), [plays, setPlays] = useState(new Map<number, { at: number; times: number }>()), [searches, setSearches] = useState<string[]>([])
  const by = useMemo(() => new Map(s.tracks.map(t => [t.id, t])), [s.tracks]), loved = useMemo(() => new Set(lovedOrder), [lovedOrder]), kept = useRef<unknown>(undefined), now = useRef(lists); now.current = lists
  const bad = (e: unknown) => { s.say(message(e), true); return null }
  const load = () => api.music().then(m => { setLists(m.playlists); setLoved(m.loved); setPlays(new Map(m.plays.map(p => [p.track, p]))); setSearches(m.searches); if (kept.current === undefined) kept.current = m.player ?? null; setReady(true) }).catch(bad)
  useEffect(() => { player.say = s.say; player.onPlayed = (id, list) => { api.played(id, list ?? null).catch(() => {}); const at = Math.floor(Date.now() / 1000); setPlays(m => { const n = new Map(m), o = n.get(id); n.set(id, { at, times: (o?.times ?? 0) + 1 }); return n }); if (list) setLists(l => l.map(p => p.id === list ? { ...p, played: at } : p)) }; player.keysOfTheSystem() }, [])
  // a sync brought playlists over from the iPod
  const again = useRef(load); again.current = load; useEffect(() => on<null>('music', () => { void again.current() }), [])
  const loaded = useRef(false), count = useRef(0)
  // the library was read: tell the player, and once both are there, put the last queue back
  useEffect(() => { if (!s.libraryRead) return; player.know(s.tracks); if (!loaded.current || s.tracks.length < count.current) { loaded.current = true; void load() } count.current = s.tracks.length }, [s.tracks, s.libraryRead])
  useEffect(() => { if (ready && s.libraryRead) player.restore(kept.current) }, [ready, s.libraryRead])
  useEffect(() => { if (s.settings) { player.fade = s.settings.crossfade; player.looks(s.settings.music_visuals) } }, [s.settings?.crossfade, s.settings?.music_visuals])
  const put = (p: Playlist) => { setLists(l => l.some(x => x.id === p.id) ? l.map(x => x.id === p.id ? p : x) : [...l, p]); return p }
  const m: Music = {
    ready, lists, loved, lovedOrder, plays, searches, by, heard: useMemo(() => [...plays].filter(([id]) => by.has(id)).sort((a, b) => b[1].at - a[1].at).map(([id]) => id), [plays, by]),
    make: (c, tracks = []) => api.playlistSave(null, c, tracks).then(put).catch(bad), change: (id, c) => api.playlistSave(id, c, []).then(put).catch(bad),
    // shown at once; if the engine refuses, what it has comes back
    arrange: (id, tracks) => { setLists(l => l.map(p => p.id === id ? { ...p, tracks } : p)); api.playlistArrange(id, tracks).catch(e => { bad(e); void load() }) },
    addTo: (id, tracks) => { const p = now.current.find(x => x.id === id); if (!p) return; const have = new Set(p.tracks), fresh = tracks.filter(t => !have.has(t)); if (!fresh.length) { s.say(tracks.length === 1 ? `Already in ${p.name}.` : `All of them are in ${p.name} already.`); return } m.arrange(id, [...p.tracks, ...fresh]); s.say(`${fresh.length === 1 ? by.get(fresh[0])?.title ?? 'Song' : fresh.length + ' songs'} added to ${p.name}.`) },
    copy: id => api.playlistCopy(id).then(put).catch(bad),
    away: p => { setLists(l => l.filter(x => x.id !== p.id)); api.playlistAway(p.id, true).then(() => s.say(`${p.name} is gone.`, false, { label: 'Bring it back', run: () => { api.playlistAway(p.id, false).then(() => load()).catch(bad) } })).catch(e => { bad(e); void load() }) },
    love: id => { const on = !loved.has(id); setLoved(l => on ? [id, ...l] : l.filter(x => x !== id)); api.love(id, on).catch(e => { bad(e); void load() }) },
    searched: q => { q = q.trim(); if (q.length < 2) return; setSearches(l => { const n = [q, ...l.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8); api.keep('searches', n).catch(() => {}); return n }) },
    length: l => l.reduce((a, id) => a + (by.get(id)?.seconds ?? 0), 0),
  }
  return <C.Provider value={m}>{children}</C.Provider>
}
export const count = (n: number, one = 'song') => `${n} ${one}${n === 1 ? '' : 's'}`
export const lasts = (s: number) => s < 3600 ? `${Math.max(s ? 1 : 0, Math.round(s / 60))} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`
