// node tools/bake.mjs  redraws the still pictures from the 3D models. Needs `npm run dev` running.
import { launch } from './shot.mjs'
import { writeFileSync } from 'node:fs'
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1400 } })).newPage(), L = 'http://localhost:5195/tools/lab.html'
const only = process.argv[2], ids = ['burnt-garlic', 'lemongrass-beef', 'crab-tomato', 'miso-corn-butter', 'scallion-lime', 'shiitake-shoyu']
const jobs = [...ids.map((id, i) => [`bowl-${id}`, `v=bowl&i=${i}&w=880&h=660&lift=.72`]), ...ids.map((id, i) => [`pack-${id}`, `v=pack&i=${i}&w=420&h=560`]), ['ware-bowl', 'v=ware&w=560&h=460'], ['ware-chopsticks', 'v=sticks&w=560&h=460'], ['hero', 'v=word&w=1200&h=900&dpr=1'], ['curtain', 'v=curtain&w=1600&h=1400']]
for (const cut of ['Thin and straight', 'Wavy', 'Wide and flat', 'Thick and round']) {
  const name = 'cut-' + cut.toLowerCase().replaceAll(' ', '-'), query = 'v=cut&w=500&h=380&cut=' + encodeURIComponent(cut)
  jobs.push([name, query], [name + '-loose', query + '&loose'])
}
const carton = 'v=carton&w=770&h=520'
jobs.push(['carton-open', carton + '&n=0'], ['carton-dozen', carton + '&n=12'], ['carton-shut', carton + '&n=0&shut=1'])
for (const [name, q] of jobs) {
  if (only && !name.startsWith(only)) continue
  await p.goto(`${L}?${q}`); await p.waitForFunction(() => document.title === 'ready')
  const buf = Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/webp', 0.84))).split(',')[1], 'base64')
  writeFileSync(`src/assets/${name}.webp`, buf); console.log(name, buf.length)
}
await b.close()
