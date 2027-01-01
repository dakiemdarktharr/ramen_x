import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Logo, Voice } from './bits.tsx'
import { count, pack, product } from './shop.ts'
import { photo, reducedMotion, stageRef, standIn, startStage, useReady } from './stage-ref.ts'
import { parse, useHash, useShop, type Route } from './store.ts'
import { Home } from './pages/Home.tsx'
import { Shop } from './pages/Shop.tsx'
import { ProductPage } from './pages/Product.tsx'
import { CookPage } from './pages/Cook.tsx'
import { CartPage, Checkout, Placed } from './pages/Cart.tsx'
import { About, Lost } from './pages/About.tsx'

const NAV = [['shop', 'Shop'], ['cook', 'Cook'], ['about', 'About']] as const
const area = (r: Route) => (r.page === 'product' ? 'shop' : r.page)
const viewKey = (r: Route) => r.page + (r.page === 'product' ? r.id : '')
/** Pages that share an object carry it across. Between the others, a curtain of noodles passes. */
const together = (a: Route, b: Route) => { const g = (r: Route) => (r.page === 'shop' || r.page === 'product' ? 'shop' : r.page === 'cart' || r.page === 'checkout' || r.page === 'order' ? 'cart' : r.page); return g(a) === g(b) }
/** How far each page of this visit was scrolled. Every entry of the browser history gets a name of its own, so Back returns to the same place and a new visit to the same page starts at the top. */
const scrolls = new Map<string, number>()
let entries = 0
const entryOf = (state: unknown) => (state as { at?: string } | null)?.at ?? ''
const nameEntry = (at = `${performance.timeOrigin}:${entries++}`) => { history.replaceState({ at }, ''); return at }
const YELLOW = '#ffd45c'
const groundOf = (r: Route, flavour: string) => (r.page === 'product' ? product(r.id)!.ground : r.page === 'cook' ? pack(r.id)!.ground : r.page === 'home' ? pack(flavour)!.ground : r.page === 'shop' ? '#ffffff' : r.page === 'about' || r.page === 'lost' ? '#dd2410' : YELLOW)

export function App() {
  const s = useShop(), hash = useHash(), route = parse(hash), ready = useReady(), [shown, setShown] = useState(route), [leaving, setLeaving] = useState(false)
  const latest = useRef({ route, hash }); latest.current = { route, hash }
  const curtain = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), back = useRef(false), busy = useRef(false), [up, setUp] = useState(false), at = useRef(hash), entry = useRef(''), shownEntry = useRef('')
  const same = viewKey(shown) === viewKey(route), view = same ? route : shown

  useEffect(() => { void startStage(canvas.current!) }, [])
  useEffect(() => {
    const stop = () => {
      if (!reducedMotion.matches) return
      // CSS duration changes do not stop a transition already in progress.
      // The curtain has its own callback to reveal the latest destination.
      for (const animation of document.getAnimations()) {
        const effect = animation.effect as KeyframeEffect | null
        if (effect && effect.target !== curtain.current && Number.isFinite(effect.getComputedTiming().endTime)) animation.finish()
      }
    }
    reducedMotion.addEventListener('change', stop)
    return () => reducedMotion.removeEventListener('change', stop)
  }, [])
  useEffect(() => {
    history.scrollRestoration = 'manual'; shownEntry.current = entry.current = entryOf(history.state) || nameEntry()
    // Following a link is a popstate too. Only an entry that already has a name was reached with Back or Forward.
    const f = () => {
      // Filters share the Shop component. Save the old position before a shorter list can clamp it.
      if (parse(at.current).page === 'shop' && parse(location.hash).page === 'shop') scrolls.set(shownEntry.current, scrollY)
      const old = entryOf(history.state); back.current = !!old; entry.current = old || nameEntry(location.hash === at.current ? shownEntry.current : undefined)
    }
    addEventListener('popstate', f); return () => removeEventListener('popstate', f)
  }, [])

  useEffect(() => {
    if (same) {
      // Leaving a page must keep its latest flavour or filter until the next page is shown.
      if (hash !== at.current) setShown(route)
      at.current = hash; shownEntry.current = entry.current; return
    }
    if (busy.current) return
    busy.current = true; scrolls.set(shownEntry.current, scrollY)
    const swap = () => { at.current = latest.current.hash; shownEntry.current = entry.current; setShown(latest.current.route); setLeaving(false) }
    const el = curtain.current!, calm = reducedMotion.matches, soft = together(shown, latest.current.route)
    if (calm) { busy.current = false; swap(); return }
    let timer: number, move: Animation | undefined
    const release = () => {
      reducedMotion.removeEventListener('change', skip)
      el.hidden = true; busy.current = false
    }
    const skip = () => {
      if (!reducedMotion.matches) return
      clearTimeout(timer)
      if (move) { move.onfinish = null; move.cancel(); stageRef.current?.begin() }
      release(); swap()
    }
    reducedMotion.addEventListener('change', skip)
    if (soft) { setLeaving(true); timer = window.setTimeout(() => { release(); swap() }, 120); return }
    stageRef.current?.hold(); el.hidden = false
    move = el.animate([{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }], { duration: 340, easing: 'cubic-bezier(.5,.05,.7,1)', fill: 'forwards' })
    move.onfinish = () => {
      swap(); timer = window.setTimeout(() => {
        stageRef.current?.begin()
        move = el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-105%)' }], { duration: 430, easing: 'cubic-bezier(.35,0,.25,1)', fill: 'forwards' })
        move.onfinish = () => {
          release()
          if (viewKey(latest.current.route) !== viewKey(parse(at.current))) setShown(r => ({ ...r }))
        }
      }, 60)
    }
  }, [same, hash, shown])

  const key = viewKey(view), first = useRef(true)
  const shopHash = view.page === 'shop' ? (same ? hash : at.current) : ''
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    scrollTo(0, back.current ? scrolls.get(entry.current) ?? 0 : 0); back.current = false
    if (!document.activeElement?.closest('.filters')) document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
  }, [key, shopHash])
  useLayoutEffect(() => { stageRef.current?.sync() })
  useEffect(() => { if (up) stageRef.current?.begin() }, [ready]) // the models came after the loading screen had gone
  const title = view.page === 'home' ? 'Hup, instant ramen in three minutes' : `${view.page === 'product' ? product(view.id)!.name : view.page === 'cook' ? 'Cook' : view.page === 'order' ? (s.order ? 'Order placed' : 'No order yet') : view.page === 'lost' ? 'Page not found' : view.page[0].toUpperCase() + view.page.slice(1)} | Hup`
  useEffect(() => { document.title = title }, [title])
  const n = count(s.cart)

  return (
    <>
      <div className="ground" style={{ background: groundOf(view, s.flavour) }} />
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.querySelector<HTMLElement>('main')?.focus() }}>Skip to content</a>
      <div className="shell" inert={!up}>
        <header className="top">
          <a className="pill home" href="#/"><Logo label="Hup, home" /></a>
          <nav className="pill" aria-label="Main">{NAV.map(([id, name]) => <a key={id} href={`#/${id}`} aria-current={area(route) === id ? 'page' : undefined}><span>{name}</span></a>)}</nav>
          <a className="pill cartlink" href="#/cart" aria-current={area(route) === 'cart' ? 'page' : undefined} aria-label={`Cart, ${n} ${n === 1 ? 'item' : 'items'}`}><span>Cart</span><b>{n}</b></a>
        </header>
        <main id="main" tabIndex={-1} className={`page on-${view.page} ${leaving ? 'leaving' : ''}`} key={key}>
          {view.page === 'home' && <Home />}
          {view.page === 'shop' && <Shop show={view.show} />}
          {view.page === 'product' && <ProductPage id={view.id} />}
          {view.page === 'cook' && <CookPage id={view.id} />}
          {view.page === 'cart' && <CartPage />}
          {view.page === 'checkout' && <Checkout />}
          {view.page === 'order' && <Placed />}
          {view.page === 'about' && <About />}
          {view.page === 'lost' && <Lost />}
        </main>
      </div>
      <div className="stage"><canvas ref={canvas} /></div>
      <div className="curtain" ref={curtain} hidden aria-hidden="true"><i /><img src={photo('curtain')} alt="" fetchPriority="low" /></div>
      <Voice />
      <Loader ready={ready} lift={() => { setUp(true); standIn(); setTimeout(() => stageRef.current?.begin(), 260) }} />
    </>
  )
}

const WAVE = 'M0 -20' + Array.from({ length: 24 }, (_, i) => `q${i % 2 ? -7 : 7} 10 0 20`).join('')
/** Two seconds of slurping while the real bowls are made. It moves by transform only, so building behind it cannot make it stutter. */
function Loader({ ready, lift }: { ready: string; lift: () => void }) {
  const [state, setState] = useState<'on' | 'up' | 'gone'>('on'), start = useRef(performance.now()), go = useRef(lift); go.current = lift
  useEffect(() => {
    if (state !== 'on') return
    const open = () => { setState('up'); go.current(); setTimeout(() => setState('gone'), 700) }, spent = performance.now() - start.current
    const t = setTimeout(open, ready === 'wait' ? Math.max(0, 4000 - spent) : ready === 'off' ? 0 : Math.max(0, 2000 - spent)); return () => clearTimeout(t)
  }, [ready, state])
  if (state === 'gone') return null
  return <div className={`loader ${state}`} role="status" aria-label="Loading"><svg viewBox="0 0 120 200" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <g key={i} transform={`translate(${28 + i * 16} 0)`}><path className="slurp" style={{ animationDuration: `${0.5 + (i % 3) * 0.09}s` }} d={WAVE} /></g>)}</svg></div>
}
