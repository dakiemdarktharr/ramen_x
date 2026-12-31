import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { LOGO } from './glyph.ts'
import { MOST, product, room, type Pack } from './shop.ts'
import { photo, stageRef } from './stage-ref.ts'
import { addQty, changeQty, get, useShop } from './store.ts'

export const Logo = ({ label = 'Hup' }: { label?: string }) => <svg className="logo" viewBox="-0.25 -1.82 5.35 2.44" role="img" aria-label={label}><path d={LOGO} fill="none" stroke="currentColor" strokeWidth="0.072" strokeLinecap="round" strokeLinejoin="round" /></svg>
export const ground = (p: { ground: string; on: string }) => ({ '--ground': p.ground, '--on': p.on }) as CSSProperties

const STILL: Record<string, (id: string) => string> = { hero: id => (id === 'burnt-garlic' ? 'hero' : `bowl-${id}`), pack: id => `pack-${id}`, bowl: id => `bowl-${id}`, cook: id => `bowl-${id}`, ware: id => `ware-${id}` }
/** A place on the page that a 3D model stands in. Without 3D it shows a still picture of the same thing. */
export function Spot({ kind, id = '', name, className = '', ...rest }: { kind: string; id?: string; name?: string; className?: string; [k: `data-${string}`]: string | number | undefined }) {
  const still = STILL[kind]?.(id)
  return <div className={`spot ${className}`} data-3d={kind} data-id={id} data-key={name ?? kind} aria-hidden="true" {...rest}>{still && <img className="still" src={photo(still)} alt="" draggable={false} />}</div>
}

let said: ((s: string) => void) | null = null
export const say = (s: string) => said?.(s)
export function Voice() { const [t, setT] = useState(''); said = setT; return <p className="hidden" role="status">{t}</p> }

const bump = () => { const c = document.querySelector('.cartlink'); c?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16, .9)' }, { transform: 'scale(.95, 1.08)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }) }
/** Adds to the cart and throws the packet there. */
export function AddButton({ id, n = 1, children, className = 'loud', from }: { id: string; n?: number; children: ReactNode; className?: string; from?: string }) {
  const ref = useRef<HTMLButtonElement>(null), p = product(id)!, full = !room(useShop().cart, id)
  return <button ref={ref} type="button" className={className} disabled={full} aria-label={full ? undefined : `Add ${n > 1 ? `${n} ` : ''}${p.name} to cart`} onClick={() => {
    addQty(id, n); say(`${p.name} added. ${get().cart[id]} in your cart.`)
    const spot = document.querySelector(from ?? `[data-3d="pack"][data-id="${id}"]`), cart = document.querySelector('.cartlink')!
    if (stageRef.current && spot) stageRef.current.toss(id, spot, cart, bump); else bump()
  }}><span>{full ? `${MOST} is the most` : children}</span></button>
}
export function Qty({ n, set, name, min = 1, max = MOST }: { n: number; set: (n: number) => void; name: string; min?: number; max?: number }) {
  return <div className="qty" role="group" aria-label={`How many ${name}`}><button type="button" aria-label="One fewer" disabled={n <= min} onClick={() => set(n - 1)}><Icon d="M5 12h14" /></button><output aria-live="polite">{n}</output><button type="button" aria-label="One more" disabled={n >= max} onClick={() => set(n + 1)}><Icon d="M5 12h14M12 5v14" /></button></div>
}
export const Icon = ({ d }: { d: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
export const Heat = ({ p, words }: { p: Pack; words: readonly string[] }) => <span className="heat">{words[p.heat]}{p.vegan ? ', vegan' : ''}</span>
export { changeQty }
