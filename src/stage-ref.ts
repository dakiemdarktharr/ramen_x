import { useSyncExternalStore } from 'react'
import { PACKS } from './shop.ts'
import type { Stage } from './three/stage.ts'

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
export const stageRef: { current: Stage | null } = { current: null }
export const PHOTOS = import.meta.glob<string>('./assets/*.webp', { eager: true, query: '?url', import: 'default' })
export const photo = (name: string) => PHOTOS[`./assets/${name}.webp`]
type Ready = 'wait' | 'on' | 'off'
let ready: Ready = 'wait'
const ls = new Set<() => void>()
const flat = (on: boolean) => { document.documentElement.classList.toggle('flat', on) }
const set = (r: Ready) => { ready = r; document.documentElement.dataset.models = r; flat(r === 'off'); ls.forEach(l => l()) }
/** On a slow computer the page opens before the models are ready. The still pictures stand in until then. */
export const standIn = () => { if (ready === 'wait') flat(true) }
export const useReady = () => useSyncExternalStore(l => { ls.add(l); return () => { ls.delete(l) } }, () => ready)

let started = false
export async function startStage(canvas: HTMLCanvasElement) {
  if (started) return
  started = true
  try {
    if (new URLSearchParams(location.search).has('flat')) throw new Error('3D turned off')
    await new Promise(r => setTimeout(r, 80)) // the loading screen gets to appear first
    const pics = new Map<string, HTMLImageElement>()
    const [{ Stage }] = await Promise.all([import('./three/stage.ts'), document.fonts.load('40px "Gasoek One"'), document.fonts.load('600 40px "Wix Madefor Text Variable"'), ...PACKS.map(async p => { const i = new Image(); i.src = photo(`bowl-${p.id}`); await i.decode(); pics.set(p.id, i) })])
    const st = new Stage(canvas, reducedMotion)
    canvas.addEventListener('webglcontextlost', () => flat(true)); canvas.addEventListener('webglcontextrestored', () => flat(ready === 'off'))
    await st.warm(pics); stageRef.current = st; set('on')
  } catch (e) { console.info('Showing still pictures instead of 3D:', (e as Error).message); stageRef.current = null; canvas.hidden = true; set('off') }
}
