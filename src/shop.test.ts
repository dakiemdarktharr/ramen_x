import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addAll, arrives, BOX, checkAddress, cleanCart, cleanOrder, COUNTRIES, count, fillBox, FILTERS, makeOrder, matches, MOST, packCount, PACKS, PRODUCTS, room, SAMPLE, setQty, totals } from './shop.ts'

test('every product is complete and every filter finds something', () => {
  assert.equal(new Set(PRODUCTS.map(p => p.id)).size, PRODUCTS.length)
  for (const p of PRODUCTS) assert.ok(p.price > 0 && Number.isInteger(p.price) && p.says && p.name)
  for (const [f] of FILTERS) assert.ok(PRODUCTS.some(p => matches(p, f)), f)
})
test('allergens named on the pack match the ingredients', () => {
  const sign: [RegExp, string][] = [[/wheat/i, 'wheat'], [/soy/i, 'soy'], [/milk|butter/i, 'milk'], [/sesame/i, 'sesame'], [/\begg\b/i, 'egg'], [/shrimp|crab/i, 'crustaceans'], [/anchovy|fish sauce/i, 'fish']]
  for (const p of PACKS) for (const [r, a] of sign) assert.equal(p.allergens.toLowerCase().split(', ').includes(a), r.test(p.ingredients), `${p.id}: ${a}`)
})
test('no flavour sold as vegan contains anything from an animal', () => { for (const p of PACKS) if (p.vegan) assert.doesNotMatch(p.ingredients, /pork|beef|chicken|crab|shrimp|anchovy|milk|butter|\begg\b/i) })
test('a damaged saved cart is cleaned', () => {
  assert.deepEqual(cleanCart({ 'burnt-garlic': 2, nope: 4, bowl: -1, chopsticks: 1.5, 'crab-tomato': 1e9, __proto__: 3 }), { 'burnt-garlic': 2, 'crab-tomato': MOST })
  for (const bad of [null, 'x', [1], 7, undefined]) assert.deepEqual(cleanCart(bad), {})
})
test('quantities stay between 0 and the most', () => {
  assert.deepEqual(setQty({}, 'bowl', 99), { bowl: MOST }); assert.deepEqual(setQty({ bowl: 1 }, 'bowl', 0), {}); assert.deepEqual(setQty({ bowl: 1 }, 'bowl', NaN), { bowl: 1 }); assert.deepEqual(setQty({}, 'x', 1), {})
})
test('delivery is free from twelve packs, and tableware does not count', () => {
  assert.equal(totals({}).total, 0); assert.equal(totals({ bowl: 12 }).delivery, 490); assert.equal(totals({ 'burnt-garlic': 11 }).short, 1)
  const t = totals({ 'burnt-garlic': 12 }); assert.equal(t.delivery, 0); assert.equal(t.total, 4680); assert.equal(totals({ 'burnt-garlic': 12 }, 'express').delivery, 500)
})
test('filling the box always ends on a full dozen', () => {
  assert.deepEqual(Object.values(fillBox({})), [2, 2, 2, 2, 2, 2])
  for (let n = 1; n <= 24; n++) assert.equal(packCount(fillBox({ 'burnt-garlic': n })) % BOX, 0)
})
test('checkout rejects unquoted separators, empty dot segments and control characters before @', () => {
  for (const local of ['sam,other', 'sam:other', 'a@b', 'a b', 'sam;other', 'a(b)', 'a<b>', 'a[b]', 'a"b', 'a\\b', 'a\u0000b', '.start', 'end.', 'a..b']) {
    assert.ok(checkAddress({ ...SAMPLE, email: local + '@example.com' }).email, local)
  }
})
test('email aliases, punctuation, quoted separators and international names still work', () => {
  for (const email of ["o'neil+promo@shop-2.example.co.uk", 'sam.dev_test@example.com', 'a!#$%&\'*+-/=?^_`{|}~@example.com', '"sam,other"@example.com', '"sam:other"@example.com', 'mì@vídụ.vn', '"sam@other"@example.com']) {
    assert.equal(checkAddress({ ...SAMPLE, email }).email, undefined, email)
  }
})
test('email domains cannot include URL paths or ports', () => {
  for (const email of ['sam@demo.test/path', 'sam@example.com:8080']) assert.ok(checkAddress({ ...SAMPLE, email }).email)
  assert.equal(checkAddress({ ...SAMPLE, email: 'sam+demo@shop-2.example.co.uk' }).email, undefined)
})
test('the address check names each problem', () => {
  assert.deepEqual(checkAddress(SAMPLE), {}); assert.equal(Object.keys(checkAddress({ name: '', email: 'a@b', street: '', city: ' ', postcode: '<b>', country: 'Mars' })).length, 6)
  for (const c of ['10115', 'SW1A 1AA', '100-0001', '700000', 'K1A 0B1']) assert.equal(checkAddress({ ...SAMPLE, postcode: c }).postcode, undefined); assert.ok(COUNTRIES.includes('Vietnam'))
})
test('an order keeps no personal details and its price is worked out again when loaded', () => {
  const o = makeOrder({ 'burnt-garlic': 2 }, 'standard', Date.UTC(2026, 0, 2, 12), 0.5); assert.deepEqual(Object.keys(o).sort(), ['items', 'number', 'placed', 'speed', 'total'])
  assert.equal(cleanOrder({ ...o, total: 1 })!.total, o.total); assert.equal(cleanOrder({ ...o, number: '<img>' }), null); assert.equal(cleanOrder({ ...o, items: {} }), null); assert.equal(count(o.items), 2)
})
test('a damaged order number cannot stop the shop opening', () => {
  const order = makeOrder({ bowl: 1 }, 'standard', 12345, 0.5)
  assert.equal(cleanOrder({ ...order, number: { toString: null } }), null)
  assert.equal(cleanOrder({ ...order, number: [order.number] }), null)
})
test('delivery days skip weekends', () => { const d = arrives(makeOrder({ bowl: 1 }, 'express', new Date(2026, 0, 2, 12).getTime(), 0)); assert.equal(d.getDay(), 2) })
test('adding several things stops at the most of each and leaves the first cart alone', () => {
  const c = { 'burnt-garlic': 23, bowl: 1 }; assert.deepEqual(addAll(c, { 'burnt-garlic': 2, 'crab-tomato': 2, nope: 1 }), { 'burnt-garlic': MOST, bowl: 1, 'crab-tomato': 2 }); assert.deepEqual(c, { 'burnt-garlic': 23, bowl: 1 })
  assert.equal(room(c, 'burnt-garlic'), 1); assert.equal(room(c, 'crab-tomato'), MOST); assert.equal(room({ bowl: MOST }, 'bowl'), 0)
})