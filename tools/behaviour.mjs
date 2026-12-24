// node tools/behaviour.mjs [url]  uses the shop the way people do and stops at the first thing that is wrong
import { launch } from './shot.mjs'
const base = process.argv[2] ?? 'http://localhost:5195/', b = await launch(); let n = 0, bad = 0
const ok = (t, name, extra = '') => { n++; if (!t) { bad++; console.log('  FAILED', name, extra) } }
const open = async (hash = '', o = {}, seed) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }), p = await c.newPage(); p.bad = []
  p.on('console', m => /error|warning/.test(m.type()) && p.bad.push(m.text().slice(0, 200))); p.on('pageerror', e => p.bad.push(e.message)); p.on('request', r => { if (!/^(data|blob|file):/.test(r.url()) && !r.url().startsWith(base.split('?')[0]) && !base.startsWith('http')) p.bad.push('asked for ' + r.url()) })
  if (seed) await p.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage[k] = s[k] } }, seed)
  await p.goto(base + (o.query ?? '') + hash); await p.waitForFunction(() => !document.querySelector('.shell[inert]'), null, { timeout: 15000 }); await p.waitForTimeout(900); return p
}
const text = (p, s) => p.locator(s).first().innerText(), cartN = p => text(p, '.cartlink b'), h1 = p => text(p, 'main h1')
const press = async (p, s) => { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 5 }); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150) }
const settle = p => p.waitForTimeout(1150)
const end = async (p, name) => { ok(!p.bad.length, `${name}: clean console`, p.bad.join(' | ')); await p.context().close(); console.log('done', name) }
const parts = {
  async 'buying with only a mouse'() {
    const p = await open(); await press(p, '.flavours button:nth-child(3)'); await settle(p); ok(/Crab/.test(await text(p, '.pick .name')), 'flavour changes'); await press(p, '.pick .loud'); await p.waitForTimeout(900); ok(await cartN(p) === '1', 'hero adds')
    await press(p, 'nav.pill a:nth-child(1)'); await settle(p); ok(await h1(p) === 'Shop', 'shop opens'); await press(p, '[data-cell=scallion-lime] .add'); ok(await cartN(p) === '2', 'wall adds'); ok(/shop$/.test(p.url()), 'adding does not leave the shop')
    await press(p, '[data-cell=lemongrass-beef] .spot'); await settle(p); ok(/Lemongrass/.test(await h1(p)), 'whole block opens the product'); await press(p, '.qty button:last-child'); await press(p, '.qty button:last-child'); ok(/\$12\.60/.test(await text(p, '.act .loud')), 'price follows how many'); await press(p, '.act .loud'); ok(await cartN(p) === '5', 'adds three')
    const r = await p.locator('.turn').boundingBox(); await p.mouse.move(r.x + 200, r.y + 200); await p.mouse.down(); await p.mouse.move(r.x + 330, r.y + 210, { steps: 6 }); await p.mouse.up()
    await press(p, '.cartlink'); await settle(p); ok(/Your cart/.test(await h1(p)), 'cart opens'); ok(await p.locator('.lines li').count() === 3, 'three lines'); await press(p, '.lines li:first-child .remove'); ok(await p.locator('.lines li').count() === 2, 'line removed')
    await press(p, '.fill .quiet'); ok(/free/i.test(await text(p, '.fill')), 'box filled'); ok(await cartN(p) === '12', 'a dozen', await cartN(p)); const total = await text(p, '.sums dd.total')
    await press(p, '.cart .loud.wide'); await settle(p); ok(await h1(p) === 'Checkout', 'checkout opens'); await press(p, '.checkout .loud'); ok(await p.locator('.fields em').count() === 6, 'six errors'); ok(await p.evaluate(() => document.activeElement.name === 'name'), 'first error is focused'); ok(await p.evaluate(() => document.activeElement.getBoundingClientRect().top > 80), 'and not under the header')
    await press(p, '.notice .quiet'); ok(await p.locator('.fields em').count() === 0, 'sample fills the form'); await press(p, '.choices label:has-text("Express")'); await press(p, '.checkout .loud'); await settle(p); ok(await h1(p) === 'Order placed', 'order placed'); ok(await cartN(p) === '0', 'cart is empty'); ok(await text(p, '.sums dd.total') !== total, 'express counted')
    ok(await p.evaluate(() => !/rivera|kettle|example|bristol/i.test(JSON.stringify(localStorage))), 'nothing personal is kept'); await p.waitForTimeout(2600); await p.reload(); await p.waitForTimeout(3500); ok(await h1(p) === 'Order placed', 'order survives a refresh'); await p.goBack(); await p.waitForTimeout(1500); ok(!/Checkout/.test(await h1(p)), 'back does not return to a paid checkout', await h1(p)); await end(p, 'buying with only a mouse')
  },
  async 'pulling noodles and quick changes'() {
    const p = await open(); await p.waitForTimeout(1500); await p.mouse.move(300, 300, { steps: 3 }); ok(await p.locator('.word.near').count() === 1, 'grab hand over the noodles'); await p.mouse.down(); await p.mouse.move(100, 200, { steps: 6 }); ok(await p.evaluate(() => document.documentElement.classList.contains('pulling')), 'pulling'); await p.mouse.up(); ok(await p.evaluate(() => !document.documentElement.classList.contains('pulling')), 'let go')
    for (let i = 6; i; i--) { await p.locator('.flavours button').nth(i - 1).click(); await p.waitForTimeout(60) } await settle(p); ok(/Burnt/.test(await text(p, '.pick .name')), 'last flavour wins')
    for (const s of [1, 2, 3, 1, 2]) { await p.locator(`nav.pill a:nth-child(${s})`).click(); await p.waitForTimeout(110) } await p.waitForTimeout(2600); ok(/Boil/.test(await h1(p)), 'fast page changes end on the last one', await h1(p)); ok(await p.locator('.curtain:not([hidden])').count() === 0, 'curtain is gone'); await end(p, 'pulling noodles and quick changes')
  },
  async 'keyboard and history'() {
    const p = await open(); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.className === 'skip'), 'skip link first'); await p.keyboard.press('Enter'); await p.focus('.flavours [aria-checked=true]'); await p.keyboard.press('ArrowRight'); ok(/Lemongrass/.test(await text(p, '.pick .name')), 'arrows change flavour')
    await p.focus('nav.pill a'); await p.keyboard.press('Enter'); await settle(p); await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(200); await p.focus('[data-cell=scallion-lime] a'); await p.keyboard.press('Enter'); await settle(p); ok(await p.evaluate(() => scrollY) === 0, 'new page starts at the top'); await p.goBack(); await settle(p); ok(Math.abs(await p.evaluate(() => scrollY) - 500) < 160, 'back returns to the same place', await p.evaluate(() => scrollY)); await p.goForward(); await settle(p); ok(/Scallion/.test(await h1(p)), 'forward'); await end(p, 'keyboard and history')
  },
  async 'links that are typed or broken'() {
    const p = await open('#/shop/miso-corn-butter'); ok(/Miso/.test(await h1(p)), 'product link'); for (const [h, t] of [['#/shop/%E0%A4%A', /eaten/], ['#/shop/constructor', /eaten/], ['#/cook/bowl', /eaten|Boil/], ['#/checkout', /empty/], ['#/order', /No order/], ['#/shop?show=zzz', /Shop/], ['#/shop?show=vegan', /Shop/], ['#/x/<img src=x onerror=alert(1)>', /eaten/]]) { await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(1300); ok(t.test(await h1(p)), h, await h1(p)) } await end(p, 'links that are typed or broken')
  },
  async 'damaged storage'() {
    const p = await open('#/cart', {}, { 'hup:cart:1': '{"burnt-garlic":"9","bowl":2,"evil":1}', 'hup:order:1': '{{{' }); ok(await cartN(p) === '2', 'only the good line is kept'); await end(p, 'damaged storage')
  },
  async 'cooking'() {
    const p = await open('#/cook'); await press(p, '.cookpage .loud'); await p.waitForTimeout(5600); ok(/2:5\d/.test(await h1(p)), 'clock runs', await h1(p)); await press(p, '.cookpage .loud'); const a = await h1(p); await p.waitForTimeout(1400); ok(a === await h1(p), 'pause holds'); await press(p, '.cookpage .loud'); await press(p, '.cookpage .quiet'); await p.waitForTimeout(2800); ok(/slurp/.test(await h1(p)), 'skip finishes'); await press(p, '.cookpage .loud'); ok(await cartN(p) === '1', 'adds what was cooked'); await press(p, '.cookpage .quiet'); ok(/Boil/.test(await h1(p)), 'starts again'); await end(p, 'cooking')
  },
  async 'scrolling never plays backwards'() {
    const p = await open(); const done = () => p.locator('.story li.done').count(); for (let i = 0; i < 16; i++) { await p.mouse.wheel(0, 170); await p.waitForTimeout(90) } await p.waitForTimeout(8500); const a = await done(); ok(a === 4, 'the bowl is finished', a); for (let i = 0; i < 16; i++) { await p.mouse.wheel(0, -170); await p.waitForTimeout(40) } ok(await done() === 4, 'still finished after scrolling up'); await end(p, 'scrolling never plays backwards')
  },
  async 'no 3D, calm and small screens'() {
    const f = await open('#/', { query: '?flat' }); ok(await f.evaluate(() => document.documentElement.classList.contains('flat') && [...document.querySelectorAll('.still')].filter(i => i.getBoundingClientRect().height > 20).length > 6), 'still pictures'); await f.evaluate(() => { location.hash = '#/cart' }); await settle(f); await f.click('.cart .quiet'); ok(await cartN(f) === '12', 'shop works flat'); await end(f, 'flat')
    const c = await open('#/', { reducedMotion: 'reduce' }); await c.click('.pick .loud'); await c.click('.cartlink'); await c.waitForTimeout(300); ok(/Your cart/.test(await h1(c)), 'calm pages change at once'); await end(c, 'calm')
    const p = await open('#/', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); for (const w of [320, 360, 390, 600, 768, 1024, 1280]) for (const h of ['#/', '#/shop', '#/shop/lemongrass-beef', '#/cook', '#/cart', '#/checkout', '#/about']) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(60); await p.waitForFunction(() => document.querySelector('.curtain').hidden); const o = await p.evaluate(() => { const r = [...document.querySelectorAll('main a, main button, main h1, main h2, header a')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1) }).map(e => e.textContent.slice(0, 20)); return [document.documentElement.scrollWidth - innerWidth, r.join()] }); ok(o[0] <= 0 && !o[1], `fits ${w} ${h}`, o) } await end(p, 'small')
  },
}
const names = Object.keys(parts), only = process.argv[3]; const run = async k => { try { await parts[k]() } catch (e) { bad++; console.log('  STOPPED', k, e.message.slice(0, 300)) } }
const list = names.filter(k => !only || k.includes(only)), lane = async () => { while (list.length) await run(list.shift()) }
await Promise.all([lane(), lane(), lane()]); await b.close(); console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0)
