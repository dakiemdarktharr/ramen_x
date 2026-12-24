import { AddButton, ground, Spot } from '../bits.tsx'
import { money, type Product } from '../shop.ts'
/** One flavour on the wall of colour. The whole block opens it, the button adds it. */
export function Cell({ p, level = 2 }: { p: Product; level?: 2 | 3 }) {
  const H = `h${level}` as 'h2' | 'h3'
  return (
    <article className={`cell ${p.kind}`} data-over="" style={ground(p)} data-cell={p.id}>
      <Spot kind={p.kind === 'ware' ? 'ware' : 'pack'} id={p.id} name={`item:${p.id}`} />
      <H><a href={`#/shop/${p.id}`}>{p.name}</a></H>
      <p className="buy"><span className="price">{money(p.price)}</span><AddButton id={p.id} from={`[data-cell="${p.id}"] .spot`} className="add">Add</AddButton></p>
    </article>
  )
}
