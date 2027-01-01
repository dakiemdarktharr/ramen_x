import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Icon, keepFocus, Qty, say, Spot } from '../bits.tsx'
import { arrives, BOX, checkAddress, COUNTRIES, count, fillBox, makeOrder, money, packCount, PACKS, product, PRODUCTS, totals, type Address, type Cart, type Speed } from '../shop.ts'
import { photo } from '../stage-ref.ts'
import { changeQty, EMPTY, get, parse, set, useHash, useSample, useShop } from '../store.ts'

/** The packets that stand in the box being filled right now. */
const boxed = (c: Cart) => { const all = PACKS.flatMap(p => Array<string>(c[p.id] ?? 0).fill(p.id)), full = Math.floor(all.length / BOX) * BOX; return (all.length > full ? all.slice(full) : all.slice(-BOX)).join(',') }
const thumb = (id: string) => photo(product(id)!.kind === 'ware' ? `ware-${id}` : `pack-${id}`)

export function CartPage() {
  const { cart, speed } = useShop(), lines = PRODUCTS.filter(p => cart[p.id]), t = totals(cart, speed), n = packCount(cart), rest = (BOX - (n % BOX)) % BOX, page = useRef<HTMLElement>(null), gone = useRef(-1)
  // When a line goes, the next line's Remove button takes the focus. When a button that fills the box goes, the main button does.
  useLayoutEffect(() => { const more = page.current!.querySelectorAll<HTMLElement>('.remove'); keepFocus(() => (gone.current < 0 ? null : more[Math.min(gone.current, more.length - 1)]) ?? page.current!.querySelector<HTMLElement>('.loud')); gone.current = -1 }, [lines.length, n])
  return (
    <section className="cart" ref={page}>
      <div className="words">
        <h1>{lines.length ? 'Your cart' : 'Your cart is empty'}</h1>
        {!lines.length && <div className="act"><a className="loud" href="#/shop"><span>Pick a flavour</span></a><button type="button" className="quiet" onClick={() => set({ cart: fillBox({}) })}><span>Add two of each</span></button></div>}
        {!!lines.length && <>
          <ul className="lines">{lines.map((p, i) => <li key={p.id}><a className="pic" href={`#/shop/${p.id}`} tabIndex={-1} aria-hidden="true"><img src={thumb(p.id)} alt="" /></a><a className="name" href={`#/shop/${p.id}`}>{p.name}</a><Qty n={cart[p.id]} min={0} name={p.name} set={q => { gone.current = i; changeQty(p.id, q); say(q ? `${q} ${p.name}` : `${p.name} removed`) }} /><span className="price">{money(p.price * cart[p.id])}</span><button type="button" className="remove" aria-label={`Remove ${p.name}`} onClick={() => { gone.current = i; changeQty(p.id, 0); say(`${p.name} removed`) }}><Icon d="M6 6l12 12M18 6L6 18" /></button></li>)}</ul>
          <Sums cart={cart} speed={speed} />
          <a className="loud wide" href="#/checkout"><span>Check out, {money(t.total)}</span></a>
        </>}
      </div>
      <div className="box">
        <Spot kind="carton" name="carton" data-items={boxed(cart)} />
        {!!lines.length && <p className="fill">{t.free ? (speed === 'express' ? 'Standard delivery is free' : 'Delivery is free') : `${t.short} more ${t.short === 1 ? 'pack' : 'packs'} for free delivery`}{!!rest && n > 0 && <button type="button" className="quiet" onClick={() => { set({ cart: fillBox(cart) }); say('Box filled') }}><span>Fill the box</span></button>}</p>}
      </div>
    </section>
  )
}
function Sums({ cart, speed }: { cart: Cart; speed: Speed }) {
  const t = totals(cart, speed)
  return <dl className="sums"><dt>Goods</dt><dd>{money(t.goods)}</dd><dt>Delivery</dt><dd>{t.delivery ? money(t.delivery) : 'Free'}</dd><dt className="total">Total</dt><dd className="total">{money(t.total)}</dd></dl>
}

const FIELDS: [keyof Address, string, string, string][] = [['name', 'Full name', 'name', 'text'], ['email', 'Email', 'email', 'email'], ['street', 'Street and number', 'street-address', 'text'], ['city', 'Town or city', 'address-level2', 'text'], ['postcode', 'Postcode', 'postal-code', 'text']]
export function Checkout() {
  // Placing the order empties the cart and the address at once. `sent` is what was ordered, so the form does not flash empty while the page changes.
  const live = useShop(), hash = useHash(), [sent, setSent] = useState<typeof live | null>(null), { cart, address: a, speed, pay } = sent ?? live, [tried, setTried] = useState(false), errors = tried ? checkAddress(a) : {}, form = useRef<HTMLFormElement>(null), t = totals(cart, speed)
  // Back or a new link can return before the outgoing form has unmounted.
  useLayoutEffect(() => { if (sent && parse(hash).page === 'checkout') setSent(null) }, [hash, sent])
  if (!count(cart)) return <section className="cart"><div className="words"><h1>Your cart is empty</h1><a className="loud" href="#/shop"><span>Pick a flavour</span></a></div></section>
  const put = (k: keyof Address, v: string) => set({ address: { ...get().address, [k]: k === 'email' ? v : v.slice(0, 120) } })
  const send = (e: FormEvent) => {
    e.preventDefault(); if (sent || !count(get().cart)) return
    const wrong = Object.keys(checkAddress(a)); setTried(!!wrong.length)
    if (wrong.length) { form.current!.querySelector<HTMLElement>(`[name="${wrong[0]}"]`)?.focus(); return }
    setSent(live); set({ order: makeOrder(cart, speed, Date.now(), Math.random()), cart: {}, address: EMPTY, speed: 'standard', pay: 'card' }); location.replace('#/order')
  }
  return (
    <section className="cart checkout">
      <form className="words" ref={form} inert={!!sent} onSubmit={send} noValidate>
        <h1>Checkout</h1>
        <p className="notice">Demo checkout: no payment is taken and your details are not saved.<button type="button" className="quiet" onClick={useSample}><span>Use sample details</span></button></p>
        <fieldset><legend>Deliver to</legend><div className="fields">
          {FIELDS.map(([k, label, auto, type]) => <label key={k} className={k}><span>{label}</span><input name={k} type={type} autoComplete={auto} value={a[k]} onChange={e => put(k, e.target.value)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `e-${k}` : undefined} />{errors[k] && <em id={`e-${k}`}>{errors[k]}</em>}</label>)}
          <label className="country"><span>Country</span><select name="country" autoComplete="country-name" value={a.country} onChange={e => put('country', e.target.value)} aria-invalid={!!errors.country} aria-describedby={errors.country ? 'e-country' : undefined}><option value="">Choose</option>{COUNTRIES.map(c => <option key={c}>{c}</option>)}</select>{errors.country && <em id="e-country">{errors.country}</em>}</label>
        </div></fieldset>
        <fieldset><legend>Delivery</legend><div className="choices">
          {(['standard', 'express'] as const).map(k => <label key={k}><input type="radio" name="speed" checked={speed === k} onChange={() => set({ speed: k })} /><span>{k === 'standard' ? 'Standard, 5 working days' : 'Express, 2 working days'}</span><b>{totals(cart, k).delivery ? money(totals(cart, k).delivery) : 'Free'}</b></label>)}
        </div></fieldset>
        <fieldset><legend>Payment</legend><div className="choices">
          <label><input type="radio" name="pay" checked={pay === 'card'} onChange={() => set({ pay: 'card' })} /><span>Demo card ending 4242</span></label>
          <label><input type="radio" name="pay" checked={pay === 'door'} onChange={() => set({ pay: 'door' })} /><span>Cash at the door</span></label>
        </div></fieldset>
        <button type="submit" className="loud wide"><span>Place order, {money(t.total)}</span></button>
      </form>
      <aside className="box" aria-label="Order summary"><Spot kind="carton" name="carton" data-items={boxed(cart)} /><Mini cart={cart} /><Sums cart={cart} speed={speed} /></aside>
    </section>
  )
}
const Mini = ({ cart }: { cart: Cart }) => <ul className="mini">{PRODUCTS.filter(p => cart[p.id]).map(p => <li key={p.id}><span>{cart[p.id]} × {p.name}</span><span>{money(p.price * cart[p.id])}</span></li>)}</ul>

export function Placed() {
  const { order } = useShop(), [now] = useState(() => order)
  useEffect(() => { if (now) say(`Order ${now.number} placed`) }, [])
  if (!now) return <section className="cart"><div className="words"><h1>No order yet</h1><a className="loud" href="#/shop"><span>Pick a flavour</span></a></div></section>
  return (
    <section className="cart placed">
      <div className="words">
        <h1>Order placed</h1>
        <dl className="sums"><dt>Order</dt><dd>{now.number}</dd><dt>Arrives</dt><dd>{arrives(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</dd><dt className="total">Total</dt><dd className="total">{money(now.total)}</dd></dl>
        <Mini cart={now.items} />
        <div className="act"><a className="loud" href="#/cook"><span>Practise the pour</span></a><a className="quiet" href="#/shop"><span>Back to the shop</span></a></div>
      </div>
      <div className="box"><Spot kind="carton" name="carton" data-items={boxed(now.items)} data-shut="1" /></div>
    </section>
  )
}
