// node tools/behaviour.mjs [url] [part of a scenario name]...  uses the shop the way people do and counts what was checked
// LANES sets how many scenarios run at once. Exit code: 0 passed, 1 not passed, 2 nothing was run because the address or a name is wrong.
import { AsyncLocalStorage } from 'node:async_hooks'
import { choose, entryBytes, EXIT, run, summarise } from './gate.mjs'
import { launch } from './shot.mjs'
const [base = 'http://localhost:5195/', ...selectors] = process.argv.slice(2), browser = new AsyncLocalStorage()
const open = async (hash = '', o = {}, seed) => {
  const c = await browser.getStore().newContext({ viewport: { width: 1440, height: 900 }, ...o }), p = await c.newPage(); p.bad = []
  p.on('console', m => /error|warning/.test(m.type()) && p.bad.push(m.text().slice(0, 200))); p.on('pageerror', e => p.bad.push(e.message)); p.on('request', r => { if (!/^(data|blob|file):/.test(r.url()) && !r.url().startsWith(base.split('?')[0]) && !base.startsWith('http')) p.bad.push('asked for ' + r.url()) })
  if (o.init) await p.addInitScript(o.init)
  if (seed) await p.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage[k] = s[k] } }, seed)
  await p.goto(base + (o.query ?? '') + hash); await p.waitForFunction(() => !document.querySelector('.shell[inert]'), null, { timeout: 15000 }); await p.waitForTimeout(900); return p
}
const text = (p, s) => p.locator(s).first().innerText(), cartN = p => text(p, '.cartlink b'), h1 = p => text(p, 'main h1')
const press = async (p, s) => { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 5 }); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150) }
/** Moves with the Tab key alone until the wanted thing has the focus. */
const tabTo = async (p, s, most = 40) => { for (let i = 0; i < most; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(s => !!document.activeElement?.matches(s), s)) return true } return false }
/** Buys what is in the cart, starting on the cart page, with made-up details. */
const checkOut = async (ok, p, how) => {
  await p.click('.cart .loud.wide'); await p.waitForFunction(() => document.querySelector('main h1').innerText === 'Checkout', null, { timeout: 5000 }); await p.click('.checkout .loud'); ok(await p.locator('.fields em').count() === 6, `${how}: an empty form is refused`)
  await p.click('.notice .quiet'); const total = await text(p, '.sums dd.total'); await p.click('.checkout .loud'); await settle(p); ok(await h1(p) === 'Order placed', `${how}: order placed`, await h1(p)); ok(await text(p, '.sums dd.total') === total, `${how}: the order costs what the checkout said`, total); ok(await cartN(p) === '0', `${how}: cart is empty afterwards`)
}
/** Gives a page change its usual time, and a slow computer as long as the change is still on the screen. */
const settle = async p => { await p.waitForTimeout(1150); await p.waitForFunction(() => document.querySelector('.curtain').hidden && !document.querySelector('main.leaving'), null, { timeout: 15000 }) }
/** What a place on the page looks like, as a small grid of colours, once it has stopped moving. */
const look = async (p, s) => { const png = (await (typeof s === 'string' ? p.locator(s).first().screenshot() : p.screenshot({ clip: s }))).toString('base64'); return p.evaluate(async b => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 24; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 24, 24); return [...x.getImageData(0, 0, 24, 24).data] }, png) }
/** The difference between two looks: 0 is the same, 255 is black against white. */
const apart = (a, b) => Math.round(a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length * 1.333 * 10) / 10
const atRest = async (p, s) => { let was = await look(p, s); for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); const now = await look(p, s); if (apart(was, now) < 0.2) return now; was = now } throw new Error(`${s} never came to rest`) }
/** How much of the upper half, where the name stands above the bowl, has the colour of noodles. */
const noodles = a => { let n = 0; for (let i = 0; i < a.length / 2; i += 4) if (a[i] > 215 && a[i + 1] > 110 && a[i + 2] < 150) n++; return n }
const models = p => p.waitForFunction(() => document.documentElement.dataset.models === 'on', null, { timeout: 60000 })
const end = async (ok, p, name) => { ok(!p.bad.length, `${name}: clean console`, p.bad.join(' | ')); await p.context().close() }
// Hold model time inside a movement, even on a slow graphics card. Browser frames still run normally.
const motionProbe = () => {
  const raf = window.requestAnimationFrame.bind(window), gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
  window.draws = 0
  gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
  window.requestAnimationFrame = fn => raf(t => fn(window.modelTime ?? t))
  window.afterFrames = async n => {
    for (let i = 0; i < n; i++) await new Promise(raf)
    return window.draws
  }
}
const interrupt = async (ok, p, label) => {
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const counts = await p.evaluate(async () => [await window.afterFrames(3), await window.afterFrames(5)])
  ok(counts[0] > 0 && counts[0] === counts[1], label + ' comes to rest on reduction', counts)
}
const parts = {
  async 'buying with only a mouse'(ok) {
    const p = await open(); await press(p, '.flavours button:nth-child(3)'); await settle(p); ok(/Crab/.test(await text(p, '.pick .name')), 'flavour changes'); await press(p, '.pick .loud'); await p.waitForTimeout(900); ok(await cartN(p) === '1', 'hero adds')
    await press(p, 'nav.pill a:nth-child(1)'); await settle(p); ok(await h1(p) === 'Shop', 'shop opens'); await press(p, '[data-cell=scallion-lime] .add'); ok(await cartN(p) === '2', 'wall adds'); ok(/shop$/.test(p.url()), 'adding does not leave the shop')
    await press(p, '[data-cell=lemongrass-beef] .spot'); await settle(p); ok(/Lemongrass/.test(await h1(p)), 'whole block opens the product'); await press(p, '.qty button:last-child'); await press(p, '.qty button:last-child'); ok(/\$12\.60/.test(await text(p, '.act .loud')), 'price follows how many'); await press(p, '.act .loud'); ok(await cartN(p) === '5', 'adds three')
    const r = await p.locator('.turn').boundingBox(); await p.mouse.move(r.x + 200, r.y + 200); await p.mouse.down(); await p.mouse.move(r.x + 330, r.y + 210, { steps: 6 }); await p.mouse.up()
    await press(p, '.cartlink'); await settle(p); ok(/Your cart/.test(await h1(p)), 'cart opens'); ok(await p.locator('.lines li').count() === 3, 'three lines'); await press(p, '.lines li:first-child .remove'); ok(await p.locator('.lines li').count() === 2, 'line removed')
    await press(p, '.fill .quiet'); ok(/free/i.test(await text(p, '.fill')), 'box filled'); ok(await cartN(p) === '12', 'a dozen', await cartN(p)); const total = await text(p, '.sums dd.total')
    await press(p, '.cart .loud.wide'); await settle(p); ok(await h1(p) === 'Checkout', 'checkout opens'); await press(p, '.checkout .loud'); ok(await p.locator('.fields em').count() === 6, 'six errors'); ok(await p.evaluate(() => document.activeElement.name === 'name'), 'first error is focused'); ok(await p.evaluate(() => document.activeElement.getBoundingClientRect().top > 80), 'and not under the header')
    await press(p, '.notice .quiet'); ok(await p.locator('.fields em').count() === 0, 'sample fills the form'); await press(p, '.choices label:has-text("Express")'); await press(p, '.checkout .loud'); await settle(p); ok(await h1(p) === 'Order placed', 'order placed'); ok(await cartN(p) === '0', 'cart is empty'); ok(await text(p, '.sums dd.total') !== total, 'express counted')
    ok(await p.evaluate(() => !/rivera|kettle|example|bristol/i.test(JSON.stringify(localStorage))), 'nothing personal is kept'); await p.waitForTimeout(2600); await p.reload(); await p.waitForTimeout(3500); ok(await h1(p) === 'Order placed', 'order survives a refresh'); await p.goBack(); await p.waitForTimeout(1500); ok(!/Checkout/.test(await h1(p)), 'back does not return to a paid checkout', await h1(p)); await end(ok, p, 'buying with only a mouse')
  },
  async 'pulling noodles and quick changes'(ok) {
    const p = await open(); await p.waitForTimeout(1500); await p.mouse.move(300, 300, { steps: 3 }); ok(await p.locator('.word.near').count() === 1, 'grab hand over the noodles'); await p.mouse.down(); await p.mouse.move(100, 200, { steps: 6 }); ok(await p.evaluate(() => document.documentElement.classList.contains('pulling')), 'pulling'); await p.mouse.up(); ok(await p.evaluate(() => !document.documentElement.classList.contains('pulling')), 'let go')
    for (let i = 6; i; i--) { await p.locator('.flavours button').nth(i - 1).click(); await p.waitForTimeout(60) } await settle(p); ok(/Burnt/.test(await text(p, '.pick .name')), 'last flavour wins')
    for (const s of [1, 2, 3, 1, 2]) { await p.locator(`nav.pill a:nth-child(${s})`).click(); await p.waitForTimeout(110) } await p.waitForTimeout(1450); await settle(p); ok(/Boil/.test(await h1(p)), 'fast page changes end on the last one', await h1(p)); ok(await p.locator('.curtain:not([hidden])').count() === 0, 'curtain is gone'); await end(ok, p, 'pulling noodles and quick changes')
  },
  async 'keyboard and history'(ok) {
    const p = await open(); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.className === 'skip'), 'skip link first'); await p.keyboard.press('Enter'); await p.focus('.flavours [aria-checked=true]'); await p.keyboard.press('ArrowRight'); ok(/Lemongrass/.test(await text(p, '.pick .name')), 'arrows change flavour')
    await p.focus('nav.pill a'); await p.keyboard.press('Enter'); await settle(p); await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(200); await p.focus('[data-cell=scallion-lime] a'); await p.keyboard.press('Enter'); await settle(p); ok(await p.evaluate(() => scrollY) === 0, 'new page starts at the top'); await p.goBack(); await settle(p); ok(Math.abs(await p.evaluate(() => scrollY) - 500) < 160, 'back returns to the same place', await p.evaluate(() => scrollY)); await p.goForward(); await settle(p); ok(/Scallion/.test(await h1(p)), 'forward')
    const y = () => p.evaluate(() => scrollY); await p.click('nav.pill a'); await settle(p); ok(await h1(p) === 'Shop' && await y() === 0, 'a link to a page seen before starts at its top', await y()); await p.click('nav.pill a'); await p.evaluate(() => scrollTo(0, 300)); await p.waitForTimeout(100); await p.click('nav.pill a:nth-child(3)'); await settle(p); await p.goBack(); await settle(p); ok(Math.abs(await y() - 300) < 5, 'back finds the later visit where it was left', await y())
    await p.goBack(); await settle(p); await p.goBack(); await settle(p); ok(await h1(p) === 'Shop' && Math.abs(await y() - 500) < 160, 'and the earlier visit where that was left', await y()); await end(ok, p, 'keyboard and history')
  },
  async 'keyboard focus is never lost'(ok) {
    const p = await open('#/cook', { query: '?flat' }, { 'hup:cart:1': '{"burnt-garlic":3,"crab-tomato":23,"bowl":1}' }), on = () => p.evaluate(() => { const e = document.activeElement; return e === document.body ? 'nothing' : e.getAttribute('aria-label') ?? e.innerText }), enter = async s => { await p.focus(s); await p.keyboard.press('Enter'); await p.waitForTimeout(150) }
    await enter('.cookpage .loud'); await p.waitForSelector('.time'); ok(/^\d:\d\d$/.test(await on()), 'starting the timer', await on()); await p.keyboard.press('Tab'); ok(await on() === 'Pause', 'the next Tab reaches Pause', await on()); await enter('.cookpage .quiet'); ok(/slurp/.test(await on()), 'skipping the wait', await on())
    await p.evaluate(() => { location.hash = '#/cart' }); await settle(p); await enter('.lines li:first-child .remove'); ok(await on() === 'Remove Crab and tomato', 'removing a line moves on to the next one', await on()); await enter('.lines li:first-child .qty button:last-child'); ok(await cartN(p) === '25' && await on() === 'One more', 'reaching the most', await on()); await p.keyboard.press('Enter'); ok(await cartN(p) === '25', 'and no further', await cartN(p))
    await enter('.lines li:last-child .remove'); ok(await on() === 'Remove Crab and tomato', 'removing the last line moves to the one before', await on()); await enter('.remove'); ok(await on() === 'Pick a flavour', 'emptying the cart', await on()); await enter('.cart .quiet'); ok(/^Check out/.test(await on()), 'adding two of each', await on()); await end(ok, p, 'focus')
  },
  async 'buying with only the keyboard'(ok) {
    const p = await open(), focused = () => p.evaluate(() => document.activeElement.name), type = async (name, v) => { await p.keyboard.press('Tab'); ok(await focused() === name, `tab reaches ${name}`, await focused()); await p.keyboard.type(v) }
    ok(await tabTo(p, '.pick .loud'), 'tab reaches the add button'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(await cartN(p) === '1', 'Enter adds'); await p.keyboard.press('Space'); await p.waitForTimeout(300); ok(await cartN(p) === '2', 'Space adds')
    await p.focus('.cartlink'); await p.keyboard.press('Enter'); await settle(p); ok(/Your cart/.test(await h1(p)), 'cart opens'); ok(await tabTo(p, '.qty button:last-child'), 'tab reaches one more'); await p.keyboard.press('Enter'); ok(await cartN(p) === '3', 'one more')
    ok(await tabTo(p, '.cart .loud.wide'), 'tab reaches check out'); await p.keyboard.press('Enter'); await settle(p); ok(await h1(p) === 'Checkout', 'checkout opens'); ok(await tabTo(p, '.notice .quiet'), 'tab reaches the form')
    await type('name', 'Test Person'); await p.keyboard.press('Enter'); ok(await p.locator('.fields em').count() === 5, 'Enter in a half-filled form shows five errors', await p.locator('.fields em').count()); ok(await focused() === 'email', 'the first error is focused', await focused()); await p.keyboard.type('test@example.com')
    await type('street', '1 Test Street'); await type('city', 'Testville'); await type('postcode', 'TE1 1ST'); await type('country', 'Vietnam'); ok(await p.locator('[name=country]').inputValue() === 'Vietnam', 'country is chosen by typing'); ok(await p.locator('.fields em').count() === 0, 'every error is cleared')
    await p.keyboard.press('Tab'); await p.keyboard.press('ArrowDown'); ok(await p.evaluate(() => /Express/.test(document.activeElement.closest('label').innerText) && document.activeElement.checked), 'arrows choose express'); const total = await text(p, '.sums dd.total')
    ok(await tabTo(p, '.checkout .loud'), 'tab reaches place order'); await p.keyboard.press('Enter'); await settle(p); ok(await h1(p) === 'Order placed', 'order placed'); ok(await text(p, '.sums dd.total') === total, 'the order costs what the checkout said'); ok(await cartN(p) === '0', 'cart is empty')
    ok(await p.evaluate(() => !/test person|example|testville|te1/i.test(JSON.stringify(localStorage))), 'nothing personal is kept'); await end(ok, p, 'buying with only the keyboard')
  },
  async 'links that are typed or broken'(ok) {
    const p = await open('#/shop/miso-corn-butter'); ok(/Miso/.test(await h1(p)), 'product link'); for (const [h, t] of [['#//bowl', /eaten/], ['#//oops', /eaten/], ['#/shop/%E0%A4%A', /eaten/], ['#/shop/constructor', /eaten/], ['#/cook/bowl', /eaten|Boil/], ['#/checkout', /empty/], ['#/order', /No order/], ['#/shop?show=zzz', /Shop/], ['#/shop?show=vegan', /Shop/], ['#/x/<img src=x onerror=alert(1)>', /eaten/]]) { await p.evaluate(h => { location.hash = h }, h); await settle(p); ok(t.test(await h1(p)), h, await h1(p)) } await end(ok, p, 'links that are typed or broken')
  },
  async 'damaged storage'(ok) {
    const p = await open('#/cart', {}, { 'hup:cart:1': '{"burnt-garlic":"9","bowl":2,"evil":1}', 'hup:order:1': '{{{' }); ok(await cartN(p) === '2', 'only the good line is kept'); await end(ok, p, 'damaged storage')
  },
  async 'cart limits and totals'(ok) {
    const cart = c => ({ 'hup:cart:1': JSON.stringify(c) }), said = p => p.locator('p.hidden').innerText(), dozen = { 'burnt-garlic': 6, 'crab-tomato': 6 }
    let p = await open('#/shop/burnt-garlic', { query: '?flat' }, cart({ 'burnt-garlic': 20 })); for (let i = 0; i < 9 && await p.locator('.qty button:last-child').isEnabled(); i++) await p.click('.qty button:last-child')
    ok(/\$15\.60/.test(await text(p, '.act .loud')), 'only as many as still fit can be chosen', await text(p, '.act .loud')); await p.click('.act .loud'); ok(await cartN(p) === '24', 'and all of them are added', await cartN(p)); await end(ok, p, 'most of one')
    p = await open('', { query: '?flat' }, cart({ 'burnt-garlic': 24, 'crab-tomato': 24 })); await p.click('.dozen .loud'); ok(/^8 packs added\. 56 in/.test(await said(p)), 'says how many packs really went in', await said(p)); await end(ok, p, 'dozen')
    p = await open('#/checkout', { query: '?flat' }, cart(dozen)); await p.click('.choices label:has-text("Express")'); const total = await text(p, '.sums dd.total'); await p.click('.cartlink'); await settle(p); ok(await text(p, '.sums dd.total') === total, 'the cart shows the total of the chosen delivery', await text(p, '.sums dd.total')); await p.click('.cart .loud.wide'); await settle(p); await p.click('.notice .quiet')
    await p.evaluate(async () => { document.querySelector('.checkout .loud').click(); await new Promise(r => setTimeout(r, 30)); location.hash = '#/shop' }); await settle(p); ok(await cartN(p) === '0', 'a placed order empties the cart, even when the visitor leaves at once', await cartN(p)); ok(await p.evaluate(() => !!localStorage['hup:order:1']), 'the order is kept')
    await p.evaluate(() => { localStorage['hup:cart:1'] = '{"bowl":3}'; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) }); await p.waitForTimeout(100); ok(await cartN(p) === '3', 'a page brought back by Back reads the cart again', await cartN(p))
    await p.evaluate(() => { location.hash = '#/checkout' }); await settle(p); ok(await p.locator('[name=speed]').first().isChecked(), 'the next order starts with standard delivery'); ok(await p.locator('[name=email]').inputValue() === '', 'and without the last address'); await end(ok, p, 'totals')
  },
  async 'the box opens and closes'(ok) {
    const seed = { 'hup:cart:1': JSON.stringify({ 'burnt-garlic': 2, 'lemongrass-beef': 2, 'crab-tomato': 2, 'miso-corn-butter': 2, 'scallion-lime': 2, 'shiitake-shoyu': 2 }) }, order = async p => { await p.click('.notice .quiet'); await p.click('.checkout .loud'); await settle(p); await p.waitForTimeout(2600) }, box = '.box .spot'
    let p = await open('#/cart', {}, seed); await models(p); await p.waitForTimeout(1500); const full = await atRest(p, box); await p.click('.cart .loud.wide'); await settle(p); await order(p); const shut = await atRest(p, box); ok(apart(full, shut) > 8, 'the box closes after an order', apart(full, shut))
    await p.click('.cartlink'); await settle(p); await p.click('.cart .quiet'); await p.mouse.move(5, 5); await p.waitForTimeout(1500); const again = await atRest(p, box); ok(apart(full, again) < 3, 'the next box is open and shows its packets', apart(full, again)); await end(ok, p, 'box')
    p = await open('#/checkout', { reducedMotion: 'reduce' }, seed); await models(p); await order(p); const calm = await atRest(p, box); ok(apart(shut, calm) < 3, 'with reduced motion it is closed too', apart(shut, calm)); await end(ok, p, 'calm box')
  },
  async 'the bowl on the first page keeps its steps'(ok) {
    const p = await open(), done = () => p.locator('.story li.done').count(), go = async h => { await p.evaluate(h => { location.hash = h }, h); await settle(p) }; await models(p); await p.waitForTimeout(500); await go('#/about'); await go('#/'); ok(await done() === 0, 'nothing is ticked off before it was scrolled to', await done())
    await p.evaluate(() => { const r = document.querySelector('.story').getBoundingClientRect(); scrollTo(0, r.bottom + scrollY - innerHeight) }); await p.waitForTimeout(400); ok(await done() < 4, 'the bowl is still being made'); await go('#/about'); await go('#/'); await p.evaluate(() => { scrollTo(0, document.querySelector('.story').getBoundingClientRect().top + scrollY + 200) })
    await p.waitForFunction(() => document.querySelectorAll('.story li.done').length === 4, null, { timeout: 45000 }).catch(() => {}); ok(await done() === 4, 'and is finished on the next visit', await done()); await end(ok, p, 'steps')
    const q = await open('#/', { query: '?flat', reducedMotion: 'reduce' })
    const steps = () => q.locator('.story li.done').count()
    ok(await steps() === 0, 'a fresh still story starts at zero')
    await q.evaluate(() => scrollTo(0, document.querySelector('.story').getBoundingClientRect().bottom + scrollY - innerHeight))
    await q.waitForFunction(() => document.querySelectorAll('.story li.done').length === 4)
    await q.evaluate(() => scrollTo(0, 0))
    await q.click('nav.pill a[href="#/about"]'); await q.waitForSelector('.about')
    await q.click('.pill.home'); await q.waitForSelector('.story')
    ok(await steps() === 4, 'the still story also keeps its steps on the next visit', await steps())
    await end(ok, q, 'still steps')
  },
  async 'a small first download'(ok) {
    const c = await browser.getStore().newContext(), p = await c.newPage(), got = []
    p.bad = []; p.on('console', m => /error|warning/.test(m.type()) && p.bad.push(m.text().slice(0, 200))); p.on('response', r => got.push(r))
    const page = await p.request.get(base)
    const paths = await p.evaluate(html => {
      const template = document.createElement('template')
      template.innerHTML = html
      return [...template.content.querySelectorAll('script[src], link[rel="stylesheet"][href], link[rel="modulepreload"][href]')].map(e => e.getAttribute('src') ?? e.getAttribute('href'))
    }, await page.text())
    const named = new Set(paths.map(path => new URL(path, page.url()).href))
    // Hold back pictures and the 3D chunk. Vite's ?import modules only provide the picture URLs.
    let let3D
    const wait = new Promise(r => { let3D = r })
    await c.route(/\/assets\/|\/chunks?\/|\/src\/three\/stage\.ts/, async r => {
      const req = r.request()
      if (!named.has(req.url()) && !(req.resourceType() === 'script' && new URL(req.url()).searchParams.has('import'))) await wait
      await r.continue()
    })
    await p.goto(base, { waitUntil: 'commit' })
    await p.waitForSelector('.loader', { state: 'attached', timeout: 15000 })
    const bytes = await entryBytes(named, got), kb = Math.round(bytes / 1024)
    ok(kb < 400, 'the loading screen needs less than 400 KB of code', `${kb} KB`)
    let3D(); await models(p); ok(true, 'and the models follow'); await end(ok, p, 'first download')
  },
  async 'slow start and lost graphics'(ok) {
    let p = await open(); await models(p); await p.mouse.move(5, 5); await p.waitForTimeout(1200); const good = await atRest(p, '.word'), lose = f => p.evaluate(f => { const x = window.x ??= document.querySelector('.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); x[f]() }, f)
    await lose('loseContext'); await p.waitForTimeout(500); ok(await p.locator('.word .still').isVisible(), 'a still picture stands in when the graphics card gives up'); await lose('restoreContext'); await p.waitForTimeout(1200); const back = await atRest(p, '.word'); ok(apart(good, back) < 2, 'the models come back in the same light', apart(good, back)); await p.context().close()
    p = await open('', { init: () => { const o = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = async function () { await new Promise(r => setTimeout(r, 7000)); return o.call(this) } } }); ok(await p.locator('.word .still').isVisible(), 'still pictures until the models are ready'); await models(p); await p.mouse.move(5, 5); await p.waitForTimeout(1200)
    const late = await atRest(p, '.word'); ok(!await p.locator('.word .still').isVisible(), 'then the models take over'); ok(noodles(late) > 40, 'late noodles still write the name', noodles(late)); await end(ok, p, 'slow start')
  },
  async 'noodle cuts without a mouse'(ok) {
    const spot = '.cuts button:nth-child(2) .spot', p = await open('#/about'); await models(p); await p.evaluate(() => document.querySelector('.cuts').scrollIntoView()); await p.waitForTimeout(800); const dry = await atRest(p, spot); await p.focus('.cuts button:nth-child(1)'); await p.keyboard.press('Tab'); await p.waitForTimeout(1500); const loose = await atRest(p, spot); ok(apart(dry, loose) > 2, 'the noodles loosen on the block that has the focus', apart(dry, loose)); await end(ok, p, 'cuts')
  },
  async 'drawing no more than needed'(ok) {
    const count = () => { const P = WebGL2RenderingContext.prototype, c = window.gpu = { draws: 0, programs: 0, textures: 0, buffers: 0 }, on = (n, k, d = 1) => { const f = P[n]; P[n] = function (...a) { c[k] += d; return f.apply(this, a) } }; on('drawElements', 'draws'); on('drawArrays', 'draws'); on('linkProgram', 'programs'); on('createTexture', 'textures'); on('deleteTexture', 'textures', -1); on('createBuffer', 'buffers'); on('deleteBuffer', 'buffers', -1) }
    const p = await open('#/checkout', { init: count }, { 'hup:cart:1': '{"burnt-garlic":6,"crab-tomato":6}' }), gpu = () => p.evaluate(() => ({ ...window.gpu })), still = async () => { for (let i = 0, n = -1; i < 60; i++) { const { draws } = await gpu(); if (draws === n) return n; n = draws; await p.waitForTimeout(800) } throw new Error('the page never came to rest') }
    await models(p); let n = await still(); ok(n > 0, 'the box is drawn', n); for (let i = 0; i < 20; i++) { await p.mouse.move(200 + i * 9, 300 + i); await p.waitForTimeout(20) } ok((await gpu()).draws === n, 'a pointer that passes by draws nothing', (await gpu()).draws - n)
    await p.focus('[name=street]'); n = await still(); await p.keyboard.type('Kettle', { delay: 40 }); await p.waitForTimeout(200); ok((await gpu()).draws === n, 'typing draws nothing', (await gpu()).draws - n)
    const visit = async () => { for (const h of ['#/about', '#/cart']) { await p.evaluate(h => { location.hash = h }, h); await settle(p) } await still(); const { draws, ...held } = await gpu(); return JSON.stringify(held) }, first = await visit(); await visit(); const last = await visit(); ok(first === last, 'seeing the cart again keeps nothing more on the graphics card', `${first} then ${last}`); await end(ok, p, 'drawing')
    const q = await open('#/', { init: () => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 90) } }), size = () => q.evaluate(() => { const c = document.querySelector('.stage canvas'); return [c.width, c.height, c.clientWidth, c.clientHeight] }); await models(q); const full = await size(); for (let i = 0; i < 14 && (await size())[0] === full[0]; i++) { await q.locator('.flavours button').nth(i % 6).click(); await q.waitForTimeout(700) }
    const less = await size(); ok(less[0] < full[0] * 0.7, 'a computer that draws slowly gets fewer pixels', `${full} then ${less}`); ok(less[2] === full[2] && less[3] === full[3], 'in the same place on the page', `${full} then ${less}`); await end(ok, q, 'slow drawing')
  },
  async 'cooking'(ok) {
    const p = await open('#/cook'); await press(p, '.cookpage .loud'); await p.waitForSelector('.time', { timeout: 30000 }); await p.waitForTimeout(1500); ok(/2:5\d/.test(await h1(p)), 'clock runs', await h1(p)); await press(p, '.cookpage .loud'); const a = await h1(p); await p.waitForTimeout(1400); ok(a === await h1(p), 'pause holds'); await press(p, '.cookpage .loud'); await press(p, '.cookpage .quiet'); await p.waitForTimeout(2800); ok(/slurp/.test(await h1(p)), 'skip finishes'); await press(p, '.cookpage .loud'); ok(await cartN(p) === '1', 'adds what was cooked'); await press(p, '.cookpage .quiet'); ok(/Boil/.test(await h1(p)), 'starts again'); await end(ok, p, 'cooking')
    const q = await open('#/cook', { query: '?flat' }), told = () => q.evaluate(() => window.told.filter(t => /^Ready/.test(t)).length); await q.evaluate(() => { window.told = []; const v = document.querySelector('[role=status].hidden'); new MutationObserver(() => window.told.push(v.textContent)).observe(v, { childList: true, characterData: true, subtree: true }) }); for (let i = 0; i < 2; i++) { await q.click('.cookpage .loud'); await q.waitForSelector('.time'); await q.click('.cookpage .quiet'); await q.click('.cookpage .quiet') } ok(await told() === 2, 'every bowl is announced when it is ready', await told())
    await q.click('.cookpage .loud'); await q.waitForSelector('.time'); const [ran, shown] = await q.evaluate(async () => { const b = document.querySelector('.cookpage .loud'), rest = ms => new Promise(r => setTimeout(r, ms)), at = () => { const [m, s] = document.querySelector('.time').innerText.split(':'); return m * 60 + +s }; b.click(); await rest(100); const from = at(); let ran = 0; for (let i = 0; i < 25; i++) { b.click(); const t = performance.now(); await rest(200); b.click(); ran += performance.now() - t; await rest(20) } return [ran / 1000, from - at()] }); ok(Math.abs(ran - shown) < 1.6, 'many pauses do not make the noodles wait longer', `ran ${ran.toFixed(1)} s, counted ${shown} s`); await end(ok, q, 'pauses')
  },
  async 'scrolling never plays backwards'(ok) {
    const p = await open(); const done = () => p.locator('.story li.done').count(); for (let i = 0; i < 16; i++) { await p.mouse.wheel(0, 170); await p.waitForTimeout(90) } await p.waitForFunction(() => document.querySelectorAll('.story li.done').length === 4, null, { timeout: 60000 }).catch(() => {}); const a = await done(); ok(a === 4, 'the bowl is finished', a); for (let i = 0; i < 16; i++) { await p.mouse.wheel(0, -170); await p.waitForTimeout(40) } ok(await done() === 4, 'still finished after scrolling up'); await end(ok, p, 'scrolling never plays backwards')
  },
  async 'no 3D'(ok) {
    const f = await open('#/', { query: '?flat' }); ok(await f.evaluate(() => document.documentElement.classList.contains('flat') && [...document.querySelectorAll('.still')].filter(i => i.getBoundingClientRect().height > 20).length > 6), 'still pictures'); await f.evaluate(() => { location.hash = '#/cart' }); await settle(f); await f.click('.cart .quiet'); ok(await cartN(f) === '12', 'shop works flat'); await checkOut(ok, f, 'flat'); ok(await f.evaluate(() => document.querySelector('.stage canvas').hidden), 'flat: the 3D canvas stays hidden'); await end(ok, f, 'flat')
  },
  async 'calm'(ok) {
    const c = await open('#/', { reducedMotion: 'reduce' }); await c.click('.pick .loud'); // Under reduced motion a hover colour still changes, in 0.01 ms, and stays in this list until the next frame is drawn.
    const moves = await c.evaluate(() => document.getAnimations().filter(a => a.effect.getComputedTiming().duration > 1).map(a => `${a.transitionProperty ?? a.animationName ?? 'animate()'} on ${a.effect.target.className}`)); ok(!moves.length, 'calm: adding moves nothing', moves.join()); await c.click('.cartlink'); await c.waitForTimeout(300); ok(/Your cart/.test(await h1(c)), 'calm pages change at once'); await checkOut(ok, c, 'calm'); await end(ok, c, 'calm')
  },
  async 'spoken names'(ok) {
    const p = await open('#/', { query: '?flat' }, { 'hup:cart:1': '{"burnt-garlic":2}' }), odd = []; await p.evaluate(() => { window.odd = () => { const plain = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return [...document.querySelectorAll(':is(a, button)[aria-label]')].filter(e => !plain(e.getAttribute('aria-label')).includes(plain(e.innerText))).map(e => `${e.innerText} is called ${e.getAttribute('aria-label')}`) } })
    for (const h of ['#/', '#/shop', '#/shop/lemongrass-beef', '#/cook', '#/cart', '#/checkout', '#/about']) { await p.evaluate(h => { location.hash = h }, h); await settle(p); odd.push(...await p.evaluate(() => window.odd())) } ok(!odd.length, 'a control can be called by the words on it', [...new Set(odd)].join(' | '))
    await p.evaluate(() => { location.hash = '#/shop' }); await settle(p); const adds = await p.locator('main .add').evaluateAll(l => l.map(e => e.getAttribute('aria-label') ?? e.textContent)); ok(new Set(adds).size === 8, 'and every Add button says what it adds', adds.join()); await end(ok, p, 'spoken names')
  },
  async 'full cart layout'(ok) {
    const p = await open('#/cart', { query: '?flat', viewport: { width: 1081, height: 800 } }, { 'hup:cart:1': '{"lemongrass-beef":24,"chopsticks":24}' })
    const separate = () => p.locator('.lines li').evaluateAll(rows => rows.length === 2 && rows.every(row => {
      const name = row.querySelector('.name'), qty = row.querySelector('.qty').getBoundingClientRect(), price = row.querySelector('.price').getBoundingClientRect()
      return name.scrollWidth <= name.clientWidth && qty.right <= price.left
    }))
    ok(await separate(), 'long cart names leave room for the quantity and price')
    await p.setViewportSize({ width: 320, height: 800 })
    ok(await separate(), 'a three-digit price fits beside the quantity on a narrow phone')
    for (const h of ['#/shop', '#/']) {
      await p.evaluate(h => { location.hash = h }, h); await settle(p)
      for (const width of [320, 390, 761]) {
        await p.setViewportSize({ width, height: 800 })
        const fits = await p.locator('.cell .add[aria-disabled=true]').evaluateAll(buttons => buttons.length > 0 && buttons.every(button => {
          const cell = button.closest('.cell').getBoundingClientRect(), b = button.getBoundingClientRect()
          return b.right <= cell.right && button.scrollWidth <= button.clientWidth && button.innerText.includes('24 is the most')
        }))
        ok(fits, `the quantity limit fits its card at ${width} on ${h}`)
      }
    }
    await end(ok, p, 'full cart')
  },
  async 'cart on Back when storage fails'(ok) {
    const restore = async p => {
      await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
      await p.waitForTimeout(100)
      return cartN(p)
    }
    const p = await open('#/shop', { query: '?flat', init: () => {
      const get = Storage.prototype.getItem, set = Storage.prototype.setItem
      Storage.prototype.getItem = function (k) { if (window.blockRead) throw new DOMException('Unavailable', 'SecurityError'); return get.call(this, k) }
      Storage.prototype.setItem = function (k, v) { if (window.blockWrite) throw new DOMException('Full', 'QuotaExceededError'); set.call(this, k, v) }
    } })
    const add = () => p.click('[data-cell=bowl] .add')
    await p.evaluate(() => { window.blockRead = window.blockWrite = true })
    await add(); await add()
    ok(await restore(p) === '2', 'Back keeps an in-memory cart when storage is unavailable', await cartN(p))
    await p.evaluate(() => { window.blockRead = false })
    ok(await restore(p) === '2', 'a stale empty store cannot replace an unsaved cart', await cartN(p))
    await p.evaluate(() => { window.blockWrite = false })
    await add()
    ok(await p.evaluate(() => JSON.parse(localStorage['hup:cart:1']).bowl === 3), 'a later edit saves the whole cart')
    await p.evaluate(() => { window.blockRead = true })
    ok(await restore(p) === '3', 'a failed read alone also keeps the cart', await cartN(p))
    await p.evaluate(() => { window.blockRead = false; localStorage.removeItem('hup:cart:1') })
    ok(await restore(p) === '0', 'Back still sees a genuine removal')
    await add(); await p.click('.cartlink'); await p.click('.cart .wide'); await p.click('.notice .quiet')
    await p.evaluate(() => { window.blockWrite = true })
    await p.click('.checkout .loud'); await p.waitForSelector('.placed')
    ok(await restore(p) === '0', 'Back cannot put a placed order back in the cart', await cartN(p))
    await end(ok, p, 'storage failures')
  },
  async 'filter history'(ok) {
    const p = await open('#/shop', { query: '?flat', viewport: { width: 360, height: 600 } })
    const y = () => p.evaluate(() => scrollY)
    await p.locator('footer a[href$=table]').scrollIntoViewIfNeeded()
    const all = await y()
    await p.click('footer a[href$=table]'); await p.waitForSelector('.wall.of-2'); await p.waitForTimeout(500)
    ok(all > 600 && await y() === 0, 'a footer filter opens at the top', [all, await y()])
    await p.evaluate(() => scrollTo(0, 180)); const table = await y()
    await p.goBack(); await p.waitForSelector('.wall.of-8'); await p.waitForTimeout(500)
    ok(Math.abs(await y() - all) < 2, 'Back restores the longer list', [all, await y()])
    await p.goForward(); await p.waitForSelector('.wall.of-2'); await p.waitForTimeout(500)
    ok(table > 0 && Math.abs(await y() - table) < 2, 'Forward restores the filtered list', [table, await y()])
    await end(ok, p, 'filter history')
  },
  async 'still bowl and invalid address'(ok) {
    const p = await open('#/shop/burnt-garlic', { query: '?flat' })
    await p.focus('.act .loud'); await p.keyboard.press('Tab')
    ok(!await p.locator('[data-turn]').isVisible() && !await p.evaluate(() => document.activeElement.matches('[data-turn]')), 'a still bowl offers no unusable keyboard controls')
    await p.click('.act .loud'); await p.click('.cartlink'); await p.click('.cart .wide'); await p.click('.notice .quiet')
    await p.fill('[name=email]', 'a@b..cde'); await p.click('.checkout .loud'); await settle(p)
    ok(await p.locator('#e-email').isVisible() && await cartN(p) === '1' && await p.evaluate(() => document.activeElement.name === 'email'), 'an empty domain label keeps the order in checkout')
    await end(ok, p, 'still bowl and address')
  },
  async 'pause at the deadline'(ok) {
    const p = await open('#/cook', { query: '?flat', init: () => {
      window.now = Date.now(); Date.now = () => window.now
      window.chimes = 0
      window.AudioContext = class { constructor() { window.chimes++; throw new Error('silent test') } }
    } })
    await p.click('.cookpage .loud'); await p.waitForSelector('.time')
    await p.evaluate(() => { window.now += 179870 })
    await p.waitForFunction(() => document.querySelector('.time')?.innerText === '0:01')
    await p.evaluate(() => { window.now += 160; document.querySelector('.cookpage .loud').click() })
    await p.waitForTimeout(600)
    ok(/slurp/.test(await h1(p)), 'Pause after expiry completes the bowl even between ticks', await h1(p))
    ok(await p.evaluate(() => window.chimes === 1 && /^Ready/.test(document.querySelector('[role=status].hidden').textContent)), 'expiry announces and chimes once')
    await end(ok, p, 'deadline')
  },
  async 'reduced motion on a slow screen'(ok) {
    const p = await open('#/about', { reducedMotion: 'reduce', init: () => {
      const raf = window.requestAnimationFrame.bind(window), gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
      window.draws = 0
      gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
      window.requestAnimationFrame = f => setTimeout(() => raf(f), 35)
    } })
    await models(p); await p.evaluate(() => document.querySelector('.cuts').scrollIntoView())
    const spot = '.cuts button:nth-child(2) .spot', dry = await atRest(p, spot)
    await p.focus('.cuts button:nth-child(2)')
    const frames = () => p.evaluate(async () => {
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
      return window.draws
    })
    const n = await frames(), loose = await look(p, spot)
    ok(apart(dry, loose) > 2, 'focus loosens the block with reduced motion', apart(dry, loose))
    ok(await frames() === n, 'a focused block stops drawing on a slow screen')
    await end(ok, p, 'slow screen')
  },
  async 'cooking before models arrive'(ok) {
    for (const done of [false, true]) {
      const p = await open('#/cook', { reducedMotion: 'reduce', init: () => {
        const decode = HTMLImageElement.prototype.decode, wait = new Promise(resolve => { window.showModels = resolve })
        HTMLImageElement.prototype.decode = async function () { await wait; return decode.call(this) }
        window.now = Date.now(); Date.now = () => window.now
      } })
      const prepare = async () => {
        await p.click('.cookpage .loud'); await p.waitForSelector('.time')
        await p.evaluate(() => { window.now += 90000 })
        await p.waitForFunction(() => document.querySelector('.time')?.innerText === '1:30')
        await p.click(done ? '.cookpage .quiet' : '.cookpage .loud')
      }
      await prepare()
      ok(await p.locator('.pot .still').isVisible(), 'cooking starts on the still picture')
      await p.evaluate(() => window.showModels()); await models(p)
      const late = await atRest(p, '.pot')
      if (!done) await p.click('.cookpage .quiet')
      await p.click('.cookpage .quiet')
      const ready = await atRest(p, '.pot')
      await prepare()
      const normal = await atRest(p, '.pot')
      ok(apart(ready, normal) > 2 && apart(late, normal) < 1, done ? 'a finished bowl stays finished' : 'a paused bowl keeps its progress', [apart(ready, normal), apart(late, normal)])
      await end(ok, p, 'late cook')
    }
  },
  async 'last choice while leaving'(ok) {
    const p = await open('#/cook/burnt-garlic', { query: '?flat' })
    await p.click('.flavours a[href$=crab-tomato]'); await p.waitForSelector('.flavours a[href$=crab-tomato][aria-current]')
    await p.click('.pill.home'); await settle(p)
    ok(/Crab/.test(await text(p, '.pick .name')), 'Home remembers the last Cook flavour', await text(p, '.pick .name'))
    await p.click('nav.pill a[href="#/cook"]'); await settle(p)
    ok(await p.locator('.flavours a[href$=crab-tomato][aria-current]').count() === 1, 'Cook reopens on that flavour')
    await end(ok, p, 'flavour')

    const q = await open('#/shop?show=vegan', { query: '?flat', viewport: { width: 360, height: 600 } })
    await q.click('.filters a[href="#/shop"]'); await q.waitForSelector('.wall.of-8'); await q.waitForTimeout(500)
    const y = await q.evaluate(() => {
      window.changed = false
      new MutationObserver(() => { window.changed = true }).observe(document.querySelector('.wall'), { attributes: true, attributeFilter: ['class'] })
      scrollTo(0, 1200); return scrollY
    })
    await q.click('nav.pill a[href="#/about"]'); await settle(q)
    ok(await q.evaluate(() => !window.changed), 'the list does not switch back to Vegan under the curtain')
    await q.goBack(); await settle(q)
    ok(await q.locator('.wall.of-8').count() === 1 && Math.abs(await q.evaluate(() => scrollY) - y) < 2, 'Back restores Everything at its old position', [y, await q.evaluate(() => scrollY)])
    await end(ok, q, 'leaving Shop')
  },
  async 'email domain in checkout'(ok) {
    for (const email of ['sam@demo.test/path', 'sam@example.com:8080']) {
      const p = await open('#/checkout', { query: '?flat' }, { 'hup:cart:1': '{"bowl":1}' })
      await p.click('.notice .quiet'); await p.fill('[name=email]', email); await p.click('.checkout .loud'); await settle(p)
      ok(await p.locator('#e-email').isVisible() && await cartN(p) === '1' && await p.evaluate(() => document.activeElement.name === 'email' && !localStorage['hup:order:1']), 'a path or port is not part of an email domain', email)
      await end(ok, p, 'email domain')
    }
  },
  async 'static products with reduced motion'(ok) {
    const options = { reducedMotion: 'reduce', init: () => {
      const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
      window.draws = 0
      gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
      window.framesDrawn = async n => {
        for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame)
        return window.draws
      }
    } }
    const p = await open('#/cart', options, { 'hup:cart:1': '{"burnt-garlic":1,"crab-tomato":1}' })
    await models(p)
    const box = '.box .spot', before = await atRest(p, box)
    const [start, first, later] = await p.evaluate(async () => {
      const start = window.draws
      document.querySelector('.lines .remove').click()
      return [start, await window.framesDrawn(2), await window.framesDrawn(6)]
    })
    ok(first > start && later === first, 'the remaining packet takes its new slot without sliding', [start, first, later])
    const after = await atRest(p, box)
    ok(apart(before, after) > 0.5 && await cartN(p) === '1', 'removing a packet updates the picture', apart(before, after))
    await p.reload(); await models(p); await p.waitForSelector('.loader', { state: 'detached' })
    const fresh = await atRest(p, box)
    ok(apart(after, fresh) < 1, 'the remaining packet is in the same slot as on reload', apart(after, fresh))
    await end(ok, p, 'static box')

    const q = await open('#/shop', { ...options, viewport: { width: 1280, height: 1200 } })
    await models(q)
    for (const id of ['burnt-garlic', 'bowl']) {
      const card = q.locator(`[data-cell="${id}"]`)
      await q.mouse.move(2, 2); await atRest(q, '.wall')
      await q.waitForFunction(async () => window.draws === await window.framesDrawn(3))
      const n = await q.evaluate(() => window.draws)
      await card.hover()
      const draws = await q.evaluate(() => window.framesDrawn(6))
      ok(await card.evaluate(el => el.matches(':hover')) && draws === n && n > 0, `hovering over ${id} needs no draws`, draws - n)
    }
    await end(ok, q, 'static products')
  },
  async 'email separators and order titles'(ok) {
    const p = await open('#/order', { query: '?flat' })
    ok(await h1(p) === 'No order yet' && await p.title() === 'No order yet | Hup', 'empty order title agrees with the page', await p.title())
    await end(ok, p, 'empty order')
    for (const email of ['sam,other@example.com', 'sam:other@example.com']) {
      const q = await open('#/checkout', { query: '?flat' }, { 'hup:cart:1': '{"bowl":1}' })
      await q.click('.notice .quiet'); await q.fill('[name=email]', email); await q.click('.checkout .loud'); await settle(q)
      ok(await q.locator('#e-email').isVisible() && await cartN(q) === '1' && await q.evaluate(() => location.hash === '#/checkout' && document.activeElement.name === 'email' && !localStorage['hup:order:1']), 'invalid separator keeps the cart and focuses the error', email)
      if (await q.locator('.checkout').count()) {
        await q.fill('[name=email]', "o'neil+demo@shop-2.example.co.uk"); await q.click('.checkout .loud'); await settle(q)
      }
      ok(await h1(q) === 'Order placed' && await q.title() === 'Order placed | Hup', 'a placed order has the confirmation title')
      await end(ok, q, 'order title')
    }
  },
  async 'quiet noodle letters'(ok) {
    const p = await open('#/', { reducedMotion: 'reduce', hasTouch: true, init: () => {
      const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
      window.draws = 0
      gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
    } })
    await models(p); await p.waitForSelector('.loader', { state: 'detached' })
    const draws = () => p.evaluate(async () => {
      for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
      return window.draws
    })
    await p.mouse.move(20, 300); const start = await draws()
    await p.mouse.move(300, 300, { steps: 5 })
    const pass = await draws()
    ok(start > 0 && await p.locator('.word.near').count() === 1 && pass === start, 'passing over the letters does not shake them', pass - start)
    await p.touchscreen.tap(300, 300)
    const tap = await draws()
    ok(tap === pass, 'a touch does not set off a bounce', tap - pass)
    await p.mouse.down(); await p.mouse.move(160, 220, { steps: 4 })
    ok(await p.evaluate(() => document.documentElement.classList.contains('pulling')) && await draws() > tap, 'deliberate pulling still works')
    await p.mouse.up()
    const up = await draws()
    ok(await draws() === up, 'letting go ends the movement immediately')
    await end(ok, p, 'quiet letters')
  },
  async 'time lost during the pour'(ok) {
    const p = await open('#/cook', { reducedMotion: 'no-preference', init: () => {
      let now = Date.now()
      Date.now = () => now
      window.chimes = 0
      window.AudioContext = class { constructor() { window.chimes++; throw Error('no sound') } }
      const schedule = window.setTimeout.bind(window)
      window.setTimeout = (fn, ms, ...args) => {
        if (ms !== 3400) return schedule(fn, ms, ...args)
        window.resumePour = elapsed => { now += elapsed; window.resumePour = null; fn(...args) }
      }
    } })
    await models(p)
    for (const elapsed of [60000, 240000]) {
      await p.click('.cookpage .loud')
      await p.waitForFunction(() => !!window.resumePour, null, { timeout: 5000 })
      await p.evaluate(ms => window.resumePour(ms), elapsed); await p.waitForTimeout(600)
      if (elapsed === 60000) {
        ok(await h1(p) === '2:04', 'the timer includes time spent away during the pour', await h1(p))
        await p.click('.cookpage .quiet'); await p.click('.cookpage .quiet')
      } else {
        ok(/slurp/.test(await h1(p)) && await p.evaluate(() => window.chimes === 1), 'returning after the deadline finishes once', await h1(p))
      }
    }
    await end(ok, p, 'delayed pour')
  },
  async 'long email at checkout'(ok) {
    const address = 'a'.repeat(56) + '@' + 'b'.repeat(50) + '.example.test'
    for (const suffix of ['/path', '.invalid']) {
      const p = await open('#/checkout', { query: '?flat' }, { 'hup:cart:1': '{"bowl":1}' })
      await p.click('.notice .quiet'); await p.fill('[name=email]', address + suffix)
      ok(await p.inputValue('[name=email]') === address + suffix, 'pasting a long address preserves its ending', suffix)
      await p.click('.checkout .loud'); await settle(p)
      if (suffix === '/path') ok(await p.locator('#e-email').isVisible() && await cartN(p) === '1' && await p.evaluate(() => document.activeElement.name === 'email' && !localStorage['hup:order:1']), 'a long address with a path is refused')
      else ok(await h1(p) === 'Order placed', 'a long valid address is accepted')
      await end(ok, p, 'long email')
    }
  },
  async 'turning a bowl with reduced motion'(ok) {
    const p = await open('#/shop/burnt-garlic', { reducedMotion: 'reduce', init: () => {
      const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
      window.draws = 0
      gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
    } })
    await models(p)
    for (const input of ['ArrowRight', 'drag']) {
      const before = await atRest(p, '.turn')
      const [start, first, later] = await p.locator('.turn').evaluate(async (el, input) => {
        const draws = async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); return window.draws }
        const start = window.draws
        if (input === 'drag') {
          for (const [type, clientX] of [['pointerdown', 300], ['pointermove', 320], ['pointerup', 320]]) el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, buttons: type === 'pointerup' ? 0 : 1 }))
        } else el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: input }))
        return [start, await draws(2), await draws(6)]
      }, input)
      ok(first > start && first === later, input + ' turns the bowl without spinning on', [start, first, later])
      ok(apart(before, await look(p, '.turn')) > 0.5, input + ' changes the picture')
    }
    await end(ok, p, 'turning a bowl')
  },
  async 'cartons and noodle cuts without WebGL'(ok) {
    const p = await open('#/', { query: '?flat', viewport: { width: 390, height: 844 } })
    const still = async spot => {
      await spot.scrollIntoViewIfNeeded()
      return spot.evaluate(async el => {
        const img = [...el.querySelectorAll('img')].find(i => i.offsetWidth && i.offsetHeight)
        if (!img) return ''
        // Firefox can reject decode() before a lazy image has a current request.
        if (!img.complete) await new Promise((resolve, reject) => {
          img.addEventListener('load', resolve, { once: true })
          img.addEventListener('error', () => reject(new Error('The still picture failed to load')), { once: true })
        })
        await img.decode()
        return img.naturalWidth ? img.currentSrc : ''
      })
    }
    const carton = () => still(p.locator('[data-3d=carton]'))
    ok(!!await carton(), 'the home page shows a carton')
    await p.evaluate(() => { location.hash = '#/cart' }); await settle(p)
    const empty = await carton()
    ok(!!empty, 'the empty cart has a picture')
    await p.click('.cart .quiet')
    const full = await carton()
    ok(full && full !== empty, 'a dozen fills the carton')
    await p.click('.cart .loud.wide'); await settle(p)
    ok(!!full && await carton() === full, 'checkout shows the filled carton')
    await p.click('.notice .quiet'); await p.click('.checkout .loud'); await settle(p)
    const shut = await carton()
    ok(shut && shut !== full && shut !== empty, 'the order shows a closed carton')
    await p.evaluate(() => { location.hash = '#/about' }); await settle(p)
    const pictures = new Set()
    for (const button of await p.locator('.cuts button').all()) {
      await p.mouse.move(0, 0)
      const dry = await still(button)
      await button.click()
      const loose = await still(button)
      if (dry && loose) { pictures.add(dry); pictures.add(loose) }
    }
    ok(pictures.size === 8, 'each cut shows its own dry and loose noodles', pictures.size)
    await end(ok, p, 'flat pictures')
  },
  async 'first bowl after still steps'(ok) {
    const p = await open('#/', { reducedMotion: 'no-preference', init: () => {
      const decode = HTMLImageElement.prototype.decode, wait = new Promise(resolve => { window.showModels = resolve })
      HTMLImageElement.prototype.decode = async function () { await wait; return decode.call(this) }
    } })
    const bottom = () => p.evaluate(() => scrollTo(0, document.querySelector('.story').getBoundingClientRect().bottom + scrollY - innerHeight))
    const bowl = '.story .spot', steps = () => p.locator('.story li.done').count()
    await bottom()
    await p.waitForFunction(() => document.querySelectorAll('.story li.done').length === 4)
    ok(await p.locator('.story .still').isVisible(), 'all four steps finish on the still picture')
    await p.evaluate(() => window.showModels()); await models(p)
    await p.waitForFunction(() => document.querySelector('.stage canvas').style.transform !== '')
    const first = await look(p, bowl)
    await p.waitForTimeout(1200)
    const last = await atRest(p, bowl)
    ok(await steps() === 4 && apart(first, last) < 1, 'the first model already shows the completed bowl', apart(first, last))
    await p.click('nav.pill a[href="#/about"]'); await settle(p)
    await p.click('.pill.home'); await settle(p); await bottom()
    const back = await atRest(p, bowl)
    ok(await steps() === 4 && apart(last, back) < 1, 'returning Home keeps the finished model', apart(last, back))
    await end(ok, p, 'still to model')
  },
  async 'changing motion while shopping'(ok) {
    for (const query of ['?flat', '']) for (const reduce of [true, false]) {
      const p = await open('#/shop', { query, reducedMotion: reduce ? 'no-preference' : 'reduce', init: () => {
        const animate = Element.prototype.animate
        window.moves = []; window.draws = 0
        Element.prototype.animate = function (...args) {
          if (this.matches('.cartlink, .curtain')) window.moves.push(this.className)
          return animate.apply(this, args)
        }
        if (window.WebGL2RenderingContext) {
          const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
          gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
        }
      } })
      if (!query) await models(p)
      await p.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' })
      await p.waitForFunction(value => matchMedia('(prefers-reduced-motion: reduce)').matches === value, reduce)
      const label = (query ? 'flat' : '3D') + (reduce ? ' on' : ' off')
      await p.waitForFunction(async () => {
        const n = window.draws
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        return n === window.draws
      })
      const start = await p.evaluate(() => {
        const n = window.draws
        document.querySelector('[data-cell=burnt-garlic] .add').click()
        return n
      })
      await p.waitForTimeout(1100)
      const [bump, draws] = await p.evaluate(() => [window.moves.filter(n => n.includes('cartlink')).length, window.draws])
      ok(await cartN(p) === '1' && bump === (reduce ? 0 : 1), label + ' changes cart feedback without reloading', bump)
      if (!query) ok(start > 0 && (reduce ? draws === start : draws > start), label + ' changes the packet flight', draws - start)
      await p.click('.pill.home'); await settle(p)
      const curtains = await p.evaluate(() => window.moves.filter(n => n.includes('curtain')).length)
      ok(await p.locator('.hero').isVisible() && curtains === (reduce ? 0 : 2), label + ' changes the page transition', curtains)
      await end(ok, p, label)
    }
  },
  async 'the whole product card opens'(ok) {
    for (const part of ['price', 'gap']) {
      const p = await open('#/shop', { query: '?flat', reducedMotion: 'reduce' })
      const card = p.locator('[data-cell=burnt-garlic]')
      await card.scrollIntoViewIfNeeded()
      const price = await card.locator('.price').boundingBox(), add = await card.locator('.add').boundingBox()
      const x = part === 'price' ? price.x + price.width / 2 : (price.x + price.width + add.x) / 2
      await p.mouse.click(x, price.y + price.height / 2); await settle(p)
      ok(p.url().endsWith('#/shop/burnt-garlic') && await p.locator('.item').isVisible() && await cartN(p) === '0', 'clicking the ' + part + ' opens the product')
      await end(ok, p, part)
    }
  },
  async 'reducing motion during a turn'(ok) {
    const p = await open('#/shop/burnt-garlic', { reducedMotion: 'no-preference', init: () => {
      window.preference = matchMedia('(prefers-reduced-motion: reduce)')
      const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
      window.draws = 0
      gl.drawElements = function (...args) { window.draws++; return draw.apply(this, args) }
    } })
    await models(p); await atRest(p, '.turn')
    const turn = async () => {
      const n = await p.evaluate(() => window.draws)
      await p.locator('.turn').press('ArrowLeft')
      await p.waitForFunction(n => window.draws > n, n)
    }
    const spinning = () => p.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
      const first = window.draws
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
      return window.draws > first
    })
    await turn()
    await p.emulateMedia({ reducedMotion: 'reduce' })
    ok(!await spinning(), 'enabling reduced motion stops the current spin')
    await turn()
    ok(!await spinning(), 'another key turns the bowl immediately')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    // Existing queries update after emulateMedia resolves in WebKit.
    await p.waitForFunction(() => !window.preference.matches)
    await turn()
    ok(await spinning(), 'disabling reduced motion lets the bowl spin again')
    await end(ok, p, 'motion during a turn')
  },
  async 'returning to a submitted checkout'(ok) {
    for (const back of [false, true]) {
      const p = await open('#/checkout', { query: '?flat', reducedMotion: 'no-preference' }, { 'hup:cart:1': '{"bowl":1}' })
      if (back) {
        await p.evaluate(() => { location.hash = '#/checkout?again' })
        await settle(p)
      }
      await p.click('.notice .quiet')
      const order = await p.evaluate(async back => {
        document.querySelector('.checkout .loud').click()
        await new Promise(resolve => setTimeout(resolve, 30))
        if (back) history.back()
        else location.hash = '#/checkout'
        return localStorage['hup:order:1']
      }, back)
      await settle(p)
      const how = back ? 'Back' : 'link'
      ok(order && p.url().endsWith('#/checkout') && await cartN(p) === '0' && await h1(p) === 'Your cart is empty' && !await p.locator('.checkout').count(), how + ' cannot bring back the submitted form', await h1(p))
      await p.evaluate(() => { localStorage['hup:cart:1'] = '{"bowl":2}'; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) })
      await p.waitForSelector('.checkout')
      ok(await p.inputValue('[name=email]') === '' && await p.inputValue('[name=city]') === '' && await cartN(p) === '2', how + ' starts the new cart with blank details')
      await p.click('.notice .quiet'); await p.fill('[name=city]', 'Demo City')
      ok(await p.inputValue('[name=city]') === 'Demo City', how + ' allows editing again')
      await p.click('.checkout .loud'); await settle(p)
      ok(await h1(p) === 'Order placed' && await cartN(p) === '0' && await p.evaluate(order => localStorage['hup:order:1'] !== order && !/rivera|kettle|demo city/i.test(JSON.stringify(localStorage)), order), how + ' accepts a fresh sample order')
      await end(ok, p, how + ' after submission')
    }
  },
  async 'interrupting a packet and a flavour change'(ok) {
    const p = await open('#/shop', { reducedMotion: 'no-preference', init: motionProbe })
    await models(p)
    await p.evaluate(() => { window.modelTime = performance.now(); document.querySelector('[data-cell=burnt-garlic] a').click() })
    await p.waitForSelector('.item')
    await p.evaluate(async () => { await window.afterFrames(2); window.modelTime += 100; await window.afterFrames(2) })
    await interrupt(ok, p, 'the packet moving to the product page')
    ok(await p.evaluate(() => !document.querySelector('.ground').getAnimations().some(a => a.playState === 'running')), 'the interrupted page backdrop has finished changing')
    const early = await look(p, '.item .main')
    await p.evaluate(async () => { window.modelTime += 1000; await window.afterFrames(4) })
    const late = await look(p, '.item .main')
    ok(apart(early, late) < 1, 'the packet is already at the destination', apart(early, late))
    await p.click('.pill.home'); await settle(p)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.evaluate(async () => {
      document.querySelector('.flavours button:nth-child(3)').click()
      await window.afterFrames(3); window.modelTime += 300; await window.afterFrames(2)
    })
    await interrupt(ok, p, 'the new flavour and noodle letters')
    ok(/Crab/.test(await text(p, '.pick .name')), 'the selected flavour is kept')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    const resumed = await p.evaluate(async () => [await window.afterFrames(3), await window.afterFrames(5)])
    ok(resumed[0] === resumed[1], 'restoring motion does not replay the old flavour change', resumed)
    await end(ok, p, 'interrupted models')
  },
  async 'interrupting the curtain and shop effects'(ok) {
    const p = await open('#/shop', { query: '?flat', reducedMotion: 'no-preference', init: () => {
      const animate = Element.prototype.animate
      window.moves = []
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args)
        if (this.matches('.cartlink, .cell, .curtain')) {
          window.moves.push(animation)
          if (!this.matches('.curtain') || window.moves.length === window.hold) animation.pause()
        }
        return animation
      }
    } })
    const reduce = async () => {
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      await p.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame) })
    }
    const restore = async () => {
      await p.evaluate(() => { window.hold = 0; for (const a of window.moves) if (a.playState === 'paused') a.finish() })
      await settle(p); await p.evaluate(() => { window.moves = [] })
      // Let existing media queries deliver the change before starting the next transition.
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    }
    await p.click('[data-cell=burnt-garlic] .add')
    await p.click('.filters a[href$=vegan]')
    await p.waitForFunction(() => window.moves.length > 1)
    await reduce()
    ok(await p.evaluate(() => window.moves.every(a => a.playState === 'finished' || a.playState === 'idle')), 'the cart bump and filter slides stop')
    await restore()
    for (const hold of [1, 2]) {
      await p.evaluate(hold => { window.hold = hold; location.hash = hold === 1 ? '#/about' : '#/shop' }, hold)
      await p.waitForFunction(hold => window.moves.length === hold, hold)
      const target = hold === 1 ? '#/cart' : '#/about'
      await p.evaluate(target => { location.hash = target }, target)
      await reduce()
      ok(await p.locator('.curtain').isHidden() && await p.locator('.on-' + target.slice(2)).count() === 1, 'the newest destination appears when interrupting curtain leg ' + hold)
      await restore()
      ok(await p.locator('.on-' + target.slice(2)).count() === 1 && await p.locator('.curtain').isHidden(), 'an old completion cannot replace the latest page')
    }
    await end(ok, p, 'interrupted page')
  },
  async 'interrupting a carton and a pour'(ok) {
    const p = await open('#/cart', { reducedMotion: 'no-preference', init: motionProbe })
    await models(p)
    await p.evaluate(async () => { document.querySelector('.cart .quiet').click(); await window.afterFrames(2) })
    await interrupt(ok, p, 'the packets dropping into the carton')
    await p.click('.cart .wide'); await p.waitForSelector('.checkout')
    await p.click('.notice .quiet')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.click('.checkout .loud'); await p.waitForSelector('.placed')
    await interrupt(ok, p, 'the closing carton')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    const again = await p.evaluate(async () => [await window.afterFrames(3), await window.afterFrames(8)])
    ok(again[0] === again[1], 'a sealed carton stays sealed when motion returns', again)
    await p.click('.placed .loud'); await settle(p)
    await p.evaluate(() => { window.clock = Date.now(); Date.now = () => window.clock })
    await p.click('.cookpage .loud'); await p.waitForSelector('.pot.pour')
    await interrupt(ok, p, 'the kettle')
    ok(await h1(p) === '3:00', 'reducing motion finishes the pour and starts the wait', await h1(p))
    await p.evaluate(() => { window.clock += 2000 }); await p.waitForTimeout(400)
    ok(await h1(p) === '2:58', 'the three minute timer still runs', await h1(p))
    await end(ok, p, 'carton and pour')
  },
  async 'interrupting hover and noodle movement'(ok) {
    const p = await open('#/shop', { reducedMotion: 'no-preference', viewport: { width: 1280, height: 1200 }, init: motionProbe })
    await models(p)
    for (const id of ['burnt-garlic', 'bowl']) {
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.hover('[data-cell=' + id + ']')
      await p.evaluate(() => window.afterFrames(2))
      await interrupt(ok, p, 'hovering over ' + id)
      await p.mouse.move(1, 1)
    }
    await p.click('nav.pill a[href="#/about"]'); await settle(p)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.focus('.cuts button'); await p.evaluate(() => window.afterFrames(2))
    await interrupt(ok, p, 'loosening a cut')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    const cut = await p.evaluate(async () => [await window.afterFrames(3), await window.afterFrames(6)])
    ok(cut[0] === cut[1], 'a loose cut does not bounce back when motion returns', cut)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.click('.pill.home'); await settle(p)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.mouse.move(20, 300); await p.mouse.move(300, 300, { steps: 5 })
    await interrupt(ok, p, 'brushing the noodle letters')
    await p.mouse.down(); await p.mouse.move(160, 220, { steps: 4 })
    ok(await p.evaluate(() => document.documentElement.classList.contains('pulling')), 'deliberate pulling stays available')
    await p.mouse.up()
    await end(ok, p, 'interrupted hover')
  },
  async 'interrupting page delays'(ok) {
    for (const delay of [120, 60]) {
      const p = await open('#/shop', { query: '?flat', reducedMotion: 'no-preference', init: () => {
        const schedule = window.setTimeout.bind(window)
        window.setTimeout = (fn, ms, ...args) => {
          if (!window.delay || ms !== window.delay) return schedule(fn, ms, ...args)
          window.delay = 0; window.waiting = true
          return schedule(fn, 2000, ...args)
        }
      } })
      await p.evaluate(ms => { window.delay = ms; location.hash = ms === 120 ? '#/shop/bowl' : '#/about' }, delay)
      await p.waitForFunction(() => window.waiting)
      await p.evaluate(() => { location.hash = '#/cart' })
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      await p.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame) })
      ok(await p.locator('.on-cart:not(.leaving)').count() === 1 && await p.locator('.curtain').isHidden(), 'an interrupted delay goes straight to the latest destination', delay)
      await p.waitForTimeout(2200)
      ok(await p.locator('.on-cart:not(.leaving)').count() === 1 && await p.locator('.curtain').isHidden(), 'the old delay has no effect', delay)
      await end(ok, p, 'page delay')
    }
  },
  async 'visible focus rings'(ok) {
    const p = await open('#/shop', { query: '?flat', reducedMotion: 'reduce' })
    // Compare the same strip across the top edge with and without focus. A computed
    // outline can be completely invisible if its colour is the surrounding ground.
    const ring = async (selector, edge = selector) => {
      if (!await tabTo(p, selector)) return ok(false, 'Tab reaches ' + selector)
      const box = p.locator(edge)
      await box.evaluate(el => el.scrollIntoView({ block: 'center' }))
      const r = await box.boundingBox()
      const clip = { x: Math.floor(r.x + r.width / 2) - 12, y: Math.floor(r.y) - 8, width: 24, height: 16 }
      const focused = await look(p, clip)
      await p.locator(selector).evaluate(el => el.blur())
      const change = apart(focused, await look(p, clip))
      ok(change > 8, 'Tab visibly marks ' + selector, change)
      await p.focus(selector)
    }
    await ring('nav.pill a[aria-current]')
    await ring('.cartlink')
    await ring('.filters a[aria-current]')
    await ring('[data-cell=burnt-garlic] .add')
    await p.keyboard.press('Enter')
    await ring('[data-cell=bowl] a', '[data-cell=bowl]')
    await p.click('.cartlink')
    await p.waitForSelector('.cart .loud.wide')
    await p.locator('.ground').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
    await ring('.cart .loud.wide')
    await end(ok, p, 'focus rings')
  },
  async 'ending a drag'(ok) {
    const p = await open('#/shop/burnt-garlic', { reducedMotion: 'reduce' })
    await models(p)
    const send = (type, x, id = 1, buttons = 1) => p.locator('.turn').evaluate((el, args) => {
      const [type, clientX, pointerId, buttons] = args
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX, pointerId, buttons }))
    }, [type, x, id, buttons])
    const picture = async () => {
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      return look(p, '.turn')
    }
    const same = async (before, why) => ok(apart(before, await picture()) < 0.2, why)
    const before = await picture()
    await send('pointerdown', 100)
    await send('pointermove', 200)
    const turned = await picture()
    ok(apart(before, turned) > 0.5, 'the first pointer turns the bowl')
    await send('pointerdown', 200, 2)
    await send('pointermove', 300, 2)
    await same(turned, 'another pointer cannot take over')
    await send('pointercancel', 300, 2, 0)
    const second = await picture()
    await send('pointermove', 400)
    ok(apart(second, await picture()) > 0.5, 'cancelling another pointer leaves the drag active')
    await send('pointerup', 400, 1, 0)
    for (const stop of ['blur', 'pointercancel', 'pointerup', 'released outside']) {
      await send('pointerdown', 100)
      await send('pointermove', 150)
      const held = await picture()
      if (stop === 'blur') await p.evaluate(() => { dispatchEvent(new Event('blur')); dispatchEvent(new Event('focus')) })
      else if (stop !== 'released outside') await send(stop, 150, 1, 0)
      await send('pointermove', 250, 1, stop === 'blur' ? 1 : 0)
      await send('pointermove', 350)
      await same(held, stop + ' ends the drag')
      await send('pointerup', 350, 1, 0)
    }
    await end(ok, p, 'bowl drag')
    const q = await open('#/', { reducedMotion: 'reduce' })
    await models(q)
    const held = await q.locator('.word').evaluate(el => {
      const fire = (type, pointerId, buttons) => el.dispatchEvent(new PointerEvent(type, {
        pointerType: 'mouse', pointerId, bubbles: true, buttons, clientX: 300, clientY: 300,
      }))
      const pulling = () => document.documentElement.classList.contains('pulling')
      fire('pointerdown', 1, 1)
      const start = pulling()
      fire('pointerup', 2, 0)
      const other = pulling()
      fire('pointerdown', 1, 1)
      fire('pointermove', 1, 0)
      return [start, other, pulling()]
    })
    ok(held[0] && held[1], 'a second pointer cannot release the letters', held)
    ok(held[0] && !held[2], 'the letters let go when the button is up', held)
    await end(ok, q, 'letter drag')
  },
  async 'small screens'(ok) {
    const options = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    const pages = [
      ['#/', '.on-home .hero'], ['#/shop', '.on-shop .wall'],
      ['#/shop/lemongrass-beef', '.on-product .main[data-id="lemongrass-beef"]'], ['#/shop/bowl', '.on-product .main[data-id="bowl"]'],
      ['#/cook', '.on-cook .cookpage'], ['#/cart', '.on-cart .lines'], ['#/checkout', '.on-checkout .checkout form'],
      ['#/about', '.on-about .about'], ['#/nothing', '.on-lost .lost'],
    ]
    const check = async (p, routes) => {
      for (const w of [320, 360, 390, 600, 768, 1024, 1280]) for (const [h, selector] of routes) {
        await p.setViewportSize({ width: w, height: 800 })
        await p.evaluate(h => { location.hash = h }, h)
        await p.waitForFunction(({ h, selector }) => location.hash === h && document.querySelector('.curtain').hidden &&
          !document.querySelector('main.leaving') && !!document.querySelector(selector), { h, selector })
        // A phone can make innerWidth as wide as whatever sticks out.
        const result = await p.evaluate(({ w, h, selector }) => {
          if (location.hash !== h || !document.querySelector(selector) || document.querySelector('main.leaving')) return 'wrong page: ' + document.querySelector('main').className
          const outside = [...document.querySelectorAll('main a, main button, main h1, main h2, header a, main input, main select')].filter(e => {
            const b = e.getBoundingClientRect()
            return b.width && (b.right > w + 1 || b.left < -1)
          })
          if (outside.length) return outside.map(e => e.name || e.textContent.slice(0, 20) || e.getAttribute('aria-label') || e.tagName).join(', ')
          return document.documentElement.scrollWidth > w ? 'page too wide' : ''
        }, { w, h, selector })
        ok(!result, `fits ${w} ${h}`, result)
      }
      await end(ok, p, 'small')
    }
    await check(await open('#/', options, { 'hup:cart:1': '{"bowl":1}' }), pages)
    await check(await open('#/cart', { ...options, query: '?flat' }), [
      ['#/cart', '.on-cart .cart .act'], ['#/checkout', '.on-checkout .cart:not(.checkout) .loud'],
    ])
  },
}
const names = Object.keys(parts), { chosen, error } = choose(names, selectors), wrong = !/^(https?|file):/.test(base) || !URL.canParse(base) ? `${JSON.stringify(base)} is not an address. The address comes first, then the scenario names.` : error
if (wrong) { console.error(wrong); process.exit(EXIT.selection) }
// Each scenario has a browser of its own, so one that gets stuck, and drawing that is still queued on a slow computer, cannot hold up the next one.
const within = async go => { const b = await launch(); try { return await browser.run(b, go) } finally { await b.close() } }
const result = summarise(await run(parts, chosen, { within, lanes: Number(process.env.LANES) || 3 }), names.length)
console.log(result.text); process.exit(result.code)
