/* One clock for everything that moves. When nothing is left to move, it stops. */
type Step = (dt: number, now: number) => boolean | void
const steps = new Set<Step>(); let raf = 0, last = 0
const tick = (ms: number) => {
  const dt = Math.min(.04, Math.max(.001, (ms - last) / 1000)); last = ms
  for (const f of [...steps]) try { if (f(dt, ms / 1000) === false) steps.delete(f) } catch (e) { steps.delete(f); console.error(e) }
  raf = steps.size ? requestAnimationFrame(tick) : 0
}
/** f runs every frame until it returns false. Gives back a function that stops it */
export function animate(f: Step) { steps.add(f); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } return () => { steps.delete(f) } }

const calm = matchMedia('(prefers-reduced-motion:reduce)')
export const reduced = () => calm.matches
/** Simple mode and the system's own setting both switch the liquid off */
export const still = () => calm.matches || !!document.querySelector('.app.simple')
export const onCalm = (f: () => void) => { calm.addEventListener('change', f); return () => calm.removeEventListener('change', f) }

export const pointer = { x: innerWidth / 2, y: innerHeight / 2, at: -1e9, downX: innerWidth / 2, downY: innerHeight / 2 }
addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now() }, { passive: true })
addEventListener('pointerdown', e => { pointer.downX = pointer.x = e.clientX; pointer.downY = pointer.y = e.clientY; pointer.at = performance.now() }, { passive: true, capture: true })
