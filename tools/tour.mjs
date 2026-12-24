// node tools/tour.mjs <WxH> <prefix> [names]  a picture of every page in one visit, for looking at
import { launch } from './shot.mjs'
const [size, pre, only] = process.argv.slice(2), [width, height] = size.split('x').map(Number), base = process.env.B || 'http://localhost:5195/'
const b = await launch(), p = await (await b.newContext({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 })).newPage()
p.on('console', m => /error|warning/.test(m.type()) && console.log(m.text().slice(0, 300))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)))
const cart = { 'burnt-garlic': 3, 'crab-tomato': 2, 'scallion-lime': 1, bowl: 1 }
await p.addInitScript(c => { if (!localStorage['hup:cart:1']) localStorage['hup:cart:1'] = JSON.stringify(c) }, cart)
await p.goto(base); await p.waitForTimeout(6500)
const at = (sel, k = 0) => p.evaluate(([s, k]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo(0, r.top + scrollY + k * innerHeight) }, [sel, k])
const go = h => p.evaluate(h => { location.hash = h }, h)
const steps = [
  ['home', () => go('#/')], ['story', () => at('.story', 0.75)], ['story2', () => at('.story', 1.48), 9000], ['wall', () => at('.wall')], ['dozen', () => at('.dozen')], ['foot', () => p.evaluate(() => scrollTo(0, 1e6))],
  ['shop', () => go('#/shop')], ['prod', () => go('#/shop/lemongrass-beef')], ['label', () => at('.label')], ['ware', () => go('#/shop/chopsticks')], ['cook', () => go('#/cook')], ['pour', () => p.click('.loud'), 6500], ['done', () => p.click('.cookpage .quiet'), 3500],
  ['cart', () => go('#/cart')], ['checkout', () => go('#/checkout')], ['errors', () => p.click('.checkout .loud')], ['placed', async () => { await p.click('.notice .quiet'); await p.click('.checkout .loud') }, 4500], ['about', () => go('#/about')], ['lost', () => go('#/nope')]]
for (const [n, f, ms = 1700] of steps) { if (only && !only.split(',').includes(n) && !['pour', 'cook', 'checkout'].includes(n)) { if (!['done', 'placed'].includes(n)) continue } await f(); await p.waitForTimeout(ms); await p.screenshot({ path: `shots/${pre}-${n}.png` }); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) console.log(n, 'sideways', w) }
await b.close()
