// The shop's own rules: what is sold, what it costs and what a valid order looks like. No page or 3D code in here.
export type Topping = 'egg' | 'pork' | 'nori' | 'scallion' | 'corn' | 'butter' | 'bamboo' | 'shiitake' | 'tofu' | 'crab' | 'tomato' | 'lime' | 'beef' | 'chilli' | 'herbs' | 'sprouts' | 'garlic' | 'fishcake'
export type Cut = 'Thin and straight' | 'Wavy' | 'Wide and flat' | 'Thick and round'
export interface Pack {
  id: string; name: string; lines: string[]; price: number; kind: 'ramen'; heat: 0 | 1 | 2 | 3; vegan: boolean
  ground: string; on: string; pack: string; print: string; accent: string
  cut: Cut; broth: string; oil: string; says: string; inside: string[]; add: string[]; toppings: Topping[]
  ingredients: string; allergens: string; grams: number; kcal: number; protein: number; salt: number
}
export interface Ware { id: string; name: string; price: number; kind: 'ware'; ground: string; on: string; says: string; facts: [string, string][] }
export type Product = Pack | Ware
const INK = '#32060c', WHITE = '#ffffff'

export const PACKS: Pack[] = [
  { id: 'burnt-garlic', name: 'Burnt garlic tonkotsu', lines: ['Burnt', 'garlic', 'tonkotsu'], price: 390, kind: 'ramen', heat: 0, vegan: false, ground: '#dd2410', on: WHITE, pack: '#32060c', print: '#ffd45c', accent: '#ff5a36', cut: 'Thin and straight', broth: '#d9a763', oil: '#1c0f0a',
    says: 'Pork bone broth, thick enough to coat a spoon, with garlic fried until it is almost black.', inside: ['Thin noodles', 'Pork bone paste', 'Black garlic oil', 'Dried scallion'], add: ['Soft egg', 'Pork belly', 'Nori'], toppings: ['pork', 'egg', 'nori', 'scallion', 'bamboo'],
    ingredients: 'Wheat noodles (wheat flour, water, salt), pork bone broth, garlic, sesame oil, soy sauce (soybean, wheat), salt, dried scallion, yeast extract.', allergens: 'Wheat, soy, sesame', grams: 118, kcal: 446, protein: 15, salt: 4.8 },
  { id: 'lemongrass-beef', name: 'Lemongrass chilli beef', lines: ['Lemon-', 'grass', 'chilli beef'], price: 420, kind: 'ramen', heat: 3, vegan: false, ground: '#ffc52e', on: INK, pack: '#c9190c', print: '#ffffff', accent: '#ffc52e', cut: 'Thick and round', broth: '#a92f06', oil: '#ff5a12',
    says: 'Beef broth in the style of Huế, with lemongrass, shrimp paste and a chilli oil that means it.', inside: ['Thick noodles', 'Beef and lemongrass paste', 'Chilli oil', 'Dried herbs'], add: ['Sliced beef', 'Lime', 'Bean sprouts'], toppings: ['beef', 'lime', 'herbs', 'chilli', 'sprouts'],
    ingredients: 'Wheat noodles (wheat flour, water, tapioca starch, salt), beef broth, lemongrass, chilli, rapeseed oil, shrimp paste (shrimp, salt), shallot, cane sugar, dried coriander.', allergens: 'Wheat, crustaceans', grams: 126, kcal: 431, protein: 14, salt: 5.1 },
  { id: 'crab-tomato', name: 'Crab and tomato', lines: ['Crab', 'and', 'tomato'], price: 440, kind: 'ramen', heat: 1, vegan: false, ground: '#9ed4fb', on: INK, pack: '#ff5b45', print: '#fff3d6', accent: '#9ed4fb', cut: 'Wide and flat', broth: '#cf3d12', oil: '#ff8a2b',
    says: 'Sour tomato broth with real crab, after the bún riêu sold at breakfast in Hà Nội.', inside: ['Wide noodles', 'Crab and tomato paste', 'Annatto oil', 'Dried scallion'], add: ['Crab sticks', 'Fresh tomato', 'Tofu puffs'], toppings: ['crab', 'tomato', 'tofu', 'scallion', 'herbs'],
    ingredients: 'Wheat noodles (wheat flour, water, salt), tomato, crab (crustacean), tamarind, rapeseed oil, annatto, fish sauce (anchovy, salt), garlic, dried scallion.', allergens: 'Wheat, crustaceans, fish', grams: 121, kcal: 398, protein: 13, salt: 4.4 },
  { id: 'miso-corn-butter', name: 'Miso corn butter', lines: ['Miso', 'corn', 'butter'], price: 390, kind: 'ramen', heat: 0, vegan: false, ground: '#c9b5ff', on: INK, pack: '#ffcb21', print: '#32060c', accent: '#ffffff', cut: 'Wavy', broth: '#c97a1c', oil: '#ffc94a',
    says: 'Red miso, sweet corn and a sachet of real butter to melt on top.', inside: ['Wavy noodles', 'Red miso paste', 'Butter sachet', 'Dried corn'], add: ['Soft egg', 'Fish cake', 'More butter'], toppings: ['corn', 'butter', 'egg', 'fishcake', 'scallion'],
    ingredients: 'Wheat noodles (wheat flour, egg, water, salt), red miso (soybean, rice, salt), sweet corn, butter (milk), chicken broth, garlic, sesame.', allergens: 'Wheat, egg, soy, milk, sesame', grams: 124, kcal: 468, protein: 14, salt: 4.6 },
  { id: 'scallion-lime', name: 'Scallion lime chicken', lines: ['Scallion', 'lime', 'chicken'], price: 370, kind: 'ramen', heat: 2, vegan: false, ground: '#0c7a45', on: WHITE, pack: '#d6f26b', print: '#0a4f2e', accent: '#ffffff', cut: 'Thin and straight', broth: '#c3b843', oil: '#9cc832',
    says: 'Clear chicken broth, a fistful of scallion, lime leaf and green chilli.', inside: ['Thin noodles', 'Chicken and lime leaf paste', 'Scallion oil', 'Dried green chilli'], add: ['Lime', 'Bean sprouts', 'Soft egg'], toppings: ['scallion', 'scallion', 'lime', 'sprouts', 'egg', 'herbs'],
    ingredients: 'Wheat noodles (wheat flour, water, salt), chicken broth, scallion, rapeseed oil, makrut lime leaf, green chilli, lime juice, salt, white pepper.', allergens: 'Wheat', grams: 114, kcal: 389, protein: 13, salt: 4.2 },
  { id: 'shiitake-shoyu', name: 'Smoked shiitake shoyu', lines: ['Smoked', 'shiitake', 'shoyu'], price: 380, kind: 'ramen', heat: 0, vegan: true, ground: '#ff8f1f', on: INK, pack: '#fff1dc', print: '#6b2410', accent: '#ff8f1f', cut: 'Wavy', broth: '#5c2408', oil: '#c9731f',
    says: 'Soy broth built on mushrooms smoked over cherry wood, and no animals at all.', inside: ['Wavy noodles', 'Shiitake and soy paste', 'Smoked oil', 'Dried mushroom'], add: ['Fried tofu', 'Bamboo shoots', 'Nori'], toppings: ['shiitake', 'tofu', 'nori', 'bamboo', 'scallion'],
    ingredients: 'Wheat noodles (wheat flour, water, salt), soy sauce (soybean, wheat), shiitake, kombu, rapeseed oil, ginger, cane sugar, dried scallion.', allergens: 'Wheat, soy', grams: 119, kcal: 402, protein: 12, salt: 4.7 },
]
export const WARES: Ware[] = [
  { id: 'bowl', name: 'The deep bowl', price: 2400, kind: 'ware', ground: '#ffffff', on: INK, says: 'Glazed stoneware with a line inside at 450 ml, so you never need a measuring jug.', facts: [['Holds', '1.1 litres'], ['Across', '19 cm'], ['Made of', 'Stoneware'], ['Care', 'Dishwasher and microwave safe']] },
  { id: 'chopsticks', name: 'Grippy chopsticks', price: 900, kind: 'ware', ground: '#ff9db5', on: INK, says: 'Lacquered beech with ridged tips. Noodles stay put.', facts: [['Length', '23 cm'], ['Made of', 'Beech, food-safe lacquer'], ['Pairs', '2'], ['Care', 'Hand wash']] },
]
export const PRODUCTS: Product[] = [...PACKS, ...WARES]
const byId = new Map(PRODUCTS.map(p => [p.id, p]))
export const product = (id: string) => byId.get(id)
export const pack = (id: string) => { const p = byId.get(id); return p?.kind === 'ramen' ? p : undefined }
export const HEAT = ['Mild', 'Warm', 'Hot', 'Very hot'] as const

export const FILTERS = [['all', 'Everything'], ['mild', 'Mild'], ['hot', 'Hot'], ['vegan', 'Vegan'], ['table', 'Tableware']] as const
export type Filter = (typeof FILTERS)[number][0]
export const isFilter = (s: string): s is Filter => FILTERS.some(f => f[0] === s)
export function matches(p: Product, f: Filter) {
  if (f === 'all') return true
  if (p.kind === 'ware') return f === 'table'
  return f === 'mild' ? p.heat <= 1 : f === 'hot' ? p.heat >= 2 : f === 'vegan' ? p.vegan : false
}

export type Cart = Record<string, number>
export const MOST = 24, BOX = 12
export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`
/** Reads a cart that came from outside (saved or typed). Anything unknown or silly is dropped. */
export function cleanCart(raw: unknown): Cart {
  const out: Cart = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, n] of Object.entries(raw)) if (byId.has(id) && typeof n === 'number' && Number.isInteger(n) && n > 0) out[id] = Math.min(MOST, n)
  return out
}
export function setQty(cart: Cart, id: string, n: number): Cart {
  if (!byId.has(id) || !Number.isFinite(n)) return cart
  const next = { ...cart }, q = Math.max(0, Math.min(MOST, Math.round(n)))
  if (q) next[id] = q; else delete next[id]
  return next
}
/** Adds several things at once, each up to the most. */
export const addAll = (cart: Cart, more: Cart): Cart => Object.entries(more).reduce((c, [id, n]) => setQty(c, id, (c[id] ?? 0) + n), cart)
/** How many more of one thing still fit in the cart. */
export const room = (cart: Cart, id: string) => Math.max(0, MOST - (cart[id] ?? 0))
export const count = (c: Cart) => Object.values(c).reduce((a, b) => a + b, 0)
export const packCount = (c: Cart) => PACKS.reduce((n, p) => n + (c[p.id] ?? 0), 0)
/** Tops the cart up to a full dozen, always adding the flavour there is least of. */
export function fillBox(c: Cart): Cart {
  const next = { ...c }
  for (let left = (BOX - (packCount(c) % BOX)) % BOX || (packCount(c) ? 0 : BOX); left > 0; left--) {
    const p = PACKS.filter(p => (next[p.id] ?? 0) < MOST).sort((a, b) => (next[a.id] ?? 0) - (next[b.id] ?? 0))[0]
    if (!p) break
    next[p.id] = (next[p.id] ?? 0) + 1
  }
  return next
}
export type Speed = 'standard' | 'express'
export function totals(c: Cart, speed: Speed = 'standard') {
  const goods = PRODUCTS.reduce((n, p) => n + p.price * (c[p.id] ?? 0), 0), free = packCount(c) >= BOX
  const delivery = !goods ? 0 : speed === 'express' ? (free ? 500 : 990) : free ? 0 : 490
  return { goods, delivery, total: goods + delivery, free, short: Math.max(0, BOX - packCount(c)) }
}

export interface Address { name: string; email: string; street: string; city: string; postcode: string; country: string }
export const COUNTRIES = ['Australia', 'Canada', 'France', 'Germany', 'Japan', 'Singapore', 'United Kingdom', 'United States', 'Vietnam']
export const SAMPLE: Address = { name: 'Sam Rivera', email: 'sam@example.com', street: '12 Kettle Lane', city: 'Bristol', postcode: 'BS1 4DJ', country: 'United Kingdom' }
export function checkAddress(a: Address) {
  const e: Partial<Record<keyof Address, string>> = {}
  if (a.name.trim().length < 2) e.name = 'Enter the name for the parcel'
  const email = a.email.trim(), at = email.lastIndexOf('@'), local = email.slice(0, at), domain = email.slice(at + 1)
  // In an unquoted name dots separate nonempty parts. Quoted names can contain separators and escapes.
  const atom = /^[^\s\x00-\x1f\x7f()<>@,;:\\"\[\]]+$/u
  const quoted = /^"(?:[^"\\\x00-\x1f\x7f]|\\[^\x00-\x1f\x7f])+"$/u
  const validName = quoted.test(local) || local.split('.').every(part => atom.test(part))
  const label = /^[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?$/u
  const parts = domain.split('.')
  if (at < 1 || !validName || parts.length < 2 || parts.at(-1)!.length < 2 || !parts.every(part => label.test(part))) e.email = 'Enter an email like name@example.com'
  if (a.street.trim().length < 4) e.street = 'Enter a street and number'
  if (!a.city.trim()) e.city = 'Enter a town or city'
  if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(a.postcode.trim())) e.postcode = 'Enter a postcode, such as BS1 4DJ'
  if (!COUNTRIES.includes(a.country)) e.country = 'Choose a country'
  return e
}
/** What is kept after ordering: never a name, address or email. */
export interface Order { number: string; items: Cart; speed: Speed; total: number; placed: number }
export function makeOrder(items: Cart, speed: Speed, now: number, random: number): Order {
  return { number: `HUP-${String(Math.floor(random * 9000) + 1000)}`, items, speed, total: totals(items, speed).total, placed: now }
}
export function cleanOrder(raw: unknown): Order | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Order, items = cleanCart(o.items)
  if (typeof o.number !== 'string' || !/^HUP-\d{4}$/.test(o.number) || !count(items) || !Number.isFinite(o.placed) || Math.abs(o.placed) > 8e15) return null
  const speed: Speed = o.speed === 'express' ? 'express' : 'standard'
  return { number: o.number, items, speed, total: totals(items, speed).total, placed: o.placed }
}
export function arrives(o: Order) { const d = new Date(o.placed); let n = o.speed === 'express' ? 2 : 5; while (n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n-- } return d }
