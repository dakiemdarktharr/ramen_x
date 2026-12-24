import { useLayoutEffect, useRef } from 'react'
import { FILTERS, matches, PRODUCTS, type Filter } from '../shop.ts'
import { stageRef } from '../stage-ref.ts'
import { Cell } from './Cell.tsx'
import { Foot } from './About.tsx'

export function Shop({ show }: { show: Filter }) {
  const wall = useRef<HTMLElement>(null), was = useRef(new Map<string, DOMRect>()), list = PRODUCTS.filter(p => matches(p, show))
  // Blocks slide to their new places when the filter changes.
  useLayoutEffect(() => {
    const now = new Map<string, DOMRect>(), old = was.current, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const el of wall.current!.querySelectorAll<HTMLElement>('.cell')) {
      const id = el.dataset.cell!, r = el.getBoundingClientRect(), b = old.get(id); now.set(id, new DOMRect(r.x, r.y + scrollY, r.width, r.height)); if (!old.size || calm) continue
      if (b && (b.x !== r.x || b.y !== r.y + scrollY)) el.animate([{ transform: `translate(${b.x - r.x}px, ${b.y - r.y - scrollY}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.9,.3,1)' })
      else if (!b) el.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,.9,.3,1)' })
    }
    was.current = now; if (old.size) stageRef.current?.follow(480)
  }, [show])
  return (
    <>
      <div className="shelf-head"><h1>Shop</h1>
        <nav className="filters" aria-label="Filter">{FILTERS.map(([id, name]) => <a key={id} href={id === 'all' ? '#/shop' : `#/shop?show=${id}`} aria-current={id === show ? 'true' : undefined}><span>{name} {PRODUCTS.filter(p => matches(p, id)).length}</span></a>)}</nav>
      </div>
      <section className={`wall of-${list.length}`} ref={wall} aria-label="Products">{list.map(p => <Cell key={p.id} p={p} />)}</section>
      <Foot />
    </>
  )
}
