// node tools/shot.mjs <outdir> <name~url~WxH[~js]>...  screenshots to look at, not a test
import { chromium } from 'playwright-core'
import { readdirSync } from 'node:fs'
// The newest Chromium that Playwright has put on this computer, looked up only when a browser is wanted. ANGLE=d3d11-warp draws without a graphics card.
export const newest = dirs => dirs.filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => a.slice(9) - b.slice(9)).at(-1)
const installed = () => { const root = `${process.env.LOCALAPPDATA}/ms-playwright`; return `${root}/${newest(readdirSync(root))}/chrome-win64/chrome.exe` }
export const launch = () => chromium.launch({ executablePath: process.env.CHROME || installed(), args: [`--use-angle=${process.env.ANGLE || 'd3d11'}`, '--allow-file-access-from-files'] })
if (process.argv[1]?.endsWith('shot.mjs')) {
  const [out, ...jobs] = process.argv.slice(2), b = await launch()
  await Promise.all(jobs.map(async j => {
    const [name, url, size, js] = j.split('~'), [width, height] = size.split('x').map(Number), p = await (await b.newContext({ viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700 })).newPage()
    p.on('console', m => /error|warning/.test(m.type()) && console.log(name, m.text().slice(0, 400))); p.on('pageerror', e => console.log(name, 'ERR', e.stack.slice(0, 500)))
    await p.goto(url); await p.waitForTimeout(+process.env.WAIT || 5200); if (js) { console.log(name, JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(1600) }
    await p.screenshot({ path: `${out}/${name}.png` })
  }))
  await b.close()
}
