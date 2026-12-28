/* Sumi's voice, made on the spot: a buzz whose pitch bends, pushed through the shape of a small mouth. No recordings. */
import { player } from '../music/player'
export type Sound = 'meow' | 'mew' | 'mrrp' | 'mrow' | 'yawn' | 'purr'
type Bend = [number, number][] // seconds, value
const CALL: Record<Exclude<Sound, 'purr'>, { len: number; pitch: Bend; f1: Bend; f2: Bend; loud: number; roll?: number; air?: number }> = {
  meow: { len: .56, pitch: [[0, 470], [.12, 760], [.3, 700], [.56, 410]], f1: [[0, 380], [.1, 820], [.28, 980], [.56, 430]], f2: [[0, 1300], [.1, 2200], [.3, 1500], [.56, 820]], loud: 0.9 },
  mew: { len: .28, pitch: [[0, 660], [.09, 980], [.28, 720]], f1: [[0, 420], [.1, 760], [.28, 600]], f2: [[0, 1700], [.1, 2500], [.28, 1900]], loud: 1.9 },
  mrrp: { len: .3, pitch: [[0, 360], [.18, 520], [.3, 820]], f1: [[0, 350], [.3, 700]], f2: [[0, 1100], [.3, 2100]], loud: 0.65, roll: 27 },
  mrow: { len: .5, pitch: [[0, 400], [.1, 540], [.5, 270]], f1: [[0, 420], [.14, 900], [.5, 460]], f2: [[0, 1100], [.14, 1400], [.5, 760]], loud: 1.9, roll: 34, air: .05 },
  yawn: { len: .95, pitch: [[0, 430], [.35, 620], [.95, 280]], f1: [[0, 400], [.4, 1000], [.95, 500]], f2: [[0, 1500], [.4, 1600], [.95, 900]], loud: 0.85, air: .16 },
}
/** how loud she is altogether: a small cat in the corner of the room, well under any music */
export const SOFT = .22
const bend = (p: AudioParam, b: Bend, t: number, k = 1) => { p.setValueAtTime(b[0][1] * k, t); for (const [s, v] of b.slice(1)) p.exponentialRampToValueAtTime(v * k, t + s) }
const hiss = (c: BaseAudioContext, s: number) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * s), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(); n.buffer = b; return n }
/** builds the sound into any audio context, so it can also be measured. Gives back its length */
export function sing(c: BaseAudioContext, kind: Sound, t = c.currentTime + .01, high = 1): number {
  const out = c.createGain(), soft = c.createGain(); soft.gain.value = SOFT; out.connect(soft).connect(c.destination)
  if (kind === 'purr') { const len = 1.7, n = hiss(c, len), lp = c.createBiquadFilter(), am = c.createGain(), o = c.createOscillator(), od = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 2; am.gain.value = .5; o.type = 'sawtooth'; o.frequency.setValueAtTime(25, t); o.frequency.linearRampToValueAtTime(22, t + .85); o.frequency.linearRampToValueAtTime(26, t + len); od.gain.value = .5; o.connect(od).connect(am.gain); n.connect(lp).connect(am).connect(out); out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(1.6, t + .25); out.gain.setValueAtTime(1.6, t + 1.2); out.gain.exponentialRampToValueAtTime(.0001, t + len); n.start(t); o.start(t); n.stop(t + len); o.stop(t + len); return len }
  const v = CALL[kind], end = t + v.len, src = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator(), wob = c.createOscillator(), wd = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; bend(o.frequency, v.pitch, t, high); bend(o2.frequency, v.pitch, t, high * 1.003); wob.frequency.value = 6.5; wd.gain.value = 9; wob.connect(wd); wd.connect(o.frequency); wd.connect(o2.frequency); o.connect(src); o2.connect(src)
  const all: AudioScheduledSourceNode[] = [o, o2, wob]
  if (v.air) { const n = hiss(c, v.len), a = c.createGain(); a.gain.value = v.air; n.connect(a).connect(src); all.push(n) }
  let from: AudioNode = src; if (v.roll) { const am = c.createGain(), r = c.createOscillator(), rd = c.createGain(); am.gain.value = .65; r.frequency.value = v.roll; rd.gain.value = .35; r.connect(rd).connect(am.gain); src.connect(am); from = am; all.push(r) }
  for (const [b, k, w] of [[v.f1, 1, 5], [v.f2, .55, 8], [[[0, 3300], [v.len, 3000]] as Bend, .16, 9]] as const) { const f = c.createBiquadFilter(), a = c.createGain(); f.type = 'bandpass'; f.Q.value = w; bend(f.frequency, b as Bend, t, 1 + (high - 1) * .5); a.gain.value = k; from.connect(f).connect(a).connect(out) }
  const body = c.createGain(); body.gain.value = .08; from.connect(body).connect(out)
  const p = .34 * v.loud; out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(p, t + .045); out.gain.setValueAtTime(p, t + v.len * .55); out.gain.exponentialRampToValueAtTime(.0001, end); for (const n of all) { n.start(t); n.stop(end + .02) } return v.len
}
let ctx: AudioContext | null = null, busy = 0
/** says it once, never over itself, and not at all while a song plays. A computer without sound changes nothing */
export function voice(kind: Sound, on: boolean) { if (!on || player.view.on) return; try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); const t = ctx.currentTime + .01; if (t < busy - .05) return; busy = t + sing(ctx, kind, t, .95 + Math.random() * .13) } catch (e) { console.warn('no sound', e) } }
