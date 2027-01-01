import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AddButton, ground, say, Spot } from '../bits.tsx'
import { addAll, count, fillBox, money, pack, PACKS, totals } from '../shop.ts'
import { photo, stageRef, useReady } from '../stage-ref.ts'
import { set, useShop } from '../store.ts'
import { Cell } from './Cell.tsx'
import { Foot } from './About.tsx'

const STEPS = ['Drop in the noodles', 'Pour on boiling water', 'Wait three minutes', 'Stir, top and slurp']
const DOZEN = fillBox({})

export function Home() {
  const s = useShop(), p = pack(s.flavour)!
  return (
    <>
      <section className="hero" style={ground(p)}>
        <Spot kind="hero" id={p.id} className="word" />
        <h1>Instant ramen, ready in three minutes</h1>
        <div className="pick">
          <div className="flavours" role="radiogroup" aria-label="Flavour">
            {PACKS.map((f, i) => <button key={f.id} type="button" role="radio" aria-checked={f.id === p.id} aria-label={f.name} tabIndex={f.id === p.id ? 0 : -1} onClick={() => set({ flavour: f.id })}
              onKeyDown={e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const n = PACKS[(i + d + PACKS.length) % PACKS.length]; set({ flavour: n.id }); (e.currentTarget.parentElement!.children[PACKS.indexOf(n)] as HTMLElement).focus() }}><img src={photo(`pack-${f.id}`)} alt="" draggable={false} /></button>)}
          </div>
          <a className="name" href={`#/shop/${p.id}`}>{p.name}</a>
          <AddButton id={p.id} from=".flavours [aria-checked=true]">Add to cart, {money(p.price)}</AddButton>
        </div>
      </section>
      <Story id={p.id} />
      <section className="wall" aria-label="Flavours">{PACKS.map(f => <Cell key={f.id} p={f} />)}</section>
      <section className="dozen teeth">
        <div className="words">
          <h2>A box of twelve ships free</h2>
          <button type="button" className="loud" onClick={() => { const next = addAll(s.cart, DOZEN), got = count(next) - count(s.cart); set({ cart: next }); say(`${got} ${got === 1 ? 'pack' : 'packs'} added. ${count(next)} in your cart.`); location.hash = '#/cart' }}><span>Add two of each, {money(totals(DOZEN).total)}</span></button>
        </div>
        <Spot kind="carton" name="carton" data-items={PACKS.flatMap(f => [f.id, f.id]).join(',')} />
      </section>
      <Foot />
    </>
  )
}

// Without a stage, remember the completed steps for this visit in memory.
let stillStep = 0

/** Scrolling only moves the cooking forward. Scrolling back never un-cooks it. */
function Story({ id }: { id: string }) {
  const ref = useRef<HTMLElement>(null), ready = useReady(), [step, setStep] = useState(() => Math.max(stillStep, stageRef.current?.stepAt('story') ?? 0))
  // Seed the first model before App syncs the stage. A returning model keeps its own fractional progress.
  useLayoutEffect(() => {
    const st = stageRef.current
    if (st && stillStep && !st.cookNow.has('story')) {
      st.cookNow.set('story', stillStep)
      st.cookTo.set('story', stillStep)
    }
  }, [ready])
  useEffect(() => {
    const st = stageRef.current, forward = (i: number) => setStep(s => Math.max(s, i))
    let far = Math.max(step, st?.cookTo.get('story') ?? 0)
    // The bowl may still be busy from the last visit, or the models may come after the first steps.
    if (st) { if (far) st.cookTo.set('story', far); forward(st.stepAt('story')); st.onCook = (k, i) => { if (k === 'story') forward(i) }; st.wake() }
    const look = () => {
      if (!ref.current) return
      const r = ref.current.getBoundingClientRect(), p = (innerHeight * 0.45 - r.top) / (r.height - innerHeight * 0.55), n = Math.max(0, Math.min(4, Math.ceil(p * 4)))
      if (n > far) { far = n; if (st) { st.cookTo.set('story', n); st.wake() } else { stillStep = n; forward(n) } }
    }
    look(); addEventListener('scroll', look, { passive: true }); return () => { removeEventListener('scroll', look); if (st) st.onCook = null }
  }, [ready])
  return (
    <section className="story teeth" ref={ref}>
      <div className="pin">
        <ol>{STEPS.map((t, i) => <li key={t} className={i < step ? 'done' : ''}>{t}</li>)}</ol>
        <Spot kind="cook" id={id} name="story" />
        <a className="quiet" href={`#/cook/${id}`}><span>Cook with the timer</span></a>
      </div>
    </section>
  )
}
