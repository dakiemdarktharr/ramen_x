// node tools/film.mjs <out prefix> <url> <WxH> <script file>  films a flow: `snap()` keeps a frame, `reel(n, ms)` keeps many.
import { launch } from './shot.mjs'
import { readFileSync } from 'node:fs'
const [out, url, size, file] = process.argv.slice(2), [width, height] = size.split('x').map(Number)
const b = await launch(), p = await (await b.newContext({ viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700 })).newPage()
p.on('console', m => /error|warning/.test(m.type()) && console.log(m.text().slice(0, 500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)))
await p.goto(url); await p.waitForTimeout(5200)
let n = 0; const wait = ms => p.waitForTimeout(ms), snap = async () => p.screenshot({ path: `${out}${String(n++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 70 }), t0 = Date.now()
const reel = async (k, ms = 0) => { const t = []; for (let i = 0; i < k; i++) { await snap(); t.push(Date.now() - t0); if (ms) await wait(ms) } return t }
const press = async sel => { const r = await p.locator(sel).first().boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await p.mouse.down(); await p.mouse.up() }
await new Function('p', 'snap', 'wait', 'reel', 'press', `return (async()=>{${readFileSync(file, 'utf8')}})()`)(p, snap, wait, reel, press); await b.close()
