// Runs the real command, with a fake browser behind it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), URL_ = 'http://127.0.0.1:9/'
const cli = (...args) => { const r = spawnSync(process.execPath, ['--import', './tools/fake-browser.mjs', 'tools/behaviour.mjs', ...args], { cwd: root, encoding: 'utf8', timeout: 30_000, env: { ...process.env, CHROME: 'unused' } }); return { code: r.status, all: r.stdout + r.stderr } }
const NAMES = ['buying with only a mouse', 'pulling noodles and quick changes', 'keyboard and history', 'keyboard focus is never lost', 'buying with only the keyboard', 'links that are typed or broken', 'damaged storage', 'cart limits and totals', 'the box opens and closes', 'the bowl on the first page keeps its steps', 'a small first download', 'slow start and lost graphics', 'noodle cuts without a mouse', 'drawing no more than needed', 'cooking', 'scrolling never plays backwards', 'no 3D', 'calm', 'spoken names', 'full cart layout', 'cart on Back when storage fails', 'filter history', 'still bowl and invalid address', 'pause at the deadline', 'reduced motion on a slow screen', 'cooking before models arrive', 'last choice while leaving', 'email domain in checkout', 'static products with reduced motion', 'email separators and order titles', 'quiet noodle letters', 'time lost during the pour', 'long email at checkout', 'turning a bowl with reduced motion', 'cartons and noodle cuts without WebGL', 'first bowl after still steps', 'changing motion while shopping', 'the whole product card opens', 'reducing motion during a turn', 'returning to a submitted checkout', 'interrupting a packet and a flavour change', 'interrupting the curtain and shop effects', 'interrupting a carton and a pour', 'interrupting hover and noodle movement', 'interrupting page delays', 'visible focus rings', 'ending a drag', 'small screens']
const refused = (r, selector) => {
  assert.equal(r.code, 2, r.all); assert.doesNotMatch(r.all, /BROWSER LAUNCHED/); assert.doesNotMatch(r.all, /checks passed|PASSED/)
  assert.ok(r.all.includes(JSON.stringify(selector)), r.all); for (const n of NAMES) assert.ok(r.all.includes(`  ${n}`), `${n} is listed`)
}

test('a mistyped name is refused before the browser opens, and the real names are listed', () => refused(cli(URL_, 'keybord'), 'keybord'))
test('one wrong name among right ones refuses the whole run', () => { const r = cli(URL_, 'keyboard', 'keybord', 'calm'); refused(r, 'keybord'); assert.ok(!r.all.includes('"calm"')) })
test('every wrong name is reported, not only the first', () => { const r = cli(URL_, 'one-typo', 'two-typo'); refused(r, 'one-typo'); refused(r, 'two-typo') })
test('an empty name does not quietly mean everything', () => refused(cli(URL_, ''), ''))
test('a name in the place of the address is refused', () => { const r = cli('keyboard'); assert.equal(r.code, 2, r.all); assert.match(r.all, /"keyboard" is not an address/); assert.doesNotMatch(r.all, /BROWSER LAUNCHED/) })
test('part of a name picks every scenario that contains it, and an error before the first check fails the run', () => {
  const r = cli(URL_, 'keyboard'); assert.equal(r.code, 1, r.all); assert.match(r.all, /BROWSER LAUNCHED/)
  assert.match(r.all, new RegExp(`Scenarios: 3 of ${NAMES.length} selected, 3 started, 0 completed, 3 failed`)); assert.match(r.all, /Checks: 0 made, 0 passed, 0 failed/); assert.match(r.all, /NOT PASSED:\n {2}keyboard and history: stopped, the fake browser opens no pages/)
})
test('without a name every scenario is started and accounted for', () => {
  const r = cli(URL_); assert.equal(r.code, 1, r.all); assert.match(r.all, new RegExp(`Scenarios: ${NAMES.length} of ${NAMES.length} selected, ${NAMES.length} started, 0 completed, ${NAMES.length} failed`)); for (const n of NAMES) assert.ok(r.all.includes(`stopped ${n}: 0 passed, 0 failed`), n)
})
test('every scenario has a browser of its own, and every browser is closed', () => { const r = cli(URL_), n = w => r.all.split(w).length - 1; assert.equal(n('BROWSER LAUNCHED'), NAMES.length, r.all); assert.equal(n('BROWSER CLOSED'), NAMES.length, r.all) })

test('the tour saves only requested pictures and still visits the pages they need', async t => {
  const { chromium } = await import('playwright-core')
  const saved = [], visits = []
  const page = {
    on() {}, addInitScript() {}, goto() {}, waitForTimeout() {},
    evaluate(fn, arg) { if (typeof arg === 'string') visits.push(arg) },
    click(selector) { visits.push(selector) },
    screenshot({ path }) { saved.push(path) },
  }
  t.mock.method(chromium, 'launch', async () => ({ newContext: () => ({ newPage: () => page }), close() {} }))
  const args = process.argv, chrome = process.env.CHROME
  try {
    process.env.CHROME = 'unused' // Do not search for a local browser before calling the mock.
    for (const names of ['home', 'label,done,placed', 'errors', 'cart']) {
      saved.length = visits.length = 0
      process.argv = [...args.slice(0, 2), '800x600', 'sample', names]
      await import('./tour.mjs?' + names)
      assert.deepEqual(saved, names.split(',').map(n => 'shots/sample-' + n + '.png'))
      if (names === 'label,done,placed') assert.deepEqual(visits, ['#/shop/lemongrass-beef', '#/cook', '.loud', '.cookpage .quiet', '#/checkout', '.notice .quiet', '.checkout .loud'])
      if (names === 'errors') assert.deepEqual(visits, ['#/checkout', '.checkout .loud'])
    }
  } finally {
    process.argv = args
    if (chrome === undefined) delete process.env.CHROME
    else process.env.CHROME = chrome
  }
})
