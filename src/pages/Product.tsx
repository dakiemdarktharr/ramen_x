import { useState } from 'react'
import { AddButton, ground, Heat, Qty, Spot } from '../bits.tsx'
import { HEAT, money, PRODUCTS, product, room, type Pack, type Ware } from '../shop.ts'
import { useShop } from '../store.ts'
import { Foot } from './About.tsx'

export function ProductPage({ id }: { id: string }) {
  const p = product(id)!, [wanted, setN] = useState(1), most = Math.max(1, room(useShop().cart, id)), n = Math.min(wanted, most), next = PRODUCTS[(PRODUCTS.indexOf(p) + 1) % PRODUCTS.length]
  return (
    <>
      <section className={`item ${p.kind}`} style={ground(p)}>
        <div className="words">
          <a className="crumb" href="#/shop"><span>All products</span></a>
          <h1>{p.name}</h1>
          <p className="says">{p.says}</p>
          <p className="facts"><b>{money(p.price)}</b>{p.kind === 'ramen' && <Heat p={p} words={HEAT} />}</p>
          <div className="act"><Qty n={n} set={setN} name={p.name} max={most} /><AddButton id={id} n={n} from=".item .main">Add to cart, {money(p.price * n)}</AddButton></div>
        </div>
        <div className="show">
          <Spot kind={p.kind === 'ware' ? 'ware' : 'pack'} id={id} name={`item:${id}`} className="main" data-lean={-0.3} />
          {p.kind === 'ramen' && <><Spot kind="bowl" id={id} name={`dish:${id}`} className="dish" /><div className="turn" data-turn="" tabIndex={0} role="group" aria-label="Bowl of ramen. Drag, or use the left and right arrow keys, to turn it." /></>}
        </div>
      </section>
      {p.kind === 'ramen' ? <Label p={p} /> : <Care p={p} />}
      <a className="next teeth" href={`#/shop/${next.id}`} data-over="" style={ground(next)}><span>{next.name}</span><Spot kind={next.kind === 'ware' ? 'ware' : 'pack'} id={next.id} name={`item:${next.id}`} /></a>
      <Foot />
    </>
  )
}
function Label({ p }: { p: Pack }) {
  return (
    <section className="label teeth">
      <div><h2>In the pack</h2><ul>{p.inside.map(x => <li key={x}>{x}</li>)}</ul></div>
      <div><h2>Good on top</h2><ul>{p.add.map(x => <li key={x}>{x}</li>)}</ul><a className="quiet" href={`#/cook/${p.id}`}><span>Cook with the timer</span></a></div>
      <div className="table"><h2>Per pack</h2><dl><dt>Weight</dt><dd>{p.grams} g</dd><dt>Energy</dt><dd>{p.kcal} kcal</dd><dt>Protein</dt><dd>{p.protein} g</dd><dt>Salt</dt><dd>{p.salt} g</dd><dt>Noodles</dt><dd>{p.cut}</dd></dl></div>
      <p className="small"><b>Allergens: {p.allergens}.</b> {p.ingredients}</p>
    </section>
  )
}
const Care = ({ p }: { p: Ware }) => <section className="label teeth one"><div className="table"><h2>Details</h2><dl>{p.facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div></section>
