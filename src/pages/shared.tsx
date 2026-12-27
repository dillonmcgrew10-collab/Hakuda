import { useState } from 'react'
import type { Support, Track } from '../types'
import { artUrl } from '../api'
import { Sleeve } from '../sleeve'
export const SUPPORT: Record<Support, string> = { supported: 'FULLY SUPPORTED', experimental: 'EXPERIMENTAL', unsupported: 'UNSUPPORTED', unknown: 'UNKNOWN' }
export function TrackArt({ t, size }: { t: Track; size: number }) {
  const [bad, setBad] = useState(-1), u = artUrl(t)
  return t.has_art && u && bad !== t.art_rev ? <img className="art" src={u} width={size} height={size} alt="" loading="lazy" onError={() => setBad(t.art_rev)} /> : <Sleeve name={t.album && t.album !== 'Unknown album' ? t.album : t.title} size={size} />
}
