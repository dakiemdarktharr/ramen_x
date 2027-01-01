import { useSyncExternalStore } from 'react'
import { cleanCart, cleanOrder, isFilter, pack, product, SAMPLE, setQty, type Address, type Cart, type Filter, type Order, type Speed } from './shop.ts'

const CART = 'hup:cart:1', ORDER = 'hup:order:1'
const unavailable = Symbol('unavailable')
const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return unavailable } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
export const EMPTY: Address = { name: '', email: '', street: '', city: '', postcode: '', country: '' }
interface State { cart: Cart; order: Order | null; flavour: string; address: Address; speed: Speed; pay: 'card' | 'door' }
// The address stays in this object only. It is never written anywhere.
let state: State = { cart: cleanCart(read(CART)), order: cleanOrder(read(ORDER)), flavour: 'burnt-garlic', address: EMPTY, speed: 'standard', pay: 'card' }
// Until a write succeeds this tab has a newer cart than storage, even when the cart is empty.
let unsavedCart = false
const ls = new Set<() => void>()
export function set(p: Partial<State>) { state = { ...state, ...p }; if (p.cart) unsavedCart = !write(CART, p.cart); if (p.order) write(ORDER, p.order); ls.forEach(l => l()) }
export const get = () => state
const sub = (l: () => void) => { ls.add(l); return () => { ls.delete(l) } }
export const useShop = () => useSyncExternalStore(sub, get)
export const changeQty = (id: string, n: number) => set({ cart: setQty(state.cart, id, n) })
export const addQty = (id: string, n = 1) => changeQty(id, (state.cart[id] ?? 0) + n)
export const useSample = () => set({ address: SAMPLE })
const reread = () => {
  if (unsavedCart) return
  const saved = read(CART)
  if (saved === unavailable) return
  state = { ...state, cart: cleanCart(saved) }; ls.forEach(l => l())
}
addEventListener('storage', e => { if (e.key === CART || e.key === null) reread() }) // null: everything was cleared
addEventListener('pageshow', e => { if (e.persisted) reread() }) // brought back by the Back button, having missed what other tabs did

export type Route = { page: 'home' | 'about' | 'cart' | 'checkout' | 'order' | 'lost' } | { page: 'shop'; show: Filter } | { page: 'product' | 'cook'; id: string }
export function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?'), [a = '', b = '', more] = path.split('/'), lost: Route = { page: 'lost' }
  if (more !== undefined) return lost
  if (!a) return path ? lost : { page: 'home' }
  if (a === 'shop' && !b) { const f = new URLSearchParams(query).get('show') ?? 'all'; return { page: 'shop', show: isFilter(f) ? f : 'all' } }
  if (a === 'shop') return product(b) ? { page: 'product', id: b } : lost
  if (a === 'cook') return !b ? { page: 'cook', id: state.flavour } : pack(b) ? { page: 'cook', id: b } : lost
  return !b && (a === 'about' || a === 'cart' || a === 'checkout' || a === 'order') ? { page: a } : lost
}
export const useHash = () => useSyncExternalStore(l => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l) }, () => location.hash)
