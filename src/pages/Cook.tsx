import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AddButton, ground, keepFocus, say, Spot } from '../bits.tsx'
import { pack, PACKS } from '../shop.ts'
import { reducedMotion, stageRef, useReady } from '../stage-ref.ts'
import { set } from '../store.ts'
import { photo } from '../stage-ref.ts'

const WAIT = 180_000, POUR = 3400
type Phase = 'ready' | 'pour' | 'wait' | 'done'
const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
function chime() { try { const c = new AudioContext(); [660, 880].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.22; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.75) }); setTimeout(() => void c.close(), 1500) } catch { /* no sound on this device */ } }

export function CookPage({ id }: { id: string }) {
  const p = pack(id)!, [phase, setPhase] = useState<Phase>('ready'), [left, setLeft] = useState(WAIT), [end, setEnd] = useState<number | null>(null), was = useRef(id), head = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => keepFocus(() => head.current), [phase])
  const ready = useReady()
  useLayoutEffect(() => {
    const st = stageRef.current
    if (!st || phase === 'ready') return
    const progress = phase === 'done' ? 4 : phase === 'pour' ? 2 : 2 + (1 - left / WAIT)
    // If the timer started before the models loaded, start the new actor at the current step.
    if (!st.cookNow.has('cook') && phase !== 'pour') st.cookNow.set('cook', progress)
    st.cookTo.set('cook', progress); st.wake()
  }, [ready, phase, left])
  const reset = () => { stageRef.current?.cookNow.delete('cook'); stageRef.current?.cookTo.delete('cook'); stageRef.current?.wake(); setPhase('ready'); setLeft(WAIT); setEnd(null) }
  useEffect(() => { set({ flavour: id }); if (was.current !== id) { was.current = id; if (phase === 'done') reset() } }, [id])
  useEffect(() => { reset(); return () => { stageRef.current?.cookTo.delete('cook'); stageRef.current?.cookNow.delete('cook') } }, [])
  const finish = (sound: boolean) => { setEnd(null); setLeft(0); setPhase('done'); say('Ready. Stir in the paste and oil.'); if (sound) chime() }
  const start = () => {
    const delay = stageRef.current && !stageRef.current.calm ? POUR : 0
    say(''); setEnd(Date.now() + delay + WAIT); setPhase(delay ? 'pour' : 'wait')
  }
  const toggle = () => {
    if (end === null) { setEnd(Date.now() + left); return }
    const remaining = end - Date.now()
    if (remaining <= 0) { finish(true); return }
    setLeft(remaining); setEnd(null)
  }
  // The end time is a real clock time, so the timer stays right when the tab is in the background.
  useEffect(() => {
    if (end === null) return
    if (phase === 'pour') {
      const poured = () => {
        const now = Date.now(), deadline = Math.min(end, now + WAIT)
        if (deadline <= now) return finish(true)
        setEnd(deadline); setLeft(deadline - now); setPhase('wait')
      }
      if (reducedMotion.matches) return poured()
      const t = setTimeout(poured, Math.max(0, end - WAIT - Date.now()))
      const skip = () => { if (reducedMotion.matches) { clearTimeout(t); poured() } }
      reducedMotion.addEventListener('change', skip)
      return () => { clearTimeout(t); reducedMotion.removeEventListener('change', skip) }
    }
    const tick = () => { const l = end - Date.now(); if (l <= 0) { finish(true); return } setLeft(l) }
    tick(); const t = setInterval(tick, 250); return () => clearInterval(t)
  }, [end, phase])
  useEffect(() => { const t = 'Cook | Hup'; document.title = phase === 'wait' ? `${clock(left)} | Hup` : phase === 'done' ? 'Ready | Hup' : t }, [phase, left])
  return (
    <section className="cookpage" style={ground(p)}>
      <Spot kind="cook" id={id} name="cook" className={`pot ${phase}`} />
      <div className="words">
        <h1 ref={head} tabIndex={-1}>{phase === 'ready' ? 'Boil 450 ml of water' : phase === 'pour' ? 'Noodles in, water on' : phase === 'wait' ? <span className="time" role="timer">{clock(left)}</span> : 'Stir, top and slurp'}</h1>
        {phase === 'ready' && <button type="button" className="loud" onClick={start}><span>Start three minutes</span></button>}
        {phase === 'pour' && <button type="button" className="loud" disabled><span>Pouring</span></button>}
        {phase === 'wait' && <div className="act"><button type="button" className="loud" onClick={toggle}><span>{end === null ? 'Resume' : 'Pause'}</span></button><button type="button" className="quiet" onClick={() => finish(false)}><span>Skip the wait</span></button></div>}
        {phase === 'done' && <div className="act"><AddButton id={id} from=".flavours [aria-current]">Add to cart</AddButton><button type="button" className="quiet" onClick={reset}><span>Cook another</span></button></div>}
      </div>
      <nav className="flavours" aria-label="Flavour">{PACKS.map(f => <a key={f.id} href={`#/cook/${f.id}`} aria-label={f.name} aria-current={f.id === id ? 'true' : undefined}><img src={photo(`pack-${f.id}`)} alt="" draggable={false} /></a>)}</nav>
    </section>
  )
}
